import { NextResponse } from 'next/server';
import { requireWorkspaceAccess } from '@/lib/auth/session';
import { runWorkspaceOrphanCleanup } from '@/lib/storage/orphan-cleanup';
import { publishWorkspaceEvent } from '@/lib/events/workspace-bus';

export async function GET() {
  const access = await requireWorkspaceAccess(['owner', 'admin']);
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  try {
    const report = await runWorkspaceOrphanCleanup({
      workspaceId: access.ctx.workspace.id,
      dryRun: true,
      danglingGraceMs: 0,
    });
    return NextResponse.json({ report });
  } catch (err) {
    console.error('[storage/cleanup GET] failed:', err instanceof Error ? err.message : 'unknown');
    return NextResponse.json(
      { error: 'Gagal memindai status artefak yatim workspace.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const access = await requireWorkspaceAccess(['owner', 'admin']);
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  try {
    const body = (await request.json().catch(() => ({}))) as {
      dryRun?: unknown;
      includeFreshOrphans?: unknown;
    };

    const dryRun = body.dryRun === true;
    const includeFresh = body.includeFreshOrphans !== false;

    const report = await runWorkspaceOrphanCleanup({
      workspaceId: access.ctx.workspace.id,
      dryRun,
      danglingGraceMs: includeFresh ? 0 : 5 * 60 * 1000,
    });

    if (!dryRun && report.reclaimedPaths.length > 0) {
      publishWorkspaceEvent(access.ctx.workspace.id, 'handoff', {
        fromRole: 'Storage Worker',
        summary: `Pembersihan ${report.reclaimedPaths.length} berkas yatim (${report.reclaimedBytes} byte) selesai.`,
      });
    }

    return NextResponse.json({ report });
  } catch (err) {
    console.error('[storage/cleanup POST] failed:', err instanceof Error ? err.message : 'unknown');
    return NextResponse.json(
      { error: 'Gagal menjalankan pekerja pembersihan Storage orphan.' },
      { status: 500 }
    );
  }
}
