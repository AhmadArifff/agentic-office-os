export type ArchDiagramTemplateId =
  | 'workspace_live_stack'
  | 'ooda_multi_agent_flow'
  | 'dual_stage_storage_security';

export interface ArchDiagramNode {
  id: string;
  label: string;
  role: string;
  group: 'client' | 'control' | 'data';
  accentHex: string;
  x: number;
  y: number;
}

export interface ArchDiagramEdge {
  from: string;
  to: string;
  label: string;
  dashed?: boolean;
  accent?: boolean;
}

export interface BuiltArchitectureDiagram {
  id: ArchDiagramTemplateId;
  title: string;
  subtitle: string;
  nodes: ArchDiagramNode[];
  edges: ArchDiagramEdge[];
  mermaidSource: string;
}

export function buildArchitectureDiagram(params: {
  template: ArchDiagramTemplateId;
  workspaceName: string;
  activeFloorCount: number;
  authenticated: boolean;
  hasGeminiByok: boolean;
}): BuiltArchitectureDiagram {
  if (params.template === 'ooda_multi_agent_flow') {
    const nodes: ArchDiagramNode[] = [
      { id: 'user', label: 'Founder Prompt', role: 'Single Door Input', group: 'client', accentHex: '#38BDF8', x: 56, y: 120 },
      { id: 'aria', label: 'Aria (Triage)', role: 'Observe & Decompose', group: 'control', accentHex: '#38BDF8', x: 256, y: 120 },
      { id: 'raka', label: 'Raka (Builder)', role: 'Construct Artifact', group: 'control', accentHex: '#60A5FA', x: 468, y: 66 },
      { id: 'bima', label: 'Bima (QA)', role: 'Independent Review', group: 'control', accentHex: '#10B981', x: 468, y: 176 },
      { id: 'arga', label: 'Arga (Escalation)', role: 'Gate & Circuit <= 3', group: 'data', accentHex: '#F43F5E', x: 688, y: 120 },
    ];
    const edges: ArchDiagramEdge[] = [
      { from: 'user', to: 'aria', label: 'POST /ooda/runs', accent: true },
      { from: 'aria', to: 'raka', label: 'assign build', accent: true },
      { from: 'raka', to: 'bima', label: 'no self-review', accent: true },
      { from: 'bima', to: 'raka', label: 'rework <= 3', dashed: true },
      { from: 'bima', to: 'arga', label: 'QA passed', accent: true },
    ];
    const mermaidSource = [
      'flowchart LR',
      '  U[Founder Prompt] -->|POST /api/ooda/runs| A[Aria Triage]',
      '  A -->|Observe Plan| R[Raka Builder]',
      '  R -->|Artifact Draft| B[Bima QA Reviewer]',
      '  B -->|Rework <= 3| R',
      '  B -->|Independent Pass| G[Arga Escalation Gate]',
    ].join('\n');

    return {
      id: params.template,
      title: 'OODA Multi-Agent Handoff & No Self-Review Pipeline',
      subtitle: 'Kepatuhan builder_role <> reviewer_role dan Circuit Breaker maks 3 iterasi.',
      nodes,
      edges,
      mermaidSource,
    };
  }

  if (params.template === 'dual_stage_storage_security') {
    const nodes: ArchDiagramNode[] = [
      { id: 'ui', label: 'Next.js 16 Client', role: '3D Office & Forge', group: 'client', accentHex: '#38BDF8', x: 56, y: 120 },
      { id: 'auth', label: 'Session & Tenant', role: params.authenticated ? 'Authenticated Tenant' : 'Demo Local Guard', group: 'control', accentHex: '#10B981', x: 256, y: 66 },
      { id: 'vault', label: 'BYOK Vault', role: params.hasGeminiByok ? 'AES-256-GCM Ready' : 'Key Unconfigured', group: 'control', accentHex: '#F59E0B', x: 256, y: 176 },
      { id: 'sqlite', label: 'Prisma SQLite WAL', role: 'Local Dev Engine', group: 'data', accentHex: '#60A5FA', x: 478, y: 66 },
      { id: 'bucket', label: 'Isolated Storage', role: 'glTF & Forge Artifacts', group: 'data', accentHex: '#10B981', x: 478, y: 176 },
      { id: 'supa', label: 'Supabase P4-00', role: 'Pooler 6543 + RLS', group: 'data', accentHex: '#38BDF8', x: 694, y: 120 },
    ];
    const edges: ArchDiagramEdge[] = [
      { from: 'ui', to: 'auth', label: 'HttpOnly cookie', accent: true },
      { from: 'ui', to: 'vault', label: 'BYOK test/use' },
      { from: 'auth', to: 'sqlite', label: 'workspace_id scope', accent: true },
      { from: 'auth', to: 'bucket', label: 'magic-byte + MIME' },
      { from: 'sqlite', to: 'supa', label: 'Phase 4 Cutover', dashed: true },
      { from: 'bucket', to: 'supa', label: 'Private Bucket RLS', dashed: true },
    ];
    const mermaidSource = [
      'flowchart LR',
      '  UI[Next.js 16 App Router] --> AUTH[Local Auth Session]',
      '  UI --> VAULT[AES-256-GCM BYOK Vault]',
      '  AUTH --> DB[(Prisma SQLite WAL)]',
      '  AUTH --> FS[storage/private-workspace-artifacts]',
      '  DB -. P4-00 Cutover .-> SUPA[Supabase Postgres + RLS]',
      '  FS -. P4-00 Cutover .-> SUPA',
    ].join('\n');

    return {
      id: params.template,
      title: 'Dual-Stage Local Prisma -> Supabase Production Architecture',
      subtitle: 'Paritas skema 1:1 antara SQLite lokal terisolasi dan Supabase RLS di Fase 4.',
      nodes,
      edges,
      mermaidSource,
    };
  }

  // Default: workspace_live_stack reflecting real live runtime metrics
  const wsTitle = params.workspaceName || 'Mode Demo Lokal';
  const nodes: ArchDiagramNode[] = [
    { id: 'viewport', label: 'OfficeViewport3D', role: `${params.activeFloorCount}/24 Agent Floor`, group: 'client', accentHex: '#38BDF8', x: 56, y: 66 },
    { id: 'forge', label: 'Asset & Skin Forge', role: 'VRM / GLB / PixelFX / SVG', group: 'client', accentHex: '#10B981', x: 56, y: 176 },
    { id: 'api', label: 'App Route Handlers', role: `Tenant: ${wsTitle.slice(0, 18)}`, group: 'control', accentHex: '#38BDF8', x: 300, y: 120 },
    { id: 'sse', label: 'SSE Event Bus', role: 'Live Handoff & Roster', group: 'control', accentHex: '#60A5FA', x: 520, y: 66 },
    { id: 'prisma', label: 'Prisma + Local Disk', role: params.hasGeminiByok ? 'Gemini BYOK Active' : 'Deterministic Local', group: 'data', accentHex: '#F59E0B', x: 520, y: 176 },
  ];
  const edges: ArchDiagramEdge[] = [
    { from: 'viewport', to: 'api', label: 'layout / roster sync', accent: true },
    { from: 'forge', to: 'api', label: 'multipart / forge save', accent: true },
    { from: 'api', to: 'sse', label: 'publishWorkspaceEvent' },
    { from: 'api', to: 'prisma', label: 'ACID WAL + disk', accent: true },
    { from: 'sse', to: 'viewport', label: 'EventSource stream', dashed: true },
  ];
  const mermaidSource = [
    'flowchart LR',
    `  VP[OfficeViewport3D - ${params.activeFloorCount} Agents] -->|REST| API[Next.js API Routes]`,
    '  FG[Asset & Skin Forge] -->|Upload/Save| API',
    '  API -->|Broadcast| SSE[SSE Workspace Bus]',
    '  API -->|Persist| PR[Prisma SQLite + Disk]',
    '  SSE -. Live Updates .-> VP',
  ].join('\n');

  return {
    id: params.template,
    title: `Live Workspace Topology: ${wsTitle}`,
    subtitle: 'Dibentuk langsung dari status runtime workspace, pool roster aktif, dan status BYOK saat ini.',
    nodes,
    edges,
    mermaidSource,
  };
}

export function renderArchitectureDiagramSvg(diagram: BuiltArchitectureDiagram): string {
  const esc = (s: string) =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const nodeW = 186;
  const nodeH = 66;
  const nodeById = new Map(diagram.nodes.map((n) => [n.id, n]));

  const edgesSvg = diagram.edges
    .map((e) => {
      const a = nodeById.get(e.from);
      const b = nodeById.get(e.to);
      if (!a || !b) return '';
      const x1 = a.x + nodeW;
      const y1 = a.y + nodeH / 2;
      const x2 = b.x;
      const y2 = b.y + nodeH / 2;
      const midX = Math.round((x1 + x2) / 2);
      const pathD =
        x2 >= x1
          ? `M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`
          : `M ${a.x + nodeW / 2} ${a.y + nodeH} L ${a.x + nodeW / 2} ${a.y + nodeH + 22} L ${b.x + nodeW / 2} ${a.y + nodeH + 22} L ${b.x + nodeW / 2} ${b.y + nodeH}`;
      const stroke = e.accent ? '#38BDF8' : '#64748B';
      const dash = e.dashed ? ' stroke-dasharray="5 4"' : '';
      const lx = x2 >= x1 ? midX : Math.round((a.x + b.x + nodeW) / 2);
      const ly = x2 >= x1 ? Math.round((y1 + y2) / 2) - 6 : a.y + nodeH + 17;
      return [
        `  <path d="${pathD}" fill="none" stroke="${stroke}" stroke-width="2"${dash} />`,
        `  <rect x="${lx - 52}" y="${ly - 10}" width="104" height="14" rx="3" fill="#0B0F14" />`,
        `  <text x="${lx}" y="${ly}" text-anchor="middle" fill="#9AA8BC" font-family="monospace" font-size="9">${esc(e.label)}</text>`,
      ].join('\n');
    })
    .join('\n');

  const nodesSvg = diagram.nodes
    .map((n) =>
      [
        `  <g>`,
        `    <rect x="${n.x}" y="${n.y}" width="${nodeW}" height="${nodeH}" rx="8" fill="#121720" stroke="${n.accentHex}" stroke-width="1.5" />`,
        `    <rect x="${n.x}" y="${n.y}" width="6" height="${nodeH}" rx="3" fill="${n.accentHex}" />`,
        `    <text x="${n.x + 16}" y="${n.y + 27}" fill="#ECF1F7" font-family="system-ui, sans-serif" font-size="13" font-weight="600">${esc(n.label)}</text>`,
        `    <text x="${n.x + 16}" y="${n.y + 47}" fill="#9AA8BC" font-family="monospace" font-size="10">${esc(n.role)}</text>`,
        `  </g>`,
      ].join('\n')
    )
    .join('\n');

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 920 290" width="920" height="290">`,
    `  <rect width="920" height="290" fill="#0B0F14" />`,
    `  <text x="56" y="34" fill="#ECF1F7" font-family="system-ui, sans-serif" font-size="15" font-weight="600">${esc(diagram.title)}</text>`,
    `  <text x="56" y="50" fill="#9AA8BC" font-family="system-ui, sans-serif" font-size="11">${esc(diagram.subtitle)}</text>`,
    edgesSvg,
    nodesSvg,
    `</svg>`,
  ].join('\n');
}
