import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireWorkspaceAccess } from '@/lib/auth/session';
import {
  ForgeArtifactMime,
  PRIVATE_ARTIFACTS_BUCKET,
  savePrivateWorkspaceForgeArtifact,
} from '@/lib/storage/local-artifacts';

const ALLOWED_GENERATORS = new Set([
  'pixelfx',
  'logo',
  'apose',
  'diagram',
]);

const ALLOWED_MIMES = new Set<ForgeArtifactMime>([
  'image/png',
  'image/svg+xml',
  'application/json',
  'text/markdown',
]);

function serializeArtifact(a: {
  id: string;
  createdByRole: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: bigint;
  sha256: string | null;
  createdAt: Date;
}) {
  return {
    id: a.id,
    generator: a.createdByRole.replace(/^forge:/, ''),
    originalFilename: a.originalFilename,
    mimeType: a.mimeType,
    sizeBytes: Number(a.sizeBytes),
    sha256: a.sha256,
    downloadUrl: `/api/artifacts/${a.id}/download`,
    inlineUrl: `/api/artifacts/${a.id}/download?inline=1`,
    createdAt: a.createdAt.toISOString(),
  };
}

export async function GET() {
  const access = await requireWorkspaceAccess(['owner', 'admin', 'member', 'viewer']);
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  const rows = await prisma.workspaceArtifact.findMany({
    where: {
      workspaceId: access.ctx.workspace.id,
      bucketId: PRIVATE_ARTIFACTS_BUCKET,
      createdByRole: { startsWith: 'forge:' },
      deletedAt: null,
    },
    orderBy: [{ createdAt: 'desc' }],
    take: 40,
  });

  return NextResponse.json({
    artifacts: rows.map(serializeArtifact),
  });
}

export async function POST(request: Request) {
  const access = await requireWorkspaceAccess(['owner', 'admin', 'member']);
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  try {
    const contentType = request.headers.get('content-type') ?? '';
    let generator = '';
    let filename = '';
    let mimeTypeRaw = '';
    let buffer: Buffer | null = null;

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      generator = String(formData.get('generator') ?? '').trim();
      const uploaded = formData.get('file');
      if (!(uploaded instanceof File)) {
        return NextResponse.json(
          { error: 'Berkas file wajib disertakan pada unggahan multipart.' },
          { status: 400 }
        );
      }
      filename = uploaded.name || 'forge-asset';
      mimeTypeRaw = String(formData.get('mimeType') ?? uploaded.type ?? '').trim();
      buffer = Buffer.from(await uploaded.arrayBuffer());
    } else {
      const body = (await request.json()) as {
        generator?: unknown;
        filename?: unknown;
        mimeType?: unknown;
        content?: unknown;
        base64?: unknown;
      };
      generator = typeof body.generator === 'string' ? body.generator.trim() : '';
      filename = typeof body.filename === 'string' ? body.filename.trim() : 'forge-asset.svg';
      mimeTypeRaw = typeof body.mimeType === 'string' ? body.mimeType.trim() : '';
      if (typeof body.base64 === 'string') {
        buffer = Buffer.from(body.base64, 'base64');
      } else if (typeof body.content === 'string') {
        buffer = Buffer.from(body.content, 'utf8');
      }
    }

    if (!ALLOWED_GENERATORS.has(generator)) {
      return NextResponse.json(
        { error: 'Generator tidak dikenali (pixelfx, logo, apose, atau diagram).' },
        { status: 400 }
      );
    }

    if (!ALLOWED_MIMES.has(mimeTypeRaw as ForgeArtifactMime) || !buffer) {
      return NextResponse.json(
        { error: 'MIME type tidak didukung atau payload kosong.' },
        { status: 400 }
      );
    }

    const saved = await savePrivateWorkspaceForgeArtifact({
      workspaceId: access.ctx.workspace.id,
      filename,
      mimeType: mimeTypeRaw as ForgeArtifactMime,
      buffer,
    });

    const created = await prisma.workspaceArtifact.create({
      data: {
        workspaceId: access.ctx.workspace.id,
        runId: null,
        createdByRole: `forge:${generator}`,
        bucketId: saved.bucketId,
        storagePath: saved.storagePath,
        originalFilename: saved.originalFilename,
        mimeType: saved.mimeType,
        sizeBytes: saved.sizeBytes,
        sha256: saved.sha256,
      },
    });

    return NextResponse.json(
      { artifact: serializeArtifact(created) },
      { status: 201 }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Gagal menyimpan artefak Forge.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
