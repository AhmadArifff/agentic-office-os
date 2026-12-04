import { NextResponse } from 'next/server';
import { requireWorkspaceAccess } from '@/lib/auth/session';
import {
  executeOodaRun,
  listWorkspaceOodaRuns,
} from '@/lib/ooda/engine';

export async function GET() {
  const access = await requireWorkspaceAccess(['owner', 'admin', 'member', 'viewer']);
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  try {
    const runs = await listWorkspaceOodaRuns(access.ctx.workspace.id, 12);
    return NextResponse.json({ runs });
  } catch (err) {
    console.error('[ooda/runs GET] failed:', err instanceof Error ? err.message : 'unknown');
    return NextResponse.json(
      { error: 'Gagal memuat riwayat eksekusi OODA.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const access = await requireWorkspaceAccess(['owner', 'admin', 'member']);
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  try {
    const body = (await request.json()) as { goalPrompt?: unknown };
    const goalPrompt =
      typeof body.goalPrompt === 'string' ? body.goalPrompt.trim() : '';

    if (goalPrompt.length < 6 || goalPrompt.length > 2000) {
      return NextResponse.json(
        { error: 'Brief tugas harus antara 6 hingga 2000 karakter.' },
        { status: 400 }
      );
    }

    const run = await executeOodaRun({
      workspaceId: access.ctx.workspace.id,
      userId: access.ctx.user.id,
      goalPrompt,
    });

    return NextResponse.json({ run }, { status: 201 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Gagal menjalankan orkestrator OODA.';
    console.error('[ooda/runs POST] failed:', message);
    const isClientConfigError =
      message.includes('BYOK Vault') ||
      message.includes('HTTP 401') ||
      message.includes('HTTP 403') ||
      message.includes('HTTP 429');
    return NextResponse.json(
      { error: message },
      { status: isClientConfigError ? 422 : 500 }
    );
  }
}
