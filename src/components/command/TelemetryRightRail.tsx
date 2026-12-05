'use client';

import React, { useMemo } from 'react';
import { BarChart3, GitBranch, Network } from 'lucide-react';
import type { SerializedOodaRun } from '@/lib/ooda/engine';

interface TelemetryRightRailProps {
  oodaStage: string;
  reworkCount: number;
  liveRuns: SerializedOodaRun[];
  activeLiveRun: SerializedOodaRun | null;
}

const HUB_NODES = [
  { id: 'strategy', label: 'STRAT', x: 110, y: 24, color: '#38BDF8' },
  { id: 'code', label: 'CODE', x: 186, y: 66, color: '#60A5FA' },
  { id: 'qa', label: 'QA', x: 162, y: 132, color: '#C084FC' },
  { id: 'design', label: 'DSGN', x: 58, y: 132, color: '#F59E0B' },
  { id: 'data', label: 'DATA', x: 34, y: 66, color: '#10B981' },
] as const;

function roleToHubId(role: string): string {
  if (
    role.includes('triage') ||
    role.includes('goal') ||
    role.includes('problem') ||
    role.includes('synthesis') ||
    role.includes('critic') ||
    role.includes('escalation') ||
    role.includes('deadlock') ||
    role.includes('product') ||
    role.includes('business')
  ) {
    return 'strategy';
  }
  if (
    role.includes('backend') ||
    role.includes('frontend') ||
    role.includes('web3') ||
    role.includes('ai-engineer')
  ) {
    return 'code';
  }
  if (
    role.includes('ml-vision') ||
    role.includes('domain-retriever') ||
    role.includes('data-cross')
  ) {
    return 'data';
  }
  if (
    role.includes('ui-ux') ||
    role.includes('multimedia') ||
    role.includes('copywriter')
  ) {
    return 'design';
  }
  return 'qa';
}

export function TelemetryRightRail({
  oodaStage,
  reworkCount,
  liveRuns,
  activeLiveRun,
}: TelemetryRightRailProps) {
  const activeEdges = useMemo(() => {
    const pairs = new Set<string>();
    if (activeLiveRun && activeLiveRun.handoffs.length > 0) {
      activeLiveRun.handoffs.forEach((h) => {
        const a = roleToHubId(h.fromRole);
        const b = roleToHubId(h.toRole);
        if (a !== b) pairs.add([a, b].sort().join(':'));
      });
    } else if (oodaStage === 'orient') {
      pairs.add(['code', 'strategy'].join(':'));
    } else if (oodaStage === 'decide') {
      pairs.add(['code', 'qa'].join(':'));
    } else if (oodaStage === 'act' || oodaStage === 'awaiting_approval' || oodaStage === 'completed') {
      pairs.add(['code', 'strategy'].join(':'));
      pairs.add(['code', 'qa'].join(':'));
      pairs.add(['qa', 'strategy'].join(':'));
    }
    return pairs;
  }, [activeLiveRun, oodaStage]);

  const handoffCounts = useMemo(() => {
    const chrono = [...liveRuns].reverse().slice(-8);
    return chrono.map((r, i) => ({
      id: r.id,
      label: `#${i + 1}`,
      handoffs: r.handoffs.length,
      costMicros: r.estimatedCostMicros,
    }));
  }, [liveRuns]);

  const totalCostMicros = useMemo(
    () => liveRuns.reduce((sum, r) => sum + r.estimatedCostMicros, 0),
    [liveRuns]
  );

  const maxHandoffs = Math.max(4, ...handoffCounts.map((c) => c.handoffs));

  const pipelineStage = oodaStage.toLowerCase();
  const isObserve = pipelineStage === 'observe';
  const isBuild = pipelineStage === 'orient';
  const isQa = pipelineStage === 'decide' || pipelineStage === 'act' || pipelineStage === 'awaiting_approval';
  const isFinished = pipelineStage === 'completed';
  const isHalted = pipelineStage === 'halted';

  return (
    <aside
      aria-label="Network Topology, Telemetry, and Task Pipeline"
      className="flex h-full w-64 shrink-0 flex-col border-l border-[#253041] bg-[#121720] text-[#ECF1F7] xl:w-72"
    >
      {/* 1. AGENT NETWORK TOPOLOGY (5 Spatial Hubs) */}
      <div className="border-b border-[#253041] p-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#ECF1F7]">
            <Network className="h-3.5 w-3.5 text-[#38BDF8]" />
            <span>Jejaring 5 Zona</span>
          </div>
          <span className="font-mono text-[10px] text-[#9AA8BC] tabular-nums">
            {activeEdges.size} Jalur Aktif
          </span>
        </div>

        <svg
          viewBox="0 0 220 156"
          className="mt-2 h-36 w-full rounded-md border border-[#253041]/80 bg-[#0B0F14]"
          role="img"
          aria-label="Graf topologi jejaring delegasi 5 zona kantor AI"
        >
          {/* Full mesh background lines */}
          {HUB_NODES.map((a, i) =>
            HUB_NODES.slice(i + 1).map((b) => {
              const key = [a.id, b.id].sort().join(':');
              const active = activeEdges.has(key);
              return (
                <line
                  key={key}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke={active ? '#38BDF8' : '#253041'}
                  strokeWidth={active ? '2' : '1'}
                  strokeOpacity={active ? '0.95' : '0.65'}
                />
              );
            })
          )}

          {/* Hub nodes */}
          {HUB_NODES.map((node) => (
            <g key={node.id}>
              <circle
                cx={node.x}
                cy={node.y}
                r="14"
                fill="#121720"
                stroke={node.color}
                strokeWidth="1.75"
              />
              <text
                x={node.x}
                y={node.y + 3.5}
                textAnchor="middle"
                fill="#ECF1F7"
                fontSize="8"
                fontFamily="monospace"
                fontWeight="700"
              >
                {node.label}
              </text>
            </g>
          ))}
        </svg>
      </div>

      {/* 2. HANDOFF & COST TELEMETRY */}
      <div className="flex-1 space-y-3 overflow-y-auto border-b border-[#253041] p-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#ECF1F7]">
            <BarChart3 className="h-3.5 w-3.5 text-[#60A5FA]" />
            <span>Handoff Per Siklus</span>
          </div>
          <span className="font-mono text-[10px] text-[#9AA8BC] tabular-nums">
            {liveRuns.length} Run
          </span>
        </div>

        <div className="rounded-md border border-[#253041]/80 bg-[#0B0F14] p-2.5">
          {handoffCounts.length > 0 ? (
            <div className="flex h-24 items-end gap-1.5">
              {handoffCounts.map((item) => {
                const heightPct = Math.max(
                  14,
                  Math.round((item.handoffs / maxHandoffs) * 100)
                );
                return (
                  <div
                    key={item.id}
                    className="flex flex-1 flex-col items-center gap-1"
                    title={`Run ${item.label}: ${item.handoffs} handoff`}
                  >
                    <span className="font-mono text-[9px] text-[#9AA8BC] tabular-nums">
                      {item.handoffs}
                    </span>
                    <div className="flex h-16 w-full items-end rounded-sm bg-[#121720] p-0.5">
                      <div
                        className="w-full rounded-sm bg-[#60A5FA]"
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="font-mono text-[9px] text-[#7A8A9F]">
                      {item.label}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="py-5 text-center text-[11px] text-[#7A8A9F]">
              Menunggu eksekusi OODA nyata pertama di workspace.
            </p>
          )}
        </div>

        {/* Real Cumulative BYOK Cost Card */}
        <div className="rounded-md border border-[#253041]/80 bg-[#0F141C] p-2.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-[#9AA8BC]">Estimasi Biaya BYOK</span>
            <span className="font-mono font-semibold text-[#ECF1F7] tabular-nums">
              ${(totalCostMicros / 1_000_000).toFixed(4)}
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[11px]">
            <span className="text-[#9AA8BC]">Circuit Breaker</span>
            <span
              className={`font-mono font-semibold tabular-nums ${
                reworkCount >= 3 ? 'text-[#FB7185]' : 'text-[#10B981]'
              }`}
            >
              {reworkCount} / 3 Revisi
            </span>
          </div>
        </div>
      </div>

      {/* 3. TASK PIPELINE FLOWCHART */}
      <div className="p-3">
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#ECF1F7]">
            <GitBranch className="h-3.5 w-3.5 text-[#10B981]" />
            <span>Task Pipeline</span>
          </div>
          <span className="font-mono text-[10px] uppercase text-[#38BDF8]">
            {pipelineStage.replace('_', ' ')}
          </span>
        </div>

        <div className="rounded-md border border-[#253041]/80 bg-[#0B0F14] p-2.5 font-mono text-[10px]">
          <div className="grid grid-cols-3 items-center gap-1.5 text-center">
            <div
              className={`rounded border px-1.5 py-1.5 ${
                isObserve
                  ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-[#ECF1F7]'
                  : 'border-[#253041] bg-[#121720] text-[#9AA8BC]'
              }`}
            >
              OBSERVE
            </div>
            <div
              className={`rounded border px-1.5 py-1.5 ${
                isBuild
                  ? 'border-[#60A5FA] bg-[#60A5FA]/15 text-[#ECF1F7]'
                  : 'border-[#253041] bg-[#121720] text-[#9AA8BC]'
              }`}
            >
              BUILD
            </div>
            <div
              className={`rounded border px-1.5 py-1.5 ${
                isQa
                  ? 'border-[#C084FC] bg-[#C084FC]/15 text-[#ECF1F7]'
                  : 'border-[#253041] bg-[#121720] text-[#9AA8BC]'
              }`}
            >
              QA GATE
            </div>
          </div>

          <div className="mt-2 grid grid-cols-2 gap-1.5 text-center">
            <div
              className={`rounded border px-2 py-1.5 ${
                isHalted || reworkCount > 0
                  ? 'border-[#F43F5E]/80 bg-[#F43F5E]/15 text-[#FB7185]'
                  : 'border-[#253041] bg-[#121720] text-[#7A8A9F]'
              }`}
            >
              REWORK ({reworkCount}/3)
            </div>
            <div
              className={`rounded border px-2 py-1.5 ${
                isFinished
                  ? 'border-[#10B981] bg-[#10B981]/15 text-[#10B981]'
                  : 'border-[#253041] bg-[#121720] text-[#7A8A9F]'
              }`}
            >
              FINISHED
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
