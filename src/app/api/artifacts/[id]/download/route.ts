import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireWorkspaceAccess } from '@/lib/auth/session';
import { readPrivateWorkspaceArtifact } from '@/lib/storage/local-artifacts';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const access = await requireWorkspaceAccess(['owner', 'admin', 'member', 'viewer']);
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  try {
    const { id } = await context.params;
    const reqUrl = new URL(request.url);
    const wantsInline = reqUrl.searchParams.get('inline') === '1';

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
    const inlineAllowedTypes = new Set([
      'model/gltf-binary',
      'image/png',
      'image/svg+xml',
    ]);
    const allowInline = wantsInline && inlineAllowedTypes.has(artifact.mimeType);

    const headers: Record<string, string> = {
      'Content-Type':
        artifact.mimeType === 'model/gltf-binary' || artifact.mimeType === 'image/png'
          ? artifact.mimeType
          : `${artifact.mimeType}; charset=utf-8`,
      'Content-Disposition': `${allowInline ? 'inline' : 'attachment'}; filename="${safeName}"`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    };

    if (artifact.mimeType === 'image/svg+xml') {
      headers['Content-Security-Policy'] =
        "default-src 'none'; style-src 'unsafe-inline'; sandbox";
    }

    return new NextResponse(new Uint8Array(fileBuffer), {
      status: 200,
      headers,
    });
  } catch (err) {
    console.error('[artifacts/download] failed:', err instanceof Error ? err.message : 'unknown');
    return NextResponse.json(
      { error: 'Gagal mengunduh berkas artefak.' },
      { status: 500 }
    );
  }
}
