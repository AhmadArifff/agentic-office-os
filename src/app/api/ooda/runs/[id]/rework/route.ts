import { NextResponse } from 'next/server';
import { requireWorkspaceAccess } from '@/lib/auth/session';
import { reworkOodaRun } from '@/lib/ooda/engine';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const access = await requireWorkspaceAccess(['owner', 'admin', 'member']);
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  try {
    const { id } = await context.params;
    let feedback: string | undefined;
    try {
      const body = (await request.json()) as { feedback?: unknown };
      if (typeof body.feedback === 'string') {
        feedback = body.feedback.slice(0, 1000);
      }
    } catch {
      feedback = undefined;
    }

    const result = await reworkOodaRun({
      workspaceId: access.ctx.workspace.id,
      runId: id,
      feedback,
    });

    return NextResponse.json(result);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Gagal menjalankan revisi OODA.';
    console.error('[ooda/rework] failed:', message);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
