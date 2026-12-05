import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireWorkspaceAccess } from '@/lib/auth/session';
import { publishWorkspaceEvent } from '@/lib/events/workspace-bus';

export async function PATCH(request: Request) {
  const access = await requireWorkspaceAccess(['owner', 'admin', 'member']);
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  try {
    const body = (await request.json()) as { activeSkinPack?: unknown };
    if (
      body.activeSkinPack !== 'vrm_stylized' &&
      body.activeSkinPack !== 'glb_semireal'
    ) {
      return NextResponse.json(
        { error: 'Skin pack harus vrm_stylized atau glb_semireal.' },
        { status: 400 }
      );
    }

    const updated = await prisma.workspace.update({
      where: { id: access.ctx.workspace.id },
      data: { activeSkinPack: body.activeSkinPack },
      select: { id: true, activeSkinPack: true },
    });

    publishWorkspaceEvent(access.ctx.workspace.id, 'roster_updated', {
      activeSkinPack: updated.activeSkinPack,
    });

    return NextResponse.json({ activeSkinPack: updated.activeSkinPack });
  } catch (err) {
    console.error('[workspace/skin-pack PATCH] failed:', err instanceof Error ? err.message : 'unknown');
    return NextResponse.json(
      { error: 'Gagal menyimpan mode skin pack workspace.' },
      { status: 500 }
    );
  }
}
