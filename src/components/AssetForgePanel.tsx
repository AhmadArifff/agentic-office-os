'use client';

import React from 'react';
import {
  CheckCircle2,
  Database,
  FileUp,
  FolderLock,
  Layers,
  RefreshCw,
  Sliders,
} from 'lucide-react';
import { HERO_AGENTS, SkinPackId } from '@/data/roster';

interface AssetForgePanelProps {
  activeSkinPack: SkinPackId;
  onChangeSkinPack: (pack: SkinPackId) => void;
  customAvatarLabels: Record<string, string>;
  onUploadAvatarFile: (agentId: string, file: File) => void;
  onResetAvatar: (agentId: string) => void;
  onUploadVrmaFile: (file: File) => void;
  customVrmaLabel: string | null;
  onJumpToOffice: () => void;
}

export function AssetForgePanel({
  activeSkinPack,
  onChangeSkinPack,
  customAvatarLabels,
  onUploadAvatarFile,
  onResetAvatar,
  onUploadVrmaFile,
  customVrmaLabel,
  onJumpToOffice,
}: AssetForgePanelProps) {
  return (
    <div className="h-full overflow-y-auto bg-[#0B0F14] p-6 text-[#ECF1F7]">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#253041] pb-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#38BDF8]">
              Asset & Skin Forge // Swappable Avatar Adapter
            </p>
            <h1 className="mt-1 text-xl font-semibold tracking-tight text-[#ECF1F7]">
              Evaluasi Style 1 (VRM Halus) vs Swap Style 2 (Semi-Realistis GLB)
            </h1>
            <p className="mt-1 text-sm text-[#9AA8BC]">
              Uji langsung karakter hasil VRoid Studio (.vrm), Blender MPFB2 / Mixamo (.glb),
              atau klip animasi (.vrma) di kantor 3D tanpa mengubah satu baris kode pun.
            </p>
          </div>

          <button
            type="button"
            onClick={onJumpToOffice}
            className="rounded-md bg-[#38BDF8] px-4 py-2 text-xs font-semibold text-[#0B0F14] transition-opacity hover:opacity-90"
          >
            Lihat Hasil di Office 3D
          </button>
        </div>

        {/* Skin Pack Switcher */}
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <button
            type="button"
            onClick={() => onChangeSkinPack('vrm_stylized')}
            className={`rounded-lg border p-4 text-left transition-colors ${
              activeSkinPack === 'vrm_stylized'
                ? 'border-[#38BDF8] bg-[#18202C]'
                : 'border-[#253041] bg-[#121720] hover:border-[#3B4B64]'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[#ECF1F7]">
                Style 1: Stylized Modern / Anime Halus (.vrm)
              </span>
              {activeSkinPack === 'vrm_stylized' && (
                <span className="inline-flex items-center gap-1 rounded bg-[#38BDF8]/20 px-2 py-0.5 font-mono text-[10px] text-[#38BDF8]">
                  <CheckCircle2 className="h-3 w-3" />
                  ACTIVE
                </span>
              )}
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#9AA8BC]">
              Pipeline gratis: VRoid Studio (Windows) + @pixiv/three-vrm + klip MoCap Mixamo/VRMA.
              Fisika rambut (spring bones), kedipan mata, dan ekspresi wajah aktif otomatis.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onChangeSkinPack('glb_semireal')}
            className={`rounded-lg border p-4 text-left transition-colors ${
              activeSkinPack === 'glb_semireal'
                ? 'border-[#38BDF8] bg-[#18202C]'
                : 'border-[#253041] bg-[#121720] hover:border-[#3B4B64]'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[#ECF1F7]">
                Style 2: Semi-Realistis The Sims / Cyberpunk (.glb)
              </span>
              {activeSkinPack === 'glb_semireal' && (
                <span className="inline-flex items-center gap-1 rounded bg-[#38BDF8]/20 px-2 py-0.5 font-mono text-[10px] text-[#38BDF8]">
                  <CheckCircle2 className="h-3 w-3" />
                  READY TO SWAP
                </span>
              )}
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#9AA8BC]">
              Pipeline gratis: Blender + MPFB2 (CC0) atau Gemini Pro (A-Pose) -&gt; TRELLIS /
              Hunyuan3D -&gt; Mixamo / AccuRIG -&gt; Draco GLB. Unggah .glb di slot bawah untuk uji
              instan.
            </p>
          </button>
        </section>

        {/* Per-Hero Custom .vrm / .glb Upload Slots */}
        <section className="rounded-lg border border-[#253041] bg-[#121720] p-4">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[#38BDF8]" />
              <h2 className="text-sm font-semibold text-[#ECF1F7]">
                Slot Karakter 4 Hero Agents (Hot-Swap Lokal di Browser)
              </h2>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-[#253041] bg-[#18202C] px-3 py-1.5 text-xs font-medium text-[#ECF1F7] hover:border-[#38BDF8]">
              <Sliders className="h-3.5 w-3.5 text-[#38BDF8]" />
              <span>
                {customVrmaLabel
                  ? `VRMA: ${customVrmaLabel}`
                  : 'Muat Klip Animasi .vrma Kustom'}
              </span>
              <input
                type="file"
                accept=".vrma"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onUploadVrmaFile(file);
                  e.target.value = '';
                }}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {HERO_AGENTS.map((agent) => {
              const customName = customAvatarLabels[agent.id];
              return (
                <div
                  key={agent.id}
                  className="flex items-center justify-between gap-3 rounded-md border border-[#253041] bg-[#0F141C] p-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: agent.accentHex }}
                      />
                      <span className="text-sm font-semibold text-[#ECF1F7]">
                        {agent.name}
                      </span>
                      <span className="font-mono text-[11px] text-[#7A8A9F]">
                        ({agent.zoneLabel})
                      </span>
                    </div>
                    <p className="mt-1 truncate font-mono text-[11px] text-[#9AA8BC]">
                      {customName ? `Kustom: ${customName}` : `Default: ${agent.defaultVrmUrl}`}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#253041] bg-[#18202C] px-2.5 py-1.5 text-xs font-medium text-[#ECF1F7] hover:border-[#38BDF8]">
                      <FileUp className="h-3.5 w-3.5 text-[#38BDF8]" />
                      <span>Ganti .vrm/.glb</span>
                      <input
                        type="file"
                        accept=".vrm,.glb"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) onUploadAvatarFile(agent.id, file);
                          e.target.value = '';
                        }}
                      />
                    </label>
                    {customName && (
                      <button
                        type="button"
                        title="Kembalikan ke sampel default"
                        onClick={() => onResetAvatar(agent.id)}
                        className="rounded-md border border-[#253041] bg-[#18202C] p-1.5 text-[#9AA8BC] hover:text-[#ECF1F7]"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Supabase Storage & Schema Readiness Summary */}
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-[#253041] bg-[#121720] p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#ECF1F7]">
              <FolderLock className="h-4 w-4 text-[#10B981]" />
              <span>Supabase Storage Buckets (Siap Migrasi)</span>
            </div>
            <ul className="mt-3 space-y-2 text-xs text-[#9AA8BC]">
              <li className="flex items-center justify-between rounded bg-[#0F141C] px-2.5 py-1.5 font-mono">
                <span className="text-[#ECF1F7]">public-avatar-packs</span>
                <span>Public | 30 MB | .vrm/.glb/.webp</span>
              </li>
              <li className="flex items-center justify-between rounded bg-[#0F141C] px-2.5 py-1.5 font-mono">
                <span className="text-[#ECF1F7]">public-office-props</span>
                <span>Public | 15 MB | Draco .glb</span>
              </li>
              <li className="flex items-center justify-between rounded bg-[#0F141C] px-2.5 py-1.5 font-mono">
                <span className="text-[#10B981]">private-workspace-artifacts</span>
                <span>Private RLS | 50 MB | Signed URL</span>
              </li>
            </ul>
          </div>

          <div className="rounded-lg border border-[#253041] bg-[#121720] p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#ECF1F7]">
              <Database className="h-4 w-4 text-[#38BDF8]" />
              <span>Standar Keamanan DB & Auth Terpasang</span>
            </div>
            <ul className="mt-3 space-y-1.5 text-xs text-[#9AA8BC]">
              <li>
                Migrasi SQL: <code className="text-[#ECF1F7]">supabase/migrations/0001_initial_agentic_office.sql</code>
              </li>
              <li>
                Server Auth: <code className="text-[#ECF1F7]">auth.getClaims()</code> Asymmetric JWT (bukan <code className="text-[#F43F5E]">getSession()</code>)
              </li>
              <li>
                Constraint DB: <code className="text-[#ECF1F7]">builder_role &lt;&gt; reviewer_role</code> &amp; <code className="text-[#ECF1F7]">rework_iteration_count &lt;= 3</code>
              </li>
              <li>
                Storage Upsert RLS: lengkap <code className="text-[#ECF1F7]">SELECT + INSERT + UPDATE (USING &amp; WITH CHECK)</code>
              </li>
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}
