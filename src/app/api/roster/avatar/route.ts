import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { FULL_24_ROSTER } from '@/data/roster';
import { requireWorkspaceAccess } from '@/lib/auth/session';
import { publishWorkspaceEvent } from '@/lib/events/workspace-bus';
import {
  PRIVATE_ARTIFACTS_BUCKET,
  deletePrivateWorkspaceArtifactFile,
  savePrivateWorkspaceAvatarBinary,
} from '@/lib/storage/local-artifacts';

const VALID_ROLES = new Set(FULL_24_ROSTER.map((r) => r.roleId));

export async function POST(request: Request) {
  const access = await requireWorkspaceAccess(['owner', 'admin', 'member']);
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  try {
    const formData = await request.formData();
    const roleIdRaw = formData.get('roleId');
    const fileRaw = formData.get('file');

    const roleId = typeof roleIdRaw === 'string' ? roleIdRaw.trim() : '';
    if (!roleId || !VALID_ROLES.has(roleId)) {
      return NextResponse.json(
        { error: 'Role ID agen tidak valid.' },
        { status: 400 }
      );
    }

    if (!(fileRaw instanceof File)) {
      return NextResponse.json(
        { error: 'Berkas avatar (.vrm / .glb) wajib dilampirkan.' },
        { status: 400 }
      );
    }

    const lowerName = fileRaw.name.toLowerCase();
    const ext: 'vrm' | 'glb' | null = lowerName.endsWith('.vrm')
      ? 'vrm'
      : lowerName.endsWith('.glb')
        ? 'glb'
        : null;

    if (!ext) {
      return NextResponse.json(
        { error: 'Format avatar hanya mendukung berkas .vrm atau .glb.' },
        { status: 400 }
      );
    }

    const arrayBuf = await fileRaw.arrayBuffer();
    const buffer = Buffer.from(arrayBuf);
    const workspaceId = access.ctx.workspace.id;

    const current = await prisma.agentRosterConfig.findUnique({
      where: { workspaceId_roleId: { workspaceId, roleId } },
    });

    if (!current) {
      return NextResponse.json(
        { error: 'Konfigurasi agen tidak ditemukan di workspace.' },
        { status: 404 }
      );
    }

    const saved = await savePrivateWorkspaceAvatarBinary({
      workspaceId,
      roleId,
      ext,
      buffer,
    });

    const previousPrivatePath =
      current.avatarBucketId === PRIVATE_ARTIFACTS_BUCKET
        ? current.avatarStoragePath
        : null;

    const nextSkinPack = ext === 'glb' ? 'glb_semireal' : 'vrm_stylized';

    const artifact = await prisma.$transaction(async (tx) => {
      if (previousPrivatePath) {
        await tx.workspaceArtifact.updateMany({
          where: {
            workspaceId,
            storagePath: previousPrivatePath,
            deletedAt: null,
          },
          data: { deletedAt: new Date() },
        });
      }

      const createdArt = await tx.workspaceArtifact.create({
        data: {
          workspaceId,
          createdByRole: roleId,
          bucketId: saved.bucketId,
          storagePath: saved.storagePath,
          originalFilename: fileRaw.name.slice(0, 120) || saved.originalFilename,
          mimeType: saved.mimeType,
          sizeBytes: saved.sizeBytes,
          sha256: saved.sha256,
        },
      });

      await tx.agentRosterConfig.update({
        where: { id: current.id },
        data: {
          avatarBucketId: saved.bucketId,
          avatarStoragePath: saved.storagePath,
          skinPack: nextSkinPack,
        },
      });

      return createdArt;
    });

    if (previousPrivatePath) {
      await deletePrivateWorkspaceArtifactFile(workspaceId, previousPrivatePath);
    }

    publishWorkspaceEvent(workspaceId, 'roster_updated', {
      roleId,
      avatarUpdated: true,
      skinPack: nextSkinPack,
    });

    return NextResponse.json(
      {
        avatarUrl: `/api/artifacts/${artifact.id}/download?inline=1`,
        avatarExt: ext,
        avatarLabel: artifact.originalFilename,
        skinPack: nextSkinPack,
      },
      { status: 201 }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Gagal mengunggah berkas avatar.';
    console.error('[roster/avatar POST] failed:', message);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
