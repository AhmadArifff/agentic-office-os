import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { FULL_24_ROSTER, SkinPackId } from '@/data/roster';
import { requireWorkspaceAccess } from '@/lib/auth/session';
import {
  callGeminiGenerate,
  resolveWorkspaceGeminiKey,
} from '@/lib/ooda/gemini-client';
import { savePrivateWorkspaceForgeArtifact } from '@/lib/storage/local-artifacts';

function buildPipelineExportPrompts(params: {
  roleLabel: string;
  roleId: string;
  stylePack: SkinPackId;
  customPrompt: string;
}) {
  const styleDesc =
    params.stylePack === 'vrm_stylized'
      ? 'stylized clean cel-shaded anime character proportions (VRoid Studio compatible, expressive eyes, clean topology)'
      : 'semi-realistic stylized AAA tactical techwear humanoid (Clean PBR fabrics, brushed titanium accents, realistic proportions)';

  const extra = params.customPrompt.trim() || 'sleek dark slate matte uniform with cyan LED lanyard and subtle visor detail';

  return {
    trellisPrompt: [
      `Single full-body 3D character turnaround asset, neutral studio A-Pose (arms 45 degrees downward, palms facing body, legs slightly apart).`,
      `Role: ${params.roleLabel} (${params.roleId}).`,
      `Style: ${styleDesc}. Outfit: ${extra}.`,
      `Solid pure white #FFFFFF seamless background, soft even studio lighting, zero cast shadows, orthographic front view suitable for TRELLIS image-to-3D GLB reconstruction.`,
    ].join(' '),
    hunyuanPrompt: [
      `Full-body A-Pose orthographical character reference sheet (Front, Side, Back), ${styleDesc}, ${extra}.`,
      `Clean silhouette, decoupled limbs (no intersecting cape or loose straps covering pelvis/shoulders) for Hunyuan3D-2 mesh + PBR texture extraction.`,
    ].join(' '),
    vroidRecipe: [
      `Target VRM 1.0 Rig (VRoid Studio):`,
      `- Role Preset: ${params.roleLabel}`,
      `- Silhouette: Full A-Pose, T-to-A clavicle angle -40 deg`,
      `- Palette: Base Matte #0B0F14 / Secondary Slate #18202C / Accent #38BDF8`,
      `- Hair Spring Bones: Low stiffness (0.35), zero floor clipping`,
      `- Outfit Notes: ${extra}`,
    ].join('\n'),
  };
}

export async function POST(request: Request) {
  const access = await requireWorkspaceAccess(['owner', 'admin', 'member']);
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  try {
    const body = (await request.json()) as {
      roleId?: unknown;
      stylePack?: unknown;
      customPrompt?: unknown;
      mode?: unknown;
    };

    const roleId = typeof body.roleId === 'string' ? body.roleId.trim() : 'backend-engineer';
    const meta = FULL_24_ROSTER.find((r) => r.roleId === roleId);
    const roleLabel = meta ? `${meta.defaultName} (${meta.roleId})` : roleId;
    const stylePack: SkinPackId =
      body.stylePack === 'glb_semireal' ? 'glb_semireal' : 'vrm_stylized';
    const customPrompt =
      typeof body.customPrompt === 'string' ? body.customPrompt.trim().slice(0, 400) : '';
    const wantsImage = body.mode === 'image';

    const pipelineBundle = buildPipelineExportPrompts({
      roleLabel,
      roleId,
      stylePack,
      customPrompt,
    });

    const workspaceId = access.ctx.workspace.id;
    const resolvedKey = await resolveWorkspaceGeminiKey(workspaceId);

    if (!resolvedKey) {
      return NextResponse.json({
        mode: 'offline_bundle',
        keyConfigured: false,
        note: 'Kunci Gemini BYOK belum terpasang. Paket prompt siap pakai untuk TRELLIS / Hunyuan3D / VRoid telah dibuat gratis.',
        ...pipelineBundle,
        artifact: null,
      });
    }

    // Attempt native Gemini Flash Image turnaround generation when requested
    if (wantsImage) {
      try {
        const imgRes = await fetch(
          'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': resolvedKey.apiKey,
            },
            body: JSON.stringify({
              contents: [
                {
                  role: 'user',
                  parts: [
                    {
                      text: `Create a high-clarity full-body A-Pose character turnaround reference sheet (front view left, back view right) on a solid pure white background. ${pipelineBundle.trellisPrompt}`,
                    },
                  ],
                },
              ],
              generationConfig: {
                responseModalities: ['IMAGE', 'TEXT'],
              },
            }),
          }
        );

        if (imgRes.ok) {
          const imgPayload = (await imgRes.json()) as {
            candidates?: Array<{
              content?: {
                parts?: Array<{
                  inlineData?: { mimeType?: string; data?: string };
                }>;
              };
            }>;
          };

          const parts = imgPayload.candidates?.[0]?.content?.parts ?? [];
          const imagePart = parts.find(
            (p) => p.inlineData?.data && (p.inlineData.mimeType ?? '').includes('png')
          );

          if (imagePart?.inlineData?.data) {
            const pngBuffer = Buffer.from(imagePart.inlineData.data, 'base64');
            const saved = await savePrivateWorkspaceForgeArtifact({
              workspaceId,
              filename: `${roleId}-apose-turnaround.png`,
              mimeType: 'image/png',
              buffer: pngBuffer,
            });
            const artifact = await prisma.workspaceArtifact.create({
              data: {
                workspaceId,
                runId: null,
                createdByRole: 'forge:apose',
                bucketId: saved.bucketId,
                storagePath: saved.storagePath,
                originalFilename: saved.originalFilename,
                mimeType: saved.mimeType,
                sizeBytes: saved.sizeBytes,
                sha256: saved.sha256,
              },
            });

            return NextResponse.json({
              mode: 'image_png',
              keyConfigured: true,
              keySource: resolvedKey.source,
              note: 'Lembar konsep A-Pose PNG berhasil dibuat via Gemini BYOK & disimpan ke Private Storage.',
              ...pipelineBundle,
              artifact: {
                id: artifact.id,
                generator: 'apose',
                originalFilename: artifact.originalFilename,
                mimeType: artifact.mimeType,
                sizeBytes: Number(artifact.sizeBytes),
                sha256: artifact.sha256,
                downloadUrl: `/api/artifacts/${artifact.id}/download`,
                inlineUrl: `/api/artifacts/${artifact.id}/download?inline=1`,
                createdAt: artifact.createdAt.toISOString(),
              },
            });
          }
        }
      } catch {
        // Fall through cleanly to Gemini text spec generation below
      }
    }

    // Generate rigorous 3D Modeling Blueprint Spec (.md) via Gemini Flash BYOK
    const geminiSpec = await callGeminiGenerate({
      apiKey: resolvedKey.apiKey,
      systemPrompt:
        'You are a Senior 3D Character Technical Artist. Produce an actionable, concise Markdown A-Pose turnaround specification (proportions, silhouette, PBR material hex swatches, VRM spring bone notes, and clean TRELLIS/Hunyuan3D rigging checklist). Never use em dashes.',
      userPrompt: [
        `Target Agent Role: ${roleLabel}`,
        `Skin Pack: ${stylePack}`,
        `Custom Outfit Brief: ${customPrompt || 'Cyber Command Lead Techwear (Matte Slate #121720 + Cyan #38BDF8)'}`,
        `Generate a production-ready A-Pose concept & 3D conversion blueprint.`,
      ].join('\n'),
      temperature: 0.35,
      maxOutputTokens: 1400,
    });

    const markdownBody = [
      `# A-Pose Character Turnaround Blueprint: ${roleLabel}`,
      ``,
      `- **Model Gemini**: \`${geminiSpec.model}\` (${resolvedKey.source})`,
      `- **Target Skin Pack**: \`${stylePack}\``,
      ``,
      geminiSpec.text.replace(/\u2014/g, '-'),
      ``,
      `## Export-Ready Prompts (TRELLIS / Hunyuan3D / VRoid Studio)`,
      ``,
      `### TRELLIS Prompt`,
      pipelineBundle.trellisPrompt,
      ``,
      `### Hunyuan3D 2.0 Prompt`,
      pipelineBundle.hunyuanPrompt,
      ``,
      `### VRoid Studio Checklist`,
      pipelineBundle.vroidRecipe,
    ].join('\n');

    const saved = await savePrivateWorkspaceForgeArtifact({
      workspaceId,
      filename: `${roleId}-apose-blueprint.md`,
      mimeType: 'text/markdown',
      buffer: Buffer.from(markdownBody, 'utf8'),
    });

    const artifact = await prisma.workspaceArtifact.create({
      data: {
        workspaceId,
        runId: null,
        createdByRole: 'forge:apose',
        bucketId: saved.bucketId,
        storagePath: saved.storagePath,
        originalFilename: saved.originalFilename,
        mimeType: saved.mimeType,
        sizeBytes: saved.sizeBytes,
        sha256: saved.sha256,
      },
    });

    return NextResponse.json({
      mode: 'gemini_spec_md',
      keyConfigured: true,
      keySource: resolvedKey.source,
      model: geminiSpec.model,
      estimatedCostMicros: Number(geminiSpec.estimatedCostMicros),
      specMarkdown: markdownBody,
      note: wantsImage
        ? 'Endpoint gambar Gemini tidak mengembalikan PNG pada kunci ini; cetak biru A-Pose Gemini BYOK + paket prompt 3D disimpan sebagai fallback aman.'
        : 'Cetak biru A-Pose 3D berhasil dibuat via Gemini BYOK & disimpan ke Private Storage.',
      ...pipelineBundle,
      artifact: {
        id: artifact.id,
        generator: 'apose',
        originalFilename: artifact.originalFilename,
        mimeType: artifact.mimeType,
        sizeBytes: Number(artifact.sizeBytes),
        sha256: artifact.sha256,
        downloadUrl: `/api/artifacts/${artifact.id}/download`,
        inlineUrl: `/api/artifacts/${artifact.id}/download?inline=1`,
        createdAt: artifact.createdAt.toISOString(),
      },
    });
  } catch (err) {
    console.error('[forge/turnaround] failed:', err instanceof Error ? err.message : 'unknown');
    return NextResponse.json(
      { error: 'Gagal membuat konsep A-Pose dengan Gemini BYOK.' },
      { status: 500 }
    );
  }
}
