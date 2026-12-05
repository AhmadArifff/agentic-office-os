import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

export const PRIVATE_ARTIFACTS_BUCKET = 'private-workspace-artifacts';

const STORAGE_ROOT = path.resolve(
  process.cwd(),
  'storage',
  PRIVATE_ARTIFACTS_BUCKET
);

export function sanitizePathSegment(input: string, fallback: string): string {
  const cleaned = input.replace(/[^a-zA-Z0-9._-]/g, '-').replace(/^\.+/, '');
  return cleaned.slice(0, 80) || fallback;
}

function assertInsideRoot(rootDir: string, candidatePath: string): void {
  const rel = path.relative(rootDir, candidatePath);
  if (rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error('Jalur berkas artefak di luar batas isolasi workspace.');
  }
}

export interface SavedArtifactMeta {
  bucketId: typeof PRIVATE_ARTIFACTS_BUCKET;
  storagePath: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: bigint;
  sha256: string;
}

/**
 * Persists an agent deliverable into isolated local workspace storage with canonical
 * `<workspaceId>/<runId>/<filename>` paths matching Supabase Private Bucket layout.
 */
export async function savePrivateWorkspaceArtifact(params: {
  workspaceId: string;
  runId: string;
  filename: string;
  content: string;
  mimeType?: string;
}): Promise<SavedArtifactMeta> {
  const safeWs = sanitizePathSegment(params.workspaceId, 'ws');
  const safeRun = sanitizePathSegment(params.runId, 'run');
  const rawName = sanitizePathSegment(params.filename, 'deliverable.md');
  const safeFilename = rawName.endsWith('.md') ? rawName : `${rawName}.md`;

  const workspaceDir = path.resolve(STORAGE_ROOT, safeWs);
  const targetDir = path.resolve(workspaceDir, safeRun);
  const targetFile = path.resolve(targetDir, safeFilename);

  assertInsideRoot(STORAGE_ROOT, workspaceDir);
  assertInsideRoot(workspaceDir, targetFile);

  const buffer = Buffer.from(params.content, 'utf8');
  const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');

  await fs.mkdir(targetDir, { recursive: true });
  await fs.writeFile(targetFile, buffer);

  return {
    bucketId: PRIVATE_ARTIFACTS_BUCKET,
    storagePath: `${safeWs}/${safeRun}/${safeFilename}`,
    originalFilename: safeFilename,
    mimeType: params.mimeType ?? 'text/markdown',
    sizeBytes: BigInt(buffer.byteLength),
    sha256,
  };
}

/**
 * Reads an isolated workspace artifact after verifying tenant prefix and path containment.
 */
export async function readPrivateWorkspaceArtifact(
  workspaceId: string,
  storagePath: string
): Promise<Buffer> {
  const safeWs = sanitizePathSegment(workspaceId, 'ws');
  if (!storagePath.startsWith(`${safeWs}/`)) {
    throw new Error('Akses artefak lintas workspace ditolak.');
  }

  const workspaceDir = path.resolve(STORAGE_ROOT, safeWs);
  const resolved = path.resolve(STORAGE_ROOT, storagePath);
  assertInsideRoot(STORAGE_ROOT, workspaceDir);
  assertInsideRoot(workspaceDir, resolved);

  return fs.readFile(resolved);
}

/**
 * Validates and persists a custom .vrm / .glb avatar binary into isolated workspace storage.
 * Checks GLTF-Binary magic bytes ("glTF") to reject spoofed non-3D files.
 */
export async function savePrivateWorkspaceAvatarBinary(params: {
  workspaceId: string;
  roleId: string;
  ext: 'vrm' | 'glb';
  buffer: Buffer;
}): Promise<SavedArtifactMeta> {
  if (params.buffer.byteLength < 12 || params.buffer.byteLength > 31457280) {
    throw new Error('Ukuran berkas avatar harus antara 12 byte hingga 30 MiB.');
  }

  // GLB / VRM binary header always starts with ASCII "glTF" (0x46546C67 little-endian)
  const magic = params.buffer.subarray(0, 4).toString('ascii');
  if (magic !== 'glTF') {
    throw new Error('Berkas bukan format biner VRM / GLB yang valid.');
  }

  const safeWs = sanitizePathSegment(params.workspaceId, 'ws');
  const safeRole = sanitizePathSegment(params.roleId, 'agent');
  const safeFilename = `${safeRole}-${Date.now()}.${params.ext}`;

  const workspaceDir = path.resolve(STORAGE_ROOT, safeWs);
  const targetDir = path.resolve(workspaceDir, 'avatars');
  const targetFile = path.resolve(targetDir, safeFilename);

  assertInsideRoot(STORAGE_ROOT, workspaceDir);
  assertInsideRoot(workspaceDir, targetFile);

  const sha256 = crypto.createHash('sha256').update(params.buffer).digest('hex');

  await fs.mkdir(targetDir, { recursive: true });
  await fs.writeFile(targetFile, params.buffer);

  return {
    bucketId: PRIVATE_ARTIFACTS_BUCKET,
    storagePath: `${safeWs}/avatars/${safeFilename}`,
    originalFilename: safeFilename,
    mimeType: 'model/gltf-binary',
    sizeBytes: BigInt(params.buffer.byteLength),
    sha256,
  };
}

/**
 * Safely deletes an orphaned local workspace artifact file without touching files outside tenant root.
 */
export async function deletePrivateWorkspaceArtifactFile(
  workspaceId: string,
  storagePath: string
): Promise<void> {
  const safeWs = sanitizePathSegment(workspaceId, 'ws');
  if (!storagePath.startsWith(`${safeWs}/`)) return;

  const workspaceDir = path.resolve(STORAGE_ROOT, safeWs);
  const resolved = path.resolve(STORAGE_ROOT, storagePath);
  assertInsideRoot(STORAGE_ROOT, workspaceDir);
  assertInsideRoot(workspaceDir, resolved);

  try {
    await fs.unlink(resolved);
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code !== 'ENOENT') {
      throw err;
    }
  }
}

export type ForgeArtifactMime =
  | 'image/png'
  | 'image/svg+xml'
  | 'application/json'
  | 'text/markdown';

/**
 * Validates and persists a generated Asset Forge file (PixelFX PNG, SVG mark/diagram, JSON, or A-Pose MD)
 * inside `<workspaceId>/forge/<filename>` with strict PNG signature and active SVG XSS blocking.
 */
export async function savePrivateWorkspaceForgeArtifact(params: {
  workspaceId: string;
  filename: string;
  mimeType: ForgeArtifactMime;
  buffer: Buffer;
}): Promise<SavedArtifactMeta> {
  if (params.buffer.byteLength < 12 || params.buffer.byteLength > 10 * 1024 * 1024) {
    throw new Error('Ukuran berkas Forge harus antara 12 byte hingga 10 MiB.');
  }

  if (params.mimeType === 'image/png') {
    const sig = params.buffer.subarray(0, 8);
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    if (!sig.equals(pngMagic)) {
      throw new Error('Berkas bukan format PNG yang valid.');
    }
  }

  if (params.mimeType === 'image/svg+xml') {
    const text = params.buffer.toString('utf8');
    if (
      !/<svg[\s>]/i.test(text) ||
      /<(script|foreignObject|iframe|object|embed)[\s>]/i.test(text) ||
      /\son[a-z]+\s*=/i.test(text) ||
      /javascript:/i.test(text)
    ) {
      throw new Error('SVG ditolak karena struktur tidak valid atau mengandung elemen aktif.');
    }
  }

  const safeWs = sanitizePathSegment(params.workspaceId, 'ws');
  const rawName = sanitizePathSegment(params.filename, 'forge-asset.dat');
  const safeFilename = `${Date.now()}-${rawName}`;

  const workspaceDir = path.resolve(STORAGE_ROOT, safeWs);
  const targetDir = path.resolve(workspaceDir, 'forge');
  const targetFile = path.resolve(targetDir, safeFilename);

  assertInsideRoot(STORAGE_ROOT, workspaceDir);
  assertInsideRoot(workspaceDir, targetFile);

  const sha256 = crypto.createHash('sha256').update(params.buffer).digest('hex');

  await fs.mkdir(targetDir, { recursive: true });
  await fs.writeFile(targetFile, params.buffer);

  return {
    bucketId: PRIVATE_ARTIFACTS_BUCKET,
    storagePath: `${safeWs}/forge/${safeFilename}`,
    originalFilename: safeFilename,
    mimeType: params.mimeType,
    sizeBytes: BigInt(params.buffer.byteLength),
    sha256,
  };
}
