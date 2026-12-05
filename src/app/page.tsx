'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Bot,
  Boxes,
  CheckCircle2,
  Compass,
  Download,
  Grid2x2,
  KeyRound,
  LayoutDashboard,
  Loader2,
  LogIn,
  LogOut,
  Moon,
  PanelRight,
  Play,
  RotateCcw,
  Send,
  ShieldCheck,
  Sliders,
  Sparkles,
  Sun,
} from 'lucide-react';
import {
  AgentAnimState,
  HERO_AGENTS,
  ROOM_ZONES,
  RoomZoneId,
  SkinPackId,
} from '@/data/roster';
import {
  ActiveWalkCommand,
  OfficeViewport3D,
} from '@/components/OfficeViewport3D';
import {
  ActivityLogEntry,
  AgentInspector,
} from '@/components/AgentInspector';
import { MissionControlView } from '@/components/MissionControlView';
import { AssetForgePanel } from '@/components/AssetForgePanel';
import {
  ProviderKeySummary,
  ProviderKeysModal,
} from '@/components/ProviderKeysModal';
import {
  AgentStatusRail,
  WorkspaceRosterItem,
} from '@/components/command/AgentStatusRail';
import { SimulationBottomDock } from '@/components/command/SimulationBottomDock';
import { TelemetryRightRail } from '@/components/command/TelemetryRightRail';
import { RoomBuilderBar } from '@/components/RoomBuilderBar';
import {
  MAX_CUSTOM_PROPS,
  OFFICE_PROP_CATALOG,
  OfficePropType,
  PlacedOfficeProp,
} from '@/data/office-props';
import type { KanbanWallSnapshot, LightingPreset } from '@/lib/office-scene';
import type { SerializedOodaRun } from '@/lib/ooda/engine';

interface AuthMeState {
  loaded: boolean;
  authenticated: boolean;
  user: { id: string; email: string; displayName: string } | null;
  workspace: {
    id: string;
    name: string;
    slug: string;
    activeSkinPack?: string;
    memberRole: string;
  } | null;
  rosterStats: { totalRoles: number; activeOnFloor: number } | null;
  providerKeys: ProviderKeySummary[];
}

type WorkspaceTab = 'office' | 'mission' | 'forge';
type OfficeLayoutMode = 'command' | 'studio';

function formatNow(): string {
  const now = new Date();
  return now.toTimeString().slice(0, 8);
}

const INITIAL_STATES: Record<string, AgentAnimState> = HERO_AGENTS.reduce(
  (acc, agent) => {
    acc[agent.id] = agent.initialState;
    return acc;
  },
  {} as Record<string, AgentAnimState>
);

const INITIAL_LOGS: ActivityLogEntry[] = [
  {
    id: 'init-1',
    time: '09:00:01',
    agentName: 'Aria',
    text: 'Command Lobby siap. 4 Hero Agents (Style 1 VRM Halus) aktif untuk Visual Gate Fase 1.',
    tone: 'info',
  },
  {
    id: 'init-2',
    time: '09:00:04',
    agentName: 'Raka',
    text: 'Skema Supabase 0001_initial_agentic_office.sql + Private Bucket RLS siap diaudit.',
    tone: 'build',
  },
  {
    id: 'init-3',
    time: '09:00:08',
    agentName: 'Bima',
    text: 'Aturan No Self-Review aktif: output Raka wajib diverifikasi independen di QA Vault.',
    tone: 'qa',
  },
];

export default function AgenticOfficePage() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('office');
  const [officeLayoutMode, setOfficeLayoutMode] =
    useState<OfficeLayoutMode>('command');
  const [selectedAgentId, setSelectedAgentId] = useState<string>('raka');
  const [agentStates, setAgentStates] =
    useState<Record<string, AgentAnimState>>(INITIAL_STATES);
  const [lightingPreset, setLightingPreset] =
    useState<LightingPreset>('cyber_command');
  const [activeSkinPack, setActiveSkinPack] =
    useState<SkinPackId>('vrm_stylized');
  const [customAvatarUrls, setCustomAvatarUrls] = useState<
    Record<string, { url: string; ext: 'vrm' | 'glb' }>
  >({});
  const [customAvatarLabels, setCustomAvatarLabels] = useState<
    Record<string, string>
  >({});
  const [customVrmaUrl, setCustomVrmaUrl] = useState<string | null>(null);
  const [customVrmaLabel, setCustomVrmaLabel] = useState<string | null>(null);

  const [cameraFocus, setCameraFocus] = useState<{
    kind: 'overview' | 'zone' | 'agent';
    id: string;
    seq: number;
  }>({ kind: 'overview', id: 'overview', seq: 0 });

  const [activeWalk, setActiveWalk] = useState<ActiveWalkCommand | null>(null);
  const [npcAutopilot, setNpcAutopilot] = useState<boolean>(true);
  const [npcActivities, setNpcActivities] = useState<Record<string, string>>({
    aria: 'Orkestrasi Podium',
    raka: 'Ngoding Code Lab',
    bima: 'Audit QA Vault',
    arga: 'Tinjau Delivery Gate',
  });
  const [manualPoseNotice, setManualPoseNotice] = useState<{
    agentId: string;
    state: AgentAnimState;
    seq: number;
  } | null>(null);
  const [oodaStage, setOodaStage] = useState<string>('observe');
  const [simRunning, setSimRunning] = useState<boolean>(false);
  const [pendingApproval, setPendingApproval] = useState<boolean>(false);
  const [reworkCount, setReworkCount] = useState<number>(0);
  const [activePrompt, setActivePrompt] = useState<string>(
    'Buat fitur upload dokumen KTP aman di Supabase Private Bucket + RLS'
  );
  const [commandInput, setCommandInput] = useState<string>('');
  const [logs, setLogs] = useState<ActivityLogEntry[]>(INITIAL_LOGS);
  const [vaultModalOpen, setVaultModalOpen] = useState<boolean>(false);
  const [liveRuns, setLiveRuns] = useState<SerializedOodaRun[]>([]);
  const [activeLiveRun, setActiveLiveRun] = useState<SerializedOodaRun | null>(null);
  const [liveOodaBusy, setLiveOodaBusy] = useState<boolean>(false);
  const [liveOodaError, setLiveOodaError] = useState<string | null>(null);
  const [reworkNote, setReworkNote] = useState<string>('');
  const [rosterItems, setRosterItems] = useState<WorkspaceRosterItem[]>([]);
  const [activeFloorCount, setActiveFloorCount] = useState<number>(4);
  const [maxActiveFloor, setMaxActiveFloor] = useState<number>(8);
  const [togglingRoleId, setTogglingRoleId] = useState<string | null>(null);
  const [sseConnected, setSseConnected] = useState<boolean>(false);
  const [buildMode, setBuildMode] = useState<boolean>(false);
  const [selectedPropType, setSelectedPropType] =
    useState<OfficePropType>('holo_table');
  const [placedProps, setPlacedProps] = useState<PlacedOfficeProp[]>([]);
  const [selectedPropId, setSelectedPropId] = useState<string | null>(null);
  const [layoutVersion, setLayoutVersion] = useState<number>(1);
  const [layoutDirty, setLayoutDirty] = useState<boolean>(false);
  const [layoutSaving, setLayoutSaving] = useState<boolean>(false);
  const [layoutSaveStatus, setLayoutSaveStatus] = useState<string | null>(null);
  const [authState, setAuthState] = useState<AuthMeState>({
    loaded: false,
    authenticated: false,
    user: null,
    workspace: null,
    rosterStats: null,
    providerKeys: [],
  });

  const hasGeminiByok = useMemo(
    () => authState.providerKeys.some((k) => k.provider === 'gemini'),
    [authState.providerKeys]
  );

  const kanbanSnapshot = useMemo<KanbanWallSnapshot>(() => {
    if (liveRuns.length > 0) {
      const backlogTitles: string[] = [];
      const inProgressTitles: string[] = [];
      const qaTestingTitles: string[] = [];
      const finishedTitles: string[] = [];

      liveRuns.slice(0, 12).forEach((run) => {
        const title = run.tasks[0]?.title ?? run.goalPrompt;
        const stage = run.oodaStage;
        if (stage === 'completed') finishedTitles.push(title);
        else if (stage === 'decide' || stage === 'act' || stage === 'awaiting_approval') {
          qaTestingTitles.push(title);
        } else if (stage === 'orient' || stage === 'halted') {
          inProgressTitles.push(title);
        } else {
          backlogTitles.push(title);
        }
      });

      return {
        oodaStage,
        reworkCount,
        backlogTitles,
        inProgressTitles,
        qaTestingTitles,
        finishedTitles,
      };
    }

    // Reflective demo Kanban cards synced to current simulated OODA stage
    const stage = oodaStage.toLowerCase();
    return {
      oodaStage,
      reworkCount,
      backlogTitles: stage === 'observe' ? [activePrompt] : ['Siapkan Roster 24 Agen'],
      inProgressTitles: stage === 'orient' ? [activePrompt] : [],
      qaTestingTitles:
        stage === 'decide' || stage === 'act' || stage === 'awaiting_approval'
          ? [activePrompt]
          : [],
      finishedTitles:
        stage === 'completed'
          ? [activePrompt, 'Fase 1 Visual Gate VRM']
          : ['Fase 1 Visual Gate VRM', 'Fase 2 BYOK AES-256-GCM'],
    };
  }, [activePrompt, liveRuns, oodaStage, reworkCount]);

  const loadWorkspaceLayout = useCallback(async () => {
    try {
      const res = await fetch('/api/office-layout', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as {
        lightingPreset?: LightingPreset;
        props?: PlacedOfficeProp[];
        version?: number;
      };
      if (data.lightingPreset) setLightingPreset(data.lightingPreset);
      if (Array.isArray(data.props)) setPlacedProps(data.props);
      if (typeof data.version === 'number') setLayoutVersion(data.version);
      setLayoutDirty(false);
    } catch {
      // Keep local layout state
    }
  }, []);

  const loadWorkspaceRoster = useCallback(async () => {
    try {
      const res = await fetch('/api/roster', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as {
        roster?: WorkspaceRosterItem[];
        activeFloorCount?: number;
        maxActiveFloor?: number;
      };
      if (data.roster) {
        setRosterItems(data.roster);
        const nextUrls: Record<string, { url: string; ext: 'vrm' | 'glb' }> = {};
        const nextLabels: Record<string, string> = {};
        for (const hero of HERO_AGENTS) {
          const match = data.roster.find((r) => r.roleId === hero.roleId);
          if (match?.avatarLabel && match.avatarUrl) {
            nextUrls[hero.id] = {
              url: match.avatarUrl,
              ext: match.avatarExt === 'glb' ? 'glb' : 'vrm',
            };
            nextLabels[hero.id] = match.avatarLabel;
          } else if (match) {
            nextUrls[hero.id] = { url: hero.defaultVrmUrl, ext: 'vrm' };
          }
        }
        for (const item of data.roster) {
          const isHero = HERO_AGENTS.some((h) => h.roleId === item.roleId);
          if (!isHero && item.avatarLabel) {
            nextLabels[item.roleId] = item.avatarLabel;
          }
        }
        setCustomAvatarUrls(nextUrls);
        setCustomAvatarLabels(nextLabels);
      }
      if (typeof data.activeFloorCount === 'number') {
        setActiveFloorCount(data.activeFloorCount);
      }
      if (typeof data.maxActiveFloor === 'number') {
        setMaxActiveFloor(data.maxActiveFloor);
      }
    } catch {
      // Keep fallback static roster
    }
  }, []);

  const loadWorkspaceRuns = useCallback(async () => {
    try {
      const res = await fetch('/api/ooda/runs', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { runs?: SerializedOodaRun[] };
      const fetched = data.runs ?? [];
      setLiveRuns(fetched);
      if (fetched.length > 0) {
        const latest = fetched[0];
        setActiveLiveRun(latest);
        if (latest.oodaStage === 'awaiting_approval') {
          setPendingApproval(true);
          setOodaStage('awaiting_approval');
          setReworkCount(latest.tasks[0]?.reworkIterationCount ?? 0);
        }
      }
    } catch {
      // Non-fatal fallback; keep existing demo logs
    }
  }, []);

  const refreshAuthState = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as {
        authenticated?: boolean;
        user?: AuthMeState['user'];
        workspace?: AuthMeState['workspace'];
        rosterStats?: AuthMeState['rosterStats'];
        providerKeys?: ProviderKeySummary[];
      };
      const isAuthed = Boolean(data.authenticated);
      setAuthState({
        loaded: true,
        authenticated: isAuthed,
        user: data.user ?? null,
        workspace: data.workspace ?? null,
        rosterStats: data.rosterStats ?? null,
        providerKeys: data.providerKeys ?? [],
      });
      if (isAuthed) {
        if (
          data.workspace?.activeSkinPack === 'vrm_stylized' ||
          data.workspace?.activeSkinPack === 'glb_semireal'
        ) {
          setActiveSkinPack(data.workspace.activeSkinPack);
        }
        void loadWorkspaceRuns();
        void loadWorkspaceRoster();
        void loadWorkspaceLayout();
      } else {
        setLiveRuns([]);
        setActiveLiveRun(null);
        setRosterItems([]);
        setActiveFloorCount(4);
        setPlacedProps([]);
        setLayoutVersion(1);
        setLayoutDirty(false);
        setActiveSkinPack('vrm_stylized');
        setCustomAvatarUrls({});
        setCustomAvatarLabels({});
      }
    } catch {
      setAuthState((prev) => ({ ...prev, loaded: true }));
    }
  }, [loadWorkspaceLayout, loadWorkspaceRoster, loadWorkspaceRuns]);

  useEffect(() => {
    void refreshAuthState();
  }, [refreshAuthState]);

  const handleToggleRoleActive = useCallback(
    async (roleId: string, nextActive: boolean) => {
      if (!authState.authenticated) return;
      setTogglingRoleId(roleId);
      setLiveOodaError(null);
      try {
        const res = await fetch('/api/roster', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ roleId, isActiveOnFloor: nextActive }),
        });
        const data = (await res.json()) as {
          error?: string;
          activeFloorCount?: number;
        };
        if (!res.ok) {
          setLiveOodaError(data.error ?? 'Gagal mengubah status roster.');
          return;
        }
        setRosterItems((prev) =>
          prev.map((item) =>
            item.roleId === roleId
              ? { ...item, isActiveOnFloor: nextActive }
              : item
          )
        );
        if (typeof data.activeFloorCount === 'number') {
          setActiveFloorCount(data.activeFloorCount);
        }
      } finally {
        setTogglingRoleId(null);
      }
    },
    [authState.authenticated]
  );

  // Subscribe to workspace-scoped Server-Sent Events stream when authenticated
  useEffect(() => {
    if (!authState.authenticated) {
      setSseConnected(false);
      return;
    }

    const es = new EventSource('/api/events/stream');
    es.addEventListener('connected', () => {
      setSseConnected(true);
    });
    es.addEventListener('handoff', (evt) => {
      try {
        const parsed = JSON.parse((evt as MessageEvent).data) as {
          payload?: { fromRole?: string; summary?: string };
        };
        if (parsed.payload?.summary) {
          setLogs((prev) => [
            {
              id: `sse-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
              time: formatNow(),
              agentName: parsed.payload?.fromRole ?? 'OODA',
              text: parsed.payload?.summary ?? '',
              tone: 'build',
            },
            ...prev.slice(0, 29),
          ]);
        }
      } catch {
        // Ignore malformed event
      }
    });
    es.addEventListener('run_updated', () => {
      void loadWorkspaceRuns();
    });
    es.addEventListener('roster_updated', () => {
      void loadWorkspaceRoster();
    });
    es.addEventListener('layout_updated', () => {
      void loadWorkspaceLayout();
    });
    es.onerror = () => {
      setSseConnected(false);
    };

    return () => {
      es.close();
      setSseConnected(false);
    };
  }, [authState.authenticated, loadWorkspaceLayout, loadWorkspaceRoster, loadWorkspaceRuns]);

  const handlePlaceProp = useCallback(
    (x: number, z: number) => {
      if (placedProps.length >= MAX_CUSTOM_PROPS) {
        setLiveOodaError(
          `Batas maksimal ${MAX_CUSTOM_PROPS} properti kustom tercapai demi performa 60fps.`
        );
        return;
      }
      const catalog = OFFICE_PROP_CATALOG.find((c) => c.type === selectedPropType);
      const id = `prop_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
      const nextProp: PlacedOfficeProp = {
        id,
        type: selectedPropType,
        x,
        z,
        rotY: 0,
        accentHex: catalog?.accentHex ?? '#38BDF8',
      };
      setPlacedProps((prev) => [...prev, nextProp]);
      setSelectedPropId(id);
      setLayoutDirty(true);
      setLayoutSaveStatus(null);
    },
    [placedProps.length, selectedPropType]
  );

  const handleRotateSelectedProp = useCallback(() => {
    if (!selectedPropId) return;
    setPlacedProps((prev) =>
      prev.map((p) =>
        p.id === selectedPropId
          ? { ...p, rotY: Number(((p.rotY + Math.PI / 2) % (Math.PI * 2)).toFixed(4)) }
          : p
      )
    );
    setLayoutDirty(true);
    setLayoutSaveStatus(null);
  }, [selectedPropId]);

  const handleDeleteSelectedProp = useCallback(() => {
    if (!selectedPropId) return;
    setPlacedProps((prev) => prev.filter((p) => p.id !== selectedPropId));
    setSelectedPropId(null);
    setLayoutDirty(true);
    setLayoutSaveStatus(null);
  }, [selectedPropId]);

  const handleClearAllProps = useCallback(() => {
    setPlacedProps([]);
    setSelectedPropId(null);
    setLayoutDirty(true);
    setLayoutSaveStatus(null);
  }, []);

  const handleSaveOfficeLayout = useCallback(async () => {
    if (!authState.authenticated) return;
    setLayoutSaving(true);
    setLiveOodaError(null);
    setLayoutSaveStatus(null);
    try {
      const res = await fetch('/api/office-layout', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          expectedVersion: layoutVersion,
          lightingPreset,
          props: placedProps,
        }),
      });
      const data = (await res.json()) as {
        version?: number;
        props?: PlacedOfficeProp[];
        error?: string;
        latest?: {
          version: number;
          props: PlacedOfficeProp[];
          lightingPreset: LightingPreset;
        } | null;
      };
      if (res.status === 409 && data.latest) {
        setLayoutVersion(data.latest.version);
        setPlacedProps(data.latest.props);
        setLightingPreset(data.latest.lightingPreset);
        setLayoutDirty(false);
        setLiveOodaError(data.error ?? 'Konflik versi layout; versi terbaru dimuat.');
        return;
      }
      if (!res.ok) {
        setLiveOodaError(data.error ?? 'Gagal menyimpan layout kantor.');
        return;
      }
      if (typeof data.version === 'number') setLayoutVersion(data.version);
      if (Array.isArray(data.props)) setPlacedProps(data.props);
      setLayoutDirty(false);
      setLayoutSaveStatus(`Layout tersimpan (v${data.version ?? layoutVersion + 1})`);
    } finally {
      setLayoutSaving(false);
    }
  }, [authState.authenticated, layoutVersion, lightingPreset, placedProps]);

  const handleLogout = useCallback(async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    await refreshAuthState();
  }, [refreshAuthState]);

  const timersRef = useRef<number[]>([]);
  const walkSeqRef = useRef(1);

  const clearSimTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return () => clearSimTimers();
  }, [clearSimTimers]);

  // Allow Escape key to dismiss floating approval card cleanly
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && pendingApproval) {
        setPendingApproval(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pendingApproval]);

  const pushLog = useCallback(
    (agentName: string, text: string, tone: ActivityLogEntry['tone']) => {
      setLogs((prev) => [
        {
          id: `${Date.now()}-${Math.random().toString(16).slice(2, 7)}`,
          time: formatNow(),
          agentName,
          text,
          tone,
        },
        ...prev.slice(0, 29),
      ]);
    },
    []
  );

  const selectedAgent = useMemo(
    () =>
      HERO_AGENTS.find((a) => a.id === selectedAgentId) ?? HERO_AGENTS[1],
    [selectedAgentId]
  );

  const customDisplayNames = useMemo<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const hero of HERO_AGENTS) {
      const match = rosterItems.find((r) => r.roleId === hero.roleId);
      if (match?.displayName) {
        map[hero.id] = match.displayName;
      }
    }
    return map;
  }, [rosterItems]);

  const selectedRosterItem = useMemo(
    () => rosterItems.find((r) => r.roleId === selectedAgent.roleId),
    [rosterItems, selectedAgent.roleId]
  );

  const handleSelectAgent = useCallback((agentId: string) => {
    setSelectedAgentId(agentId);
  }, []);

  const handleFocusAgent = useCallback((agentId: string) => {
    setSelectedAgentId(agentId);
    setActiveTab('office');
    setCameraFocus((prev) => ({ kind: 'agent', id: agentId, seq: prev.seq + 1 }));
  }, []);

  const handleFocusZone = useCallback((zoneId: RoomZoneId | 'overview') => {
    setCameraFocus((prev) =>
      zoneId === 'overview'
        ? { kind: 'overview', id: 'overview', seq: prev.seq + 1 }
        : { kind: 'zone', id: zoneId, seq: prev.seq + 1 }
    );
  }, []);

  const handleChangeAgentState = useCallback(
    (agentId: string, nextState: AgentAnimState) => {
      setAgentStates((prev) => ({ ...prev, [agentId]: nextState }));
      setManualPoseNotice((prev) => ({
        agentId,
        state: nextState,
        seq: (prev?.seq ?? 0) + 1,
      }));
      setNpcActivities((prev) => ({ ...prev, [agentId]: `Manual: ${nextState}` }));
      const hero = HERO_AGENTS.find((a) => a.id === agentId);
      if (hero) {
        pushLog(hero.name, `Animasi diubah manual -> ${nextState}`, 'info');
      }
    },
    [pushLog]
  );

  const handleNpcActivityUpdate = useCallback(
    (update: {
      states?: Record<string, AgentAnimState>;
      labels?: Record<string, string>;
      log?: {
        agentName: string;
        text: string;
        tone: ActivityLogEntry['tone'];
      } | null;
    }) => {
      if (update.states) {
        setAgentStates((prev) => ({ ...prev, ...update.states }));
      }
      if (update.labels) {
        setNpcActivities((prev) => ({ ...prev, ...update.labels }));
      }
      if (update.log) {
        pushLog(update.log.agentName, update.log.text, update.log.tone);
      }
    },
    [pushLog]
  );

  const autopilotEffectiveActive =
    npcAutopilot &&
    !simRunning &&
    !liveOodaBusy &&
    !pendingApproval &&
    !buildMode;

  const handleTriggerWalkTest = useCallback(
    (agentId: string) => {
      const hero = HERO_AGENTS.find((a) => a.id === agentId);
      if (!hero) return;
      const seq = walkSeqRef.current++;

      const waypoints: [number, number, number][] =
        agentId === 'raka'
          ? [
              [-1.4, 0, 1.1],
              [0.8, 0, 0.3],
              [3.1, 0, -1.0],
            ]
          : agentId === 'bima'
            ? [
                [3.1, 0, -1.2],
                [1.8, 0, -2.5],
                [0.4, 0, -3.2],
              ]
            : [
                [-2.2, 0, -1.6],
                hero.standPosition,
              ];

      setActiveWalk({
        agentId,
        waypoints,
        endFacingY: hero.standFacingY,
        carryOrb: true,
        seq,
      });
      pushLog(
        hero.name,
        'Berjalan membawa paket artefak melewati koridor tengah kantor.',
        'build'
      );
    },
    [pushLog]
  );

  const handleWalkComplete = useCallback(
    (agentId: string) => {
      if (agentId === 'raka') {
        setAgentStates((prev) => ({
          ...prev,
          raka: 'IDLE',
          bima: 'REVIEWING',
        }));
      } else if (agentId === 'bima') {
        setAgentStates((prev) => ({
          ...prev,
          bima: 'IDLE',
          arga: 'WAITING_APPROVAL',
        }));
      }
    },
    []
  );

  const startOodaDemoFlow = useCallback(
    (customBrief?: string) => {
      clearSimTimers();
      const promptText = customBrief?.trim() || activePrompt;
      setActivePrompt(promptText);
      setActiveTab('office');
      setSimRunning(true);
      setPendingApproval(false);
      setOodaStage('observe');

      // Step 1: Aria observes & routes brief at Command Lobby
      setSelectedAgentId('aria');
      setAgentStates({
        aria: 'THINKING',
        raka: 'IDLE',
        bima: 'IDLE',
        arga: 'IDLE',
      });
      setCameraFocus((prev) => ({ kind: 'zone', id: 'strategy', seq: prev.seq + 1 }));
      pushLog('Aria', `Observe: Menerima brief "${promptText}". Menugaskan Raka.`, 'info');

      // Step 2: Raka types Prisma/Supabase migration & BYOK code at Code & Development
      timersRef.current.push(
        window.setTimeout(() => {
          setOodaStage('orient');
          setSelectedAgentId('raka');
          setAgentStates({
            aria: 'IDLE',
            raka: 'WORKING',
            bima: 'IDLE',
            arga: 'IDLE',
          });
          setCameraFocus((prev) => ({
            kind: 'zone',
            id: 'code_dev',
            seq: prev.seq + 1,
          }));
          pushLog(
            'Raka',
            'Orient/Build: Menulis migrasi SQL, API tervalidasi, & penyimpanan artefak privat.',
            'build'
          );
        }, 2600)
      );

      // Step 3: Raka stands up & physically walks handoff orb across corridor to Bima (QA)
      timersRef.current.push(
        window.setTimeout(() => {
          setOodaStage('decide');
          setCameraFocus((prev) => ({
            kind: 'overview',
            id: 'overview',
            seq: prev.seq + 1,
          }));
          const seq = walkSeqRef.current++;
          setActiveWalk({
            agentId: 'raka',
            waypoints: [
              [-1.4, 0, 1.1],
              [0.8, 0, 0.3],
              [3.1, 0, -1.0],
            ],
            endFacingY: Math.PI * 0.4,
            carryOrb: true,
            seq,
          });
          pushLog(
            'Raka',
            'Handoff Builder -> QA: Berjalan mengantar artefak ke Bima (No Self-Review).',
            'build'
          );
        }, 5800)
      );

      // Step 4: Bima inspects independently in Quality Assurance zone
      timersRef.current.push(
        window.setTimeout(() => {
          setSelectedAgentId('bima');
          setAgentStates((prev) => ({ ...prev, bima: 'REVIEWING', raka: 'WORKING' }));
          setCameraFocus((prev) => ({
            kind: 'zone',
            id: 'quality_assurance',
            seq: prev.seq + 1,
          }));
          pushLog(
            'Bima',
            'QA Audit PASSED: supabase_audit.py 0 temuan, isolasi storage aman, bebas SQLi/IDOR.',
            'qa'
          );
        }, 10500)
      );

      // Step 5: Arga raises hand at Strategy & Management requesting Founder Sign-off
      timersRef.current.push(
        window.setTimeout(() => {
          setOodaStage('act');
          setSelectedAgentId('arga');
          setAgentStates((prev) => ({
            ...prev,
            bima: 'IDLE',
            arga: 'WAITING_APPROVAL',
          }));
          setCameraFocus((prev) => ({
            kind: 'zone',
            id: 'strategy',
            seq: prev.seq + 1,
          }));
          setPendingApproval(true);
          pushLog(
            'Arga',
            'Escalation Gate: Delivery Gate 4/4 lolos. Menunggu persetujuan Founder untuk rilis.',
            'alert'
          );
        }, 13600)
      );
    },
    [activePrompt, clearSimTimers, pushLog]
  );

  const startLiveGeminiOodaRun = useCallback(
    async (promptText: string) => {
      clearSimTimers();
      setLiveOodaError(null);
      setActivePrompt(promptText);
      setActiveTab('office');
      setSimRunning(true);
      setLiveOodaBusy(true);
      setPendingApproval(false);
      setOodaStage('observe');

      setSelectedAgentId('aria');
      setAgentStates({
        aria: 'THINKING',
        raka: 'WORKING',
        bima: 'IDLE',
        arga: 'IDLE',
      });
      setCameraFocus((prev) => ({ kind: 'zone', id: 'strategy', seq: prev.seq + 1 }));
      pushLog(
        'Aria',
        `OODA Nyata (Gemini BYOK): Memproses brief "${promptText}"...`,
        'info'
      );

      // Visual choreography while Gemini API executes Observe -> Build -> Review
      timersRef.current.push(
        window.setTimeout(() => {
          setOodaStage('orient');
          setSelectedAgentId('raka');
          setCameraFocus((prev) => ({
            kind: 'zone',
            id: 'code_dev',
            seq: prev.seq + 1,
          }));
        }, 1800)
      );

      timersRef.current.push(
        window.setTimeout(() => {
          setOodaStage('decide');
          const seq = walkSeqRef.current++;
          setActiveWalk({
            agentId: 'raka',
            waypoints: [
              [-1.4, 0, 1.1],
              [0.8, 0, 0.3],
              [3.1, 0, -1.0],
            ],
            endFacingY: Math.PI * 0.4,
            carryOrb: true,
            seq,
          });
        }, 4200)
      );

      try {
        const res = await fetch('/api/ooda/runs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ goalPrompt: promptText }),
        });
        const data = (await res.json()) as {
          run?: SerializedOodaRun;
          error?: string;
        };

        clearSimTimers();

        if (!res.ok || !data.run) {
          const errText = data.error ?? 'Eksekusi OODA nyata gagal.';
          setLiveOodaError(errText);
          setSimRunning(false);
          setOodaStage('halted');
          pushLog('Arga', `Error OODA: ${errText}`, 'alert');
          return;
        }

        const run = data.run;
        setActiveLiveRun(run);
        setLiveRuns((prev) => [run, ...prev.filter((r) => r.id !== run.id)]);
        setOodaStage(run.oodaStage);
        setReworkCount(run.tasks[0]?.reworkIterationCount ?? 0);

        // Stream persisted HandoffEvents into Agent Inspector log
        run.handoffs.forEach((h) => {
          const tone: ActivityLogEntry['tone'] =
            h.fromRole === 'tech-critic' || h.fromRole === 'deadlock-fallback-resolver'
              ? 'alert'
              : h.fromRole.includes('qa') || h.fromRole.includes('security')
                ? 'qa'
                : h.fromRole === 'triage-router'
                  ? 'info'
                  : 'build';
          pushLog(h.fromName, h.summary, tone);
        });

        setSelectedAgentId('arga');
        setAgentStates({
          aria: 'IDLE',
          raka: 'IDLE',
          bima: 'IDLE',
          arga: 'WAITING_APPROVAL',
        });
        setCameraFocus((prev) => ({
          kind: 'zone',
          id: 'strategy',
          seq: prev.seq + 1,
        }));
        setPendingApproval(true);
      } catch {
        clearSimTimers();
        setLiveOodaError('Koneksi ke endpoint OODA terputus.');
        setSimRunning(false);
      } finally {
        setLiveOodaBusy(false);
      }
    },
    [clearSimTimers, pushLog]
  );

  const handleApproveRelease = useCallback(async () => {
    clearSimTimers();
    if (activeLiveRun && authState.authenticated) {
      setLiveOodaBusy(true);
      try {
        const res = await fetch(`/api/ooda/runs/${activeLiveRun.id}/approve`, {
          method: 'POST',
        });
        const data = (await res.json()) as {
          run?: SerializedOodaRun;
          error?: string;
        };
        if (res.ok && data.run) {
          setActiveLiveRun(data.run);
          setLiveRuns((prev) =>
            prev.map((r) => (r.id === data.run!.id ? data.run! : r))
          );
        } else if (data.error) {
          setLiveOodaError(data.error);
        }
      } finally {
        setLiveOodaBusy(false);
      }
    }

    setPendingApproval(false);
    setSimRunning(false);
    setOodaStage('completed');
    setAgentStates({
      aria: 'CELEBRATING',
      raka: 'CELEBRATING',
      bima: 'CELEBRATING',
      arga: 'CELEBRATING',
    });
    setCameraFocus((prev) => ({
      kind: 'overview',
      id: 'overview',
      seq: prev.seq + 1,
    }));
    pushLog(
      'Arga',
      'Disetujui Founder! Artefak resmi dirilis dan siap diunduh di Mission Control.',
      'qa'
    );
  }, [activeLiveRun, authState.authenticated, clearSimTimers, pushLog]);

  const handleRequestRework = useCallback(async () => {
    clearSimTimers();
    if (activeLiveRun && authState.authenticated) {
      setLiveOodaBusy(true);
      setLiveOodaError(null);
      setSelectedAgentId('raka');
      setAgentStates({
        aria: 'IDLE',
        raka: 'WORKING',
        bima: 'REVIEWING',
        arga: 'THINKING',
      });
      setCameraFocus((prev) => ({
        kind: 'zone',
        id: 'code_dev',
        seq: prev.seq + 1,
      }));
      try {
        const res = await fetch(`/api/ooda/runs/${activeLiveRun.id}/rework`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ feedback: reworkNote }),
        });
        const data = (await res.json()) as {
          run?: SerializedOodaRun;
          circuitBreakerTripped?: boolean;
          error?: string;
        };
        if (!res.ok || !data.run) {
          setLiveOodaError(data.error ?? 'Revisi gagal dijalankan.');
          return;
        }

        const updatedRun = data.run;
        setActiveLiveRun(updatedRun);
        setLiveRuns((prev) =>
          prev.map((r) => (r.id === updatedRun.id ? updatedRun : r))
        );
        const newCount = updatedRun.tasks[0]?.reworkIterationCount ?? reworkCount;
        setReworkCount(newCount);
        setReworkNote('');

        if (data.circuitBreakerTripped) {
          setPendingApproval(false);
          setSimRunning(false);
          setOodaStage('halted');
          pushLog(
            'Gema',
            'Circuit Breaker 3/3 aktif! Loop revisi dihentikan otomatis untuk klarifikasi Founder.',
            'alert'
          );
        } else {
          setOodaStage(updatedRun.oodaStage);
          setSelectedAgentId('arga');
          setAgentStates({
            aria: 'IDLE',
            raka: 'IDLE',
            bima: 'IDLE',
            arga: 'WAITING_APPROVAL',
          });
          setPendingApproval(true);
          pushLog(
            'Arga',
            `Revisi #${newCount}/3 selesai diverifikasi independen. Menunggu keputusan Founder.`,
            'qa'
          );
        }
      } finally {
        setLiveOodaBusy(false);
      }
      return;
    }

    // Local Demo fallback
    setPendingApproval(false);
    const nextCount = Math.min(3, reworkCount + 1);
    setReworkCount(nextCount);
    setSelectedAgentId('raka');
    setAgentStates({
      aria: 'IDLE',
      raka: 'WORKING',
      bima: 'IDLE',
      arga: 'THINKING',
    });
    setCameraFocus((prev) => ({
      kind: 'zone',
      id: 'code_dev',
      seq: prev.seq + 1,
    }));
    pushLog(
      'Arga',
      nextCount >= 3
        ? 'Circuit Breaker 3/3 aktif! Loop dihentikan otomatis untuk klarifikasi Founder.'
        : `Revisi diminta (${nextCount}/3). Raka kembali memperbaiki artefak di Code & Development.`,
      'alert'
    );
    setSimRunning(false);
  }, [activeLiveRun, authState.authenticated, clearSimTimers, pushLog, reworkCount, reworkNote]);

  const handleResetDemo = useCallback(() => {
    clearSimTimers();
    setSimRunning(false);
    setPendingApproval(false);
    setReworkCount(0);
    setOodaStage('observe');
    setAgentStates(INITIAL_STATES);
    setCameraFocus((prev) => ({
      kind: 'overview',
      id: 'overview',
      seq: prev.seq + 1,
    }));
  }, [clearSimTimers]);

  const handleChangeSkinPack = useCallback(
    async (pack: SkinPackId) => {
      setActiveSkinPack(pack);
      if (!authState.authenticated) {
        pushLog(
          'System',
          `Skin Pack preset diubah -> ${
            pack === 'vrm_stylized' ? 'Style 1 (VRM Halus)' : 'Style 2 (Semi-Real GLB)'
          }`,
          'info'
        );
        return;
      }
      try {
        const res = await fetch('/api/workspace/skin-pack', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ activeSkinPack: pack }),
        });
        const data = (await res.json()) as {
          error?: string;
          activeSkinPack?: SkinPackId;
        };
        if (!res.ok) {
          setLiveOodaError(data.error ?? 'Gagal menyimpan skin pack workspace.');
          return;
        }
        pushLog(
          'System',
          `Skin Pack workspace tersimpan -> ${
            pack === 'vrm_stylized' ? 'Style 1 (VRM Halus)' : 'Style 2 (Semi-Real GLB)'
          }`,
          'info'
        );
        await loadWorkspaceRoster();
      } catch {
        setLiveOodaError('Gagal menghubungi server untuk mengubah skin pack.');
      }
    },
    [authState.authenticated, loadWorkspaceRoster, pushLog]
  );

  const handleSaveAgentLoadout = useCallback(
    async (payload: {
      roleId: string;
      displayName: string;
      skinPack: SkinPackId;
      equippedSkills: string[];
    }): Promise<{ ok: boolean; message: string }> => {
      if (!authState.authenticated) {
        return {
          ok: false,
          message: 'Masuk terlebih dahulu untuk menyimpan perubahan ke Prisma lokal.',
        };
      }
      try {
        const res = await fetch('/api/roster', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = (await res.json()) as {
          error?: string;
          agent?: WorkspaceRosterItem;
        };
        if (!res.ok) {
          return {
            ok: false,
            message: data.error ?? 'Gagal menyimpan konfigurasi agen.',
          };
        }
        if (data.agent) {
          setRosterItems((prev) =>
            prev.map((item) =>
              item.roleId === payload.roleId ? data.agent! : item
            )
          );
        } else {
          await loadWorkspaceRoster();
        }
        pushLog(
          payload.displayName,
          `Loadout diperbarui (${payload.equippedSkills.length} skill aktif, ${payload.skinPack}).`,
          'info'
        );
        return {
          ok: true,
          message: `Profil & loadout ${payload.displayName} tersimpan ke Prisma lokal.`,
        };
      } catch {
        return { ok: false, message: 'Gagal terhubung ke server /api/roster.' };
      }
    },
    [authState.authenticated, loadWorkspaceRoster, pushLog]
  );

  const handleUploadAvatarFile = useCallback(
    async (roleIdOrHeroId: string, file: File) => {
      const hero = HERO_AGENTS.find(
        (a) => a.roleId === roleIdOrHeroId || a.id === roleIdOrHeroId
      );
      const targetRoleId = hero?.roleId ?? roleIdOrHeroId;
      const targetKey = hero?.id ?? targetRoleId;

      if (!authState.authenticated) {
        const ext = file.name.toLowerCase().endsWith('.glb') ? 'glb' : 'vrm';
        const blobUrl = URL.createObjectURL(file);
        if (hero) {
          setCustomAvatarUrls((prev) => ({
            ...prev,
            [hero.id]: { url: blobUrl, ext },
          }));
        }
        setCustomAvatarLabels((prev) => ({ ...prev, [targetKey]: file.name }));
        if (ext === 'glb') {
          setActiveSkinPack('glb_semireal');
        }
        pushLog(
          hero?.name ?? targetRoleId,
          `Preview avatar diperbarui live -> ${file.name} (${ext.toUpperCase()})`,
          'info'
        );
        return;
      }

      const formData = new FormData();
      formData.append('roleId', targetRoleId);
      formData.append('file', file);

      const res = await fetch('/api/roster/avatar', {
        method: 'POST',
        body: formData,
      });
      const data = (await res.json()) as {
        error?: string;
        avatarUrl?: string;
        avatarExt?: 'vrm' | 'glb';
        avatarLabel?: string;
      };
      if (!res.ok || !data.avatarUrl) {
        const msg = data.error ?? 'Gagal mengunggah avatar 3D ke workspace.';
        setLiveOodaError(msg);
        throw new Error(msg);
      }

      if (hero) {
        setCustomAvatarUrls((prev) => ({
          ...prev,
          [hero.id]: {
            url: data.avatarUrl!,
            ext: data.avatarExt === 'glb' ? 'glb' : 'vrm',
          },
        }));
      }
      setCustomAvatarLabels((prev) => ({
        ...prev,
        [targetKey]: data.avatarLabel ?? file.name,
      }));
      pushLog(
        hero?.name ?? targetRoleId,
        `Avatar persisten disimpan -> ${file.name}`,
        'info'
      );
      await loadWorkspaceRoster();
    },
    [authState.authenticated, loadWorkspaceRoster, pushLog]
  );

  const handleResetAvatar = useCallback(
    async (roleIdOrHeroId: string) => {
      const hero = HERO_AGENTS.find(
        (a) => a.roleId === roleIdOrHeroId || a.id === roleIdOrHeroId
      );
      const targetRoleId = hero?.roleId ?? roleIdOrHeroId;
      const targetKey = hero?.id ?? targetRoleId;

      if (!authState.authenticated) {
        if (hero) {
          setCustomAvatarUrls((prev) => ({
            ...prev,
            [hero.id]: { url: hero.defaultVrmUrl, ext: 'vrm' },
          }));
        }
        setCustomAvatarLabels((prev) => {
          const copy = { ...prev };
          delete copy[targetKey];
          return copy;
        });
        pushLog(
          hero?.name ?? targetRoleId,
          'Dikembalikan ke sampel default Style 1 VRM.',
          'info'
        );
        return;
      }

      try {
        const res = await fetch('/api/roster', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ roleId: targetRoleId, resetAvatar: true }),
        });
        const data = (await res.json()) as { error?: string };
        if (!res.ok) {
          setLiveOodaError(data.error ?? 'Gagal mereset avatar agen.');
          return;
        }
        if (hero) {
          setCustomAvatarUrls((prev) => ({
            ...prev,
            [hero.id]: { url: hero.defaultVrmUrl, ext: 'vrm' },
          }));
        }
        setCustomAvatarLabels((prev) => {
          const copy = { ...prev };
          delete copy[targetKey];
          return copy;
        });
        pushLog(
          hero?.name ?? targetRoleId,
          'Avatar dikembalikan ke paket default & berkas lama dibersihkan.',
          'info'
        );
        await loadWorkspaceRoster();
      } catch {
        setLiveOodaError('Gagal menghubungi server untuk reset avatar.');
      }
    },
    [authState.authenticated, loadWorkspaceRoster, pushLog]
  );

  const handleUploadVrmaFile = useCallback(
    (file: File) => {
      const url = URL.createObjectURL(file);
      setCustomVrmaUrl(url);
      setCustomVrmaLabel(file.name);
      pushLog('System', `Klip animasi VRM baru dimuat: ${file.name}`, 'info');
    },
    [pushLog]
  );

  const handleSubmitCommand = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = commandInput.trim();
    if (!trimmed || liveOodaBusy) return;
    setCommandInput('');
    if (authState.authenticated && hasGeminiByok) {
      void startLiveGeminiOodaRun(trimmed);
    } else {
      startOodaDemoFlow(trimmed);
    }
  };

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#0B0F14] text-[#ECF1F7]">
      {/* Matte Top Navigation Bar */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-[#253041] bg-[#121720] px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#38BDF8]/40 bg-[#18202C] font-mono text-xs font-bold text-[#38BDF8]">
            AO
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="whitespace-nowrap text-sm font-semibold tracking-tight text-[#ECF1F7]">
                Agentic Office OS
              </span>
              <span className="hidden max-w-[140px] truncate rounded border border-[#253041] bg-[#18202C] px-1.5 py-0.5 font-mono text-[10px] text-[#9AA8BC] xl:inline-block">
                {authState.authenticated && authState.workspace
                  ? authState.workspace.name
                  : 'Mode Demo Lokal'}
              </span>
            </div>
            <p className="hidden truncate font-mono text-[10px] text-[#7A8A9F] xl:block">
              {authState.authenticated && authState.rosterStats
                ? `${authState.rosterStats.activeOnFloor}/${authState.rosterStats.totalRoles} Roster Prisma | BYOK Vault`
                : '4 Hero VRM | 24 Roles | Prisma Lokal'}
            </p>
          </div>
        </div>

        {/* 3-Mode Primary View Switcher */}
        <nav
          aria-label="Workspace View Switcher"
          className="flex shrink-0 items-center gap-1 rounded-md border border-[#253041] bg-[#0B0F14] p-1"
        >
          <button
            type="button"
            onClick={() => setActiveTab('office')}
            className={`flex items-center gap-1.5 whitespace-nowrap rounded px-2.5 py-1.5 text-xs font-medium transition-colors ${
              activeTab === 'office'
                ? 'bg-[#38BDF8] font-semibold text-[#0B0F14]'
                : 'text-[#9AA8BC] hover:text-[#ECF1F7]'
            }`}
          >
            <Boxes className="h-3.5 w-3.5 shrink-0" />
            <span>Office 3D</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('mission')}
            className={`flex items-center gap-1.5 whitespace-nowrap rounded px-2.5 py-1.5 text-xs font-medium transition-colors ${
              activeTab === 'mission'
                ? 'bg-[#38BDF8] font-semibold text-[#0B0F14]'
                : 'text-[#9AA8BC] hover:text-[#ECF1F7]'
            }`}
          >
            <Compass className="h-3.5 w-3.5 shrink-0" />
            <span>Mission Control</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('forge')}
            className={`flex items-center gap-1.5 whitespace-nowrap rounded px-2.5 py-1.5 text-xs font-medium transition-colors ${
              activeTab === 'forge'
                ? 'bg-[#38BDF8] font-semibold text-[#0B0F14]'
                : 'text-[#9AA8BC] hover:text-[#ECF1F7]'
            }`}
          >
            <Sliders className="h-3.5 w-3.5 shrink-0" />
            <span>Asset Forge</span>
          </button>
        </nav>

        {/* Right Controls: Layout Mode + BYOK Vault + Account + Lighting + OODA Trigger */}
        <div className="flex shrink-0 items-center gap-1.5">
          {activeTab === 'office' && (
            <button
              type="button"
              onClick={() => setNpcAutopilot((v) => !v)}
              title="Aktifkan/nonaktifkan kesadaran NPC Autopilot (gerak & aktivitas mandiri)"
              className={`hidden items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors md:flex ${
                npcAutopilot
                  ? 'border-[#10B981]/60 bg-[#10B981]/10 text-[#10B981]'
                  : 'border-[#253041] bg-[#18202C] text-[#9AA8BC] hover:border-[#38BDF8] hover:text-[#ECF1F7]'
              }`}
            >
              <Bot className="h-3.5 w-3.5 shrink-0" />
              <span>{npcAutopilot ? 'Auto NPC' : 'Manual'}</span>
            </button>
          )}

          {activeTab === 'office' && (
            <button
              type="button"
              onClick={() => {
                setBuildMode((b) => !b);
                setSelectedPropId(null);
              }}
              title="Aktifkan Interactive 3D Office Room Builder (grid snap 0.5m)"
              className={`hidden items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors lg:flex ${
                buildMode
                  ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-[#38BDF8]'
                  : 'border-[#253041] bg-[#18202C] text-[#CBD5E1] hover:border-[#38BDF8] hover:text-[#ECF1F7]'
              }`}
            >
              <Grid2x2 className="h-3.5 w-3.5 text-[#38BDF8]" />
              <span>Builder</span>
            </button>
          )}

          {activeTab === 'office' && (
            <button
              type="button"
              onClick={() =>
                setOfficeLayoutMode((m) =>
                  m === 'command' ? 'studio' : 'command'
                )
              }
              title="Beralih antara Simulation Command Dashboard dan Studio Mode"
              className="hidden items-center gap-1.5 whitespace-nowrap rounded-md border border-[#253041] bg-[#18202C] px-2.5 py-1.5 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-[#38BDF8] hover:text-[#ECF1F7] lg:flex"
            >
              {officeLayoutMode === 'command' ? (
                <>
                  <PanelRight className="h-3.5 w-3.5 shrink-0 text-[#38BDF8]" />
                  <span>Studio</span>
                </>
              ) : (
                <>
                  <LayoutDashboard className="h-3.5 w-3.5 shrink-0 text-[#38BDF8]" />
                  <span>Command</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => setVaultModalOpen(true)}
            title="Pengaturan Kunci Provider (BYOK AES-256-GCM)"
            className="flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#253041] bg-[#18202C] px-2.5 py-1.5 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-[#38BDF8] hover:text-[#ECF1F7]"
          >
            <KeyRound className="h-3.5 w-3.5 shrink-0 text-[#38BDF8]" />
            <span className="hidden xl:inline">BYOK</span>
            {authState.providerKeys.some((k) => k.provider === 'gemini') && (
              <span
                className="h-1.5 w-1.5 rounded-full bg-[#10B981]"
                aria-label="Gemini key tersimpan"
              />
            )}
          </button>

          {authState.authenticated && authState.user ? (
            <button
              type="button"
              onClick={handleLogout}
              title={`Keluar dari ${authState.user.email}`}
              className="flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#253041] bg-[#18202C] px-2.5 py-1.5 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-[#F43F5E] hover:text-[#ECF1F7]"
            >
              <span className="hidden max-w-[84px] truncate 2xl:inline">
                {authState.user.displayName}
              </span>
              <LogOut className="h-3.5 w-3.5 shrink-0 text-[#9AA8BC]" />
            </button>
          ) : (
            <Link
              href="/login"
              className="flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#253041] bg-[#18202C] px-2.5 py-1.5 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-[#38BDF8] hover:text-[#ECF1F7]"
            >
              <LogIn className="h-3.5 w-3.5 shrink-0 text-[#38BDF8]" />
              <span className="hidden lg:inline">Masuk</span>
            </Link>
          )}

          <button
            type="button"
            onClick={() =>
              setLightingPreset((p) =>
                p === 'cyber_command'
                  ? 'studio_day'
                  : p === 'studio_day'
                    ? 'night_ops'
                    : 'cyber_command'
              )
            }
            title="Ganti pencahayaan 3D (Cyber Command / Day Studio / Night Ops)"
            className="flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#253041] bg-[#18202C] px-2.5 py-1.5 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-[#38BDF8] hover:text-[#ECF1F7]"
          >
            {lightingPreset === 'cyber_command' ? (
              <>
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#38BDF8]" />
                <span className="hidden xl:inline">Cyber</span>
              </>
            ) : lightingPreset === 'studio_day' ? (
              <>
                <Sun className="h-3.5 w-3.5 shrink-0 text-[#F59E0B]" />
                <span className="hidden xl:inline">Day</span>
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5 shrink-0 text-[#9AA8BC]" />
                <span className="hidden xl:inline">Night</span>
              </>
            )}
          </button>

          {simRunning ? (
            <button
              type="button"
              disabled={liveOodaBusy}
              onClick={handleResetDemo}
              className="flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#253041] bg-[#18202C] px-3 py-1.5 text-xs font-medium text-[#ECF1F7] hover:border-[#F43F5E] disabled:opacity-60"
            >
              {liveOodaBusy ? (
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#38BDF8]" />
              ) : (
                <RotateCcw className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>{liveOodaBusy ? 'Proses...' : 'Reset'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                authState.authenticated && hasGeminiByok
                  ? void startLiveGeminiOodaRun(activePrompt)
                  : startOodaDemoFlow()
              }
              className="flex items-center gap-1.5 whitespace-nowrap rounded-md bg-[#38BDF8] px-3 py-1.5 text-xs font-semibold text-[#0B0F14] transition-opacity hover:opacity-90"
            >
              {authState.authenticated && hasGeminiByok ? (
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <Play className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>
                {authState.authenticated && hasGeminiByok
                  ? 'OODA Nyata'
                  : 'Simulasi OODA'}
              </span>
            </button>
          )}
        </div>
      </header>

      {/* Main Content Workspace */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Left Agent Status Rail (Simulation Command Dashboard mode on lg+) */}
        {activeTab === 'office' && officeLayoutMode === 'command' && (
          <div className="hidden h-full lg:block">
            <AgentStatusRail
              selectedAgentId={selectedAgentId}
              agentStates={agentStates}
              onFocusHeroAgent={handleFocusAgent}
              rosterItems={rosterItems}
              activeFloorCount={activeFloorCount}
              maxActiveFloor={maxActiveFloor}
              authenticated={authState.authenticated}
              togglingRoleId={togglingRoleId}
              onToggleRoleActive={(roleId, next) =>
                void handleToggleRoleActive(roleId, next)
              }
              liveRuns={liveRuns}
              npcActivities={
                autopilotEffectiveActive ? npcActivities : undefined
              }
            />
          </div>
        )}

        {/* Persistent 3D Living Office Canvas + Floating Camera Dock, Bottom Log Dock & Command Bar */}
        <div
          className={`relative flex min-w-0 flex-1 flex-col ${
            activeTab === 'office' ? 'flex' : 'hidden'
          }`}
        >
          <div className="relative min-h-0 flex-1">
            <OfficeViewport3D
              selectedAgentId={selectedAgentId}
              onSelectAgent={handleSelectAgent}
              agentStates={agentStates}
              customAvatarUrls={customAvatarUrls}
              customVrmaUrl={customVrmaUrl}
              cameraFocus={cameraFocus}
              lightingPreset={lightingPreset}
              oodaStage={oodaStage}
              reworkCount={reworkCount}
              kanbanSnapshot={kanbanSnapshot}
              activeWalk={activeWalk}
              onWalkComplete={handleWalkComplete}
              buildMode={buildMode}
              placedProps={placedProps}
              selectedPropId={selectedPropId}
              onPlaceProp={handlePlaceProp}
              onSelectProp={setSelectedPropId}
              autopilotActive={autopilotEffectiveActive}
              manualPoseNotice={manualPoseNotice}
              onNpcActivityUpdate={handleNpcActivityUpdate}
              customDisplayNames={customDisplayNames}
            />

            {/* Floating Camera & Hero Dock (Glass Overlay #1 of 2 max per DESIGN.md R-10) */}
            <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
              <div className="pointer-events-auto flex flex-wrap items-center gap-1 rounded-lg border border-[#253041] bg-[#121720]/90 p-1.5 backdrop-blur-md">
                <button
                  type="button"
                  onClick={() => handleFocusZone('overview')}
                  className="rounded px-2.5 py-1 text-xs font-medium text-[#CBD5E1] transition-colors hover:bg-[#18202C] hover:text-[#ECF1F7]"
                >
                  Isometric
                </button>
                {(Object.keys(ROOM_ZONES) as RoomZoneId[]).map((zId) => {
                  const zone = ROOM_ZONES[zId];
                  return (
                    <button
                      key={zId}
                      type="button"
                      onClick={() => handleFocusZone(zId)}
                      className="flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium text-[#CBD5E1] transition-colors hover:bg-[#18202C] hover:text-[#ECF1F7]"
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: zone.accentHex }}
                      />
                      <span>{zone.shortLabel}</span>
                    </button>
                  );
                })}
              </div>

              {/* Quick Hero Character Selector Chips */}
              <div className="pointer-events-auto flex items-center gap-1 rounded-lg border border-[#253041] bg-[#121720]/90 p-1.5 backdrop-blur-md">
                {HERO_AGENTS.map((hero) => {
                  const active = hero.id === selectedAgentId;
                  return (
                    <button
                      key={hero.id}
                      type="button"
                      onClick={() => handleFocusAgent(hero.id)}
                      className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                        active
                          ? 'bg-[#38BDF8]/20 text-[#38BDF8]'
                          : 'text-[#9AA8BC] hover:text-[#ECF1F7]'
                      }`}
                    >
                      {customDisplayNames[hero.id] ?? hero.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live OODA Error Toast (if BYOK / API fails) */}
            {liveOodaError && (
              <div
                role="alert"
                className="absolute left-4 top-4 z-20 flex max-w-md items-start justify-between gap-3 rounded-lg border border-[#F43F5E]/70 bg-[#181219]/95 px-3.5 py-2.5 text-xs text-[#FECDD3]"
              >
                <span>{liveOodaError}</span>
                <button
                  type="button"
                  onClick={() => setLiveOodaError(null)}
                  className="shrink-0 font-mono text-[10px] uppercase text-[#FB7185] hover:underline"
                >
                  Tutup
                </button>
              </div>
            )}

            {/* Floating Human-in-the-Loop Escalation Approval Card (Glass Overlay #2 + Single Focus Glow per DESIGN.md R-13) */}
            {pendingApproval && (
              <div
                role="dialog"
                aria-label="Persetujuan Founder - Escalation Gate"
                className="absolute right-4 top-4 w-96 max-w-[calc(100%-2rem)] rounded-lg border border-[#F43F5E]/70 bg-[#121720]/95 p-4 shadow-[0_0_24px_rgba(244,63,94,0.22)] backdrop-blur-md"
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F43F5E]" />
                  <div className="min-w-0 flex-1">
                    <div className="font-mono text-[10px] uppercase tracking-wider text-[#F43F5E]">
                      Escalation Gate // Arga Menunggu
                    </div>
                    <h3 className="mt-0.5 text-sm font-semibold text-[#ECF1F7]">
                      {activeLiveRun?.tasks[0]?.title ?? 'Konfirmasi Rilis Artefak'}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#9AA8BC]">
                      {activeLiveRun?.tasks[0]
                        ? `${activeLiveRun.tasks[0].builderName} selesai membangun & ${activeLiveRun.tasks[0].reviewerName} menyelesaikan review independen (No Self-Review).`
                        : 'Raka (Build Lab) selesai & Bima (QA Vault) lolos audit independen. Setujui migrasi & simpan artefak ke Private Storage?'}
                    </p>
                  </div>
                </div>

                {activeLiveRun?.artifacts[0] && (
                  <div className="mt-3 flex items-center justify-between gap-2 rounded-md border border-[#253041] bg-[#18202C] px-2.5 py-2 text-xs">
                    <span className="truncate font-mono text-[11px] text-[#CBD5E1]">
                      {activeLiveRun.artifacts[0].originalFilename}
                    </span>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveTab('mission')}
                        className="text-[11px] font-medium text-[#9AA8BC] hover:text-[#ECF1F7]"
                      >
                        Preview
                      </button>
                      <a
                        href={activeLiveRun.artifacts[0].downloadUrl}
                        className="inline-flex items-center gap-1 font-medium text-[#38BDF8] hover:underline"
                      >
                        <Download className="h-3 w-3" />
                        <span>Unduh</span>
                      </a>
                    </div>
                  </div>
                )}

                {activeLiveRun && authState.authenticated && (
                  <input
                    type="text"
                    value={reworkNote}
                    onChange={(e) => setReworkNote(e.target.value)}
                    placeholder="Catatan revisi opsional untuk Builder..."
                    className="mt-2.5 w-full rounded-md border border-[#253041] bg-[#0B0F14] px-2.5 py-1.5 text-xs text-[#ECF1F7] placeholder:text-[#7A8A9F] focus:border-[#38BDF8] focus:outline-none"
                  />
                )}

                <div className="mt-3 flex items-center gap-2">
                  <button
                    type="button"
                    disabled={liveOodaBusy}
                    onClick={() => void handleApproveRelease()}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-md bg-[#10B981] px-3 py-1.5 text-xs font-semibold text-[#0B0F14] hover:opacity-90 disabled:opacity-50"
                  >
                    {liveOodaBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    )}
                    <span>Setujui &amp; Rilis</span>
                  </button>
                  <button
                    type="button"
                    disabled={liveOodaBusy}
                    onClick={() => void handleRequestRework()}
                    className="rounded-md border border-[#253041] bg-[#18202C] px-3 py-1.5 text-xs font-medium text-[#ECF1F7] hover:border-[#F43F5E] disabled:opacity-50"
                  >
                    Revisi ({reworkCount}/3)
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Interactive 3D Room Builder Docked Toolbar (visible when Builder active) */}
          {buildMode && (
            <RoomBuilderBar
              selectedPropType={selectedPropType}
              onSelectPropType={setSelectedPropType}
              placedProps={placedProps}
              selectedPropId={selectedPropId}
              onRotateSelected={handleRotateSelectedProp}
              onDeleteSelected={handleDeleteSelectedProp}
              onClearAll={handleClearAllProps}
              onSaveLayout={() => void handleSaveOfficeLayout()}
              onClose={() => {
                setBuildMode(false);
                setSelectedPropId(null);
              }}
              saving={layoutSaving}
              dirty={layoutDirty}
              layoutVersion={layoutVersion}
              authenticated={authState.authenticated}
              saveStatus={layoutSaveStatus}
            />
          )}

          {/* Simulation Command Bottom Dock (LIVE SIMULATION LOG + TREN SKOR QA) */}
          {officeLayoutMode === 'command' && (
            <SimulationBottomDock
              logs={logs}
              liveRuns={liveRuns}
              sseConnected={sseConnected}
            />
          )}

          {/* Bottom Quick Command Bar */}
          <form
            onSubmit={handleSubmitCommand}
            className="flex shrink-0 items-center gap-2 border-t border-[#253041] bg-[#121720] px-4 py-2.5"
          >
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#38BDF8]" />
            <input
              type="text"
              value={commandInput}
              onChange={(e) => setCommandInput(e.target.value)}
              placeholder='Ketik perintah tugas untuk Aria -> Raka -> Bima -> Arga (contoh: "Buat upload invoice PDF private bucket")'
              className="flex-1 bg-transparent text-xs text-[#ECF1F7] placeholder:text-[#7A8A9F] focus:outline-none"
            />
            <button
              type="submit"
              disabled={liveOodaBusy}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#253041] bg-[#18202C] px-3 py-1.5 text-xs font-medium text-[#ECF1F7] transition-colors hover:border-[#38BDF8] hover:text-[#38BDF8] disabled:opacity-50"
            >
              {liveOodaBusy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              <span>
                {authState.authenticated && hasGeminiByok
                  ? 'Eksekusi Gemini'
                  : 'Kirim ke Aria'}
              </span>
            </button>
          </form>
        </div>

        {/* Right Rail: Telemetry Stack in Command Mode OR Agent Inspector in Studio Mode */}
        {activeTab === 'office' && officeLayoutMode === 'command' && (
          <div className="hidden h-full lg:block">
            <TelemetryRightRail
              oodaStage={oodaStage}
              reworkCount={reworkCount}
              liveRuns={liveRuns}
              activeLiveRun={activeLiveRun}
            />
          </div>
        )}

        {activeTab === 'office' && officeLayoutMode === 'studio' && (
          <div className="hidden w-80 shrink-0 lg:block xl:w-96">
            <AgentInspector
              agent={selectedAgent}
              currentState={agentStates[selectedAgent.id] ?? 'IDLE'}
              onChangeState={handleChangeAgentState}
              onFocusCamera={handleFocusAgent}
              onTriggerWalkTest={handleTriggerWalkTest}
              logs={logs}
              customSkinLabel={customAvatarLabels[selectedAgent.id]}
              displayNameOverride={selectedRosterItem?.displayName}
              equippedSkillsOverride={selectedRosterItem?.equippedSkills}
              currentActivity={
                autopilotEffectiveActive
                  ? npcActivities[selectedAgent.id]
                  : undefined
              }
            />
          </div>
        )}

        {/* Mission Control View */}
        {activeTab === 'mission' && (
          <div className="min-w-0 flex-1">
            <MissionControlView
              oodaStage={oodaStage}
              reworkCount={reworkCount}
              activePrompt={activePrompt}
              onSelectHeroAgent={handleFocusAgent}
              liveRuns={liveRuns}
              activeLiveRun={activeLiveRun}
              rosterItems={rosterItems}
              activeFloorCount={activeFloorCount}
              maxActiveFloor={maxActiveFloor}
              authenticated={authState.authenticated}
              togglingRoleId={togglingRoleId}
              onToggleRoleActive={(roleId, next) =>
                void handleToggleRoleActive(roleId, next)
              }
            />
          </div>
        )}

        {/* Asset & Skin Forge View */}
        {activeTab === 'forge' && (
          <div className="min-w-0 flex-1">
            <AssetForgePanel
              activeSkinPack={activeSkinPack}
              onChangeSkinPack={(pack) => void handleChangeSkinPack(pack)}
              customAvatarLabels={customAvatarLabels}
              onUploadAvatarFile={handleUploadAvatarFile}
              onResetAvatar={handleResetAvatar}
              onUploadVrmaFile={handleUploadVrmaFile}
              customVrmaLabel={customVrmaLabel}
              onJumpToOffice={() => setActiveTab('office')}
              authenticated={authState.authenticated}
              hasGeminiByok={hasGeminiByok}
              workspaceName={authState.workspace?.name ?? 'Mode Demo Lokal'}
              activeFloorCount={activeFloorCount}
              onOpenVaultModal={() => setVaultModalOpen(true)}
              rosterItems={rosterItems}
              onSaveAgentLoadout={handleSaveAgentLoadout}
            />
          </div>
        )}
      </div>
      {/* Provider Keys BYOK Vault Modal */}
      <ProviderKeysModal
        open={vaultModalOpen}
        onClose={() => setVaultModalOpen(false)}
        authenticated={authState.authenticated}
        workspaceName={authState.workspace?.name ?? null}
        providerKeys={authState.providerKeys}
        onRefreshAuth={refreshAuthState}
      />
    </div>
  );
}
