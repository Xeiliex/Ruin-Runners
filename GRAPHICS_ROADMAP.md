# Graphics Roadmap — Project Volumetric

This roadmap tracks the phased rollout defined in `PROJECT VOLUMETRIC.md`. Work is intentionally gated at **Phase C** so the Mossbound Tollhouse visual benchmark can be reviewed and approved before further expansion.

## Phase Status Overview

| Phase | Scope | Status |
| :--- | :--- | :--- |
| **Phase A** | Discovery, renderer audit, and source-grounded plan | **Complete** |
| **Phase B** | Isolated voxel foundation (`VoxelTypes`, `VoxelPalette`, `VoxelMesher`, `VoxelAssetLoader`, `VoxelAssets`, `VoxelRenderer`, `RenderQuality`, verification harness) | **Complete & Verified** |
| **Phase C** | Contained, reversible **Mossbound Tollhouse** visual benchmark + live `F9` toggle + live GPU/CPU telemetry HUD + core documentation | **Complete & Verified** |
| **Phase D** | Localized destruction prototype + `StagePathCurve` bending stages + diegetic background-blended entrances/exits | **Complete & Verified** |
| **Pass III: The Living World** | Centralized `MaterialRegistry` (9 core materials + 5 shared PBR buckets), world-owned pause-safe sparse `EnvironmentalState` (now serializable & room-isolated), material-aware reactions (stone dust, timber splinters, metal sparks, fire scorch, debris kick, rain sheen), construction-aware guardwall & drainage culverts, contextual UI polish | **Complete & Verified** |
| **Volume IV: Embodiment** | Master 2-segment articulated Voxel Alina (`AlinaVoxelCharacter`, now default!), reusable `ModularCharacter` equipment sockets wired to `SaveData` & compact `CharacterSurfaceState`, kinetic `CharacterAnimator` (damped joint blending, combat keyframe choreography, 3D weapon slash arc, footstep/landing presence), 4-way **A/B/C/D** character lab (`F10`) including Hybrid Mode D, closer **Inspection Camera** (`F8`), and controlled Volume III rollout to **Twilight Watchtower** & **Wayside Salvage Camp** | **Complete — Ready for Review** |
| **Phase P3 (Party & Remaining Biomes)** | Convert **Sareth**, **Ser Garren**, and **Vespera** onto `ModularCharacter` + `CharacterAnimator` using their distinct authored movement profiles, update party HUD portraits to match, and expand biome-specific voxel kits to Flooded Abbey, Kiln & remaining Act II–III ruins | *Pending Review Approval* |

## Immediate Review Gate (Before Phase D)
Please inspect **Ruin I: Mossbound Tollhouse** in your running browser (`http://localhost:3000/`) and flip **`F9`** to compare **Classic HD-2D** vs **Project Volumetric** live. Key decisions to confirm before proceeding:
1. **Voxel Scale & Silhouette:** Does the `0.08–0.10m` architectural density (stone walls, collapsed arches, broken pillars, cart, oxidized bronze toll-chime, flagstones, moss) feel like the volumetric jump you were looking for?
2. **Material Contrast & Lighting:** Are the damp plinths, matte moss/stone, metallic iron/bronze highlights, and directional shadows balanced well against Alina and enemy silhouettes?
3. **Live Frame-Time Budget:** What live `FPS`, `med / p95 ms`, and `calls` delta do you observe on your GPU when flipping `F9`?
4. **Next Priority:** Once approved, should we proceed to **Phase D (Localized Voxel Destruction for crates/pillars/rubble)**, **hand-crafted `.vox` MagicaVoxel biome kits**, or **expanding volumetric architecture across the rest of Mossbound Tollhouse & Wayside Camp**?


## Volume IV-B Corrective Benchmark Status (Paused for Review)
- **Completed:** Root-cause analytical grounding fix (`0.00000m` sole sink across idle/run/combat/dash/jump/land), `F7` grounding debugger, enemy platform shadow grounding, refined `0.036m` voxel Alina (**Approach C**), handcrafted sculpted+textured hybrid miniature Alina (**Approach D**), preserved Classic default fallback (**Approach A**), targeted vegetation/mountain/ruin spacing polish, and one-click `[A] [B] [C] [D]` + `F8` + `F7` in-game comparison lab.
- **Awaiting User Review Before Any Further Rollout:**
  1. Compare **Approach A (Classic)**, **Approach B (Hi-Bit)**, **Approach C (Refined Voxel)**, and **Approach D (Handcrafted Hybrid)** in Mossbound Tollhouse using the HUD bar or `F10` + `F8` (Inspect) + `F7` (Ground Debug).
  2. Select the approved Alina artistic direction before converting Sareth, Garren, Vespera, or beginning Volume V.


---

## Vertical Slice Milestone: Mossbound Tollhouse ("The First Bell")

### Core Pillars
1. **One Beautifully Realized Alina:** Project Foundry Mode E rigged Alina (`alina_hero.glb`, 30-bone rig, 7 named equipment sockets, woven fabric grain + vertex shading, exact `0.00000m` sole contact, synchronized stone footstep foley).
2. **One Fully Developed Enemy:** Project Foundry rigged **Scavenger Brigand** (`scavenger_brigand.glb`, 19-bone humanoid rig, 5 authored clips `Idle`/`Walk`/`Windup`/`Attack`/`Hurt`, crimson windup telegraph, scaled gilded boss variant for **Cutthroat Vey**).
3. **One Memorable Ruin with Building-Integrated Platforms & Cave X-Ray:** Elevated stone platforms fused directly into two-story recessed Tollhouse ruin galleries & vaulted under-arches so players leap *into* the background architecture, paired with real-time foreground facade cutaway fading and depth-fail X-Ray hero silhouette rendering for running through caves and occluded ruin arches.
4. **One Polished Combat Encounter:** Grounded 3D Foundry Alina vs. rigged Scavenger Brigands + Cutthroat Vey with crisp windup telegraphs, stagger/recoil animations, hitstop, and zero hitbox/timing drift.
5. **One Meaningful Environmental Interaction:** Interactive **Mossbound Toll-Bell** hanging beside the concealed cave postern — striking or ringing it unleashes a resonant harmonic shockwave that staggers nearby foes, kicks loose voxel debris, and unseals the recessed cave alcove.
6. **One Compelling Narrative Discovery:** Diegetically staged Brasswright Edict Shrine & lore stele tucked inside a warm lantern-lit background masonry niche with a dedicated harmonic discovery swell.
7. **Cohesive Soundscape & Musical Identity:** Layered Web Audio mountain-arch wind bed, distant harmonic bell shimmer, synchronized grounded footstep foley, bronze bell partial synthesis, and bell-driven battle/exploration themes.
8. **Stable Performance & Responsive Controls:** Cached GLB `FoundryAssetRegistry` instancing, full resource disposal, keyboard + gamepad parity, `0` TypeScript errors, and verified production build.

## Integrated Art Production Plan (2026-12-21)

See [Art Production Roadmap](ART_PRODUCTION_ROADMAP.md) for the coordinated Keystone, Foundry, Choreography, Atelier, Atmosphere, Antiquity, Bestiary, and Resonance workstreams, and [Project Choreography technical plan](PROJECT_CHOREOGRAPHY_TECHNICAL_PLAN.md) for the first engine-side audit and work order. Existing Volume milestones and acceptance gates remain in force.
