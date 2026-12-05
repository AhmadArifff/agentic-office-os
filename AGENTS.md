# AGENTS.md: Local Project Governance & Agentic Guidelines

> **Child Spoke Entry File**: File ini dibaca secara otomatis pada setiap sesi percakapan baru di lingkungan Antigravity, Claude Code, Codex, dan Cursor untuk proyek ini. Proyek ini mengadopsi tata kelola arsitektur dari **Master Hub** (`agentic AI`) dengan penyesuaian (*tailored customization*) untuk domain proyek ini.

---

## 1. Identitas Proyek & Single Source of Truth

- **Nama Proyek**: `agentic-office-os`
- **Domain & Tech Stack**: `Next.js App Router (React 19), TypeScript, Tailwind CSS v4, Three.js + @pixiv/three-vrm | Local Dev: Prisma ORM (SQLite WAL) + Local Session Auth | Deploy Target: Supabase (PostgreSQL, Storage Buckets, Auth getClaims, RLS)`
- **Development Tracker (WAJIB BACA PERTAMA)**: Lihat [DEVELOPMENT_TRACKER.md](./DEVELOPMENT_TRACKER.md) untuk checklist fase 0-4, status terakhir, & starter prompt.
- **Design System & Asset Licenses**: Lihat [DESIGN.md](./DESIGN.md) (`antislop` Mode DURING) dan [SOURCES.md](./SOURCES.md), serta blueprint lengkap di [.agents/knowledge/saas-agentic-office-blueprint.md](./.agents/knowledge/saas-agentic-office-blueprint.md).
- **Session State Aktif**: Terkunci di [.agents/session-state.json](./.agents/session-state.json). Semua agen wajib membaca dan memperbarui status sub-tugas di file ini guna mencegah *context drift*.

---

## 2. Arsitektur multi-agen & Peran Utama

Sistem ini mewarisi siklus **OODA (Observe -> Orient -> Decide -> Act)** dan prinsip **No Self-Review** dari Master Hub:

### Peran Kunci yang Aktif di Proyek Ini:
1. **Generalist / Orchestration**:
   - `triage-router`: Gerbang utama penerima instruksi alami pengguna.
   - `goal-tracker`: Pengelola [session-state.json](./session-state.json) dan penjaga batasan terkunci (`established_constraints`).
2. **Builders (Pelaksana Teknis)**:
   - `frontend-engineer & backend-engineer`: Pembangun logika domain, arsitektur, dan integrasi teknis.
   - `frontend-engineer`: Pembangun antarmuka pengguna, micro-interactions, dan visual responsif.
3. **Reviewers (Penguji Kualitas & Ketahanan)**:
   - `qa-engineer`: Boundary testing, validasi fungsional, dan automated test.
   - `tech-critic`: Devil's advocate independen, menantang asumsi, dan penjaga kualitas arsitektur.
   - `security-engineer`: Pengawal keamanan data, sanitasi input, dan proteksi kredensial.

---

## 2B. Skill Teradopsi & Skill Activation Gate (Anti Passive Skill Syndrome)

Proyek ini mengadopsi subset skill terarah dari **82 skill global** (`~/.gemini/config/skills/`) sesuai domain proyek agar agen tidak mengalami *Passive Skill Syndrome* (skill terpasang tapi tidak dibaca/dipakai):

- `frontend` (`~/.gemini/config/skills/frontend/SKILL.md`)
- `backend` (`~/.gemini/config/skills/backend/SKILL.md`)
- `database-architect` (`~/.gemini/config/skills/database-architect/SKILL.md`)
- `supabase` (`~/.gemini/config/skills/supabase/SKILL.md`)
- `3d-configurator-simulator` (`~/.gemini/config/skills/3d-configurator-simulator/SKILL.md`)
- `threejs-fundamentals`, `threejs-animation`, `threejs-lighting`, `threejs-interaction` (`~/.gemini/config/skills/threejs-*/SKILL.md`)
- `pixelfx` & `diorama` (`~/.gemini/config/skills/pixelfx/SKILL.md`, `~/.gemini/config/skills/diorama/SKILL.md`)
- `shadcn-ui` (`~/.gemini/config/skills/shadcn-ui/SKILL.md`)
- `untitled-ui` (`~/.gemini/config/skills/untitled-ui/SKILL.md`)
- `motion` (`~/.gemini/config/skills/motion/SKILL.md`)
- `unslop` (`~/.gemini/config/skills/unslop/SKILL.md`)
- `logo-design` (`~/.gemini/config/skills/logo-design/SKILL.md`)
- `defensive-security-review` (`~/.gemini/config/skills/defensive-security-review/SKILL.md`)
- `antislop` (`~/.gemini/config/skills/antislop/SKILL.md`)
- `antislop-ui` (`~/.gemini/config/skills/antislop-ui/SKILL.md`)
- `antislop-human` (`~/.gemini/config/skills/antislop-human/SKILL.md`)
- `qa` (`~/.gemini/config/skills/qa/SKILL.md`)
- `playwright-skill` (`~/.gemini/config/skills/playwright-skill/SKILL.md`)
- `tech-critic` (`~/.gemini/config/skills/tech-critic/SKILL.md`)
- `goal-tracker` (`~/.gemini/config/skills/goal-tracker/SKILL.md`)

### Aturan Aktivasi Wajib di Setiap Siklus Kerja:
1. **Planning & Review**: Agen wajib mendeklarasikan skill aktif dari `adopted_skills` di [session-state.json](./session-state.json) yang relevan dengan tugas (bukan hanya untuk UI, melainkan juga Backend, 3D/WebGL, Video/Motion, ML, atau Browser Automation).
2. **Sebelum Coding (*Progressive Disclosure*)**: Agen **WAJIB membaca `SKILL.md`** dari setiap skill yang dideklarasikan sebelum menulis baris kode pertama, lalu mencatatnya pada `skill_activation_log`.
3. **Evaluasi & Optimize**: Jalankan checklist optimasi lintas-domain serta **Mandatory Delivery Gate 4-Blok** (`antislop`) sebelum serah terima ke reviewer/pengguna.

---

## 3. Kedaulatan Aturan Lokal (*Local Rules Precedence*)

1. **Aturan Domain Proyek Ini adalah Prioritas Utama**:
   Jika terdapat aturan spesifik di [PRD.md](../PRD.md), `RULES.md`, atau `rules/` lokal, sistem **100% mematuhi aturan lokal tersebut** untuk logika bisnis, skema data, dan alur aplikasi.
2. **Guardrails Global Tetap Aktif**:
   Standar keamanan (OWASP, larangan hardcoded secrets), filter anti-slop (bebas em dash, rasio kontras WCAG AA), dan 82 skill global (`skills/`) tetap aktif mengawal kualitas pengiriman (*Mandatory Delivery Gate*).
3. **Visual-First Engineering & Visual Anchor Protocol**: Dilarang keras melakukan *blind slicing*. Agen wajib menyajikan ASCII Wireframe di tahap review dan mengklarifikasi Jangkar Referensi (Metode A screenshot di `scratch/ui-references/`, Metode B kiblat desain Untitled UI/Stripe, atau Metode C AI mockup) sebelum menulis kode frontend ([`rules/32-visual-first-engineering.md`](./rules/32-visual-first-engineering.md)).
4. **Field Edge-Case Audit, Co-Developer Protection & Dynamic Timezone**: Wajib mendeklarasikan Data Engine Strategy saat review (`Direct DB` vs `External API`), memeriksa celah state-machine lintas menu, menjaga timezone dinamis (`config('app.timezone')` / `APP_TIMEZONE`), menyimpan data ENUM/hari DB dalam Bahasa Inggris baku, serta mengaudit Git (`git blame`/`git diff`) agar tidak menimpa commit rekan developer tanpa izin.

---

## 4. Struktur Direktori Tata Kelola Lokal (`.agents/`)

- [session-state.json](./session-state.json): Single Source of Truth memori sesi aktif, sasaran utama, dan status sub-tugas saat ini (tidak bergantung pada PRD.md).
- `rules/`:
  - [00-core-guardrails.md](./rules/00-core-guardrails.md): Aturan mutlak keamanan dan kepatuhan sistem.
  - [01-workflow-discipline.md](./rules/01-workflow-discipline.md): Disiplin OODA loop, 7 pilar task review, pelacakan sesi, dan eliminasi zombie code.
  - [10-domain-architecture.md](./rules/10-domain-architecture.md): Standar arsitektur teknis spesifik proyek (kepatuhan standar eksisting atau perumusan OOP/Repository modular).
  - [20-database-storage.md](./rules/20-database-storage.md): Standar integrasi basis data, injeksi data, manajemen bucket storage aset, serta optimasi Stored Procedures & Database Views.
  - [30-ui-component-reasoning.md](./rules/30-ui-component-reasoning.md): Matriks reasoning elemen UI (Toast vs Modal vs Drawer vs Popover vs Inline Alert).
  - [32-visual-first-engineering.md](./rules/32-visual-first-engineering.md): Protokol Visual Planning Gate (ASCII wireframe), Visual Anchor (scratch/ui-references/), dan 4 Invarian Visual Craftsmanship.
- `workflows/`:
  - [git-workflow.md](./workflows/git-workflow.md): Protokol Git Pull-Before-Build & Pull-Before-Push untuk mencegah merge conflict.
  - [task-review-protocol.md](./workflows/task-review-protocol.md): Evaluasi 7 pilar sebelum penulisan kode baru.
  - [new-feature-lifecycle.md](./workflows/new-feature-lifecycle.md): Siklus hidup pengembangan fitur dari awal hingga lolos QA.
  - [record-bug-case.md](./workflows/record-bug-case.md): SOP wajib pencatatan setiap bug/ketidaksesuaian ke bank kasus lokal.
- `knowledge/cases/`: Catatan preseden bug produksi lokal yang telah terselesaikan agar agen tidak mengulangi kesalahan yang sama.


<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
