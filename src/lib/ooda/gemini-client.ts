import { prisma } from '@/lib/prisma';
import { decryptSecret } from '@/lib/crypto/byok-vault';

const GEMINI_MODEL_FALLBACKS = ['gemini-2.5-flash', 'gemini-2.0-flash'] as const;

// Integer pricing estimate in micro-USD per 1M tokens (conservative Flash tier, zero float drift)
const INPUT_MICROS_PER_1M_TOKENS = BigInt(150_000); // $0.15 / 1M input tokens
const OUTPUT_MICROS_PER_1M_TOKENS = BigInt(600_000); // $0.60 / 1M output tokens

export interface GeminiCallOptions {
  apiKey: string;
  systemPrompt: string;
  userPrompt: string;
  expectJson?: boolean;
  temperature?: number;
  maxOutputTokens?: number;
}

export interface GeminiCallResult {
  text: string;
  model: string;
  promptTokens: number;
  outputTokens: number;
  estimatedCostMicros: bigint;
}

export async function resolveWorkspaceGeminiKey(
  workspaceId: string
): Promise<{ apiKey: string; source: 'workspace_byok' | 'server_env' } | null> {
  const record = await prisma.userProviderKey.findUnique({
    where: {
      workspaceId_provider: {
        workspaceId,
        provider: 'gemini',
      },
    },
  });

  if (record) {
    const apiKey = decryptSecret(record, `${workspaceId}:gemini`);
    return { apiKey, source: 'workspace_byok' };
  }

  const envFallback = (process.env.GEMINI_API_KEY ?? '').trim();
  if (envFallback.length >= 12) {
    return { apiKey: envFallback, source: 'server_env' };
  }

  return null;
}

function estimateCostMicros(promptTokens: number, outputTokens: number): bigint {
  const inCost =
    (BigInt(Math.max(0, promptTokens)) * INPUT_MICROS_PER_1M_TOKENS) /
    BigInt(1_000_000);
  const outCost =
    (BigInt(Math.max(0, outputTokens)) * OUTPUT_MICROS_PER_1M_TOKENS) /
    BigInt(1_000_000);
  const total = inCost + outCost;
  return total > BigInt(0) ? total : BigInt(1);
}

/**
 * Calls Google Gemini REST generateContent using x-goog-api-key header (never query param).
 */
export async function callGeminiGenerate(
  options: GeminiCallOptions
): Promise<GeminiCallResult> {
  let lastError = 'Gagal memanggil Gemini API.';

  for (const model of GEMINI_MODEL_FALLBACKS) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
    const body = {
      systemInstruction: {
        parts: [{ text: options.systemPrompt }],
      },
      contents: [
        {
          role: 'user',
          parts: [{ text: options.userPrompt }],
        },
      ],
      generationConfig: {
        temperature: options.temperature ?? 0.35,
        maxOutputTokens: options.maxOutputTokens ?? 2048,
        ...(options.expectJson ? { responseMimeType: 'application/json' } : {}),
      },
    };

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': options.apiKey,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(45000),
    });

    if (res.status === 404) {
      lastError = `Model ${model} tidak tersedia pada proyek kunci ini.`;
      continue;
    }

    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        throw new Error(
          `Kunci Gemini ditolak oleh server provider (HTTP ${res.status}). Periksa kembali kunci di BYOK Vault.`
        );
      }
      if (res.status === 429) {
        throw new Error(
          'Kuota rate-limit Gemini API sementara penuh (HTTP 429). Coba beberapa saat lagi.'
        );
      }
      throw new Error(`Gemini API mengembalikan HTTP ${res.status}.`);
    }

    const data = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
      usageMetadata?: {
        promptTokenCount?: number;
        candidatesTokenCount?: number;
      };
    };

    const text =
      data.candidates?.[0]?.content?.parts
        ?.map((p) => p.text ?? '')
        .join('')
        .trim() ?? '';

    if (!text) {
      throw new Error(`Model ${model} mengembalikan respons kosong.`);
    }

    const promptTokens = data.usageMetadata?.promptTokenCount ?? 0;
    const outputTokens = data.usageMetadata?.candidatesTokenCount ?? 0;

    return {
      text,
      model,
      promptTokens,
      outputTokens,
      estimatedCostMicros: estimateCostMicros(promptTokens, outputTokens),
    };
  }

  throw new Error(lastError);
}
