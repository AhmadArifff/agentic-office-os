'use client';

import React, { useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Download,
  FileText,
  GitBranch,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { FULL_24_ROSTER, RoleTier } from '@/data/roster';
import type { SerializedOodaRun } from '@/lib/ooda/engine';
import type { WorkspaceRosterItem } from '@/components/command/AgentStatusRail';

interface MissionControlViewProps {
  oodaStage: string;
  reworkCount: number;
  activePrompt: string;
  onSelectHeroAgent: (agentId: string) => void;
  liveRuns?: SerializedOodaRun[];
  activeLiveRun?: SerializedOodaRun | null;
  rosterItems?: WorkspaceRosterItem[];
  activeFloorCount?: number;
  maxActiveFloor?: number;
  authenticated?: boolean;
  togglingRoleId?: string | null;
  onToggleRoleActive?: (roleId: string, nextActive: boolean) => void;
}

function formatMicrosUsd(micros: number): string {
  return `$${(micros / 1_000_000).toFixed(4)}`;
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
  liveRuns = [],
  activeLiveRun = null,
  rosterItems = [],
  activeFloorCount = 4,
  maxActiveFloor = 8,
  authenticated = false,
  togglingRoleId = null,
  onToggleRoleActive,
}: MissionControlViewProps) {
  const [tierFilter, setTierFilter] = useState<'all' | RoleTier>('all');
  const [expandedRunId, setExpandedRunId] = useState<string | null>(null);

  const rosterByRoleId = rosterItems.reduce(
    (acc, item) => {
      acc[item.roleId] = item;
      return acc;
    },
    {} as Record<string, WorkspaceRosterItem>
  );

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
              const isCurrent =
                oodaStage === node.id ||
                (node.id === 'act' && oodaStage === 'awaiting_approval');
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

        {/* Real Persisted OODA Runs & Downloadable Artifacts */}
        {liveRuns.length > 0 && (
          <section className="rounded-lg border border-[#253041] bg-[#121720]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#253041] px-4 py-3">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-[#38BDF8]" />
                <h2 className="text-sm font-semibold text-[#ECF1F7]">
                  Riwayat OODA Nyata & Artefak Privat ({liveRuns.length})
                </h2>
              </div>
              {activeLiveRun && (
                <span className="font-mono text-[11px] text-[#9AA8BC] tabular-nums">
                  Biaya Run Aktif: {formatMicrosUsd(activeLiveRun.estimatedCostMicros)}
                </span>
              )}
            </div>

            <div className="divide-y divide-[#253041]/70">
              {liveRuns.map((run) => {
                const task = run.tasks[0];
                const isExpanded =
                  expandedRunId === run.id ||
                  (expandedRunId === null && activeLiveRun?.id === run.id);
                const stageBadgeColor =
                  run.oodaStage === 'completed'
                    ? 'bg-[#10B981]/15 text-[#10B981]'
                    : run.oodaStage === 'halted'
                      ? 'bg-[#F43F5E]/15 text-[#FB7185]'
                      : 'bg-[#F59E0B]/15 text-[#F59E0B]';

                return (
                  <div key={run.id} className="p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full px-2 py-0.5 font-mono text-[10px] uppercase ${stageBadgeColor}`}
                          >
                            {run.oodaStage.replace('_', ' ')}
                          </span>
                          {task && (
                            <span className="font-mono text-[11px] text-[#9AA8BC]">
                              {task.builderName} != {task.reviewerName} | Revisi{' '}
                              {task.reworkIterationCount}/3
                            </span>
                          )}
                          <span className="font-mono text-[11px] text-[#7A8A9F] tabular-nums">
                            {formatMicrosUsd(run.estimatedCostMicros)}
                          </span>
                        </div>
                        <p className="mt-1.5 text-sm font-medium text-[#ECF1F7]">
                          {task?.title ?? run.goalPrompt}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {run.artifacts[0] && (
                          <a
                            href={run.artifacts[0].downloadUrl}
                            className="inline-flex items-center gap-1.5 rounded-md border border-[#253041] bg-[#18202C] px-2.5 py-1.5 text-xs font-medium text-[#38BDF8] transition-colors hover:border-[#38BDF8]"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>{run.artifacts[0].originalFilename}</span>
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedRunId(isExpanded ? '__none__' : run.id)
                          }
                          className="rounded-md border border-[#253041] bg-[#18202C] px-2.5 py-1.5 text-xs text-[#CBD5E1] hover:border-[#38BDF8]"
                        >
                          {isExpanded ? 'Tutup Draf' : 'Lihat Draf'}
                        </button>
                      </div>
                    </div>

                    {isExpanded && task?.draftOutput && (
                      <div className="mt-3 rounded-md border border-[#253041] bg-[#0B0F14] p-3">
                        <div className="mb-2 flex items-center justify-between font-mono text-[10px] uppercase text-[#7A8A9F]">
                          <span>Output Artefak ({task.builderName})</span>
                          <span>{run.handoffs.length} Handoff Tercatat</span>
                        </div>
                        <pre className="max-h-72 overflow-auto whitespace-pre-wrap font-mono text-xs leading-relaxed text-[#CBD5E1]">
                          {task.draftOutput}
                        </pre>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Complete 24-Role Hub Roster Directory */}
        <section className="rounded-lg border border-[#253041] bg-[#121720]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#253041] px-4 py-3">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[#38BDF8]" />
              <h2 className="text-sm font-semibold text-[#ECF1F7]">
                Direktori 24 Peran Agen (Active Pool 3D: {activeFloorCount}/{maxActiveFloor})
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
                {filteredRoster.map((role) => {
                  const dbItem = rosterByRoleId[role.roleId];
                  const isActive = dbItem
                    ? dbItem.isActiveOnFloor
                    : role.activeInPhase1;
                  const isBusy = togglingRoleId === role.roleId;

                  return (
                    <tr
                      key={role.roleId}
                      className="transition-colors hover:bg-[#18202C]/70"
                    >
                      <td className="px-4 py-2.5 font-semibold text-[#ECF1F7]">
                        {dbItem?.displayName ?? role.defaultName}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[#CBD5E1]">
                        {role.roleId}
                      </td>
                      <td className="px-4 py-2.5 font-mono uppercase text-[#9AA8BC]">
                        {role.tier}
                      </td>
                      <td className="px-4 py-2.5 text-[#9AA8BC]">{role.summary}</td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          {role.activeInPhase1 && (
                            <button
                              type="button"
                              onClick={() =>
                                onSelectHeroAgent(role.defaultName.toLowerCase())
                              }
                              className="inline-flex items-center gap-1 rounded bg-[#38BDF8]/15 px-2 py-0.5 font-mono text-[11px] text-[#38BDF8] hover:bg-[#38BDF8]/25"
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              Fokus 3D
                            </button>
                          )}
                          {authenticated && onToggleRoleActive ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                onToggleRoleActive(role.roleId, !isActive)
                              }
                              className={`rounded px-2 py-0.5 font-mono text-[11px] transition-colors disabled:opacity-50 ${
                                isActive
                                  ? 'bg-[#10B981]/15 text-[#10B981] hover:bg-[#10B981]/25'
                                  : 'border border-[#253041] bg-[#18202C] text-[#9AA8BC] hover:border-[#38BDF8] hover:text-[#ECF1F7]'
                              }`}
                            >
                              {isActive ? 'Aktif di Lantai' : 'Aktifkan'}
                            </button>
                          ) : (
                            <span
                              className={`font-mono text-[11px] ${
                                isActive ? 'text-[#10B981]' : 'text-[#7A8A9F]'
                              }`}
                            >
                              {isActive ? 'Aktif di 3D' : 'Standby'}
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
