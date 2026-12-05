'use client';

import React from 'react';
import { Activity, Check, Shield, Users } from 'lucide-react';
import {
  AgentAnimState,
  FULL_24_ROSTER,
  HERO_AGENTS,
  RoleTier,
} from '@/data/roster';
import type { SerializedOodaRun } from '@/lib/ooda/engine';

export interface WorkspaceRosterItem {
  id: string;
  roleId: string;
  tier: string;
  displayName: string;
  skinPack?: string;
  avatarUrl?: string;
  avatarExt?: 'vrm' | 'glb';
  avatarLabel?: string | null;
  equippedSkills?: string[];
  isActiveOnFloor: boolean;
  zone: string;
  summary: string;
}

interface AgentStatusRailProps {
  selectedAgentId: string;
  agentStates: Record<string, AgentAnimState>;
  onFocusHeroAgent: (agentId: string) => void;
  rosterItems: WorkspaceRosterItem[];
  activeFloorCount: number;
  maxActiveFloor: number;
  authenticated: boolean;
  togglingRoleId: string | null;
  onToggleRoleActive: (roleId: string, nextActive: boolean) => void;
  liveRuns: SerializedOodaRun[];
  npcActivities?: Record<string, string>;
}

const TIER_ACCENT: Record<RoleTier | string, string> = {
  orchestration: '#38BDF8',
  builders: '#60A5FA',
  reviewers: '#C084FC',
  governance: '#F59E0B',
};

function stateToActivityPercent(state: AgentAnimState): number {
  switch (state) {
    case 'WORKING':
    case 'WALKING_HANDOFF':
      return 92;
    case 'REVIEWING':
      return 86;
    case 'THINKING':
      return 72;
    case 'WAITING_APPROVAL':
      return 60;
    case 'CELEBRATING':
      return 100;
    default:
      return 18;
  }
}

function stateBadgeColor(state: AgentAnimState): string {
  switch (state) {
    case 'WORKING':
    case 'WALKING_HANDOFF':
      return '#F59E0B';
    case 'REVIEWING':
    case 'CELEBRATING':
      return '#10B981';
    case 'WAITING_APPROVAL':
      return '#FB7185';
    case 'THINKING':
      return '#38BDF8';
    default:
      return '#7A8A9F';
  }
}

function parseReviewScore(reviewNotes: string | null): {
  verdict: string;
  score: number;
} | null {
  if (!reviewNotes) return null;
  try {
    const parsed = JSON.parse(reviewNotes) as {
      verdict?: string;
      score?: number;
    };
    if (typeof parsed.score === 'number') {
      return {
        verdict: parsed.verdict ?? 'approved',
        score: parsed.score,
      };
    }
  } catch {
    return null;
  }
  return null;
}

export function AgentStatusRail({
  selectedAgentId,
  agentStates,
  onFocusHeroAgent,
  rosterItems,
  activeFloorCount,
  maxActiveFloor,
  authenticated,
  togglingRoleId,
  onToggleRoleActive,
  liveRuns,
  npcActivities = {},
}: AgentStatusRailProps) {
  const effectiveRoster: WorkspaceRosterItem[] =
    rosterItems.length > 0
      ? rosterItems
      : FULL_24_ROSTER.map((r) => ({
          id: r.roleId,
          roleId: r.roleId,
          tier: r.tier,
          displayName: r.defaultName,
          isActiveOnFloor: r.activeInPhase1,
          zone: r.zone,
          summary: r.summary,
        }));

  const effectiveActiveCount =
    rosterItems.length > 0
      ? activeFloorCount
      : effectiveRoster.filter((r) => r.isActiveOnFloor).length;

  const reviewedRuns = liveRuns
    .map((r) => parseReviewScore(r.tasks[0]?.reviewNotes ?? null))
    .filter((v): v is { verdict: string; score: number } => v !== null);

  const qaPassRate =
    reviewedRuns.length > 0
      ? Math.round(
          (reviewedRuns.filter((v) => v.verdict === 'approved').length /
            reviewedRuns.length) *
            100
        )
      : null;

  const completedRuns = liveRuns.filter(
    (r) => r.oodaStage === 'completed'
  ).length;
  const completionRate =
    liveRuns.length > 0
      ? Math.round((completedRuns / liveRuns.length) * 100)
      : null;

  const floorUtilPct = Math.round((effectiveActiveCount / maxActiveFloor) * 100);

  return (
    <aside
      aria-label="Agent Status Rail"
      className="flex h-full w-64 shrink-0 flex-col border-r border-[#253041] bg-[#121720] text-[#ECF1F7] xl:w-72"
    >
      {/* Top Header */}
      <div className="flex items-center justify-between border-b border-[#253041] px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <Users className="h-3.5 w-3.5 text-[#38BDF8]" />
          <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#ECF1F7]">
            Agent Status
          </span>
        </div>
        <span className="rounded border border-[#253041] bg-[#18202C] px-1.5 py-0.5 font-mono text-[10px] text-[#38BDF8] tabular-nums">
          {effectiveActiveCount}/{maxActiveFloor} Aktif
        </span>
      </div>

      {/* Hero Agents Live Activity Cards */}
      <div className="space-y-1.5 border-b border-[#253041] p-3">
        <div className="flex items-center justify-between font-mono text-[10px] uppercase text-[#7A8A9F]">
          <span>Skuad 3D Utama</span>
          <span>Aktivitas</span>
        </div>

        {HERO_AGENTS.map((hero) => {
          const state = agentStates[hero.id] ?? hero.initialState;
          const pct = stateToActivityPercent(state);
          const badgeHex = stateBadgeColor(state);
          const isSelected = hero.id === selectedAgentId;
          const rosterMatch = effectiveRoster.find(
            (r) => r.roleId === hero.roleId
          );
          const shownName = rosterMatch?.displayName ?? hero.name;

          return (
            <button
              key={hero.id}
              type="button"
              onClick={() => onFocusHeroAgent(hero.id)}
              className={`w-full rounded-md border p-2 text-left transition-colors ${
                isSelected
                  ? 'border-[#38BDF8] bg-[#18202C]'
                  : 'border-[#253041]/80 bg-[#0F141C] hover:border-[#3B4B64]'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <div
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border font-mono text-xs font-bold"
                  style={{
                    borderColor: `${hero.accentHex}66`,
                    backgroundColor: '#121720',
                    color: hero.accentHex,
                  }}
                >
                  {shownName.slice(0, 2).toUpperCase()}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate text-xs font-semibold text-[#ECF1F7]">
                      {shownName}
                    </span>
                    <span
                      className="font-mono text-[10px] font-medium tabular-nums"
                      style={{ color: badgeHex }}
                    >
                      {pct}%
                    </span>
                  </div>

                  <div className="mt-1 flex items-center justify-between gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#1E293B]">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: badgeHex,
                        }}
                      />
                    </div>
                    <span className="shrink-0 font-mono text-[9px] uppercase text-[#9AA8BC]">
                      {state.replace('_', ' ')}
                    </span>
                  </div>
                  {npcActivities[hero.id] && (
                    <div className="mt-1 truncate font-mono text-[9px] text-[#38BDF8]">
                      {npcActivities[hero.id]}
                    </div>
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Real Workspace Efficiency Metrics (Zero Dummy Labels) */}
      <div className="space-y-2.5 border-b border-[#253041] px-3.5 py-3">
        <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#9AA8BC]">
          <Activity className="h-3 w-3 text-[#38BDF8]" />
          <span>Metrik Operasional Nyata</span>
        </div>

        <div className="space-y-2 text-[11px]">
          <div>
            <div className="flex items-center justify-between text-[#CBD5E1]">
              <span>Active Pool 3D</span>
              <span className="font-mono text-[#38BDF8] tabular-nums">
                {effectiveActiveCount}/{maxActiveFloor} ({floorUtilPct}%)
              </span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#1E293B]">
              <div
                className="h-full rounded-full bg-[#38BDF8] transition-all"
                style={{ width: `${floorUtilPct}%` }}
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-[#CBD5E1]">
              <span>QA Pass Rate</span>
              <span className="font-mono text-[#10B981] tabular-nums">
                {qaPassRate !== null ? `${qaPassRate}%` : 'Belum ada run'}
              </span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#1E293B]">
              <div
                className="h-full rounded-full bg-[#10B981] transition-all"
                style={{ width: `${qaPassRate ?? 0}%` }}
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-[#CBD5E1]">
              <span>Rilis Selesai</span>
              <span className="font-mono text-[#F59E0B] tabular-nums">
                {completionRate !== null
                  ? `${completedRuns}/${liveRuns.length} (${completionRate}%)`
                  : 'Mode Demo'}
              </span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#1E293B]">
              <div
                className="h-full rounded-full bg-[#F59E0B] transition-all"
                style={{ width: `${completionRate ?? 0}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Compact 24-Roster Index + Active Pool Toggle */}
      <div className="flex min-h-0 flex-1 flex-col p-3">
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#9AA8BC]">
            <Shield className="h-3 w-3 text-[#C084FC]" />
            <span>Direktori 24 Agen</span>
          </div>
          <span className="font-mono text-[10px] text-[#7A8A9F]">
            {authenticated ? 'Klik toggle' : 'Login untuk ubah'}
          </span>
        </div>

        <div className="flex-1 space-y-1 overflow-y-auto pr-1">
          {effectiveRoster.map((item) => {
            const dotColor = TIER_ACCENT[item.tier] ?? '#38BDF8';
            const isToggling = togglingRoleId === item.roleId;

            return (
              <div
                key={item.roleId}
                className="flex items-center justify-between gap-2 rounded border border-[#253041]/60 bg-[#0F141C] px-2 py-1 text-[11px]"
              >
                <div className="flex min-w-0 items-center gap-1.5">
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{
                      backgroundColor: item.isActiveOnFloor ? dotColor : '#475569',
                    }}
                  />
                  <span className="truncate font-medium text-[#ECF1F7]">
                    {item.displayName}
                  </span>
                  <span className="hidden truncate font-mono text-[9px] text-[#7A8A9F] xl:inline">
                    {item.roleId.split('-')[0]}
                  </span>
                </div>

                {authenticated ? (
                  <button
                    type="button"
                    disabled={isToggling}
                    onClick={() =>
                      onToggleRoleActive(item.roleId, !item.isActiveOnFloor)
                    }
                    className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[9px] uppercase transition-colors disabled:opacity-50 ${
                      item.isActiveOnFloor
                        ? 'bg-[#10B981]/20 text-[#10B981] hover:bg-[#10B981]/30'
                        : 'bg-[#18202C] text-[#9AA8BC] hover:text-[#ECF1F7]'
                    }`}
                  >
                    {item.isActiveOnFloor ? (
                      <span className="inline-flex items-center gap-0.5">
                        <Check className="h-2.5 w-2.5" />
                        ON
                      </span>
                    ) : (
                      'OFF'
                    )}
                  </button>
                ) : (
                  <span
                    className={`shrink-0 font-mono text-[9px] uppercase ${
                      item.isActiveOnFloor ? 'text-[#10B981]' : 'text-[#7A8A9F]'
                    }`}
                  >
                    {item.isActiveOnFloor ? 'ON' : 'STBY'}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
