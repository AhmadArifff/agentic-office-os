import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireWorkspaceAccess } from '@/lib/auth/session';
import { encryptSecret, maskApiKey } from '@/lib/crypto/byok-vault';
import { isValidProvider } from '@/lib/byok/provider-tester';

export async function GET() {
  const access = await requireWorkspaceAccess(['owner', 'admin', 'member']);
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  const keys = await prisma.userProviderKey.findMany({
    where: { workspaceId: access.ctx.workspace.id },
    orderBy: { provider: 'asc' },
    select: {
      provider: true,
      keyHint: true,
      keyVersion: true,
      lastTestStatus: true,
      lastTestedAt: true,
      updatedAt: true,
    },
  });

  return NextResponse.json({
    workspaceId: access.ctx.workspace.id,
    providerKeys: keys,
  });
}

export async function POST(request: Request) {
  const access = await requireWorkspaceAccess(['owner', 'admin']);
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  try {
    const body = (await request.json()) as {
      provider?: unknown;
      apiKey?: unknown;
    };

    if (!isValidProvider(body.provider)) {
      return NextResponse.json(
        { error: 'Provider harus gemini, openai, atau anthropic.' },
        { status: 400 }
      );
    }

    const rawKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : '';
    if (rawKey.length < 12 || rawKey.length > 256) {
      return NextResponse.json(
        { error: 'Panjang API key tidak valid (minimal 12 karakter).' },
        { status: 400 }
      );
    }

    const workspaceId = access.ctx.workspace.id;
    const aadContext = `${workspaceId}:${body.provider}`;
    const encrypted = encryptSecret(rawKey, aadContext);
    const keyHint = maskApiKey(rawKey);

    const saved = await prisma.userProviderKey.upsert({
      where: {
        workspaceId_provider: {
          workspaceId,
          provider: body.provider,
        },
      },
      create: {
        workspaceId,
        provider: body.provider,
        ciphertextB64: encrypted.ciphertextB64,
        ivB64: encrypted.ivB64,
        authTagB64: encrypted.authTagB64,
        keyHint,
        keyVersion: encrypted.keyVersion,
        lastTestStatus: 'untested',
        createdById: access.ctx.user.id,
      },
      update: {
        ciphertextB64: encrypted.ciphertextB64,
        ivB64: encrypted.ivB64,
        authTagB64: encrypted.authTagB64,
        keyHint,
        keyVersion: encrypted.keyVersion,
        lastTestStatus: 'untested',
        lastTestedAt: null,
      },
      select: {
        provider: true,
        keyHint: true,
        keyVersion: true,
        lastTestStatus: true,
        lastTestedAt: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({ providerKey: saved }, { status: 200 });
  } catch (err) {
    console.error('[provider-keys POST] failed:', err instanceof Error ? err.message : 'unknown');
    return NextResponse.json(
      { error: 'Gagal mengenkripsi dan menyimpan kunci API.' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const access = await requireWorkspaceAccess(['owner', 'admin']);
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  try {
    const body = (await request.json()) as { provider?: unknown };
    if (!isValidProvider(body.provider)) {
      return NextResponse.json(
        { error: 'Provider tidak valid.' },
        { status: 400 }
      );
    }

    await prisma.userProviderKey.deleteMany({
      where: {
        workspaceId: access.ctx.workspace.id,
        provider: body.provider,
      },
    });

    return NextResponse.json({ ok: true, provider: body.provider });
  } catch (err) {
    console.error('[provider-keys DELETE] failed:', err instanceof Error ? err.message : 'unknown');
    return NextResponse.json(
      { error: 'Gagal menghapus kunci API.' },
      { status: 500 }
    );
  }
}
