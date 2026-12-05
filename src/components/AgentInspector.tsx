'use client';

import React from 'react';
import {
  CheckCircle2,
  Cpu,
  Footprints,
  Hand,
  Laptop,
  SearchCheck,
  Sparkles,
  User,
} from 'lucide-react';
import { AgentAnimState, HeroAgentConfig } from '@/data/roster';

export interface ActivityLogEntry {
  id: string;
  time: string;
  agentName: string;
  text: string;
  tone: 'info' | 'build' | 'qa' | 'alert';
}

interface AgentInspectorProps {
  agent: HeroAgentConfig;
  currentState: AgentAnimState;
  onChangeState: (agentId: string, nextState: AgentAnimState) => void;
  onFocusCamera: (agentId: string) => void;
  onTriggerWalkTest: (agentId: string) => void;
  logs: ActivityLogEntry[];
  customSkinLabel?: string;
  currentActivity?: string;
  displayNameOverride?: string;
  equippedSkillsOverride?: string[];
}

const POSE_BUTTONS: {
  state: AgentAnimState;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { state: 'WORKING', label: 'Mengetik', icon: Laptop },
  { state: 'IDLE', label: 'Berdiri', icon: User },
  { state: 'REVIEWING', label: 'Review', icon: SearchCheck },
  { state: 'WAITING_APPROVAL', label: 'Angkat Tangan', icon: Hand },
  { state: 'CELEBRATING', label: 'Selesai', icon: Sparkles },
];

export function AgentInspector({
  agent,
  currentState,
  onChangeState,
  onFocusCamera,
  onTriggerWalkTest,
  logs,
  customSkinLabel,
  currentActivity,
  displayNameOverride,
  equippedSkillsOverride,
}: AgentInspectorProps) {
  const effectiveName = displayNameOverride ?? agent.name;
  const effectiveSkills = equippedSkillsOverride ?? agent.skills;
  return (
    <aside className="flex h-full flex-col border-l border-[#253041] bg-[#121720] text-[#ECF1F7]">
      {/* Agent Identity Header */}
      <div className="border-b border-[#253041] p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: agent.accentHex }}
              />
              <h2 className="text-base font-semibold tracking-tight text-[#ECF1F7]">
                {effectiveName}
              </h2>
              <span className="rounded bg-[#18202C] px-1.5 py-0.5 font-mono text-[10px] uppercase text-[#9AA8BC]">
                {agent.tier}
              </span>
            </div>
            <p className="mt-1 text-xs text-[#9AA8BC]">{agent.title}</p>
            <p className="mt-0.5 font-mono text-[11px] text-[#7A8A9F]">
              role_id: {agent.roleId} | {agent.zoneLabel}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onFocusCamera(agent.id)}
            className="rounded-md border border-[#253041] bg-[#18202C] px-2.5 py-1.5 text-xs font-medium text-[#ECF1F7] transition-colors hover:border-[#38BDF8] hover:text-[#38BDF8] focus-visible:outline-2 focus-visible:outline-[#38BDF8]"
          >
            Fokus Kamera
          </button>
        </div>

        <div className="mt-3 rounded-md border border-[#253041] bg-[#0F141C] px-3 py-2 text-xs text-[#CBD5E1]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#7A8A9F]">
              Persona DNA
            </span>
            <span className="font-mono text-[10px] text-[#38BDF8]">
              {customSkinLabel ?? 'Style 1: VRM Halus'}
            </span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-[#E2E8F0]">
            {currentActivity ? `Aktivitas NPC: ${currentActivity}` : agent.personaNote}
          </p>
        </div>
      </div>

      {/* Live Humanoid Animation Pose Tester */}
      <div className="border-b border-[#253041] p-4">
        <div className="mb-2 flex items-center justify-between">
          <span className="font-mono text-[11px] uppercase tracking-wider text-[#9AA8BC]">
            Uji Animasi Manusia
          </span>
          <span className="font-mono text-[11px] text-[#38BDF8]">
            {currentState}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {POSE_BUTTONS.map(({ state, label, icon: Icon }) => {
            const active = currentState === state;
            return (
              <button
                key={state}
                type="button"
                onClick={() => onChangeState(agent.id, state)}
                className={`flex items-center gap-2 rounded-md border px-2.5 py-2 text-left text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#38BDF8] ${
                  active
                    ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-[#ECF1F7]'
                    : 'border-[#253041] bg-[#18202C] text-[#9AA8BC] hover:border-[#3B4B64] hover:text-[#ECF1F7]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => onTriggerWalkTest(agent.id)}
            className="flex items-center gap-2 rounded-md border border-[#253041] bg-[#18202C] px-2.5 py-2 text-left text-xs font-medium text-[#9AA8BC] transition-colors hover:border-[#38BDF8] hover:text-[#ECF1F7] focus-visible:outline-2 focus-visible:outline-[#38BDF8]"
          >
            <Footprints className="h-3.5 w-3.5 shrink-0" />
            <span>Jalan Handoff</span>
          </button>
        </div>
      </div>

      {/* Equipped Hub Skills */}
      <div className="border-b border-[#253041] p-4">
        <div className="mb-2 flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-[#9AA8BC]">
          <Cpu className="h-3.5 w-3.5" />
          <span>Skill Terpasang ({effectiveSkills.length})</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {effectiveSkills.map((skill) => (
            <span
              key={skill}
              className="rounded border border-[#253041] bg-[#18202C] px-2 py-0.5 font-mono text-[11px] text-[#CBD5E1]"
            >
              {skill}
            </span>
          ))}
        </div>
      </div>

      {/* Live OODA Activity Stream */}
      <div className="flex min-h-0 flex-1 flex-col p-4">
        <div className="mb-2 flex items-center justify-between">
          <span className="font-mono text-[11px] uppercase tracking-wider text-[#9AA8BC]">
            Stream OODA & Handoff
          </span>
          <span className="flex items-center gap-1 font-mono text-[10px] text-[#10B981]">
            <CheckCircle2 className="h-3 w-3" />
            Live
          </span>
        </div>

        <div className="flex-1 space-y-2 overflow-y-auto pr-1">
          {logs.map((item) => {
            const dotColor =
              item.tone === 'alert'
                ? '#F43F5E'
                : item.tone === 'qa'
                  ? '#10B981'
                  : item.tone === 'build'
                    ? '#F59E0B'
                    : '#38BDF8';
            return (
              <div
                key={item.id}
                className="rounded-md border border-[#253041]/80 bg-[#0F141C] px-2.5 py-2 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: dotColor }}
                    />
                    <span className="font-semibold text-[#ECF1F7]">
                      {item.agentName}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-[#7A8A9F]">
                    {item.time}
                  </span>
                </div>
                <p className="mt-1 leading-relaxed text-[#9AA8BC]">{item.text}</p>
              </div>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
