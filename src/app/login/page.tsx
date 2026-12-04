'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  ShieldCheck,
} from 'lucide-react';

type AuthMode = 'login' | 'register';

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);

    try {
      const endpoint =
        mode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const payload =
        mode === 'register'
          ? { email, password, displayName }
          : { email, password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(data.error ?? 'Autentikasi gagal. Periksa kembali data Anda.');
        return;
      }

      router.push('/');
      router.refresh();
    } catch {
      setErrorMsg('Tidak dapat terhubung ke server lokal.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#0B0F14] text-[#ECF1F7]">
      {/* Matte Top Bar */}
      <header className="flex h-14 items-center justify-between border-b border-[#253041] bg-[#121720] px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-md border border-[#38BDF8]/40 bg-[#18202C] font-mono text-xs font-bold text-[#38BDF8]">
            AO
          </div>
          <div>
            <span className="text-sm font-semibold tracking-tight text-[#ECF1F7]">
              Agentic Office OS
            </span>
            <p className="font-mono text-[10px] text-[#7A8A9F]">
              Prisma SQLite WAL Lokal | Siap Cutover Supabase
            </p>
          </div>
        </div>

        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-md border border-[#253041] bg-[#18202C] px-3 py-1.5 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-[#38BDF8] hover:text-[#ECF1F7]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Kembali ke Kantor 3D</span>
        </Link>
      </header>

      {/* Main Centered Auth Card */}
      <main className="flex flex-1 items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md rounded-xl border border-[#253041] bg-[#121720] p-6">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#253041] bg-[#18202C] text-[#38BDF8]">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-[#ECF1F7]">
                {mode === 'login' ? 'Masuk ke Workspace' : 'Buat Workspace Lokal'}
              </h1>
              <p className="mt-1 text-xs leading-relaxed text-[#9AA8BC]">
                {mode === 'login'
                  ? 'Kelola kantor AI 3D, roster 24 agen, dan brankas kunci BYOK Anda secara persisten.'
                  : 'Akun baru otomatis menyiapkan 1 Workspace Studio, tata letak kantor, dan 24 peran agen.'}
              </p>
            </div>
          </div>

          {/* Mode Tabs */}
          <div
            role="tablist"
            aria-label="Mode Autentikasi"
            className="mt-5 grid grid-cols-2 gap-1 rounded-md border border-[#253041] bg-[#0B0F14] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => {
                setMode('login');
                setErrorMsg(null);
              }}
              className={`rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                mode === 'login'
                  ? 'bg-[#38BDF8] font-semibold text-[#0B0F14]'
                  : 'text-[#9AA8BC] hover:text-[#ECF1F7]'
              }`}
            >
              Masuk
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => {
                setMode('register');
                setErrorMsg(null);
              }}
              className={`rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                mode === 'register'
                  ? 'bg-[#38BDF8] font-semibold text-[#0B0F14]'
                  : 'text-[#9AA8BC] hover:text-[#ECF1F7]'
              }`}
            >
              Daftar Akun
            </button>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="mt-4 rounded-md border border-[#F43F5E]/60 bg-[#1F1218] px-3 py-2.5 text-xs text-[#FECDD3]"
            >
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {mode === 'register' && (
              <div>
                <label
                  htmlFor="displayName"
                  className="block text-xs font-medium text-[#CBD5E1]"
                >
                  Nama Founder / Studio
                </label>
                <input
                  id="displayName"
                  type="text"
                  required
                  minLength={2}
                  maxLength={60}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Contoh: Arif Studio"
                  className="mt-1.5 w-full rounded-md border border-[#253041] bg-[#18202C] px-3 py-2 text-sm text-[#ECF1F7] placeholder:text-[#7A8A9F] focus:border-[#38BDF8] focus:outline-none"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="email"
                className="block text-xs font-medium text-[#CBD5E1]"
              >
                Email
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="founder@studio.local"
                className="mt-1.5 w-full rounded-md border border-[#253041] bg-[#18202C] px-3 py-2 text-sm text-[#ECF1F7] placeholder:text-[#7A8A9F] focus:border-[#38BDF8] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-xs font-medium text-[#CBD5E1]"
              >
                Kata Sandi
              </label>
              <div className="relative mt-1.5">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete={
                    mode === 'register' ? 'new-password' : 'current-password'
                  }
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 8 karakter"
                  className="w-full rounded-md border border-[#253041] bg-[#18202C] py-2 pl-3 pr-10 text-sm text-[#ECF1F7] placeholder:text-[#7A8A9F] focus:border-[#38BDF8] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'
                  }
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#9AA8BC] hover:text-[#ECF1F7]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-md bg-[#38BDF8] px-4 py-2.5 text-xs font-semibold text-[#0B0F14] transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Memproses...</span>
                </>
              ) : (
                <span>
                  {mode === 'login'
                    ? 'Masuk ke Kantor AI'
                    : 'Buat Akun & Seed 24 Agen'}
                </span>
              )}
            </button>
          </form>

          <div className="mt-5 flex items-start gap-2 rounded-md border border-[#253041] bg-[#0B0F14] p-3 text-[11px] leading-relaxed text-[#9AA8BC]">
            <KeyRound className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#38BDF8]" />
            <span>
              Sesi tersimpan aman di basis data lokal Prisma (`dev.db`) melalui
              cookie HttpOnly. Kunci API BYOK dienkripsi AES-256-GCM di server.
            </span>
          </div>
        </div>
      </main>
    </div>
  );
}
