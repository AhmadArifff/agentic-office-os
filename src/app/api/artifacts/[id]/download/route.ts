import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireWorkspaceAccess } from '@/lib/auth/session';
import { readPrivateWorkspaceArtifact } from '@/lib/storage/local-artifacts';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const access = await requireWorkspaceAccess(['owner', 'admin', 'member', 'viewer']);
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  try {
    const { id } = await context.params;
    const artifact = await prisma.workspaceArtifact.findFirst({
      where: {
        id,
        workspaceId: access.ctx.workspace.id,
        deletedAt: null,
      },
    });

    if (!artifact) {
      return NextResponse.json(
        { error: 'Artefak tidak ditemukan di workspace Anda.' },
        { status: 404 }
      );
    }

    const fileBuffer = await readPrivateWorkspaceArtifact(
      access.ctx.workspace.id,
      artifact.storagePath
    );

    const safeName = artifact.originalFilename.replace(/[^a-zA-Z0-9._-]/g, '_');

    return new NextResponse(new Uint8Array(fileBuffer), {
      status: 200,
      headers: {
        'Content-Type': `${artifact.mimeType}; charset=utf-8`,
        'Content-Disposition': `attachment; filename="${safeName}"`,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (err) {
    console.error('[artifacts/download] failed:', err instanceof Error ? err.message : 'unknown');
    return NextResponse.json(
      { error: 'Gagal mengunduh berkas artefak.' },
      { status: 500 }
    );
  }
}
