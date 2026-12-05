import { AgentAnimState, HERO_AGENTS } from '@/data/roster';
import { OFFICE_PROP_CATALOG, PlacedOfficeProp } from '@/data/office-props';
import type { ActivityLogEntry } from '@/components/AgentInspector';

export interface NpcPoi {
  id: string;
  label: string;
  position: [number, number, number];
  yaw: number;
  exitNodeId: string;
  isSeat: boolean;
  allowedStates: AgentAnimState[];
  zoneTag: 'strategy' | 'code_dev' | 'data_research' | 'creative_design' | 'quality_assurance' | 'custom';
  roleWeights: Record<string, number>;
  minDurationSec: number;
  maxDurationSec: number;
  allowCarryOrb?: boolean;
}

interface NavNode {
  id: string;
  x: number;
  z: number;
  neighbors: string[];
}

export interface NpcAgentMemory {
  agentId: string;
  currentPoiId: string;
  currentState: AgentAnimState;
  activityLabel: string;
  phase: 'DWELLING' | 'WALKING';
  dwellRemainingSec: number;
  anchorPos: [number, number, number];
  anchorYaw: number;
  manualLockRemainingSec: number;
}

export interface NpcStepResult {
  walkOrders: Array<{
    agentId: string;
    waypoints: [number, number, number][];
    endFacingY: number;
    carryOrb: boolean;
    targetPoiId: string;
    targetState: AgentAnimState;
    activityLabel: string;
  }>;
  stateChanges: Array<{
    agentId: string;
    state: AgentAnimState;
    activityLabel: string;
    anchorPos: [number, number, number];
    anchorYaw: number;
  }>;
  logEvent: {
    agentName: string;
    text: string;
    tone: ActivityLogEntry['tone'];
  } | null;
}

const CORRIDOR_NODES: NavNode[] = [
  { id: 'n_strat_west', x: -3.6, z: -5.6, neighbors: ['n_strat_north', 'n_strat_south'] },
  { id: 'n_strat_north', x: 1.4, z: -5.6, neighbors: ['n_strat_west', 'n_center_n', 'n_qa_north'] },
  { id: 'n_qa_north', x: 5.4, z: -3.8, neighbors: ['n_strat_north', 'n_kanban', 'n_qa_back'] },
  { id: 'n_strat_south', x: -3.6, z: -2.0, neighbors: ['n_strat_west', 'n_center_n', 'n_rack_aisle'] },
  { id: 'n_center_n', x: 1.2, z: -2.2, neighbors: ['n_strat_north', 'n_strat_south', 'n_center_mid', 'n_qa_south'] },
  { id: 'n_center_mid', x: 0.4, z: 0.2, neighbors: ['n_center_n', 'n_code_back', 'n_data_side', 'n_qa_south', 'n_creative_north'] },
  { id: 'n_rack_aisle', x: -5.6, z: 1.3, neighbors: ['n_strat_south', 'n_code_back'] },
  { id: 'n_code_back', x: -2.8, z: 2.3, neighbors: ['n_rack_aisle', 'n_center_mid', 'n_data_side'] },
  { id: 'n_data_side', x: -0.2, z: 3.2, neighbors: ['n_center_mid', 'n_code_back', 'n_data_back', 'n_creative_north'] },
  { id: 'n_data_back', x: -2.4, z: 6.2, neighbors: ['n_data_side'] },
  { id: 'n_creative_north', x: 2.6, z: 2.4, neighbors: ['n_center_mid', 'n_data_side', 'n_east_aisle'] },
  { id: 'n_east_aisle', x: 6.2, z: 1.6, neighbors: ['n_creative_north', 'n_creative_back', 'n_qa_back', 'n_qa_south'] },
  { id: 'n_creative_back', x: 5.6, z: 4.4, neighbors: ['n_east_aisle'] },
  { id: 'n_qa_south', x: 2.8, z: -0.4, neighbors: ['n_center_n', 'n_center_mid', 'n_east_aisle'] },
  { id: 'n_qa_back', x: 6.2, z: -1.6, neighbors: ['n_qa_north', 'n_kanban', 'n_east_aisle'] },
  { id: 'n_kanban', x: 7.4, z: -0.9, neighbors: ['n_qa_north', 'n_qa_back'] },
];

const NODE_BY_ID: Record<string, NavNode> = CORRIDOR_NODES.reduce(
  (acc, node) => {
    acc[node.id] = node;
    return acc;
  },
  {} as Record<string, NavNode>
);

export const STATIC_OFFICE_POIS: NpcPoi[] = [
  {
    id: 'poi_strategy_podium',
    label: 'Orkestrasi Podium',
    position: [-5.6, 0.16, -4.0],
    yaw: Math.PI * 0.28,
    exitNodeId: 'n_strat_south',
    isSeat: false,
    allowedStates: ['THINKING', 'IDLE'],
    zoneTag: 'strategy',
    roleWeights: { aria: 5, arga: 2, raka: 1, bima: 1 },
    minDurationSec: 7,
    maxDurationSec: 13,
  },
  {
    id: 'poi_holo_code_1',
    label: 'Cek Layar OODA',
    position: [-3.4, 0, -5.7],
    yaw: Math.PI,
    exitNodeId: 'n_strat_west',
    isSeat: false,
    allowedStates: ['REVIEWING', 'THINKING'],
    zoneTag: 'strategy',
    roleWeights: { aria: 4, raka: 3, arga: 4, bima: 2 },
    minDurationSec: 6,
    maxDurationSec: 11,
  },
  {
    id: 'poi_holo_code_2',
    label: 'Pantau Telemetri',
    position: [1.4, 0, -5.7],
    yaw: Math.PI,
    exitNodeId: 'n_strat_north',
    isSeat: false,
    allowedStates: ['REVIEWING', 'THINKING'],
    zoneTag: 'strategy',
    roleWeights: { aria: 3, arga: 4, bima: 3, raka: 2 },
    minDurationSec: 6,
    maxDurationSec: 11,
  },
  {
    id: 'poi_strategy_seat',
    label: 'Tinjau Delivery Gate',
    position: [-0.6, 0, -4.4],
    yaw: 0,
    exitNodeId: 'n_strat_north',
    isSeat: true,
    allowedStates: ['WORKING'],
    zoneTag: 'strategy',
    roleWeights: { arga: 6, aria: 3, bima: 1, raka: 1 },
    minDurationSec: 9,
    maxDurationSec: 16,
  },
  {
    id: 'poi_code_seat',
    label: 'Ngoding Code Lab',
    position: [-2.8, 0, 1.1],
    yaw: Math.PI,
    exitNodeId: 'n_code_back',
    isSeat: true,
    allowedStates: ['WORKING'],
    zoneTag: 'code_dev',
    roleWeights: { raka: 7, aria: 1, bima: 1, arga: 1 },
    minDurationSec: 10,
    maxDurationSec: 18,
  },
  {
    id: 'poi_server_racks',
    label: 'Cek Rak Server',
    position: [-6.0, 0, 1.15],
    yaw: -Math.PI / 2,
    exitNodeId: 'n_rack_aisle',
    isSeat: false,
    allowedStates: ['REVIEWING', 'THINKING'],
    zoneTag: 'code_dev',
    roleWeights: { raka: 5, arga: 2, aria: 2, bima: 2 },
    minDurationSec: 6,
    maxDurationSec: 12,
  },
  {
    id: 'poi_data_seat',
    label: 'Analisis Data Lab',
    position: [-2.4, 0, 5.2],
    yaw: Math.PI,
    exitNodeId: 'n_data_back',
    isSeat: true,
    allowedStates: ['WORKING'],
    zoneTag: 'data_research',
    roleWeights: { raka: 3, aria: 2, bima: 2, arga: 2 },
    minDurationSec: 8,
    maxDurationSec: 14,
  },
  {
    id: 'poi_creative_seat',
    label: 'Rancang UI Studio',
    position: [4.2, 0, 4.4],
    yaw: -Math.PI * 0.5,
    exitNodeId: 'n_creative_back',
    isSeat: true,
    allowedStates: ['WORKING'],
    zoneTag: 'creative_design',
    roleWeights: { aria: 2, raka: 2, bima: 2, arga: 2 },
    minDurationSec: 7,
    maxDurationSec: 13,
  },
  {
    id: 'poi_qa_seat',
    label: 'Audit QA Vault',
    position: [4.8, 0, -1.6],
    yaw: -Math.PI * 0.5,
    exitNodeId: 'n_qa_back',
    isSeat: true,
    allowedStates: ['WORKING'],
    zoneTag: 'quality_assurance',
    roleWeights: { bima: 7, arga: 2, raka: 1, aria: 1 },
    minDurationSec: 9,
    maxDurationSec: 16,
  },
  {
    id: 'poi_kanban_wall',
    label: 'Audit Kanban 3D',
    position: [7.4, 0, -0.9],
    yaw: Math.PI * 0.5,
    exitNodeId: 'n_kanban',
    isSeat: false,
    allowedStates: ['REVIEWING', 'THINKING'],
    zoneTag: 'quality_assurance',
    roleWeights: { aria: 4, bima: 5, arga: 4, raka: 3 },
    minDurationSec: 6,
    maxDurationSec: 12,
    allowCarryOrb: true,
  },
  {
    id: 'poi_atrium_huddle',
    label: 'Sinkron Tim Atrium',
    position: [0.5, 0, 0.2],
    yaw: 0.4,
    exitNodeId: 'n_center_mid',
    isSeat: false,
    allowedStates: ['THINKING', 'IDLE'],
    zoneTag: 'strategy',
    roleWeights: { aria: 3, raka: 2, bima: 2, arga: 3 },
    minDurationSec: 5,
    maxDurationSec: 10,
    allowCarryOrb: true,
  },
  {
    id: 'poi_qa_visit',
    label: 'Antar Review QA',
    position: [2.8, 0, -0.5],
    yaw: 1.08,
    exitNodeId: 'n_qa_south',
    isSeat: false,
    allowedStates: ['REVIEWING', 'THINKING'],
    zoneTag: 'quality_assurance',
    roleWeights: { raka: 4, aria: 3, arga: 3, bima: 2 },
    minDurationSec: 5,
    maxDurationSec: 10,
    allowCarryOrb: true,
  },
];

const INITIAL_POI_BY_AGENT: Record<string, string> = {
  aria: 'poi_strategy_podium',
  raka: 'poi_code_seat',
  bima: 'poi_qa_seat',
  arga: 'poi_strategy_seat',
};

const LABEL_BY_PROP_TYPE: Record<string, string> = OFFICE_PROP_CATALOG.reduce(
  (acc, item) => {
    acc[item.type] = item.shortLabel;
    return acc;
  },
  {} as Record<string, string>
);

export function findNearestCorridorNodeId(x: number, z: number): string {
  let bestId = CORRIDOR_NODES[0].id;
  let bestDistSq = Infinity;
  for (const node of CORRIDOR_NODES) {
    const dx = node.x - x;
    const dz = node.z - z;
    const dSq = dx * dx + dz * dz;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestId = node.id;
    }
  }
  return bestId;
}

/**
 * Shortest safe corridor path using BFS over the 5-Zone NavGraph.
 */
export function findCorridorPath(fromNodeId: string, toNodeId: string): string[] {
  if (fromNodeId === toNodeId) return [fromNodeId];
  const queue: string[][] = [[fromNodeId]];
  const visited = new Set<string>([fromNodeId]);

  while (queue.length > 0) {
    const path = queue.shift()!;
    const tail = path[path.length - 1];
    const node = NODE_BY_ID[tail];
    if (!node) continue;
    for (const nextId of node.neighbors) {
      if (visited.has(nextId)) continue;
      const nextPath = [...path, nextId];
      if (nextId === toNodeId) return nextPath;
      visited.add(nextId);
      queue.push(nextPath);
    }
  }

  return [toNodeId];
}

function buildCustomPropPois(placedProps: PlacedOfficeProp[]): NpcPoi[] {
  return placedProps.map((prop) => {
    const isSeat = prop.type === 'workstation_pod';
    const propLabel = LABEL_BY_PROP_TYPE[prop.type] ?? 'Properti 3D';
    // Stand 0.9m on the safe center-facing side unless sitting at workstation_pod
    const toCenterX = prop.x >= 0 ? -0.9 : 0.9;
    const standX = isSeat ? prop.x : Math.max(-8.2, Math.min(8.2, prop.x + toCenterX));
    const standZ = prop.z;
    const yaw = isSeat ? prop.rotY : Math.atan2(prop.x - standX, prop.z - standZ);

    return {
      id: `poi_custom_${prop.id}`,
      label: isSeat ? 'Kerja di Pod Baru' : `Cek ${propLabel}`,
      position: [standX, 0, standZ],
      yaw,
      exitNodeId: findNearestCorridorNodeId(standX, standZ),
      isSeat,
      allowedStates: isSeat ? ['WORKING'] : ['REVIEWING', 'THINKING', 'IDLE'],
      zoneTag: 'custom',
      roleWeights: { aria: 2, raka: 3, bima: 2, arga: 2 },
      minDurationSec: 6,
      maxDurationSec: 11,
    };
  });
}

function pickRandomRange(min: number, max: number): number {
  return min + Math.random() * Math.max(0.5, max - min);
}

/**
 * Autonomous NPC Brain managing infinite non-repeating office routines,
 * POI/chair reservations, corridor pathfinding, and custom prop curiosity.
 */
export class NpcAutopilotCoordinator {
  private memories: Record<string, NpcAgentMemory> = {};
  private customPois: NpcPoi[] = [];
  private logCooldownSec = 3.5;

  constructor() {
    HERO_AGENTS.forEach((cfg, idx) => {
      const startPoiId = INITIAL_POI_BY_AGENT[cfg.id] ?? 'poi_atrium_huddle';
      const poi =
        STATIC_OFFICE_POIS.find((p) => p.id === startPoiId) ??
        STATIC_OFFICE_POIS[0];

      this.memories[cfg.id] = {
        agentId: cfg.id,
        currentPoiId: poi.id,
        currentState: cfg.initialState,
        activityLabel: poi.label,
        phase: 'DWELLING',
        // Stagger initial timers so agents transition naturally one after another
        dwellRemainingSec: 2.2 + idx * 1.9,
        anchorPos: [...poi.position],
        anchorYaw: poi.yaw,
        manualLockRemainingSec: 0,
      };
    });
  }

  public setCustomProps(placedProps: PlacedOfficeProp[]): void {
    this.customPois = buildCustomPropPois(placedProps);
  }

  public getAllPois(): NpcPoi[] {
    return [...STATIC_OFFICE_POIS, ...this.customPois];
  }

  public getMemory(agentId: string): NpcAgentMemory | undefined {
    return this.memories[agentId];
  }

  public getActivityLabels(): Record<string, string> {
    const out: Record<string, string> = {};
    Object.values(this.memories).forEach((m) => {
      out[m.agentId] = m.activityLabel;
    });
    return out;
  }

  public lockAgentTemporarily(
    agentId: string,
    state: AgentAnimState,
    label: string,
    durationSec = 25
  ): void {
    const mem = this.memories[agentId];
    if (!mem) return;
    mem.currentState = state;
    mem.activityLabel = label;
    mem.phase = 'DWELLING';
    mem.manualLockRemainingSec = durationSec;
    mem.dwellRemainingSec = 4;
  }

  public notifyWalkCompleted(agentId: string): {
    state: AgentAnimState;
    activityLabel: string;
    anchorPos: [number, number, number];
    anchorYaw: number;
  } | null {
    const mem = this.memories[agentId];
    if (!mem) return null;
    mem.phase = 'DWELLING';
    return {
      state: mem.currentState,
      activityLabel: mem.activityLabel,
      anchorPos: [...mem.anchorPos],
      anchorYaw: mem.anchorYaw,
    };
  }

  /**
   * Advances all NPC decision timers by dt seconds.
   * Respects chair reservations, safe corridor exit/entry waypoints, and log throttling.
   */
  public step(
    dt: number,
    livePositions: Record<string, { x: number; z: number; isWalking: boolean }>
  ): NpcStepResult {
    const result: NpcStepResult = {
      walkOrders: [],
      stateChanges: [],
      logEvent: null,
    };

    this.logCooldownSec = Math.max(0, this.logCooldownSec - dt);
    const allPois = this.getAllPois();

    for (const cfg of HERO_AGENTS) {
      const mem = this.memories[cfg.id];
      const live = livePositions[cfg.id];
      if (!mem || !live) continue;

      if (mem.manualLockRemainingSec > 0) {
        mem.manualLockRemainingSec = Math.max(0, mem.manualLockRemainingSec - dt);
        continue;
      }

      if (mem.phase === 'WALKING' || live.isWalking) {
        continue;
      }

      mem.dwellRemainingSec -= dt;
      if (mem.dwellRemainingSec > 0) {
        continue;
      }

      // Reserve all POIs currently claimed by OTHER agents (prevents two NPCs sharing a chair/spot)
      const occupiedIds = new Set<string>();
      Object.values(this.memories).forEach((other) => {
        if (other.agentId !== cfg.id) {
          occupiedIds.add(other.currentPoiId);
        }
      });

      const candidates = allPois.filter(
        (poi) => poi.id !== mem.currentPoiId && !occupiedIds.has(poi.id)
      );

      if (candidates.length === 0) {
        mem.dwellRemainingSec = 4;
        continue;
      }

      const nextPoi = this.pickWeightedPoi(cfg.id, candidates);
      const nextState =
        nextPoi.allowedStates[
          Math.floor(Math.random() * nextPoi.allowedStates.length)
        ] ?? 'IDLE';

      const currentPoi = allPois.find((p) => p.id === mem.currentPoiId);
      const startNodeId =
        currentPoi?.exitNodeId ?? findNearestCorridorNodeId(live.x, live.z);
      const nodePath = findCorridorPath(startNodeId, nextPoi.exitNodeId);

      // Build waypoints: first exit chair cleanly via corridor node, follow safe corridor path, then enter target
      const waypoints: [number, number, number][] = [];
      for (const nodeId of nodePath) {
        const n = NODE_BY_ID[nodeId];
        if (n) waypoints.push([n.x, 0, n.z]);
      }
      waypoints.push([...nextPoi.position]);

      const carryOrb =
        Boolean(nextPoi.allowCarryOrb) && Math.random() < 0.35;

      mem.currentPoiId = nextPoi.id;
      mem.currentState = nextState;
      mem.activityLabel = carryOrb
        ? `Antar Orb: ${nextPoi.label}`
        : nextPoi.label;
      mem.phase = 'WALKING';
      mem.dwellRemainingSec = pickRandomRange(
        nextPoi.minDurationSec,
        nextPoi.maxDurationSec
      );
      mem.anchorPos = [...nextPoi.position];
      mem.anchorYaw = nextPoi.yaw;

      result.walkOrders.push({
        agentId: cfg.id,
        waypoints,
        endFacingY: nextPoi.yaw,
        carryOrb,
        targetPoiId: nextPoi.id,
        targetState: nextState,
        activityLabel: mem.activityLabel,
      });

      // Emit at most 1 organic NPC log message every 7 seconds to avoid log spam
      if (this.logCooldownSec <= 0 && !result.logEvent) {
        this.logCooldownSec = 7.2;
        const tone: ActivityLogEntry['tone'] =
          nextPoi.zoneTag === 'quality_assurance'
            ? 'qa'
            : nextPoi.zoneTag === 'code_dev' || nextPoi.zoneTag === 'data_research'
              ? 'build'
              : 'info';

        result.logEvent = {
          agentName: cfg.name,
          text: carryOrb
            ? `Auto-NPC: Mengantar paket holo ke ${nextPoi.label}.`
            : `Auto-NPC: Berjalan menuju ${nextPoi.label}.`,
          tone,
        };
      }
    }

    return result;
  }

  private pickWeightedPoi(agentId: string, candidates: NpcPoi[]): NpcPoi {
    let totalWeight = 0;
    const weighted = candidates.map((poi) => {
      const w = Math.max(1, poi.roleWeights[agentId] ?? 2);
      totalWeight += w;
      return { poi, w };
    });

    let roll = Math.random() * totalWeight;
    for (const item of weighted) {
      roll -= item.w;
      if (roll <= 0) return item.poi;
    }
    return candidates[0];
  }
}
