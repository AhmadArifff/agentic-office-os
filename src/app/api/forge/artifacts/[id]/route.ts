import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireWorkspaceAccess } from '@/lib/auth/session';
import {
  PRIVATE_ARTIFACTS_BUCKET,
  deletePrivateWorkspaceArtifactFile,
} from '@/lib/storage/local-artifacts';

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const access = await requireWorkspaceAccess(['owner', 'admin', 'member']);
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  try {
    const { id } = await context.params;
    const workspaceId = access.ctx.workspace.id;

    const existing = await prisma.workspaceArtifact.findFirst({
      where: {
        id,
        workspaceId,
        bucketId: PRIVATE_ARTIFACTS_BUCKET,
        createdByRole: { startsWith: 'forge:' },
        deletedAt: null,
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: 'Artefak Forge tidak ditemukan di workspace Anda.' },
        { status: 404 }
      );
    }

    await prisma.workspaceArtifact.update({
      where: { id: existing.id },
      data: { deletedAt: new Date() },
    });

    await deletePrivateWorkspaceArtifactFile(workspaceId, existing.storagePath);

    return NextResponse.json({ ok: true, id: existing.id });
  } catch (err) {
    console.error('[forge/artifacts DELETE] failed:', err instanceof Error ? err.message : 'unknown');
    return NextResponse.json(
      { error: 'Gagal menghapus artefak Forge.' },
      { status: 500 }
    );
  }
}
