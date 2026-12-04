# Development Tracker: Agentic Office OS (SaaS)

> **Single Source of Truth Progres Pembangunan**: Dokumen ini tersinkronisasi dengan [`.agents/session-state.json`](./.agents/session-state.json), [`DESIGN.md`](./DESIGN.md), [`SOURCES.md`](./SOURCES.md), dan [`.agents/knowledge/saas-agentic-office-blueprint.md`](./.agents/knowledge/saas-agentic-office-blueprint.md).
> **Terakhir Diperbarui**: `2026-12-04`
> **Posisi Saat Ini**: **Fase 1 (Visual Gate 4 Hero VRM Agents) SELESAI & DISETUJUI USER** -> Siap lanjut ke **Fase 2 (Live Supabase Auth/DB + Gemini BYOK OODA Engine + 24 Roster)** di sesi chat proyek ini.

---

## 1. Ringkasan Status Lintas Fase

| Fase | Nama & Fokus Utama | Status | Progres | Gate Verifikasi |
| :---: | :--- | :---: | :---: | :--- |
| **Fase 0** | **Spoke Scaffolding, Design System & Skema Supabase Dasar** | **DONE (Schema Local)** | 80% *(tinggal konek project Supabase live)* | `supabase_audit.py` 0 temuan, `sql_audit.py` HIGH=0, `contrast-check.py` 5/5 PASS |
| **Fase 1** | **Living 3D Office Prototype & Visual Gate (4 Hero VRM Agents)** | **DONE & APPROVED** | 100% | `tsc --noEmit` PASS, `next build` PASS, Playwright QA 0 error / 0 warning, User Approved Style 1 |
| **Fase 2** | **Live Supabase Auth/Realtime + Gemini BYOK OODA Engine + 24 Roster + Simulation HUD** | **NEXT UP** | 0% | Login `getClaims()` bekerja, 1 prompt nyata tersimpan di DB & Private Bucket, 24 agen aktif/lazy-load, HUD `Simulation Command` live |
| **Fase 3** | **5-Zone Isometric 3D Office Upgrade + Asset & Office Simulator Forge** | **PLANNED** | 0% | Panggung 3D 5-zona + Dinding Kanban 3D + aliran data cahaya 60fps, drag-drop properti kantor tersimpan di `office_layouts`, ekspor aset nyata |
| **Fase 4** | **Isolated Sandbox Workers, Metering/Billing SaaS & Production Hardening** | **PLANNED** | 0% | Job sandbox terisolasi, kuota/billing aktif, Playwright E2E penuh + 4-Block Delivery Gate |

---

## 2. Keputusan Terkunci (Locked Constraints - Jangan Diubah Tanpa Izin User)

1. **Gaya Visual Karakter (`C-VISUAL-SKIN`)**:
   - **Style 1 (Stylized Modern / Anime Halus via `.vrm` + `@pixiv/three-vrm` + Mixamo/VRMA)** sudah disetujui user pada Visual Gate Fase 1.
   - Wajib mempertahankan **Swappable Avatar Adapter** (`src/lib/avatar-adapter.ts`) agar sewaktu-waktu user bisa mengganti ke **Style 2 (Semi-Realistis Modern ala The Sims / Cyberpunk `.glb`)** tanpa rewrite logika kantor/animasi.
   - Dilarang keras memakai karakter kotak-kotak primitif seperti Roblox.
2. **Filter Kualitas UI & Visual Anchor (`C-ANTISLOP-DURING` & `C-VISUAL-ANCHOR`)**:
   - Mode **`antislop` DURING** aktif sepanjang pengerjaan. Patuhi [`DESIGN.md`](./DESIGN.md): matte 2D HUD (`#0B0F14`/`#121720`/`#18202C`), 1 aksen fokus HUD `#38BDF8`, maks 2 overlay glassmorphism di atas 3D canvas, maks 1 elemen glow pada HUD (kartu Escalation Gate), kontras WCAG AA >= 4.5:1 (terverifikasi 12/12 PASS), dan **0 em dash**.
   - **Visual Anchor Disetujui (Opsi A)**: `scratch/ui-references/simulation-command-dashboard-goal.jpg`. Memisahkan **3D Canvas Atmosphere** (preset `Cyber Command` 5 zona berwarna, Kanban 3D, aliran data bercahaya) dari **2D HUD Chrome** (tetap matte, tajam, 100% metrik nyata OODA/Supabase tanpa angka dummy) dengan dukungan toggle `Simulation Command` <-> `Studio Mode`.
3. **Keamanan Supabase & Database (`C-SUPABASE` & `C-NO-SELF-REVIEW`)**:
   - Server auth wajib memakai `supabase.auth.getClaims()` (Asymmetric JWT) untuk guard route dan `supabase.auth.getUser()` untuk mutasi kritis (dilarang `getSession()` di server maupun otorisasi via `user_metadata`).
   - API key BYOK milik user wajib dienkripsi **AES-256-GCM** di server dan tidak pernah terekspos ke client.
   - Pertahankan constraint DB `builder_role <> reviewer_role` (No Self-Review) & `rework_iteration_count <= 3` (Circuit Breaker).
   - File dokumen/output privat wajib di Private Bucket (`private-workspace-artifacts`) + `createSignedUrl` berumur pendek (60-300 detik) + cleanup orphan via Storage API (dilarang `DELETE FROM storage.objects` via SQL).
   - Pin versi eksak paket `@supabase/*` di `package.json`.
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

### Fase 2: Live Supabase Auth/DB + Gemini BYOK OODA Engine + 24 Roster (LANJUTKAN DI SESI BARU)
- [ ] **P2-01 (Koneksi Supabase Live)**:
  - Hubungkan proyek Supabase asli di `.env.local`, jalankan migrasi `0001_initial_agentic_office.sql`, dan uji `supabase db advisors`.
  - Buat middleware refresh sesi `@supabase/ssr` + halaman Login / Signup + pembuatan Workspace default otomatis (beserta seed `office_layouts` & 24 baris `agent_roster_configs`).
- [ ] **P2-02 (BYOK Vault Terenkripsi AES-256-GCM)**:
  - Tambah migrasi `0002_user_provider_keys.sql` (private table / non-exposed API, enkripsi AES-256-GCM di server menggunakan `BYOK_ENCRYPTION_KEY_HEX`).
  - Buat halaman pengaturan **Provider Keys (Gemini Pro API Key / OpenAI / Anthropic)** dengan tes koneksi & masking aman (tidak pernah kirim plaintext key kembali ke browser).
- [ ] **P2-03 (Mesin OODA Nyata Berbasis Gemini API)**:
  - Bangun Route Handler / Server Action orkestrator OODA (`POST /api/ooda/runs`, `POST /api/ooda/runs/[id]/approve`, `POST /api/ooda/runs/[id]/rework`):
    - **Observe (Aria)**: klasifikasi intent & ekstrak constraint terstruktur (JSON schema).
    - **Orient & Build (Raka / Builder relevan)**: hasilkan draf artefak nyata (kode SQL/TS, spesifikasi, atau copy) + simpan ke `ooda_tasks` & `private-workspace-artifacts`.
    - **Independent Review (Bima / Tania)**: panggil model reviewer terpisah (menegakkan `builder_role <> reviewer_role`).
    - **Governance & Escalation (Arga)**: jalankan checklist Delivery Gate, tahan rilis di status `awaiting_approval` sampai Founder menekan tombol **Setujui & Rilis** atau **Revisi** (dengan Circuit Breaker keras pada `rework_iteration_count = 3`).
- [ ] **P2-04 (Supabase Realtime Broadcast + Live Persistence)**:
  - Hubungkan pergerakan karakter, status animasi, `handoff_events`, dan log stream ke **Supabase Realtime** (channel terproteksi per `workspace_id`) sehingga perubahan tersinkronisasi real-time antar tab/anggota tim.
- [ ] **P2-05 (Ekspansi Roster 24 Peran + Active Roster Lazy Loading)**:
  - Sediakan UI aktivasi roster (pilih 6-8 karakter aktif bersamaan dengan rig VRM penuh di lantai 3D agar tetap 60fps; sisanya standby di direktori Mission Control / seated LOD dan di-load on-demand saat dipanggil tugas).
  - Siapkan panduan / skrip ekspor custom avatar **VRoid Studio** (untuk mengganti 4 sampel evaluasi + menambah variasi karakter divisi).
- [ ] **P2-05B (Simulation Command Dashboard HUD - Live Data, Visual Anchor Opsi A)**:
  - Bangun mode tampilan **`Simulation Command Dashboard`** (dengan toggle ke `Studio Mode` Fase 1) mengacu pada `scratch/ui-references/simulation-command-dashboard-goal.jpg`:
    - **Left Rail (`AGENT STATUS`)**: potret agen aktif, bar beban tugas nyata, metrik efisiensi workspace (*Active Agents, Token Budget, QA Pass Rate* tanpa teks dummy), dan indeks ringkas 24 roster.
    - **Bottom Dock (`LIVE SIMULATION LOG` + `TREN PERFORMA KERJA`)**: stream log monospace ber-timestamp langsung dari `handoff_events` + grafik tren performa OODA real-time.
    - **Right Rail (Telemetry Stack)**: **Agent Network Topology Graph** (graf jejaring delegasi aktual antar-agen), multi-series chart throughput/QA pass rate, dan diagram **`TASK PIPELINE`** (`TASK -> BUILD -> QA -> FINISHED` + cabang `REWORK` Circuit Breaker).
- [ ] **P2-06 (QA Gate Fase 2)**:
  - Jalankan `npm run typecheck`, `npm run build`, `sql_audit.py`, `supabase_audit.py`, dan Playwright E2E flow (login -> input brief -> OODA run -> approve -> unduh artefak via Signed URL 120 detik + verifikasi layout `Simulation Command Dashboard`).

---

### Fase 3: 5-Zone Isometric 3D Office Upgrade + Asset & Office Simulator Forge
- [ ] **P3-00 (5-Zone Isometric Cyber-Command 3D Office Upgrade - Visual Anchor Opsi A)**:
  - Ekspansi lantai 3D di `src/lib/office-scene.ts` dari 4 zona menjadi **5 zona berwarna** (WCAG-verified di `DESIGN.md`): **Strategy & Management** (lengkap dengan *Holographic Command Podium* + layar kode melayang), **Code & Development** (server racks + cluster meja developer), **Data & Research**, **Creative & Design**, dan **Quality Assurance** (dengan badge 3D `PASSED`/`FAILED`).
  - Pasang **Live 3D Holographic Kanban Wall** (`BACKLOG | IN PROGRESS | QA TESTING | FINISHED`) di dinding belakang kanan yang sinkron langsung dengan status `ooda_tasks`.
  - Tambahkan jalur aliran data cahaya antar-zona (*animated fiber-optic light streams*) yang menyala setiap kali `handoff_events` berlangsung + 2-3 drone kurir ringan (`InstancedMesh`).
  - Tambahkan preset kamera **Isometric 3/4** dan preset pencahayaan 3D **`Cyber Command`** (berdampingan dengan `Day Studio` & `Night Ops`), serta **Active Pool (6-8 full-rig VRM) + lightweight seated LOD** agar tetap 60fps (`devicePixelRatio <= 2.0`).
- [ ] **P3-01 (Interactive 3D Office Room Builder)**:
  - Mode edit tata letak kantor (*grid snapping*, rotasi, tambah/hapus properti 3D Draco `.glb` seperti meja hologram, rak server, tanaman, papan kanban) yang tersimpan ke `office_layouts.props_json` dengan *optimistic locking* (`version`).
- [ ] **P3-02 (Modular Avatar & Loadout Customizer)**:
  - Edit nama agen, loadout skill (dari 82 katalog hub), ganti skin pack (`vrm_stylized` <-> `glb_semireal`), serta unggah avatar `.vrm`/`.glb` kustom ke Supabase Storage (`private-workspace-artifacts` / `public-avatar-packs`) via `createSignedUploadUrl` + **TUS Resumable Upload** untuk file >6 MB.
- [ ] **P3-03 (Asset Generator Pipelines di Ruang Forge)**:
  - Integrasi generator aset hemat biaya:
    - Sprite VFX & animasi pixel (`pixelfx` - MIT, berjalan ringan).
    - Logo SVG teraudit (`logo-design` - MIT).
    - Konsep gambar/turnaround A-Pose via **Gemini Pro BYOK** + tombol ekspor siap masuk **TRELLIS / Hunyuan3D / VRoid Studio**.
    - Generator diagram arsitektur interaktif (`archify` / `stack-diagram`).
- [ ] **P3-04 (Storage Orphan Cleanup Worker)**:
  - Implementasi antrean hapus objek Storage (`pgmq` + scheduled Edge Function) saat artefak/avatar dihapus (tanpa pernah menjalankan `DELETE FROM storage.objects` via SQL).

---

### Fase 4: Isolated Sandbox Workers, Monetisasi SaaS & Production Launch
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
