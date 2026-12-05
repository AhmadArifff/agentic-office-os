export type RoleTier = 'orchestration' | 'builders' | 'reviewers' | 'governance';

export type RoomZoneId =
  | 'strategy'
  | 'code_dev'
  | 'data_research'
  | 'creative_design'
  | 'quality_assurance';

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
  size: [number, number];
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
}

export const ROOM_ZONES: Record<RoomZoneId, RoomZoneSpec> = {
  strategy: {
    id: 'strategy',
    label: 'Strategy & Management',
    shortLabel: 'Strategy',
    tierLabel: 'Orchestration & Governance',
    accentHex: '#38BDF8',
    center: [-3.2, 0, -4.1],
    size: [9.4, 5.2],
    cameraPos: [-11.5, 6.2, 3.6],
    cameraTarget: [-3.2, 1.2, -4.1],
  },
  code_dev: {
    id: 'code_dev',
    label: 'Code & Development',
    shortLabel: 'Code & Dev',
    tierLabel: 'Engineering Builders',
    accentHex: '#60A5FA',
    center: [-3.2, 0, 1.1],
    size: [7.6, 4.2],
    cameraPos: [-10.8, 5.6, 7.6],
    cameraTarget: [-2.8, 1.0, 1.1],
  },
  data_research: {
    id: 'data_research',
    label: 'Data & Research',
    shortLabel: 'Data Lab',
    tierLabel: 'ML, Graph & Data Audit',
    accentHex: '#10B981',
    center: [-2.4, 0, 5.3],
    size: [6.4, 3.4],
    cameraPos: [-9.4, 5.2, 11.4],
    cameraTarget: [-2.4, 1.0, 5.1],
  },
  creative_design: {
    id: 'creative_design',
    label: 'Creative & Design',
    shortLabel: 'Creative',
    tierLabel: 'UI/UX, Video & Copy',
    accentHex: '#F59E0B',
    center: [4.2, 0, 4.4],
    size: [6.8, 4.2],
    cameraPos: [-2.2, 5.4, 11.2],
    cameraTarget: [4.2, 1.0, 4.3],
  },
  quality_assurance: {
    id: 'quality_assurance',
    label: 'Quality Assurance',
    shortLabel: 'QA Vault',
    tierLabel: 'Independent Reviewers',
    accentHex: '#C084FC',
    center: [5.0, 0, -1.6],
    size: [6.6, 5.4],
    cameraPos: [-2.6, 5.8, 4.8],
    cameraTarget: [5.0, 1.1, -1.6],
  },
};

// Classic 3/4 Isometric Command Diorama view matching the Visual Anchor
export const OVERVIEW_CAMERA = {
  pos: [-16.4, 14.2, 16.8] as [number, number, number],
  target: [0.3, 1.1, -0.3] as [number, number, number],
};

/**
 * 4 Hero Agents representing core OODA command leads rendered with full-rig VRM meshes.
 * Additional activated roles (up to 8 total Active Pool) occupy workstation slots smoothly.
 */
export const HERO_AGENTS: HeroAgentConfig[] = [
  {
    id: 'aria',
    name: 'Aria',
    roleId: 'triage-router',
    title: 'Triage Router & Command Lead',
    tier: 'orchestration',
    zone: 'strategy',
    zoneLabel: 'Strategy & Management',
    accentHex: '#38BDF8',
    personaNote: 'Working Backwards & Single Door Policy',
    skills: ['agentic-ai', 'goal-tracker', 'pm'],
    defaultVrmUrl: '/avatars/aria.vrm',
    deskPosition: [-5.6, 0.16, -4.0],
    deskFacingY: Math.PI * 0.28,
    standPosition: [-5.6, 0.16, -4.0],
    standFacingY: Math.PI * 0.28,
    initialState: 'IDLE',
    statusMessage: 'Memimpin orkestrasi tugas dari Strategy Command Podium.',
  },
  {
    id: 'raka',
    name: 'Raka',
    roleId: 'backend-engineer',
    title: 'Backend & Data Architect',
    tier: 'builders',
    zone: 'code_dev',
    zoneLabel: 'Code & Development',
    accentHex: '#60A5FA',
    personaNote: 'Design for Failure & ACID Integrity',
    skills: ['database-architect', 'supabase', 'backend', 'excel-export'],
    defaultVrmUrl: '/avatars/raka.vrm',
    deskPosition: [-2.8, 0, 1.1],
    deskFacingY: Math.PI,
    standPosition: [-1.2, 0, 1.1],
    standFacingY: Math.PI * 0.5,
    initialState: 'WORKING',
    statusMessage: 'Membangun API, migrasi Prisma/Supabase, & enkripsi BYOK.',
  },
  {
    id: 'bima',
    name: 'Bima',
    roleId: 'qa-engineer',
    title: 'Independent QA & E2E Hunter',
    tier: 'reviewers',
    zone: 'quality_assurance',
    zoneLabel: 'Quality Assurance',
    accentHex: '#C084FC',
    personaNote: 'Testing is not Checking (No Self-Review)',
    skills: ['qa', 'playwright', 'defensive-security-review'],
    defaultVrmUrl: '/avatars/bima.vrm',
    deskPosition: [4.8, 0, -1.6],
    deskFacingY: -Math.PI * 0.5,
    standPosition: [3.4, 0, -1.2],
    standFacingY: -Math.PI * 0.5,
    initialState: 'REVIEWING',
    statusMessage: 'Menjalankan verifikasi independen & status PASSED/FAILED.',
  },
  {
    id: 'arga',
    name: 'Arga',
    roleId: 'tech-critic',
    title: 'Tech Critic & Escalation Lead',
    tier: 'governance',
    zone: 'strategy',
    zoneLabel: 'Strategy & Management',
    accentHex: '#F43F5E',
    personaNote: 'Inversion, Pre-Mortem & Circuit Breaker 3x',
    skills: ['tech-critic', 'antislop', 'antislop-human'],
    defaultVrmUrl: '/avatars/arga.vrm',
    deskPosition: [-0.6, 0, -4.4],
    deskFacingY: 0,
    standPosition: [0.4, 0, -3.2],
    standFacingY: -0.35,
    initialState: 'IDLE',
    statusMessage: 'Siap menegakkan Delivery Gate & persetujuan Founder.',
  },
];

/**
 * Full 24-Role Hub Directory mapped to the 5 Cyber-Command Zones.
 */
export const FULL_24_ROSTER: RosterRoleEntry[] = [
  // Strategy & Management: Orchestration (5) + Governance (3) + Strategy Reviewers (2)
  { roleId: 'triage-router', defaultName: 'Aria', tier: 'orchestration', zone: 'strategy', summary: 'Single Door entry & task routing', skills: ['agentic-ai'], activeInPhase1: true },
  { roleId: 'problem-decomposer', defaultName: 'Reno', tier: 'orchestration', zone: 'strategy', summary: 'Breaks briefs into dependency DAGs', skills: ['agentic-ai', 'pm'], activeInPhase1: false },
  { roleId: 'goal-tracker', defaultName: 'Sora', tier: 'orchestration', zone: 'strategy', summary: 'Locks session constraints & state', skills: ['goal-tracker'], activeInPhase1: false },
  { roleId: 'context-state-pruner', defaultName: 'Niko', tier: 'orchestration', zone: 'strategy', summary: 'Compacts long context cleanly', skills: ['agentic-ai'], activeInPhase1: false },
  { roleId: 'synthesis-voice', defaultName: 'Maya', tier: 'orchestration', zone: 'strategy', summary: 'Compiles cohesive client reports', skills: ['antislop-copywriting'], activeInPhase1: false },
  // Code & Development (4)
  { roleId: 'backend-engineer', defaultName: 'Raka', tier: 'builders', zone: 'code_dev', summary: 'APIs, PostgreSQL/SQLite, Supabase & RLS', skills: ['database-architect', 'supabase', 'backend'], activeInPhase1: true },
  { roleId: 'frontend-engineer', defaultName: 'Nadia', tier: 'builders', zone: 'code_dev', summary: 'Next.js, Vue/Nuxt, Three.js & WebGL', skills: ['frontend', 'shadcn-ui', '3d-configurator-simulator'], activeInPhase1: false },
  { roleId: 'web3-blockchain-architect', defaultName: 'Vero', tier: 'builders', zone: 'code_dev', summary: 'Client-side Solana Web3 & resilient RPC', skills: ['frontend', 'defensive-security-review'], activeInPhase1: false },
  { roleId: 'ai-engineer', defaultName: 'Dito', tier: 'builders', zone: 'code_dev', summary: 'MCP tools, prompts & 2D/3D asset forge', skills: ['ohmygame-studio', 'pixelfx', 'diorama'], activeInPhase1: false },
  // Data & Research (3)
  { roleId: 'ml-vision-engineer', defaultName: 'Zaki', tier: 'builders', zone: 'data_research', summary: 'YOLO, ONNX quantization & WebGPU', skills: ['ml-vision', 'comfyui', 'edge0'], activeInPhase1: false },
  { roleId: 'domain-retriever', defaultName: 'Milo', tier: 'builders', zone: 'data_research', summary: 'Codebase knowledge graph & diagrams', skills: ['graphify', 'archify', 'stack-diagram'], activeInPhase1: false },
  { roleId: 'data-cross-verifier', defaultName: 'Bagas', tier: 'reviewers', zone: 'data_research', summary: 'SQL accuracy & zero fabricated metrics', skills: ['database-architect'], activeInPhase1: false },
  // Creative & Design (3)
  { roleId: 'ui-ux-designer', defaultName: 'Lina', tier: 'builders', zone: 'creative_design', summary: 'Visual hierarchy, logo SVG & motion', skills: ['paint', 'unslop', 'logo-design'], activeInPhase1: false },
  { roleId: 'multimedia-video-engineer', defaultName: 'Kira', tier: 'builders', zone: 'creative_design', summary: 'Code video, TTS & short-form production', skills: ['motlab', 'brief2mp4', 'remocn', 'voxcpm'], activeInPhase1: false },
  { roleId: 'copywriter', defaultName: 'Tasha', tier: 'builders', zone: 'creative_design', summary: 'Human product copy & social scripts', skills: ['antislop-copywriting', 'instagram-agent'], activeInPhase1: false },
  // Quality Assurance (4)
  { roleId: 'qa-engineer', defaultName: 'Bima', tier: 'reviewers', zone: 'quality_assurance', summary: 'Edge cases, concurrency & Playwright E2E', skills: ['qa', 'playwright'], activeInPhase1: true },
  { roleId: 'security-engineer', defaultName: 'Tania', tier: 'reviewers', zone: 'quality_assurance', summary: 'OWASP, RLS audit & secret hygiene', skills: ['defensive-security-review', 'supabase'], activeInPhase1: false },
  { roleId: 'user-test-professional', defaultName: 'Celine', tier: 'reviewers', zone: 'quality_assurance', summary: 'WCAG AA contrast & usability heuristics', skills: ['antislop-human', 'antislop-layoutmobile'], activeInPhase1: false },
  { roleId: 'policy-schema-enforcer', defaultName: 'Klara', tier: 'governance', zone: 'quality_assurance', summary: 'Schema contracts & 4-Block Delivery Gate', skills: ['antislop'], activeInPhase1: false },
  // Strategy Reviewers & Governance Board (5)
  { roleId: 'tech-critic', defaultName: 'Arga', tier: 'reviewers', zone: 'strategy', summary: 'Devil advocate, pre-mortem & veto gate', skills: ['tech-critic', 'antislop'], activeInPhase1: true },
  { roleId: 'product-manager', defaultName: 'Dian', tier: 'reviewers', zone: 'strategy', summary: 'PRD alignment & anti scope-creep', skills: ['pm'], activeInPhase1: false },
  { roleId: 'business-sales-manager', defaultName: 'Fajar', tier: 'reviewers', zone: 'strategy', summary: 'Pricing, funnel & SaaS unit economics', skills: ['pm'], activeInPhase1: false },
  { roleId: 'deadlock-fallback-resolver', defaultName: 'Gema', tier: 'governance', zone: 'strategy', summary: 'Halts rework loops at >= 3 iterations', skills: ['agentic-ai'], activeInPhase1: false },
  { roleId: 'escalation-gate', defaultName: 'Rama', tier: 'governance', zone: 'strategy', summary: 'Human-in-the-Loop founder sign-off', skills: ['goal-tracker'], activeInPhase1: false },
];
