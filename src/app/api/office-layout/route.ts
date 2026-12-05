import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireWorkspaceAccess } from '@/lib/auth/session';
import {
  MAX_CUSTOM_PROPS,
  sanitizePlacedProps,
} from '@/data/office-props';
import { publishWorkspaceEvent } from '@/lib/events/workspace-bus';

const VALID_LIGHTING = ['cyber_command', 'studio_day', 'night_ops'] as const;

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
  let layout = await prisma.officeLayout.findUnique({
    where: { workspaceId },
  });

  if (!layout) {
    layout = await prisma.officeLayout.create({
      data: {
        workspaceId,
        lightingPreset: 'cyber_command',
        propsJson: '[]',
        version: 1,
      },
    });
  }

  let parsedProps: unknown = [];
  try {
    parsedProps = JSON.parse(layout.propsJson);
  } catch {
    parsedProps = [];
  }

  return NextResponse.json({
    lightingPreset: layout.lightingPreset,
    props: sanitizePlacedProps(parsedProps),
    version: layout.version,
    maxProps: MAX_CUSTOM_PROPS,
    updatedAt: layout.updatedAt.toISOString(),
  });
}

export async function PATCH(request: Request) {
  const access = await requireWorkspaceAccess(['owner', 'admin', 'member']);
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  try {
    const body = (await request.json()) as {
      expectedVersion?: unknown;
      lightingPreset?: unknown;
      props?: unknown;
    };

    const expectedVersion =
      typeof body.expectedVersion === 'number' &&
      Number.isInteger(body.expectedVersion) &&
      body.expectedVersion >= 1
        ? body.expectedVersion
        : null;

    if (expectedVersion === null) {
      return NextResponse.json(
        { error: 'expectedVersion wajib disertakan untuk optimistic locking.' },
        { status: 400 }
      );
    }

    if (!Array.isArray(body.props)) {
      return NextResponse.json(
        { error: 'Daftar properti 3D harus berupa array valid.' },
        { status: 400 }
      );
    }

    if (body.props.length > MAX_CUSTOM_PROPS) {
      return NextResponse.json(
        {
          error: `Batas maksimal properti kustom adalah ${MAX_CUSTOM_PROPS} item demi menjaga 60fps.`,
        },
        { status: 400 }
      );
    }

    const sanitizedProps = sanitizePlacedProps(body.props);
    const lightingPreset =
      typeof body.lightingPreset === 'string' &&
      (VALID_LIGHTING as readonly string[]).includes(body.lightingPreset)
        ? body.lightingPreset
        : undefined;

    const workspaceId = access.ctx.workspace.id;

    // Atomic Optimistic Locking check (WHERE workspaceId AND version = expectedVersion)
    const result = await prisma.officeLayout.updateMany({
      where: {
        workspaceId,
        version: expectedVersion,
      },
      data: {
        propsJson: JSON.stringify(sanitizedProps),
        ...(lightingPreset ? { lightingPreset } : {}),
        version: { increment: 1 },
      },
    });

    if (result.count === 0) {
      const latest = await prisma.officeLayout.findUnique({
        where: { workspaceId },
      });
      let latestProps: unknown = [];
      try {
        latestProps = latest ? JSON.parse(latest.propsJson) : [];
      } catch {
        latestProps = [];
      }
      return NextResponse.json(
        {
          error:
            'Layout kantor telah diperbarui oleh sesi lain. Versi terbaru otomatis dimuat.',
          latest: latest
            ? {
                version: latest.version,
                lightingPreset: latest.lightingPreset,
                props: sanitizePlacedProps(latestProps),
              }
            : null,
        },
        { status: 409 }
      );
    }

    const updated = await prisma.officeLayout.findUnique({
      where: { workspaceId },
    });

    const nextVersion = updated?.version ?? expectedVersion + 1;

    publishWorkspaceEvent(workspaceId, 'layout_updated', {
      version: nextVersion,
      propCount: sanitizedProps.length,
      lightingPreset: updated?.lightingPreset ?? lightingPreset ?? 'cyber_command',
    });

    return NextResponse.json({
      lightingPreset: updated?.lightingPreset ?? 'cyber_command',
      props: sanitizedProps,
      version: nextVersion,
      updatedAt: updated?.updatedAt.toISOString() ?? new Date().toISOString(),
    });
  } catch (err) {
    console.error('[office-layout PATCH] failed:', err instanceof Error ? err.message : 'unknown');
    return NextResponse.json(
      { error: 'Gagal menyimpan tata letak kantor 3D.' },
      { status: 500 }
    );
  }
}
