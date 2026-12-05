export type HubSkillDomain =
  | 'Orchestration'
  | 'Backend & Data'
  | 'Frontend & 3D'
  | 'QA & Security'
  | 'Creative & Media';

export interface HubSkillCatalogItem {
  id: string;
  label: string;
  domain: HubSkillDomain;
  desc: string;
}

export const MAX_EQUIPPED_SKILLS_PER_AGENT = 10;

export const HUB_SKILL_CATALOG: HubSkillCatalogItem[] = [
  { id: 'agentic-ai', label: 'Agentic OODA Core', domain: 'Orchestration', desc: 'Siklus OODA, delegasi peran, dan kontrol alur multi-agen.' },
  { id: 'goal-tracker', label: 'Goal Tracker', domain: 'Orchestration', desc: 'Menjaga constraint terkunci dan status sub-tugas sesi.' },
  { id: 'pm', label: 'Product Manager', domain: 'Orchestration', desc: 'Penyelarasan PRD, backlog, dan pencegahan scope creep.' },
  { id: 'graphify', label: 'Graphify Code Map', domain: 'Orchestration', desc: 'Knowledge graph arsitektur codebase dan relasi modul.' },

  { id: 'backend', label: 'Backend Services', domain: 'Backend & Data', desc: 'REST API, guard clauses, result pattern, & validasi ketat.' },
  { id: 'database-architect', label: 'Database Architect', domain: 'Backend & Data', desc: 'Optimasi SQL, indeks, views, kunci transaksi, & sql_audit.py.' },
  { id: 'supabase', label: 'Supabase Platform', domain: 'Backend & Data', desc: 'Auth getClaims, Storage Buckets RLS, Realtime, & supabase_audit.py.' },
  { id: 'excel-export', label: 'Excel Exporter', domain: 'Backend & Data', desc: 'Ekspor laporan spreadsheet berkinerja tinggi (.xlsx).' },
  { id: 'ml-vision', label: 'ML & Computer Vision', domain: 'Backend & Data', desc: 'Model deteksi, kuantisasi ONNX/WebGPU, dan inferensi ringan.' },

  { id: 'frontend', label: 'Frontend Architecture', domain: 'Frontend & 3D', desc: 'Next.js App Router, React 19, Tailwind CSS, & WebSockets.' },
  { id: 'shadcn-ui', label: 'shadcn/ui Primitives', domain: 'Frontend & 3D', desc: 'Komponen aksesibel Radix UI & varian terstruktur.' },
  { id: 'untitled-ui', label: 'Untitled UI Pro', domain: 'Frontend & 3D', desc: 'Application shell, KPI metrics, & enterprise tables.' },
  { id: '3d-configurator-simulator', label: '3D WebGL Configurator', domain: 'Frontend & 3D', desc: 'Pipeline Three.js, Draco, raycasting, & HUD interaktif.' },
  { id: 'threejs-animation', label: 'Three.js Animation', domain: 'Frontend & 3D', desc: 'Skeletal rig, morph target, & blending animasi 60fps.' },
  { id: 'diorama', label: 'Three.js Diorama', domain: 'Frontend & 3D', desc: 'Penataan panggung 3D miniatur dan kontrol visual.' },

  { id: 'qa', label: 'QA Engineering', domain: 'QA & Security', desc: 'Boundary testing, concurrency, & uji regresi independen.' },
  { id: 'playwright', label: 'Playwright E2E', domain: 'QA & Security', desc: 'Verifikasi browser headless, layout overflow, & console audit.' },
  { id: 'defensive-security-review', label: 'Defensive Security', domain: 'QA & Security', desc: 'Audit OWASP, IDOR, sanitasi secret/PII, & triage.' },
  { id: 'tech-critic', label: 'Tech Critic (Pre-Mortem)', domain: 'QA & Security', desc: 'Tantang asumsi, deteksi halusinasi, & veto Delivery Gate.' },
  { id: 'antislop', label: 'Anti-Slop Gate', domain: 'QA & Security', desc: 'Filter kualitas kode, tipografi, & 0 em dash.' },
  { id: 'antislop-human', label: 'Accessibility WCAG AA', domain: 'QA & Security', desc: 'Kontras >= 4.5:1, navigasi keyboard, & fokus visual.' },
  { id: 'antislop-layoutmobile', label: 'Responsive Reflow', domain: 'QA & Security', desc: 'Verifikasi tata letak bersih dari mobile hingga desktop.' },

  { id: 'design-dna', label: 'Design DNA', domain: 'Creative & Media', desc: 'Token warna, tipografi, dan karakter desain terstruktur.' },
  { id: 'paint', label: 'Paint Art Direction', domain: 'Creative & Media', desc: 'Eksplorasi arah visual konsisten bebas AI slop.' },
  { id: 'unslop', label: 'UI Unslop Polish', domain: 'Creative & Media', desc: 'Poles spasi, hierarki, & detail antarmuka produksi.' },
  { id: 'logo-design', label: 'Logo SVG Forge', domain: 'Creative & Media', desc: 'Pembuatan aset logo SVG bersih dan terverifikasi.' },
  { id: 'motion', label: 'UI Motion Physics', domain: 'Creative & Media', desc: 'Transisi 120fps yang menghormati prefers-reduced-motion.' },
  { id: 'pixelfx', label: 'PixelFX Procedural', domain: 'Creative & Media', desc: 'Sprite sheet VFX prosedural MIT tanpa gambar eksternal.' },
  { id: 'motlab', label: 'Motlab Video Code', domain: 'Creative & Media', desc: 'Animasi video berbasis kode HTML canvas.' },
  { id: 'brief2mp4', label: 'Brief2MP4 Pipeline', domain: 'Creative & Media', desc: 'Produksi video terverifikasi dari brief teks.' },
  { id: 'antislop-copywriting', label: 'Human Copywriting', domain: 'Creative & Media', desc: 'Penulisan mikrocopy & dokumentasi bebas jargon robot.' },
  { id: 'instagram-agent', label: 'Social Content Ops', domain: 'Creative & Media', desc: 'Hook skrip, kalender editorial, & copy singkat.' },
  { id: 'archify', label: 'Archify Diagrams', domain: 'Creative & Media', desc: 'Diagram arsitektur dan topologi layanan interaktif.' },
  { id: 'stack-diagram', label: 'Stack Topology', domain: 'Creative & Media', desc: 'Visualisasi sistem & integrasi infrastruktur.' },
];

const ALLOWED_SKILL_IDS = new Set(HUB_SKILL_CATALOG.map((s) => s.id));

export function sanitizeEquippedSkills(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const id = item.trim();
    if (!id || seen.has(id) || !ALLOWED_SKILL_IDS.has(id)) continue;
    seen.add(id);
    out.push(id);
    if (out.length >= MAX_EQUIPPED_SKILLS_PER_AGENT) break;
  }
  return out;
}
