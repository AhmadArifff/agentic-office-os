import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireWorkspaceAccess } from '@/lib/auth/session';
import { decryptSecret } from '@/lib/crypto/byok-vault';
import { isValidProvider, testProviderApiKey } from '@/lib/byok/provider-tester';

export async function POST(request: Request) {
  const access = await requireWorkspaceAccess(['owner', 'admin']);
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  try {
    const body = (await request.json()) as { provider?: unknown };
    if (!isValidProvider(body.provider)) {
      return NextResponse.json(
        { error: 'Provider harus gemini, openai, atau anthropic.' },
        { status: 400 }
      );
    }

    const workspaceId = access.ctx.workspace.id;
    const record = await prisma.userProviderKey.findUnique({
      where: {
        workspaceId_provider: {
          workspaceId,
          provider: body.provider,
        },
      },
    });

    if (!record) {
      return NextResponse.json(
        { error: `Kunci ${body.provider.toUpperCase()} belum tersimpan di brankas.` },
        { status: 404 }
      );
    }

    const aadContext = `${workspaceId}:${body.provider}`;
    const plaintextKey = decryptSecret(record, aadContext);
    const result = await testProviderApiKey(body.provider, plaintextKey);
    const testedAt = new Date();

    await prisma.userProviderKey.update({
      where: { id: record.id },
      data: {
        lastTestStatus: result.status,
        lastTestedAt: testedAt,
      },
    });

    return NextResponse.json({
      ok: result.ok,
      provider: body.provider,
      status: result.status,
      message: result.message,
      testedAt: testedAt.toISOString(),
    });
  } catch (err) {
    console.error('[provider-keys/test] failed:', err instanceof Error ? err.message : 'unknown');
    return NextResponse.json(
      { error: 'Gagal mendekripsi atau menguji koneksi kunci API.' },
      { status: 500 }
    );
  }
}
