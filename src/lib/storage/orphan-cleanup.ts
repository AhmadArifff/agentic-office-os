import fs from 'node:fs/promises';
import path from 'node:path';
import { prisma } from '@/lib/prisma';
import {
  PRIVATE_ARTIFACTS_BUCKET,
  deletePrivateWorkspaceArtifactFile,
  sanitizePathSegment,
} from '@/lib/storage/local-artifacts';

export interface CleanupWorkerReport {
  workspaceId: string;
  dryRun: boolean;
  scannedFiles: number;
  retainedActiveFiles: number;
  softDeletedReclaimed: number;
  danglingReclaimed: number;
  reclaimedBytes: number;
  reclaimedPaths: string[];
  executedAt: string;
  queueMode: 'local_immediate_reclaim';
  supabaseCutoverTarget: 'pgmq + storage.remove() Edge Function';
}

const STORAGE_ROOT = path.resolve(
  process.cwd(),
  'storage',
  PRIVATE_ARTIFACTS_BUCKET
);

async function collectFilesRecursive(
  dir: string,
  baseRoot: string,
  out: Array<{ relStoragePath: string; sizeBytes: number; mtimeMs: number }>
): Promise<void> {
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code === 'ENOENT') return;
    throw err;
  }

  for (const entry of entries) {
    const abs = path.resolve(dir, entry.name);
    const relFromRoot = path.relative(STORAGE_ROOT, abs).replace(/\\/g, '/');
    const relFromWs = path.relative(baseRoot, abs);
    if (relFromWs.startsWith('..') || path.isAbsolute(relFromWs)) continue;

    if (entry.isDirectory()) {
      await collectFilesRecursive(abs, baseRoot, out);
    } else if (entry.isFile()) {
      const stat = await fs.stat(abs);
      out.push({
        relStoragePath: relFromRoot,
        sizeBytes: stat.size,
        mtimeMs: stat.mtimeMs,
      });
    }
  }
}

/**
 * Audits and reclaims orphaned files inside a single tenant workspace's isolated local storage
 * without affecting active artifacts, other tenants, or DB referential integrity.
 */
export async function runWorkspaceOrphanCleanup(params: {
  workspaceId: string;
  dryRun?: boolean;
  danglingGraceMs?: number;
}): Promise<CleanupWorkerReport> {
  const dryRun = Boolean(params.dryRun);
  const graceMs = params.danglingGraceMs ?? 5 * 60 * 1000;
  const nowMs = Date.now();

  const safeWs = sanitizePathSegment(params.workspaceId, 'ws');
  const workspaceDir = path.resolve(STORAGE_ROOT, safeWs);

  const [activeArtifacts, softDeletedArtifacts] = await Promise.all([
    prisma.workspaceArtifact.findMany({
      where: {
        workspaceId: params.workspaceId,
        bucketId: PRIVATE_ARTIFACTS_BUCKET,
        deletedAt: null,
      },
      select: { storagePath: true },
    }),
    prisma.workspaceArtifact.findMany({
      where: {
        workspaceId: params.workspaceId,
        bucketId: PRIVATE_ARTIFACTS_BUCKET,
        deletedAt: { not: null },
      },
      select: { id: true, storagePath: true },
    }),
  ]);

  const activeSet = new Set(activeArtifacts.map((a) => a.storagePath));
  const softDeletedSet = new Set(softDeletedArtifacts.map((a) => a.storagePath));

  const diskFiles: Array<{ relStoragePath: string; sizeBytes: number; mtimeMs: number }> =
    [];
  await collectFilesRecursive(workspaceDir, workspaceDir, diskFiles);

  let softDeletedReclaimed = 0;
  let danglingReclaimed = 0;
  let reclaimedBytes = 0;
  const reclaimedPaths: string[] = [];

  for (const file of diskFiles) {
    if (activeSet.has(file.relStoragePath)) {
      continue;
    }

    const isSoftDeleted = softDeletedSet.has(file.relStoragePath);
    const isStaleDangling = nowMs - file.mtimeMs >= graceMs;

    if (!isSoftDeleted && !isStaleDangling) {
      continue;
    }

    if (!dryRun) {
      await deletePrivateWorkspaceArtifactFile(
        params.workspaceId,
        file.relStoragePath
      );
    }

    if (isSoftDeleted) {
      softDeletedReclaimed++;
    } else {
      danglingReclaimed++;
    }
    reclaimedBytes += file.sizeBytes;
    reclaimedPaths.push(file.relStoragePath);
  }

  return {
    workspaceId: params.workspaceId,
    dryRun,
    scannedFiles: diskFiles.length,
    retainedActiveFiles: diskFiles.length - reclaimedPaths.length,
    softDeletedReclaimed,
    danglingReclaimed,
    reclaimedBytes,
    reclaimedPaths,
    executedAt: new Date(nowMs).toISOString(),
    queueMode: 'local_immediate_reclaim',
    supabaseCutoverTarget: 'pgmq + storage.remove() Edge Function',
  };
}
