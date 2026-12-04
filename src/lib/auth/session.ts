import { cookies } from 'next/headers';
import { prisma, ensureSqlitePragmas } from '@/lib/prisma';
import {
  generateSessionToken,
  hashSessionToken,
} from '@/lib/crypto/byok-vault';

export const SESSION_COOKIE_NAME = 'ao_session';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface AuthenticatedContext {
  sessionId: string;
  user: {
    id: string;
    email: string;
    displayName: string;
  };
  workspace: {
    id: string;
    name: string;
    slug: string;
    activeSkinPack: string;
  } | null;
  memberRole: string | null;
}

export async function createSessionForUser(userId: string): Promise<void> {
  await ensureSqlitePragmas();
  const rawToken = generateSessionToken();
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await prisma.authSession.create({
    data: {
      userId,
      tokenHash,
      expiresAt,
    },
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: expiresAt,
  });
}

export async function revokeCurrentSession(): Promise<void> {
  await ensureSqlitePragmas();
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (rawToken) {
    const tokenHash = hashSessionToken(rawToken);
    await prisma.authSession.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  cookieStore.delete(SESSION_COOKIE_NAME);
}

/**
 * Verifies the HttpOnly session cookie against active AuthSession rows in Prisma.
 * Designed as an adapter boundary swappable to Supabase Auth getClaims/getUser at deploy.
 */
export async function getCurrentAuthContext(): Promise<AuthenticatedContext | null> {
  await ensureSqlitePragmas();
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  const tokenHash = hashSessionToken(rawToken);
  const session = await prisma.authSession.findUnique({
    where: { tokenHash },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          displayName: true,
          memberships: {
            orderBy: { createdAt: 'asc' },
            take: 1,
            include: {
              workspace: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                  activeSkinPack: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!session || session.revokedAt || session.expiresAt <= new Date()) {
    return null;
  }

  const primaryMembership = session.user.memberships[0] ?? null;

  return {
    sessionId: session.id,
    user: {
      id: session.user.id,
      email: session.user.email,
      displayName: session.user.displayName,
    },
    workspace: primaryMembership?.workspace ?? null,
    memberRole: primaryMembership?.memberRole ?? null,
  };
}

export async function requireWorkspaceAccess(
  allowedRoles: readonly string[] = ['owner', 'admin', 'member']
): Promise<
  | {
      ok: true;
      ctx: AuthenticatedContext & {
        workspace: NonNullable<AuthenticatedContext['workspace']>;
        memberRole: string;
      };
    }
  | { ok: false; status: 401 | 403; error: string }
> {
  const ctx = await getCurrentAuthContext();
  if (!ctx) {
    return { ok: false, status: 401, error: 'Silakan masuk ke akun Anda terlebih dahulu.' };
  }
  if (!ctx.workspace || !ctx.memberRole) {
    return { ok: false, status: 403, error: 'Workspace aktif tidak ditemukan untuk akun ini.' };
  }
  if (!allowedRoles.includes(ctx.memberRole)) {
    return { ok: false, status: 403, error: 'Akses ditolak untuk peran workspace Anda.' };
  }

  return {
    ok: true,
    ctx: {
      ...ctx,
      workspace: ctx.workspace,
      memberRole: ctx.memberRole,
    },
  };
}
