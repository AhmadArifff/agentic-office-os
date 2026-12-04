import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentAuthContext } from '@/lib/auth/session';
import { ensureUserDefaultWorkspace } from '@/lib/workspace/bootstrap';

export async function GET() {
  try {
    const auth = await getCurrentAuthContext();
    if (!auth) {
      return NextResponse.json({
        authenticated: false,
        mode: 'local_demo',
        dbEngine: 'prisma_sqlite',
      });
    }

    const workspace = auth.workspace
      ? {
          ...auth.workspace,
          memberRole: auth.memberRole ?? 'owner',
        }
      : await ensureUserDefaultWorkspace(auth.user.id, auth.user.displayName);

    const [rosterCount, activeOnFloorCount, providerKeys] = await Promise.all([
      prisma.agentRosterConfig.count({ where: { workspaceId: workspace.id } }),
      prisma.agentRosterConfig.count({
        where: { workspaceId: workspace.id, isActiveOnFloor: true },
      }),
      prisma.userProviderKey.findMany({
        where: { workspaceId: workspace.id },
        orderBy: { provider: 'asc' },
        select: {
          provider: true,
          keyHint: true,
          keyVersion: true,
          lastTestStatus: true,
          lastTestedAt: true,
          updatedAt: true,
        },
      }),
    ]);

    return NextResponse.json({
      authenticated: true,
      mode: 'local_prisma',
      dbEngine: 'prisma_sqlite',
      user: auth.user,
      workspace: {
        id: workspace.id,
        name: workspace.name,
        slug: workspace.slug,
        activeSkinPack: workspace.activeSkinPack,
        memberRole: auth.memberRole ?? 'owner',
      },
      rosterStats: {
        totalRoles: rosterCount,
        activeOnFloor: activeOnFloorCount,
      },
      providerKeys,
    });
  } catch (err) {
    console.error('[auth/me] failed:', err instanceof Error ? err.message : 'unknown');
    return NextResponse.json(
      { authenticated: false, mode: 'local_demo', dbEngine: 'prisma_sqlite' },
      { status: 200 }
    );
  }
}
