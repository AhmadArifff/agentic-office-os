import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { FULL_24_ROSTER } from '@/data/roster';
import { requireWorkspaceAccess } from '@/lib/auth/session';
import { publishWorkspaceEvent } from '@/lib/events/workspace-bus';

export const MAX_ACTIVE_FLOOR_AGENTS = 8;

const STATIC_BY_ROLE = FULL_24_ROSTER.reduce(
  (acc, item) => {
    acc[item.roleId] = item;
    return acc;
  },
  {} as Record<string, (typeof FULL_24_ROSTER)[number]>
);

export async function GET() {
  const access = await requireWorkspaceAccess([
    'owner',
    'admin',
    'member',
    'viewer',
  ]);
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  const rows = await prisma.agentRosterConfig.findMany({
    where: { workspaceId: access.ctx.workspace.id },
    orderBy: [{ isActiveOnFloor: 'desc' }, { tier: 'asc' }, { displayName: 'asc' }],
  });

  const roster = rows.map((row) => {
    const meta = STATIC_BY_ROLE[row.roleId];
    let equippedSkills: string[] = meta?.skills ?? [];
    try {
      const parsed = JSON.parse(row.equippedSkillsJson) as unknown;
      if (Array.isArray(parsed)) {
        equippedSkills = parsed.filter((s): s is string => typeof s === 'string');
      }
    } catch {
      // Keep default skills on malformed JSON
    }

    return {
      id: row.id,
      roleId: row.roleId,
      tier: row.tier,
      displayName: row.displayName,
      skinPack: row.skinPack,
      avatarStoragePath: row.avatarStoragePath,
      equippedSkills,
      isActiveOnFloor: row.isActiveOnFloor,
      zone: meta?.zone ?? 'build_lab',
      summary: meta?.summary ?? row.roleId,
      updatedAt: row.updatedAt.toISOString(),
    };
  });

  const activeFloorCount = roster.filter((r) => r.isActiveOnFloor).length;

  return NextResponse.json({
    roster,
    activeFloorCount,
    maxActiveFloor: MAX_ACTIVE_FLOOR_AGENTS,
  });
}

export async function PATCH(request: Request) {
  const access = await requireWorkspaceAccess(['owner', 'admin', 'member']);
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  try {
    const body = (await request.json()) as {
      roleId?: unknown;
      isActiveOnFloor?: unknown;
      displayName?: unknown;
    };

    const roleId = typeof body.roleId === 'string' ? body.roleId.trim() : '';
    if (!roleId || !STATIC_BY_ROLE[roleId]) {
      return NextResponse.json(
        { error: 'Role ID tidak ditemukan dalam 24 daftar peran.' },
        { status: 400 }
      );
    }

    const workspaceId = access.ctx.workspace.id;
    const current = await prisma.agentRosterConfig.findUnique({
      where: {
        workspaceId_roleId: { workspaceId, roleId },
      },
    });

    if (!current) {
      return NextResponse.json(
        { error: 'Konfigurasi peran belum terdaftar di workspace.' },
        { status: 404 }
      );
    }

    const nextActive =
      typeof body.isActiveOnFloor === 'boolean'
        ? body.isActiveOnFloor
        : current.isActiveOnFloor;

    if (nextActive && !current.isActiveOnFloor) {
      const currentActiveCount = await prisma.agentRosterConfig.count({
        where: { workspaceId, isActiveOnFloor: true },
      });
      if (currentActiveCount >= MAX_ACTIVE_FLOOR_AGENTS) {
        return NextResponse.json(
          {
            error: `Batas Active Pool 3D adalah ${MAX_ACTIVE_FLOOR_AGENTS} agen bersamaan untuk menjaga 60fps. Nonaktifkan salah satu agen terlebih dahulu.`,
          },
          { status: 400 }
        );
      }
    }

    const nextDisplayName =
      typeof body.displayName === 'string' &&
      body.displayName.trim().length >= 2 &&
      body.displayName.trim().length <= 60
        ? body.displayName.trim()
        : current.displayName;

    const updated = await prisma.agentRosterConfig.update({
      where: { id: current.id },
      data: {
        isActiveOnFloor: nextActive,
        displayName: nextDisplayName,
      },
    });

    const activeFloorCount = await prisma.agentRosterConfig.count({
      where: { workspaceId, isActiveOnFloor: true },
    });

    publishWorkspaceEvent(workspaceId, 'roster_updated', {
      roleId: updated.roleId,
      displayName: updated.displayName,
      isActiveOnFloor: updated.isActiveOnFloor,
      activeFloorCount,
    });

    return NextResponse.json({
      agent: {
        id: updated.id,
        roleId: updated.roleId,
        displayName: updated.displayName,
        isActiveOnFloor: updated.isActiveOnFloor,
      },
      activeFloorCount,
      maxActiveFloor: MAX_ACTIVE_FLOOR_AGENTS,
    });
  } catch (err) {
    console.error('[roster PATCH] failed:', err instanceof Error ? err.message : 'unknown');
    return NextResponse.json(
      { error: 'Gagal memperbarui konfigurasi roster agen.' },
      { status: 500 }
    );
  }
}
