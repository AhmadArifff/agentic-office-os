import { NextResponse } from 'next/server';
import { requireWorkspaceAccess } from '@/lib/auth/session';
import { approveOodaRun } from '@/lib/ooda/engine';

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const access = await requireWorkspaceAccess(['owner', 'admin', 'member']);
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  try {
    const { id } = await context.params;
    const run = await approveOodaRun(access.ctx.workspace.id, id);
    return NextResponse.json({ run });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Gagal menyetujui OODA run.';
    console.error('[ooda/approve] failed:', message);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
