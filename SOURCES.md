# Third-Party 3D Avatar & Animation Asset Sources (Phase 1 Prototype)

This document records the exact upstream source and license for every bundled 3D sample avatar and animation file under `public/avatars/`. Replace these evaluation samples with your own VRoid Studio (`.vrm`) or Blender MPFB2 (CC0 `.glb`) exports before commercial SaaS launch.

| Local File | Assigned Hero Agent | Upstream Source | License / Terms |
| :--- | :--- | :--- | :--- |
| `public/avatars/aria.vrm` | **Aria** (`triage-router`) | `pixiv/three-vrm` (`packages/three-vrm/examples/models/VRM1_Constraint_Twist_Sample.vrm`, pixiv Inc.) | pixiv three-vrm Official Sample Model |
| `public/avatars/raka.vrm` | **Raka** (`backend-engineer`) | `vrm-c/vrm-specification` (`samples/Seed-san/vrm/Seed-san.vrm`, VirtualCast Inc.) | VRM Public License 1.0 (official VRM 1.0 reference model) |
| `public/avatars/bima.vrm` | **Bima** (`qa-engineer`) | `madjin/vrm-samples` (`vroid/beta/Sendagaya_Shibu.vrm`, VRoid Project / pixiv Inc.) | VRoid Sample Terms of Use (replace with custom VRoid Studio export for SaaS production) |
| `public/avatars/arga.vrm` | **Arga** (`tech-critic`) | `madjin/vrm-samples` (`vroid/beta/Darkness_Shibu.vrm`, VRoid Project / pixiv Inc.) | VRoid Sample Terms of Use (replace with custom VRoid Studio / Blender CC0 export for SaaS production) |
| `public/avatars/idle_loop.vrma` | Shared Idle Motion Clip | `pixiv/ChatVRM` (`public/idle_loop.vrma`, pixiv Inc.) | MIT License (pixiv/ChatVRM repository) |

## Replacing Avatars With Your Own Creations (Zero Cost)
1. **Style 1 (Stylized Modern / Anime Halus)**: Create custom characters in **VRoid Studio** (free), export `.vrm`, and drop directly onto any agent in the **Asset & Skin Forge** tab or replace `public/avatars/<agent>.vrm`.
2. **Style 2 (Semi-Realistis Modern ala The Sims / Cyberpunk Office)**: Export CC0 rigged `.glb` from **Blender + MPFB2** (or **Gemini Pro -> TRELLIS/Hunyuan3D -> Mixamo/AccuRIG**), switch Skin Mode to `Style 2 (GLB)`, and drop your `.glb` file into the Forge slot.
