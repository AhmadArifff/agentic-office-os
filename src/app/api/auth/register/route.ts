import { NextResponse } from 'next/server';
import { prisma, ensureSqlitePragmas } from '@/lib/prisma';
import { hashPassword } from '@/lib/crypto/byok-vault';
import { createSessionForUser } from '@/lib/auth/session';
import { ensureUserDefaultWorkspace } from '@/lib/workspace/bootstrap';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  try {
    await ensureSqlitePragmas();
    const body = (await request.json()) as {
      email?: unknown;
      password?: unknown;
      displayName?: unknown;
    };

    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const displayName =
      typeof body.displayName === 'string' && body.displayName.trim().length >= 2
        ? body.displayName.trim().slice(0, 60)
        : email.split('@')[0]?.slice(0, 48) || 'Founder';

    if (!EMAIL_RE.test(email)) {
      return NextResponse.json(
        { error: 'Format email tidak valid.' },
        { status: 400 }
      );
    }

    if (password.length < 8 || password.length > 128) {
      return NextResponse.json(
        { error: 'Kata sandi minimal 8 karakter.' },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json(
        { error: 'Email ini sudah terdaftar. Silakan masuk ke akun Anda.' },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);
    const user = await prisma.user.create({
      data: {
        email,
        displayName,
        passwordHash,
      },
      select: {
        id: true,
        email: true,
        displayName: true,
      },
    });

    const workspace = await ensureUserDefaultWorkspace(user.id, user.displayName);
    await createSessionForUser(user.id);

    return NextResponse.json(
      {
        user,
        workspace,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('[auth/register] failed:', err instanceof Error ? err.message : 'unknown');
    return NextResponse.json(
      { error: 'Gagal mendaftarkan akun. Silakan coba lagi.' },
      { status: 500 }
    );
  }
}
