export type RoleTier = 'orchestration' | 'builders' | 'reviewers' | 'governance';

export type RoomZoneId = 'lobby' | 'build_lab' | 'qa_vault' | 'boardroom';

export type AgentAnimState =
  | 'IDLE'
  | 'THINKING'
  | 'WORKING'
  | 'WALKING_HANDOFF'
  | 'REVIEWING'
  | 'WAITING_APPROVAL'
  | 'CELEBRATING';

export type SkinPackId = 'vrm_stylized' | 'glb_semireal';

export interface HeroAgentConfig {
  id: string;
  name: string;
  roleId: string;
  title: string;
  tier: RoleTier;
  zone: RoomZoneId;
  zoneLabel: string;
  accentHex: string;
  personaNote: string;
  skills: string[];
  defaultVrmUrl: string;
  deskPosition: [number, number, number];
  deskFacingY: number;
  standPosition: [number, number, number];
  standFacingY: number;
  initialState: AgentAnimState;
  statusMessage: string;
}

export interface RosterRoleEntry {
  roleId: string;
  defaultName: string;
  tier: RoleTier;
  zone: RoomZoneId;
  summary: string;
  skills: string[];
  activeInPhase1: boolean;
}

export interface RoomZoneSpec {
  id: RoomZoneId;
  label: string;
  shortLabel: string;
  tierLabel: string;
  accentHex: string;
  center: [number, number, number];
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
}

export const ROOM_ZONES: Record<RoomZoneId, RoomZoneSpec> = {
  lobby: {
    id: 'lobby',
    label: 'Command Lobby',
    shortLabel: 'Lobby',
    tierLabel: 'Orchestration Tier',
    accentHex: '#38BDF8',
    center: [-4.6, 0, -3.4],
    cameraPos: [-8.6, 4.4, 2.2],
    cameraTarget: [-4.4, 1.1, -3.2],
  },
  build_lab: {
    id: 'build_lab',
    label: 'Build Lab & Forge',
    shortLabel: 'Build Lab',
    tierLabel: 'Builders Tier',
    accentHex: '#F59E0B',
    center: [-4.6, 0, 3.6],
    cameraPos: [-8.8, 4.2, 8.6],
    cameraTarget: [-4.4, 1.0, 3.5],
  },
  qa_vault: {
    id: 'qa_vault',
    label: 'QA & Security Vault',
    shortLabel: 'QA Vault',
    tierLabel: 'Reviewers Tier',
    accentHex: '#10B981',
    center: [4.6, 0, 3.6],
    cameraPos: [8.8, 4.2, 8.6],
    cameraTarget: [4.4, 1.0, 3.5],
  },
  boardroom: {
    id: 'boardroom',
    label: 'Glass Boardroom',
    shortLabel: 'Boardroom',
    tierLabel: 'Governance Tier',
    accentHex: '#F43F5E',
    center: [4.6, 0, -3.4],
    cameraPos: [8.6, 4.4, 2.2],
    cameraTarget: [4.4, 1.1, -3.2],
  },
};

export const OVERVIEW_CAMERA = {
  pos: [0.4, 9.8, 13.8] as [number, number, number],
  target: [0, 0.9, 0.2] as [number, number, number],
};

/**
 * 4 Hero Agents representing 1 lead per office zone for the Phase 1 Visual Gate.
 * Uses smooth official VRM 1.0 / VRoid humanoid meshes (zero Roblox block primitives).
 */
export const HERO_AGENTS: HeroAgentConfig[] = [
  {
    id: 'aria',
    name: 'Aria',
    roleId: 'triage-router',
    title: 'Triage Router & Command Lead',
    tier: 'orchestration',
    zone: 'lobby',
    zoneLabel: 'Command Lobby',
    accentHex: '#38BDF8',
    personaNote: 'Working Backwards & Single Door Policy',
    skills: ['agentic-ai', 'goal-tracker', 'pm'],
    defaultVrmUrl: '/avatars/aria.vrm',
    deskPosition: [-4.6, 0, -3.2],
    deskFacingY: 0,
    standPosition: [-3.1, 0, -2.1],
    standFacingY: 0.45,
    initialState: 'IDLE',
    statusMessage: 'Monitoring incoming brief at Command Lobby.',
  },
  {
    id: 'raka',
    name: 'Raka',
    roleId: 'backend-engineer',
    title: 'Backend & Supabase Architect',
    tier: 'builders',
    zone: 'build_lab',
    zoneLabel: 'Build Lab & Forge',
    accentHex: '#F59E0B',
    personaNote: 'Design for Failure & ACID Integrity',
    skills: ['database-architect', 'supabase', 'backend', 'excel-export'],
    defaultVrmUrl: '/avatars/raka.vrm',
    deskPosition: [-4.6, 0, 3.45],
    deskFacingY: Math.PI,
    standPosition: [-2.8, 0, 2.6],
    standFacingY: Math.PI * 0.5,
    initialState: 'WORKING',
    statusMessage: 'Drafting Supabase Private Bucket RLS + Keyset SQL.',
  },
  {
    id: 'bima',
    name: 'Bima',
    roleId: 'qa-engineer',
    title: 'Independent QA & E2E Hunter',
    tier: 'reviewers',
    zone: 'qa_vault',
    zoneLabel: 'QA & Security Vault',
    accentHex: '#10B981',
    personaNote: 'Testing is not Checking (No Self-Review)',
    skills: ['qa', 'playwright', 'defensive-security-review'],
    defaultVrmUrl: '/avatars/bima.vrm',
    deskPosition: [4.6, 0, 3.45],
    deskFacingY: Math.PI,
    standPosition: [2.8, 0, 2.6],
    standFacingY: -Math.PI * 0.5,
    initialState: 'REVIEWING',
    statusMessage: 'Standing by to verify Builder output independently.',
  },
  {
    id: 'arga',
    name: 'Arga',
    roleId: 'tech-critic',
    title: 'Tech Critic & Escalation Lead',
    tier: 'governance',
    zone: 'boardroom',
    zoneLabel: 'Glass Boardroom',
    accentHex: '#F43F5E',
    personaNote: 'Inversion, Pre-Mortem & Circuit Breaker 3x',
    skills: ['tech-critic', 'antislop', 'antislop-human'],
    defaultVrmUrl: '/avatars/arga.vrm',
    deskPosition: [4.6, 0, -3.2],
    deskFacingY: 0,
    standPosition: [3.2, 0, -2.0],
    standFacingY: -0.45,
    initialState: 'IDLE',
    statusMessage: 'Ready to enforce Delivery Gate & Founder approval.',
  },
];

/**
 * Full 24-Role Hub Directory mapped to the 4 rooms.
 * Phase 1 activates 4 Hero Agents on the 3D floor; remaining 20 join in Phase 2.
 */
export const FULL_24_ROSTER: RosterRoleEntry[] = [
  // Orchestration (5)
  { roleId: 'triage-router', defaultName: 'Aria', tier: 'orchestration', zone: 'lobby', summary: 'Single Door entry & task routing', skills: ['agentic-ai'], activeInPhase1: true },
  { roleId: 'problem-decomposer', defaultName: 'Reno', tier: 'orchestration', zone: 'lobby', summary: 'Breaks briefs into dependency DAGs', skills: ['agentic-ai', 'pm'], activeInPhase1: false },
  { roleId: 'goal-tracker', defaultName: 'Sora', tier: 'orchestration', zone: 'lobby', summary: 'Locks session constraints & state', skills: ['goal-tracker'], activeInPhase1: false },
  { roleId: 'context-state-pruner', defaultName: 'Niko', tier: 'orchestration', zone: 'lobby', summary: 'Compacts long context cleanly', skills: ['agentic-ai'], activeInPhase1: false },
  { roleId: 'synthesis-voice', defaultName: 'Maya', tier: 'orchestration', zone: 'lobby', summary: 'Compiles cohesive client reports', skills: ['antislop-copywriting'], activeInPhase1: false },
  // Builders (9)
  { roleId: 'backend-engineer', defaultName: 'Raka', tier: 'builders', zone: 'build_lab', summary: 'APIs, PostgreSQL/MySQL, Supabase & RLS', skills: ['database-architect', 'supabase', 'backend'], activeInPhase1: true },
  { roleId: 'frontend-engineer', defaultName: 'Nadia', tier: 'builders', zone: 'build_lab', summary: 'Next.js, Vue/Nuxt, Three.js & WebGL', skills: ['frontend', 'shadcn-ui', '3d-configurator-simulator'], activeInPhase1: false },
  { roleId: 'ui-ux-designer', defaultName: 'Lina', tier: 'builders', zone: 'build_lab', summary: 'Visual hierarchy, logo SVG & motion', skills: ['paint', 'unslop', 'logo-design'], activeInPhase1: false },
  { roleId: 'multimedia-video-engineer', defaultName: 'Kira', tier: 'builders', zone: 'build_lab', summary: 'Code video, TTS & short-form production', skills: ['motlab', 'brief2mp4', 'remocn', 'voxcpm'], activeInPhase1: false },
  { roleId: 'ml-vision-engineer', defaultName: 'Zaki', tier: 'builders', zone: 'build_lab', summary: 'YOLO, ONNX quantization & WebGPU', skills: ['ml-vision', 'comfyui', 'edge0'], activeInPhase1: false },
  { roleId: 'web3-blockchain-architect', defaultName: 'Vero', tier: 'builders', zone: 'build_lab', summary: 'Client-side Solana Web3 & resilient RPC', skills: ['frontend', 'defensive-security-review'], activeInPhase1: false },
  { roleId: 'ai-engineer', defaultName: 'Dito', tier: 'builders', zone: 'build_lab', summary: 'MCP tools, prompts & 2D/3D asset forge', skills: ['ohmygame-studio', 'pixelfx', 'diorama'], activeInPhase1: false },
  { roleId: 'domain-retriever', defaultName: 'Milo', tier: 'builders', zone: 'build_lab', summary: 'Codebase knowledge graph & diagrams', skills: ['graphify', 'archify', 'stack-diagram'], activeInPhase1: false },
  { roleId: 'copywriter', defaultName: 'Tasha', tier: 'builders', zone: 'build_lab', summary: 'Human product copy & social scripts', skills: ['antislop-copywriting', 'instagram-agent'], activeInPhase1: false },
  // Reviewers (7)
  { roleId: 'qa-engineer', defaultName: 'Bima', tier: 'reviewers', zone: 'qa_vault', summary: 'Edge cases, concurrency & Playwright E2E', skills: ['qa', 'playwright'], activeInPhase1: true },
  { roleId: 'security-engineer', defaultName: 'Tania', tier: 'reviewers', zone: 'qa_vault', summary: 'OWASP, RLS audit & secret hygiene', skills: ['defensive-security-review', 'supabase'], activeInPhase1: false },
  { roleId: 'tech-critic', defaultName: 'Arga', tier: 'reviewers', zone: 'boardroom', summary: 'Devil advocate, pre-mortem & veto gate', skills: ['tech-critic', 'antislop'], activeInPhase1: true },
  { roleId: 'product-manager', defaultName: 'Dian', tier: 'reviewers', zone: 'qa_vault', summary: 'PRD alignment & anti scope-creep', skills: ['pm'], activeInPhase1: false },
  { roleId: 'business-sales-manager', defaultName: 'Fajar', tier: 'reviewers', zone: 'qa_vault', summary: 'Pricing, funnel & SaaS unit economics', skills: ['pm'], activeInPhase1: false },
  { roleId: 'user-test-professional', defaultName: 'Celine', tier: 'reviewers', zone: 'qa_vault', summary: 'WCAG AA contrast & usability heuristics', skills: ['antislop-human', 'antislop-layoutmobile'], activeInPhase1: false },
  { roleId: 'data-cross-verifier', defaultName: 'Bagas', tier: 'reviewers', zone: 'qa_vault', summary: 'SQL accuracy & zero fabricated metrics', skills: ['database-architect'], activeInPhase1: false },
  // Governance (3)
  { roleId: 'policy-schema-enforcer', defaultName: 'Klara', tier: 'governance', zone: 'boardroom', summary: 'Schema contracts & 4-Block Delivery Gate', skills: ['antislop'], activeInPhase1: false },
  { roleId: 'deadlock-fallback-resolver', defaultName: 'Gema', tier: 'governance', zone: 'boardroom', summary: 'Halts rework loops at >= 3 iterations', skills: ['agentic-ai'], activeInPhase1: false },
  { roleId: 'escalation-gate', defaultName: 'Rama', tier: 'governance', zone: 'boardroom', summary: 'Human-in-the-Loop founder sign-off', skills: ['goal-tracker'], activeInPhase1: false },
];
