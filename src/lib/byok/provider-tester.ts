export const ALLOWED_PROVIDERS = ['gemini', 'openai', 'anthropic'] as const;
export type ByokProviderId = (typeof ALLOWED_PROVIDERS)[number];

export function isValidProvider(value: unknown): value is ByokProviderId {
  return (
    typeof value === 'string' &&
    (ALLOWED_PROVIDERS as readonly string[]).includes(value)
  );
}

export interface ProviderTestResult {
  ok: boolean;
  status: 'verified' | 'failed';
  message: string;
}

/**
 * Verifies a decrypted API key against the official provider endpoint using headers only
 * (never passes API keys in URL query parameters to avoid log leakage).
 */
export async function testProviderApiKey(
  provider: ByokProviderId,
  apiKey: string
): Promise<ProviderTestResult> {
  const signal = AbortSignal.timeout(10000);

  try {
    let response: Response;

    if (provider === 'gemini') {
      response = await fetch(
        'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1',
        {
          method: 'GET',
          headers: {
            'x-goog-api-key': apiKey,
            Accept: 'application/json',
          },
          signal,
        }
      );
    } else if (provider === 'openai') {
      response = await fetch('https://api.openai.com/v1/models', {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          Accept: 'application/json',
        },
        signal,
      });
    } else {
      response = await fetch('https://api.anthropic.com/v1/models?limit=1', {
        method: 'GET',
        headers: {
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
          Accept: 'application/json',
        },
        signal,
      });
    }

    if (response.ok) {
      return {
        ok: true,
        status: 'verified',
        message: `Koneksi ${provider.toUpperCase()} terverifikasi aktif.`,
      };
    }

    if (response.status === 401 || response.status === 403) {
      return {
        ok: false,
        status: 'failed',
        message: `Kunci ${provider.toUpperCase()} ditolak oleh server provider (HTTP ${response.status}).`,
      };
    }

    return {
      ok: false,
      status: 'failed',
      message: `Provider ${provider.toUpperCase()} merespons HTTP ${response.status}.`,
    };
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === 'TimeoutError';
    return {
      ok: false,
      status: 'failed',
      message: isTimeout
        ? `Uji koneksi ${provider.toUpperCase()} melewati batas waktu (10 detik).`
        : `Tidak dapat menjangkau server ${provider.toUpperCase()} saat ini.`,
    };
  }
}
