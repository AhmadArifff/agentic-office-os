import { NextResponse } from 'next/server';
import { revokeCurrentSession } from '@/lib/auth/session';

export async function POST() {
  try {
    await revokeCurrentSession();
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[auth/logout] failed:', err instanceof Error ? err.message : 'unknown');
    return NextResponse.json(
      { error: 'Gagal mengakhiri sesi.' },
      { status: 500 }
    );
  }
}
