# Development Tracker: Agentic Office OS (SaaS)

> **Single Source of Truth Progres Pembangunan**: Dokumen ini tersinkronisasi dengan [`.agents/session-state.json`](./.agents/session-state.json), [`DESIGN.md`](./DESIGN.md), [`SOURCES.md`](./SOURCES.md), dan [`.agents/knowledge/saas-agentic-office-blueprint.md`](./.agents/knowledge/saas-agentic-office-blueprint.md).
> **Terakhir Diperbarui**: `2026-12-05`
> **Posisi Saat Ini**: **Fase 3 (`P3-00..P3-04` + Perbaikan Rigging VRM 0.0) SELESAI 100%** -> Siap commit & push ke GitHub, lalu lanjut **Fase 4 (`P4-00` Supabase Live Production Cutover & Workers)**.
> **GitHub Origin**: `https://github.com/AhmadArifff/agentic-office-os.git` (`main`).

---

## 1. Ringkasan Status Lintas Fase

| Fase | Nama & Fokus Utama | Status | Progres | Gate Verifikasi |
| :---: | :--- | :---: | :---: | :--- |
| **Fase 0** | **Spoke Scaffolding, Design System & Skema DB Dasar** | **DONE (Schema Local)** | 100% *(migrasi Supabase siap untuk tahap deploy)* | `supabase_audit.py` 0 temuan, `sql_audit.py` HIGH=0, `contrast-check.py` 12/12 PASS |
| **Fase 1** | **Living 3D Office Prototype & Visual Gate (4 Hero VRM Agents)** | **DONE & APPROVED** | 100% | `tsc --noEmit` PASS, `next build` PASS, Playwright QA 0 error / 0 warning, User Approved Style 1 |
| **Fase 2** | **Prisma Local Auth/DB + BYOK AES-256-GCM + Gemini OODA Engine + 24 Roster + Simulation HUD** | **DONE (Local Tier 0 PASS)** | 100% *(P2-01..P2-05B DONE; Playwright E2E on-demand)* | Prisma SQLite WAL + Auth + BYOK + Gemini OODA + SSE + 24 Roster + Simulation Command HUD lulus `tsc`/`next build`/`supabase_audit` (0 temuan) |
| **Fase 3** | **5-Zone Isometric 3D Office Upgrade + NPC Autopilot + Asset & Office Simulator Forge** | **DONE (Local + Visual Fix)** | 100% *(P3-00..P3-04 DONE)* | Panggung 3D 5-zona + Room Builder + NPC Autopilot + Avatar Customizer + 4 Asset Generators + Orphan Cleanup Worker + Fix Rigging VRM 0.0 lulus verifikasi |
| **Fase 4** | **Supabase Production Cutover, Isolated Sandbox Workers, Metering/Billing & Hardening** | **PLANNED** | 0% | Cutover Prisma/Auth/Storage ke Supabase live (`getClaims()` + RLS), job sandbox terisolasi, kuota/billing aktif, Playwright E2E penuh |

---

## 2. Keputusan Terkunci (Locked Constraints - Jangan Diubah Tanpa Izin User)

1. **Gaya Visual Karakter (`C-VISUAL-SKIN`)**:
   - **Style 1 (Stylized Modern / Anime Halus via `.vrm` + `@pixiv/three-vrm` + Mixamo/VRMA)** sudah disetujui user pada Visual Gate Fase 1.
   - Wajib mempertahankan **Swappable Avatar Adapter** (`src/lib/avatar-adapter.ts`) agar sewaktu-waktu user bisa mengganti ke **Style 2 (Semi-Realistis Modern ala The Sims / Cyberpunk `.glb`)** tanpa rewrite logika kantor/animasi.
   - Dilarang keras memakai karakter kotak-kotak primitif seperti Roblox.
2. **Filter Kualitas UI & Visual Anchor (`C-ANTISLOP-DURING` & `C-VISUAL-ANCHOR`)**:
   - Mode **`antislop` DURING** aktif sepanjang pengerjaan. Patuhi [`DESIGN.md`](./DESIGN.md): matte 2D HUD (`#0B0F14`/`#121720`/`#18202C`), 1 aksen fokus HUD `#38BDF8`, maks 2 overlay glassmorphism di atas 3D canvas, maks 1 elemen glow pada HUD (kartu Escalation Gate), kontras WCAG AA >= 4.5:1 (terverifikasi 12/12 PASS), dan **0 em dash**.
   - **Visual Anchor Disetujui (Opsi A)**: `scratch/ui-references/simulation-command-dashboard-goal.jpg`. Memisahkan **3D Canvas Atmosphere** (preset `Cyber Command` 5 zona berwarna, Kanban 3D, aliran data bercahaya) dari **2D HUD Chrome** (tetap matte, tajam, 100% metrik nyata OODA/Supabase tanpa angka dummy) dengan dukungan toggle `Simulation Command` <-> `Studio Mode`.
3. **Strategi Dual-Stage Database & Keamanan (`C-SUPABASE` & `C-NO-SELF-REVIEW`)**:
   - **Tahap Local Dev (Fase 2 & Fase 3)**: Menggunakan **Prisma ORM + SQLite WAL (`prisma/dev.db`)** + **Local Session Auth** (`scrypt` + `HttpOnly` signed/hashed session token) + **Local Private Storage** (`storage/private-workspace-artifacts/`) dengan **100% paritas skema tabel** terhadap Supabase.
   - **Tahap Production Deploy (Fase 4 / `P4-00`)**: Cutover ke **Supabase Live** (migrasi `supabase/migrations/0001` & `0002` tetap dirawat dan diaudit). Server auth wajib memakai `supabase.auth.getClaims()` (Asymmetric JWT) untuk guard route dan `supabase.auth.getUser()` untuk mutasi kritis (dilarang `getSession()` di server maupun otorisasi via `user_metadata`).
   - API key BYOK milik user wajib dienkripsi **AES-256-GCM** di server (dengan AAD per workspace+provider) dan tidak pernah terekspos ke client.
   - Pertahankan aturan keras `builder_role <> reviewer_role` (No Self-Review) & `rework_iteration_count <= 3` (Circuit Breaker).
   - File dokumen/output privat di produksi wajib di Private Bucket (`private-workspace-artifacts`) + `createSignedUrl` berumur pendek (60-300 detik) + cleanup orphan via Storage API (dilarang `DELETE FROM storage.objects` via SQL).
   - Pin versi eksak paket `@supabase/*` dan `prisma` / `@prisma/client` di `package.json`.
4. **Kepatuhan Lisensi Komersial (`C-LICENSE`)**:
   - Sebelum peluncuran komersial, ganti 4 model sampel evaluasi di `public/avatars/` (lihat [`SOURCES.md`](./SOURCES.md)) dengan ekspor karakter buatan sendiri dari **VRoid Studio** atau **Blender MPFB2 (CC0)**.
   - Lihat `.agents/knowledge/upstream-repos-registry.md` untuk batas lisensi skill pihak ketiga (ComfyUI GPL-3.0, Remotion 4+ team license, MoCha research license).

---

## 3. Rincian Tugas Per Fase

### Fase 0 & Fase 1: Fondasi & Visual Gate Prototype (SELESAI)
- [x] **P0-01**: Scaffold child spoke `.agents/` via `scaffold-spoke.js --type nextjs --db supabase`.
- [x] **P0-02**: Susun [`DESIGN.md`](./DESIGN.md) (antislop DURING, WCAG AA kontras terverifikasi via `contrast-check.py`: 5.10:1 s.d 15.82:1).
- [x] **P0-03**: Tulis migrasi SQL produksi [`supabase/migrations/0001_initial_agentic_office.sql`](./supabase/migrations/0001_initial_agentic_office.sql) (7 tabel + 1 `security_invoker` view + 3 Storage Buckets + RLS `SELECT+INSERT+UPDATE+DELETE`), lulus `supabase_audit.py` (**0 temuan**) & `sql_audit.py` (**HIGH=0**).
- [x] **P0-04**: Siapkan helper [`src/lib/supabase/browser.ts`](./src/lib/supabase/browser.ts), [`src/lib/supabase/server.ts`](./src/lib/supabase/server.ts), dan [`.env.example`](./.env.example).
- [x] **P1-01**: Bangun **Swappable Avatar Adapter** ([`src/lib/avatar-adapter.ts`](./src/lib/avatar-adapter.ts)) mendukung `.vrm`, `.glb` (Draco), dan `.vrma` dengan `.dispose()` ketat anti-memory-leak.
- [x] **P1-02**: Bangun **Humanoid Skeletal Animator** ([`src/lib/vrm-animator.ts`](./src/lib/vrm-animator.ts)) untuk pose halus `WORKING` (mengetik duduk), `IDLE` (`idle_loop.vrma`), `WALKING_HANDOFF`, `REVIEWING`, `WAITING_APPROVAL`, `CELEBRATING` + kedipan mata, ekspresi wajah, & `springBoneManager`.
- [x] **P1-03**: Bangun arsitektur kantor futuristik 4 zona ([`src/lib/office-scene.ts`](./src/lib/office-scene.ts)) + Day Studio / Night Ops lighting + orb handoff holografik.
- [x] **P1-04**: Pasang 4 avatar VRM halus berpakaian lengkap (`aria.vrm`, `raka.vrm`, `bima.vrm`, `arga.vrm`) + `idle_loop.vrma` + [`SOURCES.md`](./SOURCES.md).
- [x] **P1-05**: Bangun 3 tampilan terpadu ([`src/app/page.tsx`](./src/app/page.tsx), [`OfficeViewport3D.tsx`](./src/components/OfficeViewport3D.tsx), [`AgentInspector.tsx`](./src/components/AgentInspector.tsx), [`MissionControlView.tsx`](./src/components/MissionControlView.tsx), [`AssetForgePanel.tsx`](./src/components/AssetForgePanel.tsx)) + Simulasi OODA interaktif & Hot-Swap `.vrm`/`.glb`.
- [x] **P1-06**: Verifikasi build produksi (`tsc --noEmit`, `next build`) & Playwright Visual QA (**0 console error, 0 console warning**, user menyetujui Style 1).

---

### Fase 2: Prisma Local Auth/DB + BYOK AES-256-GCM + Gemini OODA Engine + 24 Roster + Simulation HUD
- [x] **P2-01 (Prisma SQLite WAL Lokal + Local Session Auth + Workspace Seed 24 Roster)**:
  - Pasang `prisma@6.19.3` & `@prisma/client@6.19.3` (versi eksak), buat `prisma/schema.prisma` + 2 migrasi SQLite (termasuk trigger DB `No Self-Review` & `Circuit Breaker <= 3`) dengan SQLite WAL mode.
  - Buat adapter Auth lokal (`scrypt` + token sesi SHA-256 + cookie `HttpOnly`), halaman `/login` (Masuk/Daftar), API `/api/auth/{register,login,logout,me}`, dan auto-bootstrap idempoten Workspace default + `OfficeLayout` + 24 `AgentRosterConfig`.
  - Sinkronkan juga `supabase/migrations/0002_byok_vault_and_bootstrap.sql` (paritas deploy), lulus `sql_audit.py` (`HIGH=0`) & `supabase_audit.py` (`0 findings` di `supabase/` & `src/`).
- [x] **P2-02 (BYOK Vault Terenkripsi AES-256-GCM)**:
  - Implementasi enkripsi server-side AES-256-GCM + AAD (`workspaceId:provider`) untuk `UserProviderKey` (Gemini / OpenAI / Anthropic).
  - Buat modal pengaturan **Provider Keys (BYOK Vault)** (`src/components/ProviderKeysModal.tsx`) + API `GET/POST/DELETE /api/settings/provider-keys` & `POST /api/settings/provider-keys/test` (uji koneksi live ke Gemini via header `x-goog-api-key`, OpenAI, Anthropic) dengan masking aman (tidak pernah kirim plaintext key kembali ke browser).
- [x] **P2-03 (Mesin OODA Nyata Berbasis Gemini API)**:
  - Bangun Route Handler orkestrator OODA (`GET/POST /api/ooda/runs`, `POST /api/ooda/runs/[id]/approve`, `POST /api/ooda/runs/[id]/rework`, `GET /api/artifacts/[id]/download`) + `src/lib/ooda/gemini-client.ts`, `src/lib/ooda/engine.ts`, dan `src/lib/storage/local-artifacts.ts`:
    - **Observe (Aria)**: klasifikasi intent & ekstrak constraint terstruktur (`responseMimeType: application/json`), memilih `builderRole` & `reviewerRole` berbeda.
    - **Orient & Build (Builder relevan)**: hasilkan draf artefak nyata (Markdown + kode/SQL/spesifikasi) + simpan ke `ooda_tasks` & `storage/private-workspace-artifacts/<workspaceId>/<runId>/` (dengan SHA-256 & anti path-traversal).
    - **Independent Review (Reviewer terpisah)**: panggil model reviewer independen (`builder_role <> reviewer_role`).
    - **Governance & Escalation (Arga)**: tahan rilis di status `awaiting_approval` sampai Founder menekan **Setujui & Rilis** atau **Revisi** (dengan Circuit Breaker keras di `rework_iteration_count = 3`, plus tampilan riwayat & tombol unduh artefak di `MissionControlView`).
- [x] **P2-04 (Live Event Stream Lokal / SSE + Persistence)**:
  - Bangun `src/lib/events/workspace-bus.ts` & endpoint SSE `GET /api/events/stream` terisolasi `workspace_id` untuk menyiarkan event `handoff`, `run_updated`, dan `roster_updated` real-time lintas tab (siap swap ke Supabase Realtime Broadcast di `P4-00`).
- [x] **P2-05 (Ekspansi Roster 24 Peran + Active Roster Lazy Loading)**:
  - Bangun API `GET/PATCH /api/roster` yang menegakkan batas **Active Pool 3D maks 8 agen** bersamaan demi menjaga 60fps, terhubung langsung ke panel kiri `AgentStatusRail` dan tabel `MissionControlView`.
- [x] **P2-05B (Simulation Command Dashboard HUD - Live Data, Visual Anchor Opsi A)**:
  - Bangun mode tampilan **`Simulation Command Dashboard`** (default pada `Office 3D`, dengan tombol toggle ke `Studio Mode` Fase 1 tanpa mereset kanvas WebGL) mengacu pada `scratch/ui-references/simulation-command-dashboard-goal.jpg`:
    - **Left Rail (`src/components/command/AgentStatusRail.tsx`)**: kartu skuad aktif + bar aktivitas nyata, metrik operasional asli (*Active Pool 3D, QA Pass Rate, Rilis Selesai*), dan direktori toggle 24 agen.
    - **Bottom Dock (`src/components/command/SimulationBottomDock.tsx`)**: `LIVE SIMULATION LOG` (dengan indikator `SSE Live`) + grafik SVG `TREN SKOR QA OODA` dari data review asli.
    - **Right Rail (`src/components/command/TelemetryRightRail.tsx`)**: graf topologi **Jejaring 5 Zona** dinamis, grafik **Handoff Per Siklus** + biaya mikro-USD, dan diagram **`TASK PIPELINE`** (`OBSERVE -> BUILD -> QA GATE -> FINISHED` + cabang `REWORK (X/3)`).
- [x] **P2-06 (QA Gate Fase 2 - Tier 0 Automated PASS; Playwright E2E On-Demand)**:
  - Lulus `npm run typecheck`, `npm run build` (16 rute), `sql_audit.py` (`HIGH=0`), `supabase_audit.py` (`0 temuan` di `supabase/` & `src/`), uji runtime WAL + AES-256-GCM + DB triggers + storage traversal guard, dan `0 em dash`. (Playwright E2E visual tersedia *on-demand* kapan saja diminta user.)

---

### Fase 3: 5-Zone Isometric 3D Office Upgrade + Asset & Office Simulator Forge
- [x] **P3-00 (5-Zone Isometric Cyber-Command 3D Office Upgrade - Visual Anchor Opsi A)**:
  - Ekspansi lantai 3D di `src/lib/office-scene.ts` & `src/data/roster.ts` dari 4 zona menjadi **5 zona berwarna** (WCAG-verified di `DESIGN.md`): **Strategy & Management** (lengkap dengan *Holographic Command Podium* + 2 layar kode holografik melayang), **Code & Development** (2 rak server LED berkedip + workstation developer), **Data & Research**, **Creative & Design**, dan **Quality Assurance** (dengan badge 3D `PASSED`/`FAILED` dinamis).
  - Pasang **Live 3D Holographic Kanban Wall** (`BACKLOG | IN PROGRESS | QA TESTING | FINISHED`) di dinding belakang kanan yang redraw otomatis saat status `liveRuns` / `oodaStage` berubah.
  - Tambahkan 5 jalur aliran data cahaya antar-zona (*animated fiber-optic light streams* `CatmullRomCurve3` + packet orbs) yang menyala sesuai tahap OODA aktif + 2 drone kurir melayang.
  - Tambahkan kamera **Isometric 3/4** (`FOV 34°`) dan preset pencahayaan 3D **`Cyber Command`** (berdampingan dengan `Day Studio` & `Night Ops`) dengan `devicePixelRatio <= 2.0` & `.dispose()` penuh.
- [x] **P3-01 (Interactive 3D Office Room Builder)**:
  - Bangun katalog 6 properti 3D (`src/data/office-props.ts`: `holo_table`, `server_rack`, `kanban_kiosk`, `bio_pod`, `drone_dock`, `workstation_pod`), grid snap `0.5m` + hover ghost cursor + raycasting klik pasang/pilih/putar 90°/hapus di `office-scene.ts` & `OfficeViewport3D.tsx`, serta toolbar `RoomBuilderBar.tsx`.
  - Bangun API `GET/PATCH /api/office-layout` yang menyimpan ke `office_layouts.props_json` dengan *optimistic locking* (`WHERE workspaceId AND version = expectedVersion`, returning `409 Conflict` jika stale) + siaran SSE `layout_updated`.
- [x] **P3-01B (Autonomous NPC Autopilot & Spatial Awareness Engine)**:
  - Bangun `src/lib/npc-autopilot.ts` (`NpcAutopilotCoordinator` + 16 simpul NavGraph koridor 5-zona + 12 POI statis + POI dinamis dari properti kustom Room Builder): karakter aktif berjalan mandiri tanpa batas (`$0` token) dengan reservasi kursi anti-tumpuk, guard anti-duduk di udara (`WORKING` khusus `seat`), *personal-space steering* `0.9m`, *peer social glance*, handoff orb otonom, serta auto-yield instan saat user menjalankan OODA, Room Builder, atau menguji pose manual.
  - Tambah tombol toggle **`Auto NPC` / `Manual`** di header `src/app/page.tsx`, micro-label aktivitas pada nameplate 3D, serta sinkronisasi ke `AgentStatusRail.tsx` & `AgentInspector.tsx`.
- [x] **P3-02 (Modular Avatar & Loadout Customizer)**:
  - **Selesai**: Edit nama tampilan (`displayName`), pilih `equippedSkills` dari katalog Hub (`HUB_SKILL_CATALOG`, maks 10 per agen), ganti skin pack (`vrm_stylized` <-> `glb_semireal`) per agen & workspace (`PATCH /api/workspace/skin-pack`), serta unggah/reset berkas avatar `.vrm`/`.glb` kustom persisten via `POST /api/roster/avatar` & `PATCH /api/roster` dengan validasi header biner `glTF`, isolasi `storage/private-workspace-artifacts/<workspaceId>/avatars/`, pembersihan file yatim otomatis, dan sinkronisasi live ke `OfficeViewport3D`, `AgentStatusRail`, & `AgentInspector` (graceful local-demo fallback; cutover TUS Supabase disiapkan untuk `P4-00`).
- [x] **P3-03 (Asset Generator Pipelines di Ruang Forge)**:
  - **Selesai**: `ForgeGeneratorsWorkspace.tsx` dengan 4 generator aktif + Brankas Artefak Forge (`GET/POST /api/forge/artifacts` & `DELETE /api/forge/artifacts/[id]`):
    - **PixelFX Procedural VFX (`pixelfx-engine.ts`)**: 5 preset dual-buffer 48x48 + Bayer 4x4 dithering, pratinjau animasi 12 fps, & ekspor Sprite Sheet PNG + metadata Aseprite JSON.
    - **Logo Vector Forge (`logo-generator.ts`)**: 4 template SVG geometris murni tanpa live `<text>`, audit kualitas otomatis (`svg_audit`), & uji legibilitas 16/32/64px.
    - **A-Pose 3D Turnaround (`POST /api/forge/turnaround`)**: Gemini Flash Image BYOK (PNG berlatar putih) + fallback Gemini Flash Spec (`.md`) + paket prompt export siap pakai ke TRELLIS / Hunyuan3D / VRoid Studio.
    - **Architecture Diagram (`architecture-diagram.ts`)**: 3 topologi interaktif ortogonal (termasuk Workspace Live Stack aktual) + salin Mermaid & ekspor SVG terisolasi.
- [x] **P3-04 (Storage Orphan Cleanup Worker & Bugfix Rigging VRM 0.0)**:
  - **Selesai**: Pekerja pembersihan file yatim/soft-delete terisolasi tenant di [`src/lib/storage/orphan-cleanup.ts`](src/lib/storage/orphan-cleanup.ts) + endpoint `GET/POST /api/storage/cleanup` + kontrol Dry-Run & Clean di [`AssetForgePanel.tsx`](src/components/AssetForgePanel.tsx), serta migrasi paritas Supabase [`0003_storage_orphan_cleanup_queue.sql`](supabase/migrations/0003_storage_orphan_cleanup_queue.sql) (`private.storage_cleanup_jobs` tanpa `DELETE FROM storage.objects`).
  - **Bugfix Kritis (`case-20261205-vrm0-normalized-bone-inversion`)**: Konjugasi sumbu X/Z kuaternion normalized bone khusus VRM 0.0 (`bima.vrm`, `arga.vrm`) pasca `VRMUtils.rotateVRM0` & kalibrasi sendi `WORKING` / `REVIEWING` / `WAITING_APPROVAL` / `WALKING_HANDOFF` di `src/lib/vrm-animator.ts`.

---

### Fase 4: Supabase Production Cutover, Isolated Sandbox Workers, Monetisasi SaaS & Production Launch
- [ ] **P4-00 (Supabase Live Production Cutover - Dari Prisma SQLite Lokal ke Supabase Cloud)**:
  - Hubungkan proyek Supabase live (`DATABASE_URL` Supavisor Pooler port `6543` + `DIRECT_URL` port `5432`), jalankan `supabase/migrations/0001_initial_agentic_office.sql` & `0002_byok_vault_and_bootstrap.sql`, dan uji `supabase db advisors`.
  - Aktifkan adapter Supabase Auth (`src/proxy.ts` dengan `getClaims()` / `getUser()`), Supabase Realtime Broadcast per `workspace_id`, dan migrasi Storage Adapter dari lokal ke `private-workspace-artifacts` + `createSignedUrl(path, 120)`.
- [ ] **P4-01 (Isolated Execution Sandbox)**:
  - Hubungkan worker container terisolasi (Docker / E2B / Modal / Fly Machines) untuk eksekusi skrip Python/FFmpeg/build kode secara aman di luar proses web Next.js.
- [ ] **P4-02 (Usage Metering, Plan Limits & Billing)**:
  - Pelacakan biaya token presisi (`estimated_cost_micros` / integer minor units tanpa float!), tier paket (Free BYOK / Pro / Studio), dan webhook pembayaran (Midtrans / Stripe) terverifikasi signature.
- [ ] **P4-03 (Commercial Asset & License Sign-Off)**:
  - Pastikan 100% aset produksi di `public/avatars/` dan `public-office-props` bebas lisensi terbatas (custom VRoid / CC0 Blender) dan seluruh skill berlisensi khusus (ComfyUI GPL-3.0, Remotion) terpisah sebagai optional BYO-worker.
- [ ] **P4-04 (Final Security, Performance & Delivery Gate)**:
  - Audit penuh via `defensive-security-review`, `supabase db advisors`, `sql_audit.py`, `supabase_audit.py`, uji mobile responsiveness (R-03), dan Playwright E2E regression suite.

---

## 4. Perintah Cepat Saat Membuka Proyek di Sesi Baru

```powershell
# Jalankan dev server lokal
npm run dev

# Cek TypeScript & Production Build
npm run typecheck
npm run build

# Jalankan auditor DB & Supabase dari Master Hub
python -B "..\agentic AI\skills\database-architect\scripts\sql_audit.py" "supabase\migrations\0001_initial_agentic_office.sql" --dialect postgres
python -B "..\agentic AI\skills\supabase\scripts\supabase_audit.py" scan "."
```

### Starter Prompt untuk Sesi Chat Baru di Workspace `agentic-office-os`
Salin prompt berikut saat Anda membuka folder `c:\Users\ASUS\Documents\Web Dev\improving\agentic-office-os` di chat baru:

> *"Baca `AGENTS.md`, `.agents/session-state.json`, `DESIGN.md`, `DEVELOPMENT_TRACKER.md`, dan Visual Anchor `scratch/ui-references/simulation-command-dashboard-goal.jpg`. Fase 1 Visual Gate selesai dan target Simulation Command Dashboard 5-Zona sudah dikunci di Fase 2B & Fase 3 (Opsi A). Sekarang mari kita mulai **Fase 2 (P2-01 & P2-02)**: koneksi Supabase live (Auth `getClaims()` + Workspace + BYOK AES-256-GCM) lalu mesin OODA nyata dengan Gemini API. Lakukan review 7 pilar dulu sebelum mulai coding."*
