import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { FULL_24_ROSTER, HERO_AGENTS } from '@/data/roster';
import { sanitizeEquippedSkills } from '@/data/hub-skills';
import { requireWorkspaceAccess } from '@/lib/auth/session';
import { publishWorkspaceEvent } from '@/lib/events/workspace-bus';
import {
  PRIVATE_ARTIFACTS_BUCKET,
  deletePrivateWorkspaceArtifactFile,
} from '@/lib/storage/local-artifacts';

export const MAX_ACTIVE_FLOOR_AGENTS = 8;

const STATIC_BY_ROLE = FULL_24_ROSTER.reduce(
  (acc, item) => {
    acc[item.roleId] = item;
    return acc;
  },
  {} as Record<string, (typeof FULL_24_ROSTER)[number]>
);

const DEFAULT_AVATAR_BY_ROLE = HERO_AGENTS.reduce(
  (acc, h) => {
    acc[h.roleId] = h.defaultVrmUrl;
    return acc;
  },
  {} as Record<string, string>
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

  const workspaceId = access.ctx.workspace.id;
  const [rows, customAvatarArtifacts] = await Promise.all([
    prisma.agentRosterConfig.findMany({
      where: { workspaceId },
      orderBy: [{ isActiveOnFloor: 'desc' }, { tier: 'asc' }, { displayName: 'asc' }],
    }),
    prisma.workspaceArtifact.findMany({
      where: {
        workspaceId,
        bucketId: PRIVATE_ARTIFACTS_BUCKET,
        mimeType: 'model/gltf-binary',
        deletedAt: null,
      },
      select: {
        id: true,
        storagePath: true,
        originalFilename: true,
      },
    }),
  ]);

  const artifactByPath = new Map(
    customAvatarArtifacts.map((a) => [a.storagePath, a])
  );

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

    const customArt =
      row.avatarBucketId === PRIVATE_ARTIFACTS_BUCKET
        ? artifactByPath.get(row.avatarStoragePath)
        : undefined;

    const avatarUrl = customArt
      ? `/api/artifacts/${customArt.id}/download?inline=1`
      : row.avatarStoragePath.startsWith('/')
        ? row.avatarStoragePath
        : DEFAULT_AVATAR_BY_ROLE[row.roleId] ?? '/avatars/aria.vrm';

    const avatarExt: 'vrm' | 'glb' = row.avatarStoragePath
      .toLowerCase()
      .endsWith('.glb')
      ? 'glb'
      : 'vrm';

    return {
      id: row.id,
      roleId: row.roleId,
      tier: row.tier,
      displayName: row.displayName,
      skinPack: row.skinPack,
      avatarBucketId: row.avatarBucketId,
      avatarStoragePath: row.avatarStoragePath,
      avatarUrl,
      avatarExt,
      avatarLabel: customArt ? customArt.originalFilename : null,
      equippedSkills,
      isActiveOnFloor: row.isActiveOnFloor,
      zone: meta?.zone ?? 'code_dev',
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
      skinPack?: unknown;
      equippedSkills?: unknown;
      resetAvatar?: unknown;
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
      body.displayName.trim().length <= 40
        ? body.displayName.trim()
        : current.displayName;

    const nextSkinPack =
      body.skinPack === 'vrm_stylized' || body.skinPack === 'glb_semireal'
        ? body.skinPack
        : current.skinPack;

    const nextSkillsJson =
      Array.isArray(body.equippedSkills)
        ? JSON.stringify(sanitizeEquippedSkills(body.equippedSkills))
        : current.equippedSkillsJson;

    let nextBucketId = current.avatarBucketId;
    let nextAvatarPath = current.avatarStoragePath;
    let oldPrivatePathToDelete: string | null = null;

    if (body.resetAvatar === true) {
      if (current.avatarBucketId === PRIVATE_ARTIFACTS_BUCKET) {
        oldPrivatePathToDelete = current.avatarStoragePath;
      }
      nextBucketId = 'public-avatar-packs';
      nextAvatarPath = DEFAULT_AVATAR_BY_ROLE[roleId] ?? '/avatars/aria.vrm';
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (oldPrivatePathToDelete) {
        await tx.workspaceArtifact.updateMany({
          where: {
            workspaceId,
            storagePath: oldPrivatePathToDelete,
            deletedAt: null,
          },
          data: { deletedAt: new Date() },
        });
      }

      return tx.agentRosterConfig.update({
        where: { id: current.id },
        data: {
          isActiveOnFloor: nextActive,
          displayName: nextDisplayName,
          skinPack: nextSkinPack,
          equippedSkillsJson: nextSkillsJson,
          avatarBucketId: nextBucketId,
          avatarStoragePath: nextAvatarPath,
        },
      });
    });

    if (oldPrivatePathToDelete) {
      await deletePrivateWorkspaceArtifactFile(workspaceId, oldPrivatePathToDelete);
    }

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
        skinPack: updated.skinPack,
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
