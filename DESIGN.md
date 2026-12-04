# DESIGN.md: Agentic Office OS

## 1. Identity & Character
- **Product**: Agentic Office OS (SaaS Virtual AI Studio, Mission Control & Swappable 3D Avatar Office).
- **Personality**: Architectural Studio Precision meets Living 3D Cyber-Command Simulation. Calm, sharp, tactile, and legible under high operational density.
- **Visual Anchor (Metode A, Rule 32)**: `scratch/ui-references/simulation-command-dashboard-goal.jpg` (disetujui user via Opsi A untuk fase 2B & 3).
- **Anti-Slop Stance**: Explicitly rejects generic neon purple-pink gradients on UI buttons/cards, over-blurred glassmorphism on every structural panel, rainbow borders, dummy gibberish telemetry, and uniform pill shapes. We separate **3D Canvas Atmosphere** (rich 5-zone color coding, holographic Kanban wall, and animated handoff light streams inside WebGL) from **2D HUD Chrome** (matte slate `#121720`/`#18202C`, crisp 1px borders, WCAG AA >= 4.5:1, optically quiet and scannable).

## 2. Color System (Restrained HUD Core + 5-Zone 3D Semantic Palette)
- **Base Neutral Surfaces** (matte dark architectural slate for 3D WebGL readability and multi-hour focus, paired with 3D lighting presets `Day Studio`, `Night Ops`, and `Cyber Command`):
  - `--bg-canvas`: `#0B0F14` (deep charcoal slate viewport floor)
  - `--bg-surface`: `#121720` (matte solid sidebar, topbar, and Simulation HUD panels)
  - `--bg-elevated`: `#18202C` (interactive cards, inputs, drawers, metric wells)
  - `--border-hairline`: `#253041` (crisp 1px structural dividers)
- **Ink & Readability (WCAG AA >= 4.5:1 verified via `contrast-check.py`)**:
  - `--ink-primary`: `#ECF1F7` (~15.4:1 on `#121720`)
  - `--ink-secondary`: `#9AA8BC` (~6.9:1 on `#121720`)
  - `--ink-muted`: `#7A8A9F` (~4.7:1 on `#121720`)
- **Primary HUD Focus Accent (1 deliberate accent on 2D controls)**:
  - `--accent-primary`: `#38BDF8` (Architectural Sky Cyan - `8.38:1` on `#121720`, `7.65:1` on `#18202C`; used for active tabs, focused agent selection ring, and primary CTA)
- **5-Zone 3D Floor & Semantic Status Palette (strictly scoped to 3D zones, floor circuits, live handoff streams, and compact status indicators - all verified >= 4.5:1 on both `#121720` and `#18202C`)**:
  - **Zone 1 - Strategy & Management** (Orchestration, Governance & Holographic Podium): `#38BDF8` (`8.38:1` / `7.65:1`)
  - **Zone 2 - Code & Development** (Backend, Frontend, Web3, AI Tooling & Server Racks): `#60A5FA` (`7.06:1` / `6.44:1`)
  - **Zone 3 - Data & Research** (ML Vision, Domain Retriever, Data Audit): `#10B981` (`7.08:1` / `6.46:1`)
  - **Zone 4 - Creative & Design** (UI/UX, Multimedia Video, Copywriting): `#F59E0B` (`8.36:1` / `7.63:1`)
  - **Zone 5 - Quality Assurance** (QA, Security, Accessibility, Delivery Gate): `#C084FC` (`6.80:1` / `6.20:1`)
- **Operational Signal Tokens**:
  - Verified / `PASSED` Badge: `#10B981` (`7.08:1` on `#121720`)
  - Working / Build Active: `#F59E0B` (`8.36:1` on `#121720`)
  - Escalation Gate / `FAILED` Badge: `#FB7185` (`6.67:1` on `#121720`, `6.09:1` on `#18202C`) & alert border `#F43F5E` (`4.89:1`)

## 3. Dual Layout Modes (`Studio Mode` <-> `Simulation Command Dashboard`)
1. **Studio Mode (Fase 1 Baseline)**: Full-bleed 3D canvas + compact right-hand `Agent Inspector` + bottom command bar, optimized for distraction-free inspection and editing.
2. **Simulation Command Dashboard (Target Fase 2B & Fase 3, Visual Anchor)**: 3-panel telemetry frame surrounding the Isometric 3D AI Office stage, backed 100% by real Supabase & OODA data:
   - **Left Rail (`AGENT STATUS`)**: Active agent portraits, real utilization/task load bars, workspace efficiency telemetry (Active Agents, Token Budget, QA Pass Rate - zero fake CPU/RAM strings), and compact 24-roster status index.
   - **Center Stage (Isometric 3D Office)**: 5 color-coded zones, Strategy Command Podium, live 3D Holographic Kanban Wall (`BACKLOG | IN PROGRESS | QA TESTING | FINISHED`), animated inter-zone handoff light streams, floating QA `PASSED`/`FAILED` tags, and lightweight courier drones.
   - **Bottom Dock (`LIVE SIMULATION LOG` + `TREN PERFORMA KERJA`)**: Timestamped monospace stream from `handoff_events` + real-time OODA cycle trend chart.
   - **Right Rail (Telemetry Stack)**: Interactive Agent Network Topology Graph (real delegation links), Multi-Series Performance/Throughput Charts, and Live `TASK PIPELINE` flowchart (`TASK -> BUILD -> QA -> FINISHED` + `REWORK` Circuit Breaker branch).

## 4. Typography & Hierarchy
- **Display & UI Sans**: `Plus Jakarta Sans` (geometric clarity, crisp numeral legibility, `tabular-nums` on all live telemetry counters)
- **Technical Telemetry & Code**: `JetBrains Mono` (role IDs, OODA phase codes, timestamps, SQL/log stream, Kanban wall cards)
- **Scale**: Strict 4-step hierarchy (11px mono uppercase metadata with wide tracking only on micro-labels, 13px compact HUD controls, 14px body copy, 18px-20px section headers).

## 5. Radii, Elevation & Dose Caps
- **Radii**: `6px` for controls/inputs/buttons, `10px` for panels/drawers, `9999px` strictly for compact live status dots/chips.
- **Glassmorphism Dose Cap (R-10)**: At most **2 floating overlays** directly over the 3D WebGL canvas (the bottom camera dock and the floating approval toast). All structural sidebars, topbar, and Simulation Command perimeter rails are **solid matte surfaces** (`#121720`).
- **Glow Dose Cap (R-13)**: In the 2D HUD, maximum **1 element** carries a focus glow at any time (the active Human-in-the-Loop Escalation Alert when approval is pending). Inside the 3D WebGL scene (`Cyber Command` preset), emissive energy is bounded to floor circuit channels, active handoff streams, Strategy podium ring, and the 3D Kanban wall without full-screen glare that hurts text readability.

## 6. Liveliness Dials (Part 3) & WebGL 60fps Budget
- **ENERGY**: `2` in Studio Mode, `3` inside the 3D Cyber Command scene (animated fiber-optic handoffs, hovering courier drones, live Kanban wall updates, while 2D HUD panels remain calm and readable).
- **RHYTHM**: `2` (clear contrast between the hero Isometric 3D office stage and structured telemetry rails).
- **MOTION**: `2` (smooth damped Isometric/zone camera glides, bipedal VRM animation cross-fades, subtle 180ms UI state transitions, full `prefers-reduced-motion` support).
- **60fps Performance Guardrail**: Cap `devicePixelRatio <= 2.0`, maintain **Active Pool (6-8 full-rig VRM agents)** + lightweight seated LOD / `InstancedMesh` props for standby workstations & courier drones, and strictly call `.dispose()` on swap.
