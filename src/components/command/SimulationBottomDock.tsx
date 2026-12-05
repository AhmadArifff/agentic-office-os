'use client';

import React, { useMemo } from 'react';
import { Radio, Terminal, TrendingUp } from 'lucide-react';
import type { ActivityLogEntry } from '@/components/AgentInspector';
import type { SerializedOodaRun } from '@/lib/ooda/engine';

interface SimulationBottomDockProps {
  logs: ActivityLogEntry[];
  liveRuns: SerializedOodaRun[];
  sseConnected: boolean;
}

function extractScoreSeries(runs: SerializedOodaRun[]): Array<{
  label: string;
  score: number;
}> {
  const chronological = [...runs].reverse();
  const points: Array<{ label: string; score: number }> = [];

  chronological.forEach((run, idx) => {
    const notes = run.tasks[0]?.reviewNotes;
    if (!notes) return;
    try {
      const parsed = JSON.parse(notes) as { score?: number };
      if (typeof parsed.score === 'number') {
        points.push({
          label: `#${idx + 1}`,
          score: Math.max(0, Math.min(100, Math.round(parsed.score))),
        });
      }
    } catch {
      // Skip unparseable review note
    }
  });

  return points;
}

export function SimulationBottomDock({
  logs,
  liveRuns,
  sseConnected,
}: SimulationBottomDockProps) {
  const scoreSeries = useMemo(() => extractScoreSeries(liveRuns), [liveRuns]);

  const latestScore =
    scoreSeries.length > 0 ? scoreSeries[scoreSeries.length - 1].score : null;

  // Build crisp SVG polyline & area paths for the QA Score trend
  const chartPaths = useMemo(() => {
    if (scoreSeries.length === 0) return null;
    const w = 260;
    const h = 76;
    const padX = 8;
    const padY = 8;
    const usableW = w - padX * 2;
    const usableH = h - padY * 2;

    const coords = scoreSeries.map((pt, i) => {
      const x =
        scoreSeries.length === 1
          ? padX + usableW / 2
          : padX + (i / (scoreSeries.length - 1)) * usableW;
      const y = padY + ((100 - pt.score) / 100) * usableH;
      return { x, y, ...pt };
    });

    const line = coords
      .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(' ');
    const area =
      coords.length >= 2
        ? `${line} L ${coords[coords.length - 1].x.toFixed(1)} ${(h - padY).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(h - padY).toFixed(1)} Z`
        : '';

    return { coords, line, area, w, h };
  }, [scoreSeries]);

  return (
    <section
      aria-label="Live Simulation Log dan Tren Performa"
      className="grid h-40 shrink-0 grid-cols-1 border-t border-[#253041] bg-[#121720] text-[#ECF1F7] md:grid-cols-12"
    >
      {/* Left: LIVE SIMULATION LOG (7 cols) */}
      <div className="flex min-h-0 flex-col border-b border-[#253041] md:col-span-7 md:border-b-0 md:border-r">
        <div className="flex items-center justify-between border-b border-[#253041]/80 bg-[#0F141C] px-3 py-1.5">
          <div className="flex items-center gap-1.5">
            <Terminal className="h-3.5 w-3.5 text-[#38BDF8]" />
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#ECF1F7]">
              Live Simulation Log
            </span>
          </div>
          <span
            className={`inline-flex items-center gap-1 font-mono text-[10px] ${
              sseConnected ? 'text-[#10B981]' : 'text-[#9AA8BC]'
            }`}
          >
            <Radio className="h-3 w-3" />
            <span>{sseConnected ? 'SSE Live' : 'Local Stream'}</span>
          </span>
        </div>

        <div className="flex-1 space-y-1 overflow-y-auto px-3 py-2 font-mono text-[11px]">
          {logs.slice(0, 14).map((entry) => {
            const agentColor =
              entry.tone === 'alert'
                ? 'text-[#FB7185]'
                : entry.tone === 'qa'
                  ? 'text-[#10B981]'
                  : entry.tone === 'build'
                    ? 'text-[#F59E0B]'
                    : 'text-[#38BDF8]';

            return (
              <div
                key={entry.id}
                className="flex items-baseline gap-2 leading-snug"
              >
                <span className="shrink-0 text-[10px] text-[#7A8A9F] tabular-nums">
                  [{entry.time}]
                </span>
                <span className={`shrink-0 font-semibold ${agentColor}`}>
                  {entry.agentName.toUpperCase()}:
                </span>
                <span className="truncate text-[#CBD5E1]" title={entry.text}>
                  {entry.text}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Right: TREN PERFORMA KERJA (5 cols) */}
      <div className="hidden min-h-0 flex-col md:col-span-5 md:flex">
        <div className="flex items-center justify-between border-b border-[#253041]/80 bg-[#0F141C] px-3 py-1.5">
          <div className="flex items-center gap-1.5">
            <TrendingUp className="h-3.5 w-3.5 text-[#10B981]" />
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#ECF1F7]">
              Tren Skor QA OODA
            </span>
          </div>
          <span className="font-mono text-[10px] text-[#38BDF8] tabular-nums">
            {latestScore !== null ? `Terbaru: ${latestScore}%` : '0 Run Nyata'}
          </span>
        </div>

        <div className="flex flex-1 items-center justify-center px-3 py-2">
          {chartPaths ? (
            <svg
              viewBox={`0 0 ${chartPaths.w} ${chartPaths.h}`}
              className="h-full w-full"
              role="img"
              aria-label="Grafik tren skor audit QA lintas eksekusi OODA"
            >
              {/* Subtle horizontal reference lines (50%, 100%) */}
              <line
                x1="8"
                y1="8"
                x2="252"
                y2="8"
                stroke="#253041"
                strokeDasharray="3 3"
                strokeWidth="1"
              />
              <line
                x1="8"
                y1="38"
                x2="252"
                y2="38"
                stroke="#253041"
                strokeDasharray="3 3"
                strokeWidth="1"
              />
              <line
                x1="8"
                y1="68"
                x2="252"
                y2="68"
                stroke="#253041"
                strokeWidth="1"
              />

              {chartPaths.area && (
                <path d={chartPaths.area} fill="#38BDF8" fillOpacity="0.14" />
              )}
              <path
                d={chartPaths.line}
                fill="none"
                stroke="#38BDF8"
                strokeWidth="2"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              {chartPaths.coords.map((pt) => (
                <g key={pt.label}>
                  <circle cx={pt.x} cy={pt.y} r="3.2" fill="#10B981" />
                </g>
              ))}
            </svg>
          ) : (
            <div className="text-center">
              <p className="text-xs font-medium text-[#CBD5E1]">
                Belum ada riwayat skor OODA nyata
              </p>
              <p className="mt-1 text-[11px] text-[#7A8A9F]">
                Simpan kunci Gemini di BYOK Vault lalu kirim brief untuk merekam
                tren QA real-time.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
