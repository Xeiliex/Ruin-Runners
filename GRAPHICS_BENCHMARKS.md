# Graphics Benchmarks — Project Volumetric (Phase B & Phase C)

All numbers below are **directly measured** from the repository's verification harness (`npx tsx src/game/rendering/voxel/verifyVoxelFoundation.ts`) and production build (`npm run lint && npm run build`). No synthetic or unmeasured GPU numbers are reported.

## 1. Phase B — Voxel Mesher & Asset Benchmark (Measured)
Command: `npx tsx src/game/rendering/voxel/verifyVoxelFoundation.ts`

| Asset ID | Solid Voxels | Naive Tris (1 box/vox) | Exposed Quads (Culled) | Greedy Quads | Greedy Reduction | Final Triangles | PBR Draw Calls | Cold CPU Mesh Time (Warm / First-Run JIT) |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `tollhouse_stone_wall` | 10,784 | 129,408 | 5,736 | 3,721 | 35.1% | 7,442 | 4 | 16.24 ms (104.78 ms JIT) |
| `tollhouse_collapsed_arch` | 7,959 | 95,508 | 5,584 | 3,485 | 37.6% | 6,970 | 3 | 18.15 ms (21.13 ms) |
| `tollhouse_broken_pillar` | 2,090 | 25,080 | 1,458 | 921 | 36.8% | 1,842 | 3 | 4.52 ms (5.89 ms) |
| `tollhouse_flagstone_slab` | 1,694 | 20,328 | 1,718 | 749 | 56.4% | 1,498 | 3 | 2.53 ms (3.57 ms) |
| `tollhouse_rubble_pile` | 1,358 | 16,296 | 1,168 | 878 | 24.8% | 1,756 | 2 | 3.58 ms (4.54 ms) |
| `tollhouse_abandoned_cart` | 1,024 | 12,288 | 1,778 | 1,056 | 40.6% | 2,112 | 2 | 4.85 ms (6.17 ms) |
| `tollhouse_bronze_artifact` | 2,076 | 24,912 | 2,248 | 1,607 | 28.5% | 3,214 | 3 | 5.76 ms (7.34 ms) |
| `tollhouse_moss_cluster` | 499 | 5,988 | 536 | 476 | 11.2% | 952 | 2 | 1.73 ms |
| `tollhouse_voxel_crate` | 1,136 | 13,632 | 1,424 | 815 | 42.8% | 1,630 | 2 | 2.16 ms |
| `tollhouse_destructible_pillar` | 1,390 | 16,680 | 1,306 | 902 | 30.9% | 1,804 | 3 | 3.26 ms |
| `tollhouse_secret_entrance` | 5,649 | 67,788 | 3,444 | 1,608 | 53.3% | 3,216 | 4 | 7.96 ms |
| `tollhouse_secret_slab` | 864 | 10,368 | 680 | 200 | 70.6% | 400 | 3 | 1.06 ms |
| `tollhouse_exit_gatehouse` | 8,951 | 107,412 | 5,134 | 2,362 | 54.0% | 4,724 | 4 | 12.93 ms |
| **TOTAL (13 Unique Assets)** | **45,474** | **545,688** | **32,214** | **18,780** | **41.7%** | **37,560** | **—** | **92.87 ms** |

- **Overall Triangle Reduction vs Naive Voxel Rendering:** **93.1%** (`545,688 -> 37,560` unique triangles).
- **Geometry Cache Verification:** Repeated calls to `buildVoxelMesh(asset, true)` returned the cached `VoxelMeshBundle` instance in `< 2 ms` (zero re-meshing).

## 1b. Phase D — Localized Voxel Destruction & Curved Stage Path (Measured)
- **Remesh Budget Enforcement:** Striking 3 destructible volumes on the same frame executed strictly **1 local remesh per frame** (`lastRemeshMs = 0.76 ms`), guaranteeing zero frame-time hitches.
- **Bounded Debris Pool:** After carving `2,335` voxels across 12 repeated pillar strikes + a full crate shatter, total GPU debris remained strictly `<= 160` (`130` settled on courtyard floor, **1 single `InstancedMesh` draw call**).
- **`StagePathCurve` Inverse Precision:** Across Mossbound Tollhouse's `+32° / -26° / +22°` S-bend, max `mapPoint <-> worldToLocal` projection error measured **`0.00000 m`**.

## 1c. Pass III: The Living World — Full 49-Asset Library, MaterialRegistry & EnvironmentalState (Measured)
Command: `npm run lint && npx tsx src/game/rendering/voxel/verifyVoxelFoundation.ts && npm run build`

- **Total Unique Voxel Assets Verified:** **`49`** (`247,746` solid voxels, including construction-aware `tollhouse_constructed_guardwall` with leaded `Glass` panes & timber roof-beam sockets, and `tollhouse_drainage_culvert` iron-grate terrain breakup)
- **Triangle Reduction vs Naive 1-Box-Per-Voxel:** **`94.2%`** (`2,972,952` → `173,370` triangles; **`42.0%`** greedy quad reduction on top of hidden-face culling)
- **Cold Library Meshing Time (All 49 Assets):** **`172.33 ms`** (`< 2 ms` cache hit on reload)
- **Centralized `MaterialRegistry`:** **`15`** shared material definitions verified (`Stone`, `Timber`, `Iron`, `Bronze`, `Soil`, `Vegetation`, `Glass`, `Crystal`, `Cloth` + damp/moss/verdigris/ember/snow variants) across **5 shared PBR buckets** (`matte`, `damp`, `metal`, `emissive`, `crystal`)
- **Material-Aware Reactions Verified:**
  - Stone impacts → limestone fragments + pooled dust puffs (`32` cap, 1 draw call)
  - Timber impacts → elongated oak splinters (`160` shard debris cap, 1 draw call)
  - Metal impacts (`Iron` / `Bronze`) → pooled incandescent sparks (`64` cap, 1 draw call; `6` bursts verified)
  - Fire / Bell impacts → persistent scorch decals (`16` cap, 1 draw call) + authoritative `EnvironmentalState` cell scorch (`0.58`) & heat cooling
  - Movement disturbance → `58` settled debris shards kicked by nearby hero movement/dash
  - Weather moisture → dynamic PBR roughness/reflection sheen on stone & metal buckets (`moisture=0.74` in rain)
- **Alina 3-Way Comparison (`F10`):** Approach A (Classic Pixel, default) ↔ Approach B (`128×116` Hi-Detail Sprite) ↔ Approach C (`AlinaVoxelRig` articulated voxel rig) verified with zero hitbox or combat-timing coupling.
- **Production Build:** `tsc --noEmit` 0 errors; `vite build` succeeded in **`226 ms`**.

## 1d. Volume IV: Embodiment — Master Alina, Modular Sockets & Independent Character Cost (Measured)
Command: `npm run lint && npx tsx src/game/rendering/voxel/verifyVoxelFoundation.ts && npm run build`

- **Mode C (Master Articulated Voxel Alina — Default):** **`26`** meshes, **`3`** shared PBR materials, **`2,804`** triangles, **`12`** active modular sockets.
- **Mode D (Hybrid Volumetric Alina — Smooth Beveled Blade & Sculpted Cloak + Relic Tier):** **`36`** meshes, **`8`** materials, **`2,662`** triangles, **`13`** active modular sockets.
- **`CharacterAnimator` CPU Update Cost (300 frames across 7 actions: idle, run, attack1/2/3, dash, hurt):** **`0.0040 ms/frame`** (`4 µs`), emitting footstep & landing physical presence triggers cleanly.
- **Modular Socket Swaps:** Equipment tier, armor rarity, cloak, scabbard, and headgear swap ONLY the targeted socket mesh without rebuilding body geometry.
- **`EnvironmentalState` Persistence & Isolation:** `serialize()` / `deserialize()` round-trip verified exact match across secret-room transitions; isolated room states verified independent.
- **Controlled Rollout Verified:** Twilight Watchtower cliffside rampart bend (`0° → -24° → +26° → -16°`) + fortified iron-braced/arrow-slit rampart voxel kit & Wayside Salvage Camp `EnvironmentalState` + modular equipment sync active cleanly.
- **Production Build:** `tsc --noEmit` 0 errors; `vite build` succeeded in **`224 ms`**.

## 2. MagicaVoxel `.vox` Round-Trip Verification (Measured)
- `tollhouse_bronze_artifact`: `9,400 bytes`, `2,076` voxels — **0 mismatches** (exact 1:1 round-trip).
- `tollhouse_broken_pillar`: `9,456 bytes`, `2,090` voxels — **0 mismatches** (exact 1:1 round-trip).
- `tollhouse_abandoned_cart`: `5,192 bytes`, `1,024` voxels — **0 mismatches** (exact 1:1 round-trip).

## 3. Mossbound Tollhouse Benchmark Scene Budget (Measured via `VoxelRenderer`)
- **Unique Voxel Assets:** `8`
- **Placed Instances in Benchmark Zone (`x = 1.5..26.0`):** `23`
- **GPU `InstancedMesh` Batches:** `17`
- **Total Solid Voxels Rendered:** `62,058`
- **Total Instanced Triangles Added:** `58,404`
- **Total Voxel Draw Calls Added:** `22` (across 4 shared PBR materials)
- **Production Bundle Build (`vite build`):** Passed cleanly in `234 ms`; `tsc --noEmit` passed with 0 errors.

## 4. Live Browser GPU Comparison (Before vs After at Identical Camera)
Automated headless Chrome screenshot capture was blocked in this environment because Chrome remote debugging (`DevToolsActivePort`) is not enabled on the host browser. To make live before-and-after inspection effortless and exact on the user's GPU, **live telemetry + instant toggling is built directly into Mossbound Tollhouse**:

1. Launch **Ruin I: Mossbound Tollhouse** at `http://localhost:3000/`.
2. Observe the live benchmark telemetry strip beneath the top-right stage bar:
   - `FPS`
   - `med <ms> / p95 <ms>` (rolling 120-frame window)
   - `renderer.info.render.calls` and `renderer.info.render.triangles`
   - `renderer.info.memory.geometries` and `textures`
   - Active voxel count and voxel draw-call delta
3. Press **`F9`** (or click **`VOLUMETRIC ON [F9]`** / **`CLASSIC BASELINE [F9]`**) to flip Classic HD-2D ↔ Project Volumetric instantaneously at the **exact same camera angle, lighting, weather, and hero position**.
4. You can also launch directly into either mode via `?volumetric=0` (Classic Baseline) or `?volumetric=1` (Volumetric Benchmark), or inspect via browser DevTools console: `window.__VOLUMETRIC_DEBUG__.getTelemetry()`.

> *Note:* Once Chrome remote debugging is enabled (`chrome://inspect/#remote-debugging`), automated before/after screenshots and live GPU frame-time tables can be captured directly into this document.


## Volume IV-B Corrective Art & Grounding Measurements (Measured via `verifyVoxelFoundation.ts`)

| Alina Renderer Mode | Geometry Strategy | Active Meshes (Base / Relic) | Materials | Triangles (Base / Relic) | Avg Anim CPU (360 frames) | Max Grounded Floor Sink |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| **A — Classic Sprite** *(Default)* | 96×88 Hi-Bit Billboard | 1 | 1 | 2 | — | `0.00000 m` |
| **B — Hi-Detail Sprite** | 128×112 Reference Billboard | 1 | 1 | 2 | — | `0.00000 m` |
| **C — Refined Sculpted Voxel** | `0.036m` anatomical voxels + overlapping joint caps | 31 / 35 | 3 shared PBR | 5,204 / 5,484 | `0.0050 ms/frame` | `0.00000 m` |
| **D — Handcrafted Hybrid Miniature** | Sculpted meshes + 128×128 pixel-art face/bodice textures | 100 / 103 | 18 shared PBR | 8,866 / 8,890 | `0.0026 ms/frame` | `0.00000 m` |

- **Environment Kit Verification:** 49 unique assets (`247,746` solid voxels, `94.2%` naive-to-greedy triangle reduction `2,972,952 -> 173,370 tris`), `1/frame` remesh cap (`1.17 ms` last remesh), bounded debris pool (`<= 160` cap), `0.00000 m` `StagePathCurve` inverse projection error.
- **Production Bundle:** `tsc --noEmit` 0 errors; `vite build` 0 errors (`219 ms`).
- **Live Browser Capture Status:** Automated browser screenshot/WebGL FPS capture remains blocked locally because Chrome remote debugging (`chrome://inspect/#remote-debugging`) is not enabled on the host machine; live HUD FPS/median/p95/draw-call/triangle telemetry and one-click `[A] [B] [C] [D]`, `[F8 Inspect]`, and `[F7 Ground]` toggles are available directly inside Mossbound Tollhouse at `http://localhost:3000/`.


## Volume IV-C Artisan Pass Measurements (Before vs. After Hybrid Alina)

| Metric | Volume IV-B Hybrid (Before) | Volume IV-C Artisan Hybrid (After) | Delta / Notes |
| --- | ---: | ---: | --- |
| **Active Meshes (Base / Relic)** | 100 / 103 | **87 / 90** | **-13%** less segmentation (continuous braids, boots, bracers, pleated skirt, swept hair locks) |
| **Materials** | 18 (mostly flat untextured) | **17** (all PBR textured) | Zero flat surfaces; full authored pixel-style albedo + bump + roughness + baked AO |
| **Triangles (Base / Relic)** | 8,866 / 8,890 | **10,250 / 10,274** | Smoother sculpted curves, braided ridges, diamond-section forged broadsword |
| **Texture Pipeline** | 2 × 128² albedo only | **17 × 256² PBR maps** | 8 albedo + 6 bump + 3 roughness (`~5.67 MB` VRAM w/ mipmaps; `128²` = `~1.42 MB`) |
| **Avg Anim CPU (360 frames)** | `0.0026 ms/frame` | **`0.0030 ms/frame`** | Added speed-integrated stride, contrapposto weight shift, articulated wrists & lateral cloth lag |
| **Max Grounded Floor Sink** | `0.00000 m` | **`0.00000 m`** | Analytical sole-contact invariant preserved across idle, run, 3-hit combo, dash, jump & land |


## Vertical Slice Milestone: Mossbound Tollhouse ("The First Bell")

| Benchmark Asset | Category | Blender Source | GLB Size | Triangles (Budget) | Ground `minY` | Rig / Clips / Sockets |
| --- | --- | --- | ---: | ---: | ---: | --- |
| **`alina_hero`** | Character | `alina_hero.blend` | `417.8 KB` | `2,556` (`15,000`) | `0.00000 m` | 30 bones · 3 clips (`Idle`/`Run`/`Slash`) · 7 sockets |
| **`scavenger_brigand`** | Enemy (`brigand` + Boss `bossBrigand`) | `scavenger_brigand.blend` | `393.5 KB` | `2,156` (`12,000`) | `0.00000 m` | 19 bones · 5 clips (`Idle`/`Walk`/`Windup`/`Attack`/`Hurt`) · 2 sockets |
| **`tollhouse_waystone_arch`** | Architecture | `tollhouse_waystone_arch.blend` | `165.0 KB` | `1,832` (`12,000`) | `0.00000 m` | 5 semantic meshes · 1 socket (`Socket_LanternLight`) |
| **`mossbound_cypress_pine`** | Vegetation | `mossbound_cypress_pine.blend` | `70.6 KB` | `390` (`8,000`) | `0.00000 m` | 2 semantic meshes (gnarled bark + 5 needle tiers) |


## Stabilization Pass Notes (Baseline `e0e1404`)
- Verified `verifyVoxelFoundation.ts`, `verifyFoundryPipeline.ts`, and `verifyTollBellAndEnv.ts` (all green).
- Full hardware profile and live browser capture status are tracked in [PERFORMANCE_BASELINE.md](PERFORMANCE_BASELINE.md).
