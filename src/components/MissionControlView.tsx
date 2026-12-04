'use client';

import React, { useState } from 'react';
import {
  Activity,
  CheckCircle2,
  GitBranch,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { FULL_24_ROSTER, RoleTier } from '@/data/roster';

interface MissionControlViewProps {
  oodaStage: string;
  reworkCount: number;
  activePrompt: string;
  onSelectHeroAgent: (agentId: string) => void;
}

const OODA_NODES = [
  { id: 'observe', label: '1. Observe', owner: 'Aria (Lobby)', desc: 'Menerima brief & kunci constraint' },
  { id: 'orient', label: '2. Orient', owner: 'Raka (Build Lab)', desc: 'Cek skema DB & Storage RLS' },
  { id: 'decide', label: '3. Decide', owner: 'Bima (QA Vault)', desc: 'Review independen (No Self-Review)' },
  { id: 'act', label: '4. Act & Gate', owner: 'Arga (Boardroom)', desc: 'Delivery Gate & persetujuan Founder' },
];

export function MissionControlView({
  oodaStage,
  reworkCount,
  activePrompt,
  onSelectHeroAgent,
}: MissionControlViewProps) {
  const [tierFilter, setTierFilter] = useState<'all' | RoleTier>('all');

  const filteredRoster =
    tierFilter === 'all'
      ? FULL_24_ROSTER
      : FULL_24_ROSTER.filter((r) => r.tier === tierFilter);

  return (
    <div className="h-full overflow-y-auto bg-[#0B0F14] p-6 text-[#ECF1F7]">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Top Operational Summary Strip */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#253041] pb-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#38BDF8]">
              Mission Control // OODA Orchestrator
            </p>
            <h1 className="mt-1 text-xl font-semibold tracking-tight text-[#ECF1F7]">
              Status Eksekusi & Peta 24 Peran Hub
            </h1>
            <p className="mt-1 text-sm text-[#9AA8BC]">
              Brief aktif: <span className="text-[#ECF1F7]">{activePrompt}</span>
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <div className="rounded-md border border-[#253041] bg-[#121720] px-3 py-2">
              <div className="font-mono text-[10px] uppercase text-[#7A8A9F]">
                No Self-Review
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 text-xs font-semibold text-[#10B981]">
                <ShieldCheck className="h-3.5 w-3.5" />
                Raka != Bima (Locked DB)
              </div>
            </div>

            <div className="rounded-md border border-[#253041] bg-[#121720] px-3 py-2">
              <div className="font-mono text-[10px] uppercase text-[#7A8A9F]">
                Circuit Breaker
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 font-mono text-xs font-semibold text-[#ECF1F7]">
                <Activity className="h-3.5 w-3.5 text-[#38BDF8]" />
                {reworkCount} / 3 Rework
              </div>
            </div>
          </div>
        </div>

        {/* OODA Live Stage Flow */}
        <section>
          <div className="mb-3 flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-[#9AA8BC]">
            <GitBranch className="h-4 w-4 text-[#38BDF8]" />
            <span>Siklus OODA Aktif (Stage: {oodaStage.toUpperCase()})</span>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
            {OODA_NODES.map((node) => {
              const isCurrent = oodaStage === node.id;
              return (
                <div
                  key={node.id}
                  className={`rounded-lg border p-4 ${
                    isCurrent
                      ? 'border-[#38BDF8] bg-[#18202C]'
                      : 'border-[#253041] bg-[#121720]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-[#ECF1F7]">
                      {node.label}
                    </span>
                    {isCurrent && (
                      <span className="rounded-full bg-[#38BDF8]/20 px-2 py-0.5 font-mono text-[10px] text-[#38BDF8]">
                        ACTIVE
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-xs font-medium text-[#CBD5E1]">
                    {node.owner}
                  </p>
                  <p className="mt-1 text-xs text-[#9AA8BC]">{node.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Complete 24-Role Hub Roster Directory */}
        <section className="rounded-lg border border-[#253041] bg-[#121720]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#253041] px-4 py-3">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[#38BDF8]" />
              <h2 className="text-sm font-semibold text-[#ECF1F7]">
                Direktori 24 Peran Agen (4 Hero Aktif Fase 1 + 20 Slot Fase 2)
              </h2>
            </div>

            <div className="flex flex-wrap gap-1">
              {(['all', 'orchestration', 'builders', 'reviewers', 'governance'] as const).map(
                (t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTierFilter(t)}
                    className={`rounded-md px-2.5 py-1 font-mono text-[11px] uppercase transition-colors ${
                      tierFilter === t
                        ? 'bg-[#38BDF8] font-semibold text-[#0B0F14]'
                        : 'bg-[#18202C] text-[#9AA8BC] hover:text-[#ECF1F7]'
                    }`}
                  >
                    {t}
                  </button>
                )
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#253041] bg-[#0F141C] font-mono text-[11px] uppercase text-[#7A8A9F]">
                  <th className="px-4 py-2.5">Karakter</th>
                  <th className="px-4 py-2.5">Role ID</th>
                  <th className="px-4 py-2.5">Tier</th>
                  <th className="px-4 py-2.5">Tugas Utama</th>
                  <th className="px-4 py-2.5">Status 3D Floor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#253041]/60">
                {filteredRoster.map((role) => (
                  <tr
                    key={role.roleId}
                    className="transition-colors hover:bg-[#18202C]/70"
                  >
                    <td className="px-4 py-2.5 font-semibold text-[#ECF1F7]">
                      {role.defaultName}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[#CBD5E1]">
                      {role.roleId}
                    </td>
                    <td className="px-4 py-2.5 font-mono uppercase text-[#9AA8BC]">
                      {role.tier}
                    </td>
                    <td className="px-4 py-2.5 text-[#9AA8BC]">{role.summary}</td>
                    <td className="px-4 py-2.5">
                      {role.activeInPhase1 ? (
                        <button
                          type="button"
                          onClick={() =>
                            onSelectHeroAgent(role.defaultName.toLowerCase())
                          }
                          className="inline-flex items-center gap-1 rounded bg-[#10B981]/15 px-2 py-0.5 font-mono text-[11px] text-[#10B981] hover:bg-[#10B981]/25"
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          Aktif di 3D (Lihat)
                        </button>
                      ) : (
                        <span className="font-mono text-[11px] text-[#7A8A9F]">
                          Fase 2 Roster
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
