# agentic-office-os

Platform SaaS **Agentic Office OS**: Living 3D Virtual AI Office (Swappable VRM/GLB Humanoid Agents), Mission Control OODA, Asset & Skin Forge, dan arsitektur multi-tenant Supabase.

## Status Pengembangan

- **Fase 0 (Schema & Design System)**: Selesai secara lokal ([`DESIGN.md`](./DESIGN.md), [`supabase/migrations/0001_initial_agentic_office.sql`](./supabase/migrations/0001_initial_agentic_office.sql)).
- **Fase 1 (Living 3D Office Prototype & Visual Gate)**: Selesai dan disetujui (4 Hero VRM Agents: Aria, Raka, Bima, Arga; `Swappable Avatar Adapter`; animasi skeletal + VRMA; 4 zona kantor 3D).
- **Fase 2 (Live Supabase Auth/Realtime + BYOK AES-256-GCM + Gemini OODA Engine + 24 Roster + Simulation Command HUD)**: Tahap berikutnya.
- **Fase 3 (5-Zone Isometric Cyber-Command 3D Office + Room Builder + Asset Forge)**: Terjadwal.
- **Fase 4 (Isolated Sandbox Workers + Metering/Billing + Production Hardening)**: Terjadwal.

Lihat rincian lengkap pada [`DEVELOPMENT_TRACKER.md`](./DEVELOPMENT_TRACKER.md), [`DESIGN.md`](./DESIGN.md), dan [`SOURCES.md`](./SOURCES.md).

## Tech Stack

- **Frontend & 3D**: Next.js 16 (App Router, React 19), TypeScript, Tailwind CSS v4, Three.js, `@pixiv/three-vrm`, `@pixiv/three-vrm-animation`
- **Backend & Data**: Supabase (`@supabase/ssr`, `@supabase/supabase-js`, PostgreSQL RLS, Private & Public Storage Buckets, Realtime)

## Menjalankan Secara Lokal

```bash
npm install
cp .env.example .env.local
npm run dev
```

Buka `http://localhost:3000`.

### Perintah Verifikasi

```bash
npm run typecheck
npm run build
```
