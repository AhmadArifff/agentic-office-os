'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  KeyRound,
  Loader2,
  Lock,
  PlugZap,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';

export interface ProviderKeySummary {
  provider: 'gemini' | 'openai' | 'anthropic' | string;
  keyHint: string;
  keyVersion: number;
  lastTestStatus: 'untested' | 'verified' | 'failed' | string;
  lastTestedAt: string | null;
  updatedAt: string;
}

interface ProviderKeysModalProps {
  open: boolean;
  onClose: () => void;
  authenticated: boolean;
  workspaceName: string | null;
  providerKeys: ProviderKeySummary[];
  onRefreshAuth: () => Promise<void>;
}

const PROVIDERS: Array<{
  id: 'gemini' | 'openai' | 'anthropic';
  label: string;
  badge: string;
  placeholder: string;
  helper: string;
}> = [
  {
    id: 'gemini',
    label: 'Google Gemini API',
    badge: 'Disarankan untuk OODA Engine',
    placeholder: 'AIzaSy...',
    helper: 'Dipakai untuk orkestrasi Aria, Raka, Bima, Arga & Asset Forge.',
  },
  {
    id: 'openai',
    label: 'OpenAI API',
    badge: 'Opsional',
    placeholder: 'sk-...',
    helper: 'Alternatif model Builder / Reviewer independen.',
  },
  {
    id: 'anthropic',
    label: 'Anthropic Claude API',
    badge: 'Opsional',
    placeholder: 'sk-ant-...',
    helper: 'Alternatif model arsitektur kode & audit Tech Critic.',
  },
];

export function ProviderKeysModal({
  open,
  onClose,
  authenticated,
  workspaceName,
  providerKeys,
  onRefreshAuth,
}: ProviderKeysModalProps) {
  const [inputs, setInputs] = useState<Record<string, string>>({
    gemini: '',
    openai: '',
    anthropic: '',
  });
  const [busyProvider, setBusyProvider] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<
    Record<string, { ok: boolean; text: string }>
  >({});

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const keyByProvider = providerKeys.reduce(
    (acc, item) => {
      acc[item.provider] = item;
      return acc;
    },
    {} as Record<string, ProviderKeySummary>
  );

  const handleSave = async (provider: 'gemini' | 'openai' | 'anthropic') => {
    const rawKey = (inputs[provider] ?? '').trim();
    if (rawKey.length < 12) {
      setFeedback((prev) => ({
        ...prev,
        [provider]: {
          ok: false,
          text: 'Masukkan kunci API yang valid (minimal 12 karakter).',
        },
      }));
      return;
    }

    setBusyProvider(`save:${provider}`);
    setFeedback((prev) => {
      const next = { ...prev };
      delete next[provider];
      return next;
    });

    try {
      const res = await fetch('/api/settings/provider-keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider, apiKey: rawKey }),
      });
      const data = (await res.json()) as {
        error?: string;
        providerKey?: ProviderKeySummary;
      };
      if (!res.ok) {
        setFeedback((prev) => ({
          ...prev,
          [provider]: {
            ok: false,
            text: data.error ?? 'Gagal menyimpan kunci API.',
          },
        }));
        return;
      }

      setInputs((prev) => ({ ...prev, [provider]: '' }));
      setFeedback((prev) => ({
        ...prev,
        [provider]: {
          ok: true,
          text: `Tersimpan terenkripsi (${data.providerKey?.keyHint ?? 'masked'}). Klik Uji Koneksi untuk verifikasi.`,
        },
      }));
      await onRefreshAuth();
    } catch {
      setFeedback((prev) => ({
        ...prev,
        [provider]: { ok: false, text: 'Gagal terhubung ke server.' },
      }));
    } finally {
      setBusyProvider(null);
    }
  };

  const handleTest = async (provider: 'gemini' | 'openai' | 'anthropic') => {
    setBusyProvider(`test:${provider}`);
    try {
      const res = await fetch('/api/settings/provider-keys/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      setFeedback((prev) => ({
        ...prev,
        [provider]: {
          ok: Boolean(data.ok),
          text: data.message ?? data.error ?? 'Pengujian selesai.',
        },
      }));
      await onRefreshAuth();
    } catch {
      setFeedback((prev) => ({
        ...prev,
        [provider]: { ok: false, text: 'Gagal menghubungi endpoint uji koneksi.' },
      }));
    } finally {
      setBusyProvider(null);
    }
  };

  const handleDelete = async (provider: 'gemini' | 'openai' | 'anthropic') => {
    setBusyProvider(`del:${provider}`);
    try {
      const res = await fetch('/api/settings/provider-keys', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider }),
      });
      if (res.ok) {
        setFeedback((prev) => ({
          ...prev,
          [provider]: { ok: true, text: 'Kunci dihapus dari brankas workspace.' },
        }));
        await onRefreshAuth();
      }
    } finally {
      setBusyProvider(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0F14]/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Pengaturan Kunci Provider BYOK Vault"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-[#253041] bg-[#121720] text-[#ECF1F7]">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#253041] px-5 py-4">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#38BDF8]/40 bg-[#18202C] text-[#38BDF8]">
              <KeyRound className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#ECF1F7]">
                Brankas Kunci Provider (BYOK Vault)
              </h2>
              <p className="mt-0.5 text-xs text-[#9AA8BC]">
                {authenticated && workspaceName
                  ? `Workspace aktif: ${workspaceName} | Enkripsi AES-256-GCM server-side`
                  : 'Enkripsi AES-256-GCM server-side. Kunci asli tidak pernah tampil kembali di browser.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal BYOK Vault"
            className="rounded-md border border-[#253041] bg-[#18202C] p-1.5 text-[#9AA8BC] transition-colors hover:border-[#38BDF8] hover:text-[#ECF1F7]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {!authenticated ? (
            <div className="rounded-lg border border-[#253041] bg-[#18202C] p-5 text-center">
              <Lock className="mx-auto h-6 w-6 text-[#38BDF8]" />
              <h3 className="mt-3 text-sm font-semibold text-[#ECF1F7]">
                Masuk ke Akun Lokal untuk Mengakses Brankas BYOK
              </h3>
              <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[#9AA8BC]">
                Saat ini Anda berada di Mode Demo Lokal. Buat akun lokal dalam 10
                detik (tersimpan di Prisma SQLite `dev.db`) agar Workspace, 24
                Agen, dan kunci API terenkripsi Anda aktif penuh.
              </p>
              <Link
                href="/login"
                className="mt-4 inline-flex items-center justify-center rounded-md bg-[#38BDF8] px-4 py-2 text-xs font-semibold text-[#0B0F14] transition-opacity hover:opacity-90"
              >
                Masuk / Daftar Akun Lokal
              </Link>
            </div>
          ) : (
            PROVIDERS.map((p) => {
              const saved = keyByProvider[p.id];
              const fb = feedback[p.id];
              const isSaving = busyProvider === `save:${p.id}`;
              const isTesting = busyProvider === `test:${p.id}`;
              const isDeleting = busyProvider === `del:${p.id}`;

              return (
                <div
                  key={p.id}
                  className="rounded-lg border border-[#253041] bg-[#18202C] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-[#ECF1F7]">
                          {p.label}
                        </span>
                        <span className="rounded border border-[#253041] bg-[#121720] px-1.5 py-0.5 font-mono text-[10px] text-[#9AA8BC]">
                          {p.badge}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#9AA8BC]">{p.helper}</p>
                    </div>

                    {/* Status Badge */}
                    {saved ? (
                      <div className="flex items-center gap-1.5 rounded-full border border-[#253041] bg-[#121720] px-2.5 py-1 font-mono text-[11px]">
                        {saved.lastTestStatus === 'verified' ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" />
                        ) : saved.lastTestStatus === 'failed' ? (
                          <XCircle className="h-3.5 w-3.5 text-[#FB7185]" />
                        ) : (
                          <Lock className="h-3.5 w-3.5 text-[#F59E0B]" />
                        )}
                        <span className="text-[#ECF1F7]">{saved.keyHint}</span>
                        <span
                          className={
                            saved.lastTestStatus === 'verified'
                              ? 'text-[#10B981]'
                              : saved.lastTestStatus === 'failed'
                                ? 'text-[#FB7185]'
                                : 'text-[#F59E0B]'
                          }
                        >
                          {saved.lastTestStatus === 'verified'
                            ? 'AKTIF'
                            : saved.lastTestStatus === 'failed'
                              ? 'GAGAL'
                              : 'TERSIMPAN'}
                        </span>
                      </div>
                    ) : (
                      <span className="rounded-full border border-[#253041] bg-[#121720] px-2.5 py-1 font-mono text-[11px] text-[#7A8A9F]">
                        BELUM DIATUR
                      </span>
                    )}
                  </div>

                  {/* Input & Actions */}
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                    <input
                      type="password"
                      value={inputs[p.id] ?? ''}
                      onChange={(e) =>
                        setInputs((prev) => ({ ...prev, [p.id]: e.target.value }))
                      }
                      placeholder={
                        saved
                          ? `Masukkan kunci baru untuk rotasi (${p.placeholder})`
                          : `Tempel API key (${p.placeholder})`
                      }
                      className="flex-1 rounded-md border border-[#253041] bg-[#121720] px-3 py-2 font-mono text-xs text-[#ECF1F7] placeholder:text-[#7A8A9F] focus:border-[#38BDF8] focus:outline-none"
                    />

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={Boolean(busyProvider)}
                        onClick={() => handleSave(p.id)}
                        className="inline-flex items-center gap-1.5 rounded-md bg-[#38BDF8] px-3 py-2 text-xs font-semibold text-[#0B0F14] transition-opacity hover:opacity-90 disabled:opacity-50"
                      >
                        {isSaving ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Lock className="h-3.5 w-3.5" />
                        )}
                        <span>Simpan</span>
                      </button>

                      {saved && (
                        <>
                          <button
                            type="button"
                            disabled={Boolean(busyProvider)}
                            onClick={() => handleTest(p.id)}
                            className="inline-flex items-center gap-1.5 rounded-md border border-[#253041] bg-[#121720] px-3 py-2 text-xs font-medium text-[#ECF1F7] transition-colors hover:border-[#10B981] hover:text-[#10B981] disabled:opacity-50"
                          >
                            {isTesting ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <PlugZap className="h-3.5 w-3.5" />
                            )}
                            <span>Uji</span>
                          </button>

                          <button
                            type="button"
                            disabled={Boolean(busyProvider)}
                            onClick={() => handleDelete(p.id)}
                            aria-label={`Hapus kunci ${p.label}`}
                            className="inline-flex items-center rounded-md border border-[#253041] bg-[#121720] p-2 text-[#9AA8BC] transition-colors hover:border-[#F43F5E] hover:text-[#FB7185] disabled:opacity-50"
                          >
                            {isDeleting ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {fb && (
                    <p
                      className={`mt-2 text-xs ${
                        fb.ok ? 'text-[#10B981]' : 'text-[#FB7185]'
                      }`}
                    >
                      {fb.text}
                    </p>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
