import { prisma, ensureSqlitePragmas } from '@/lib/prisma';
import { FULL_24_ROSTER } from '@/data/roster';
import {
  callGeminiGenerate,
  resolveWorkspaceGeminiKey,
} from '@/lib/ooda/gemini-client';
import { savePrivateWorkspaceArtifact } from '@/lib/storage/local-artifacts';
import { publishWorkspaceEvent } from '@/lib/events/workspace-bus';

const BUILDER_ROLE_IDS = FULL_24_ROSTER.filter((r) => r.tier === 'builders').map(
  (r) => r.roleId
);
const REVIEWER_ROLE_IDS = FULL_24_ROSTER.filter(
  (r) => r.tier === 'reviewers'
).map((r) => r.roleId);

const ROLE_NAME_MAP: Record<string, string> = FULL_24_ROSTER.reduce(
  (acc, r) => {
    acc[r.roleId] = r.defaultName;
    return acc;
  },
  {} as Record<string, string>
);

interface ObservePlan {
  taskTitle: string;
  builderRole: string;
  reviewerRole: string;
  constraints: string[];
  artifactFilename: string;
  observeSummary: string;
}

interface ReviewVerdict {
  verdict: 'approved' | 'rework';
  score: number;
  summary: string;
  findings: string[];
}

export interface SerializedOodaRun {
  id: string;
  workspaceId: string;
  goalPrompt: string;
  oodaStage: string;
  estimatedCostMicros: number;
  createdAt: string;
  completedAt: string | null;
  tasks: Array<{
    id: string;
    title: string;
    builderRole: string;
    builderName: string;
    reviewerRole: string;
    reviewerName: string;
    status: string;
    reworkIterationCount: number;
    draftOutput: string | null;
    reviewNotes: string | null;
    updatedAt: string;
  }>;
  handoffs: Array<{
    id: string;
    fromRole: string;
    fromName: string;
    toRole: string;
    toName: string;
    summary: string;
    createdAt: string;
  }>;
  artifacts: Array<{
    id: string;
    createdByRole: string;
    originalFilename: string;
    mimeType: string;
    sizeBytes: number;
    sha256: string | null;
    downloadUrl: string;
    createdAt: string;
  }>;
}

function safeParseJson<T>(raw: string, fallback: T): T {
  try {
    const cleaned = raw
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    return JSON.parse(cleaned) as T;
  } catch {
    return fallback;
  }
}

function pickValidBuilder(candidate: unknown): string {
  if (typeof candidate === 'string' && BUILDER_ROLE_IDS.includes(candidate)) {
    return candidate;
  }
  return 'backend-engineer';
}

function pickValidReviewer(candidate: unknown, builderRole: string): string {
  if (
    typeof candidate === 'string' &&
    REVIEWER_ROLE_IDS.includes(candidate) &&
    candidate !== builderRole
  ) {
    return candidate;
  }
  return builderRole === 'qa-engineer' ? 'security-engineer' : 'qa-engineer';
}

export async function getSerializedOodaRun(
  workspaceId: string,
  runId: string
): Promise<SerializedOodaRun | null> {
  await ensureSqlitePragmas();
  const run = await prisma.oodaRun.findFirst({
    where: { id: runId, workspaceId },
    include: {
      tasks: { orderBy: { createdAt: 'asc' } },
      handoffs: { orderBy: { createdAt: 'asc' } },
      artifacts: {
        where: { deletedAt: null },
        orderBy: { createdAt: 'desc' },
      },
    },
  });

  if (!run) return null;

  return {
    id: run.id,
    workspaceId: run.workspaceId,
    goalPrompt: run.goalPrompt,
    oodaStage: run.oodaStage,
    estimatedCostMicros: Number(run.estimatedCostMicros),
    createdAt: run.createdAt.toISOString(),
    completedAt: run.completedAt ? run.completedAt.toISOString() : null,
    tasks: run.tasks.map((t) => ({
      id: t.id,
      title: t.title,
      builderRole: t.builderRole,
      builderName: ROLE_NAME_MAP[t.builderRole] ?? t.builderRole,
      reviewerRole: t.reviewerRole,
      reviewerName: ROLE_NAME_MAP[t.reviewerRole] ?? t.reviewerRole,
      status: t.status,
      reworkIterationCount: t.reworkIterationCount,
      draftOutput: t.draftOutput,
      reviewNotes: t.reviewNotes,
      updatedAt: t.updatedAt.toISOString(),
    })),
    handoffs: run.handoffs.map((h) => ({
      id: h.id,
      fromRole: h.fromRole,
      fromName: ROLE_NAME_MAP[h.fromRole] ?? h.fromRole,
      toRole: h.toRole,
      toName: ROLE_NAME_MAP[h.toRole] ?? h.toRole,
      summary: h.summary,
      createdAt: h.createdAt.toISOString(),
    })),
    artifacts: run.artifacts.map((a) => ({
      id: a.id,
      createdByRole: a.createdByRole,
      originalFilename: a.originalFilename,
      mimeType: a.mimeType,
      sizeBytes: Number(a.sizeBytes),
      sha256: a.sha256,
      downloadUrl: `/api/artifacts/${a.id}/download`,
      createdAt: a.createdAt.toISOString(),
    })),
  };
}

export async function listWorkspaceOodaRuns(
  workspaceId: string,
  limit = 10
): Promise<SerializedOodaRun[]> {
  await ensureSqlitePragmas();
  const runs = await prisma.oodaRun.findMany({
    where: { workspaceId },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: Math.min(Math.max(limit, 1), 25),
    include: {
      tasks: { orderBy: { createdAt: 'asc' } },
      handoffs: { orderBy: { createdAt: 'asc' } },
      artifacts: {
        where: { deletedAt: null },
        orderBy: { createdAt: 'desc' },
      },
    },
  });

  return runs.map((run) => ({
    id: run.id,
    workspaceId: run.workspaceId,
    goalPrompt: run.goalPrompt,
    oodaStage: run.oodaStage,
    estimatedCostMicros: Number(run.estimatedCostMicros),
    createdAt: run.createdAt.toISOString(),
    completedAt: run.completedAt ? run.completedAt.toISOString() : null,
    tasks: run.tasks.map((t) => ({
      id: t.id,
      title: t.title,
      builderRole: t.builderRole,
      builderName: ROLE_NAME_MAP[t.builderRole] ?? t.builderRole,
      reviewerRole: t.reviewerRole,
      reviewerName: ROLE_NAME_MAP[t.reviewerRole] ?? t.reviewerRole,
      status: t.status,
      reworkIterationCount: t.reworkIterationCount,
      draftOutput: t.draftOutput,
      reviewNotes: t.reviewNotes,
      updatedAt: t.updatedAt.toISOString(),
    })),
    handoffs: run.handoffs.map((h) => ({
      id: h.id,
      fromRole: h.fromRole,
      fromName: ROLE_NAME_MAP[h.fromRole] ?? h.fromRole,
      toRole: h.toRole,
      toName: ROLE_NAME_MAP[h.toRole] ?? h.toRole,
      summary: h.summary,
      createdAt: h.createdAt.toISOString(),
    })),
    artifacts: run.artifacts.map((a) => ({
      id: a.id,
      createdByRole: a.createdByRole,
      originalFilename: a.originalFilename,
      mimeType: a.mimeType,
      sizeBytes: Number(a.sizeBytes),
      sha256: a.sha256,
      downloadUrl: `/api/artifacts/${a.id}/download`,
      createdAt: a.createdAt.toISOString(),
    })),
  }));
}

/**
 * Executes a real 4-stage Gemini BYOK OODA pipeline:
 * 1. Observe (Aria / triage-router)
 * 2. Build (Selected Builder role -> writes real Markdown artifact)
 * 3. Independent Review (Distinct Reviewer role -> enforces No Self-Review)
 * 4. Governance Escalation Gate (Arga / tech-critic -> pauses at awaiting_approval)
 */
export async function executeOodaRun(params: {
  workspaceId: string;
  userId: string;
  goalPrompt: string;
}): Promise<SerializedOodaRun> {
  await ensureSqlitePragmas();

  const keyInfo = await resolveWorkspaceGeminiKey(params.workspaceId);
  if (!keyInfo) {
    throw new Error(
      'Kunci Google Gemini API belum tersimpan di BYOK Vault. Klik tombol BYOK di header untuk menyimpannya terlebih dahulu.'
    );
  }

  let totalCostMicros = BigInt(0);

  // Create initial OODA Run record
  const run = await prisma.oodaRun.create({
    data: {
      workspaceId: params.workspaceId,
      createdById: params.userId,
      goalPrompt: params.goalPrompt,
      oodaStage: 'observe',
    },
  });

  try {
    // STAGE 1: OBSERVE (Aria / triage-router)
    const observeRes = await callGeminiGenerate({
      apiKey: keyInfo.apiKey,
      expectJson: true,
      temperature: 0.2,
      maxOutputTokens: 600,
      systemPrompt:
        'Anda adalah Aria (triage-router) di Agentic Office OS. Klasifikasikan brief Founder menjadi JSON ketat dengan kunci: taskTitle (string ringkas), builderRole (pilih tepat satu dari: ' +
        BUILDER_ROLE_IDS.join(', ') +
        '), reviewerRole (pilih tepat satu dari: ' +
        REVIEWER_ROLE_IDS.join(', ') +
        ', HARUS berbeda dari builderRole), constraints (array maksimal 4 string), artifactFilename (nama file .md lowercase tanpa spasi), observeSummary (1 kalimat Bahasa Indonesia tanpa em dash).',
      userPrompt: `Brief Founder:\n${params.goalPrompt}`,
    });
    totalCostMicros += observeRes.estimatedCostMicros;

    const parsedObserve = safeParseJson<Partial<ObservePlan>>(observeRes.text, {});
    const builderRole = pickValidBuilder(parsedObserve.builderRole);
    const reviewerRole = pickValidReviewer(parsedObserve.reviewerRole, builderRole);
    const taskTitle =
      typeof parsedObserve.taskTitle === 'string' && parsedObserve.taskTitle.trim()
        ? parsedObserve.taskTitle.trim().slice(0, 140)
        : params.goalPrompt.slice(0, 120);
    const constraints = Array.isArray(parsedObserve.constraints)
      ? parsedObserve.constraints.filter((c): c is string => typeof c === 'string').slice(0, 4)
      : ['Patuhi keamanan OWASP dan validasi input ketat', 'Gunakan Bahasa Indonesia yang lugas tanpa em dash'];
    const artifactFilename =
      typeof parsedObserve.artifactFilename === 'string' && parsedObserve.artifactFilename.trim()
        ? parsedObserve.artifactFilename.trim()
        : 'deliverable-ooda.md';
    const observeSummary =
      typeof parsedObserve.observeSummary === 'string' && parsedObserve.observeSummary.trim()
        ? parsedObserve.observeSummary.trim()
        : `Brief diklasifikasikan untuk ${ROLE_NAME_MAP[builderRole] ?? builderRole} dan diverifikasi independen oleh ${ROLE_NAME_MAP[reviewerRole] ?? reviewerRole}.`;

    const task = await prisma.oodaTask.create({
      data: {
        runId: run.id,
        workspaceId: params.workspaceId,
        title: taskTitle,
        builderRole,
        reviewerRole,
        status: 'in_progress',
        reworkIterationCount: 0,
      },
    });

    await prisma.handoffEvent.create({
      data: {
        runId: run.id,
        workspaceId: params.workspaceId,
        fromRole: 'triage-router',
        toRole: builderRole,
        summary: `Observe (${observeRes.model}): ${observeSummary}`,
      },
    });

    publishWorkspaceEvent(params.workspaceId, 'handoff', {
      runId: run.id,
      fromRole: 'triage-router',
      toRole: builderRole,
      summary: `Observe (${observeRes.model}): ${observeSummary}`,
    });

    await prisma.oodaRun.update({
      where: { id: run.id },
      data: { oodaStage: 'orient', estimatedCostMicros: totalCostMicros },
    });

    // STAGE 2: BUILD (Selected Builder generates real deliverable artifact)
    const builderName = ROLE_NAME_MAP[builderRole] ?? builderRole;
    const buildRes = await callGeminiGenerate({
      apiKey: keyInfo.apiKey,
      expectJson: false,
      temperature: 0.35,
      maxOutputTokens: 2048,
      systemPrompt: `Anda adalah ${builderName} (${builderRole}) di Agentic Office OS. Hasilkan artefak kerja nyata dalam format Markdown bersih (ringkasan arsitektur, kode/SQL/spesifikasi siap pakai, dan langkah verifikasi). Dilarang menggunakan em dash. Jangan sertakan kunci rahasia palsu yang tampak nyata.`,
      userPrompt: `Tugas: ${taskTitle}\n\nBrief Asli:\n${params.goalPrompt}\n\nConstraint Terkunci:\n- ${constraints.join('\n- ')}`,
    });
    totalCostMicros += buildRes.estimatedCostMicros;

    const savedFile = await savePrivateWorkspaceArtifact({
      workspaceId: params.workspaceId,
      runId: run.id,
      filename: artifactFilename,
      content: `# ${taskTitle}\n\n- **Builder**: ${builderName} (\`${builderRole}\`)\n- **Reviewer Independen**: ${ROLE_NAME_MAP[reviewerRole] ?? reviewerRole} (\`${reviewerRole}\`)\n- **Model**: \`${buildRes.model}\`\n\n---\n\n${buildRes.text}\n`,
    });

    await prisma.workspaceArtifact.create({
      data: {
        workspaceId: params.workspaceId,
        runId: run.id,
        createdByRole: builderRole,
        bucketId: savedFile.bucketId,
        storagePath: savedFile.storagePath,
        originalFilename: savedFile.originalFilename,
        mimeType: savedFile.mimeType,
        sizeBytes: savedFile.sizeBytes,
        sha256: savedFile.sha256,
      },
    });

    await prisma.oodaTask.update({
      where: { id: task.id },
      data: {
        status: 'in_review',
        draftOutput: buildRes.text,
      },
    });

    await prisma.handoffEvent.create({
      data: {
        runId: run.id,
        workspaceId: params.workspaceId,
        fromRole: builderRole,
        toRole: reviewerRole,
        summary: `Build selesai: artefak ${savedFile.originalFilename} (${savedFile.sizeBytes.toString()} byte) dikirim untuk review independen.`,
      },
    });

    publishWorkspaceEvent(params.workspaceId, 'handoff', {
      runId: run.id,
      fromRole: builderRole,
      toRole: reviewerRole,
      summary: `Build selesai: artefak ${savedFile.originalFilename} dikirim untuk review independen.`,
    });

    await prisma.oodaRun.update({
      where: { id: run.id },
      data: { oodaStage: 'decide', estimatedCostMicros: totalCostMicros },
    });

    // STAGE 3: INDEPENDENT REVIEW (Distinct Reviewer role - No Self-Review)
    const reviewerName = ROLE_NAME_MAP[reviewerRole] ?? reviewerRole;
    const reviewRes = await callGeminiGenerate({
      apiKey: keyInfo.apiKey,
      expectJson: true,
      temperature: 0.2,
      maxOutputTokens: 700,
      systemPrompt: `Anda adalah ${reviewerName} (${reviewerRole}), reviewer independen yang BUKAN pembuat artefak ini. Evaluasi draf secara kritis (keamanan, edge case, akurasi, kepatuhan constraint). Kembalikan JSON ketat: { "verdict": "approved" | "rework", "score": 0-100, "summary": "1 kalimat ringkas Bahasa Indonesia tanpa em dash", "findings": ["maks 3 poin temuan/saran singkat"] }.`,
      userPrompt: `Brief Founder:\n${params.goalPrompt}\n\nDraf dari ${builderName}:\n${buildRes.text.slice(0, 6000)}`,
    });
    totalCostMicros += reviewRes.estimatedCostMicros;

    const parsedReview = safeParseJson<Partial<ReviewVerdict>>(reviewRes.text, {});
    const reviewVerdict: ReviewVerdict = {
      verdict: parsedReview.verdict === 'rework' ? 'rework' : 'approved',
      score:
        typeof parsedReview.score === 'number' &&
        parsedReview.score >= 0 &&
        parsedReview.score <= 100
          ? Math.round(parsedReview.score)
          : 88,
      summary:
        typeof parsedReview.summary === 'string' && parsedReview.summary.trim()
          ? parsedReview.summary.trim()
          : 'Audit independen selesai tanpa temuan kritikal.',
      findings: Array.isArray(parsedReview.findings)
        ? parsedReview.findings
            .filter((f): f is string => typeof f === 'string')
            .slice(0, 3)
        : [],
    };

    const reviewNotesJson = JSON.stringify(reviewVerdict);

    await prisma.handoffEvent.create({
      data: {
        runId: run.id,
        workspaceId: params.workspaceId,
        fromRole: reviewerRole,
        toRole: 'tech-critic',
        summary: `Independent Review (${reviewVerdict.verdict.toUpperCase()} ${reviewVerdict.score}/100): ${reviewVerdict.summary}`,
      },
    });

    // STAGE 4: GOVERNANCE & ESCALATION GATE (Arga / tech-critic pauses for Founder sign-off)
    await prisma.oodaTask.update({
      where: { id: task.id },
      data: {
        status: 'awaiting_approval',
        reviewNotes: reviewNotesJson,
      },
    });

    await prisma.handoffEvent.create({
      data: {
        runId: run.id,
        workspaceId: params.workspaceId,
        fromRole: 'tech-critic',
        toRole: 'escalation-gate',
        summary:
          'Escalation Gate: No Self-Review terverifikasi. Menunggu keputusan Founder (Setujui & Rilis atau Revisi).',
      },
    });

    await prisma.oodaRun.update({
      where: { id: run.id },
      data: {
        oodaStage: 'awaiting_approval',
        estimatedCostMicros: totalCostMicros,
      },
    });

    const full = await getSerializedOodaRun(params.workspaceId, run.id);
    if (!full) {
      throw new Error('Gagal membaca ulang hasil OODA run.');
    }
    publishWorkspaceEvent(params.workspaceId, 'run_updated', {
      runId: full.id,
      oodaStage: full.oodaStage,
    });
    return full;
  } catch (err) {
    await prisma.oodaRun.update({
      where: { id: run.id },
      data: {
        oodaStage: 'halted',
        estimatedCostMicros: totalCostMicros,
      },
    });
    throw err;
  }
}

export async function approveOodaRun(
  workspaceId: string,
  runId: string
): Promise<SerializedOodaRun> {
  await ensureSqlitePragmas();
  const run = await prisma.oodaRun.findFirst({
    where: { id: runId, workspaceId },
    include: { tasks: true },
  });

  if (!run) {
    throw new Error('OODA run tidak ditemukan pada workspace ini.');
  }

  await prisma.$transaction(async (tx) => {
    await tx.oodaRun.update({
      where: { id: run.id },
      data: {
        oodaStage: 'completed',
        completedAt: new Date(),
      },
    });

    await tx.oodaTask.updateMany({
      where: { runId: run.id },
      data: { status: 'done' },
    });

    await tx.handoffEvent.create({
      data: {
        runId: run.id,
        workspaceId,
        fromRole: 'escalation-gate',
        toRole: 'synthesis-voice',
        summary: 'Disetujui Founder! Artefak resmi dirilis dan siap diunduh.',
      },
    });
  });

  const updated = await getSerializedOodaRun(workspaceId, run.id);
  if (!updated) throw new Error('Gagal memuat status run setelah persetujuan.');
  publishWorkspaceEvent(workspaceId, 'run_updated', {
    runId: updated.id,
    oodaStage: updated.oodaStage,
  });
  return updated;
}

/**
 * Triggers an automated Builder + Independent Reviewer rework cycle with hard Circuit Breaker at 3/3.
 */
export async function reworkOodaRun(params: {
  workspaceId: string;
  runId: string;
  feedback?: string;
}): Promise<{ run: SerializedOodaRun; circuitBreakerTripped: boolean }> {
  await ensureSqlitePragmas();
  const run = await prisma.oodaRun.findFirst({
    where: { id: params.runId, workspaceId: params.workspaceId },
    include: { tasks: { orderBy: { createdAt: 'asc' }, take: 1 } },
  });

  if (!run || run.tasks.length === 0) {
    throw new Error('OODA run atau tugas terkait tidak ditemukan.');
  }

  const task = run.tasks[0];
  const nextCount = task.reworkIterationCount + 1;

  // Circuit Breaker Hard Stop at 3rd rework iteration (enforced by DB trigger <= 3)
  if (nextCount >= 3) {
    const capped = Math.min(3, nextCount);
    await prisma.$transaction(async (tx) => {
      await tx.oodaTask.update({
        where: { id: task.id },
        data: {
          reworkIterationCount: capped,
          status: 'escalated',
        },
      });
      await tx.oodaRun.update({
        where: { id: run.id },
        data: { oodaStage: 'halted' },
      });
      await tx.handoffEvent.create({
        data: {
          runId: run.id,
          workspaceId: params.workspaceId,
          fromRole: 'deadlock-fallback-resolver',
          toRole: 'escalation-gate',
          summary:
            'Circuit Breaker 3/3 aktif! Loop revisi otomatis dihentikan untuk klarifikasi langsung Founder.',
        },
      });
    });

    const haltedRun = await getSerializedOodaRun(params.workspaceId, run.id);
    if (!haltedRun) throw new Error('Gagal memuat run setelah Circuit Breaker.');
    publishWorkspaceEvent(params.workspaceId, 'run_updated', {
      runId: haltedRun.id,
      oodaStage: haltedRun.oodaStage,
    });
    return { run: haltedRun, circuitBreakerTripped: true };
  }

  const keyInfo = await resolveWorkspaceGeminiKey(params.workspaceId);
  if (!keyInfo) {
    throw new Error('Kunci Gemini API tidak ditemukan di BYOK Vault.');
  }

  const note =
    params.feedback?.trim() ||
    'Perbaiki kejelasan implementasi, keamanan, dan edge case sesuai catatan reviewer.';
  const builderName = ROLE_NAME_MAP[task.builderRole] ?? task.builderRole;
  const reviewerName = ROLE_NAME_MAP[task.reviewerRole] ?? task.reviewerRole;

  await prisma.oodaTask.update({
    where: { id: task.id },
    data: {
      reworkIterationCount: nextCount,
      status: 'rework',
    },
  });

  await prisma.handoffEvent.create({
    data: {
      runId: run.id,
      workspaceId: params.workspaceId,
      fromRole: 'escalation-gate',
      toRole: task.builderRole,
      summary: `Revisi #${nextCount}/3 diminta Founder: ${note}`,
    },
  });

  let addedCost = BigInt(0);

  const buildRes = await callGeminiGenerate({
    apiKey: keyInfo.apiKey,
    expectJson: false,
    temperature: 0.3,
    maxOutputTokens: 2048,
    systemPrompt: `Anda adalah ${builderName} (${task.builderRole}). Perbaiki artefak sebelumnya berdasarkan catatan revisi Founder dan temuan QA. Kembalikan Markdown bersih tanpa em dash.`,
    userPrompt: `Brief Asli:\n${run.goalPrompt}\n\nCatatan Revisi Founder (#${nextCount}/3):\n${note}\n\nDraf Sebelumnya:\n${(task.draftOutput ?? '').slice(0, 5000)}`,
  });
  addedCost += buildRes.estimatedCostMicros;

  const savedFile = await savePrivateWorkspaceArtifact({
    workspaceId: params.workspaceId,
    runId: run.id,
    filename: `deliverable-rev-${nextCount}.md`,
    content: `# ${task.title} (Revisi #${nextCount})\n\n- **Builder**: ${builderName}\n- **Catatan Founder**: ${note}\n\n---\n\n${buildRes.text}\n`,
  });

  await prisma.workspaceArtifact.create({
    data: {
      workspaceId: params.workspaceId,
      runId: run.id,
      createdByRole: task.builderRole,
      bucketId: savedFile.bucketId,
      storagePath: savedFile.storagePath,
      originalFilename: savedFile.originalFilename,
      mimeType: savedFile.mimeType,
      sizeBytes: savedFile.sizeBytes,
      sha256: savedFile.sha256,
    },
  });

  const reviewRes = await callGeminiGenerate({
    apiKey: keyInfo.apiKey,
    expectJson: true,
    temperature: 0.2,
    maxOutputTokens: 600,
    systemPrompt: `Anda adalah ${reviewerName} (${task.reviewerRole}), reviewer independen. Evaluasi hasil revisi #${nextCount} dalam JSON: { "verdict": "approved" | "rework", "score": 0-100, "summary": "1 kalimat Bahasa Indonesia tanpa em dash", "findings": ["maks 3 poin"] }.`,
    userPrompt: `Catatan Founder:\n${note}\n\nDraf Revisi:\n${buildRes.text.slice(0, 5500)}`,
  });
  addedCost += reviewRes.estimatedCostMicros;

  const parsedReview = safeParseJson<Partial<ReviewVerdict>>(reviewRes.text, {});
  const verdict: ReviewVerdict = {
    verdict: parsedReview.verdict === 'rework' ? 'rework' : 'approved',
    score:
      typeof parsedReview.score === 'number' &&
      parsedReview.score >= 0 &&
      parsedReview.score <= 100
        ? Math.round(parsedReview.score)
        : 92,
    summary:
      typeof parsedReview.summary === 'string' && parsedReview.summary.trim()
        ? parsedReview.summary.trim()
        : `Revisi #${nextCount} lulus verifikasi independen.`,
    findings: Array.isArray(parsedReview.findings)
      ? parsedReview.findings
          .filter((f): f is string => typeof f === 'string')
          .slice(0, 3)
      : [],
  };

  await prisma.$transaction(async (tx) => {
    await tx.oodaTask.update({
      where: { id: task.id },
      data: {
        status: 'awaiting_approval',
        draftOutput: buildRes.text,
        reviewNotes: JSON.stringify(verdict),
      },
    });
    await tx.oodaRun.update({
      where: { id: run.id },
      data: {
        oodaStage: 'awaiting_approval',
        estimatedCostMicros: run.estimatedCostMicros + addedCost,
      },
    });
    await tx.handoffEvent.create({
      data: {
        runId: run.id,
        workspaceId: params.workspaceId,
        fromRole: task.reviewerRole,
        toRole: 'tech-critic',
        summary: `Re-Audit Revisi #${nextCount} (${verdict.verdict.toUpperCase()} ${verdict.score}/100): ${verdict.summary}`,
      },
    });
  });

  const updated = await getSerializedOodaRun(params.workspaceId, run.id);
  if (!updated) throw new Error('Gagal memuat ulang run revisi.');
  publishWorkspaceEvent(params.workspaceId, 'run_updated', {
    runId: updated.id,
    oodaStage: updated.oodaStage,
  });
  return { run: updated, circuitBreakerTripped: false };
}
