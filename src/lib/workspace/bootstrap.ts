import { FULL_24_ROSTER, HERO_AGENTS } from '@/data/roster';
import { prisma, ensureSqlitePragmas } from '@/lib/prisma';

const HERO_VRM_BY_ROLE: Record<string, string> = HERO_AGENTS.reduce(
  (acc, hero) => {
    acc[hero.roleId] = hero.defaultVrmUrl;
    return acc;
  },
  {} as Record<string, string>
);

export interface BootstrappedWorkspaceSummary {
  id: string;
  name: string;
  slug: string;
  activeSkinPack: string;
  memberRole: string;
  rosterCount: number;
  activeOnFloorCount: number;
}

/**
 * Idempotently provisions a user's default Workspace, Owner membership,
 * OfficeLayout, and all 24 AgentRosterConfig records in one ACID transaction.
 */
export async function ensureUserDefaultWorkspace(
  userId: string,
  displayName: string
): Promise<BootstrappedWorkspaceSummary> {
  await ensureSqlitePragmas();

  const existing = await prisma.workspaceMember.findFirst({
    where: { userId },
    orderBy: { createdAt: 'asc' },
    include: {
      workspace: {
        include: {
          _count: { select: { rosterConfigs: true } },
        },
      },
    },
  });

  if (existing) {
    const activeCount = await prisma.agentRosterConfig.count({
      where: { workspaceId: existing.workspaceId, isActiveOnFloor: true },
    });
    return {
      id: existing.workspace.id,
      name: existing.workspace.name,
      slug: existing.workspace.slug,
      activeSkinPack: existing.workspace.activeSkinPack,
      memberRole: existing.memberRole,
      rosterCount: existing.workspace._count.rosterConfigs,
      activeOnFloorCount: activeCount,
    };
  }

  const cleanLabel = displayName.trim().slice(0, 48) || 'Founder';
  const slug = `studio-${userId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 12).toLowerCase()}`;

  const created = await prisma.$transaction(async (tx) => {
    const workspace = await tx.workspace.create({
      data: {
        name: `${cleanLabel} Studio`,
        slug,
        ownerId: userId,
        activeSkinPack: 'vrm_stylized',
      },
    });

    await tx.workspaceMember.create({
      data: {
        workspaceId: workspace.id,
        userId,
        memberRole: 'owner',
      },
    });

    await tx.officeLayout.create({
      data: {
        workspaceId: workspace.id,
        lightingPreset: 'studio_day',
        propsJson: '[]',
        version: 1,
      },
    });

    await tx.agentRosterConfig.createMany({
      data: FULL_24_ROSTER.map((role) => ({
        workspaceId: workspace.id,
        roleId: role.roleId,
        tier: role.tier,
        displayName: role.defaultName,
        skinPack: 'vrm_stylized',
        avatarBucketId: 'public-avatar-packs',
        avatarStoragePath:
          HERO_VRM_BY_ROLE[role.roleId] ?? '/avatars/aria.vrm',
        equippedSkillsJson: JSON.stringify(role.skills),
        isActiveOnFloor: role.activeInPhase1,
      })),
    });

    return workspace;
  });

  return {
    id: created.id,
    name: created.name,
    slug: created.slug,
    activeSkinPack: created.activeSkinPack,
    memberRole: 'owner',
    rosterCount: FULL_24_ROSTER.length,
    activeOnFloorCount: FULL_24_ROSTER.filter((r) => r.activeInPhase1).length,
  };
}
