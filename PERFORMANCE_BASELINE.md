# Runtime Performance Baseline — Mossbound Tollhouse

## 1. Test Hardware & Environment
- **Host:** macOS `26.7` (Build `25G227`), Darwin Kernel `25.6.0` (`RELEASE_ARM64_T6041`)
- **CPU:** Apple M4 Pro
- **Memory:** `24 GB` (`25,769,803,776` bytes)
- **Installed Browser:** `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`
- **Production Build:** `vite v8.4.2` (`npm run build` exited `0` in `395 ms`)
  - `dist/assets/index-B4vbzO0e.js`: `819.21 kB` (gzip `240.19 kB`)
  - `dist/assets/three-vendor-BP-E8GWL.js`: `682.77 kB` (gzip `170.77 kB`)
  - `dist/assets/react-vendor-uwBV8fnJ.js`: `227.98 kB` (gzip `72.16 kB`)
  - `dist/assets/index-BSKg6eWl.css`: `66.26 kB` (gzip `12.56 kB`)

## 2. Measured Offline / Subsystem Metrics (Verified, Not Substituted for Browser FPS)

| Subsystem | Metric | Measured Value | Source |
| --- | --- | ---: | --- |
| Voxel Kit (49 assets) | Naive → Greedy triangle reduction | `2,972,952 → 173,370` (`94.2%`) | `verifyVoxelFoundation.ts` |
| Mossbound Tollhouse Voxels | Solid voxels / triangles / draw calls | `62,058` / `58,404` / `22` | `verifyVoxelFoundation.ts` |
| Voxel Destruction | Budgeted remesh / last remesh CPU | `1/frame` cap / `2.32 ms` | `verifyVoxelFoundation.ts` |
| Debris Pool | Cap (active + settled) | `<= 160` (`130` settled after burst) | `verifyVoxelFoundation.ts` |
| Character Mode C (Voxel) | Meshes / tris / avg anim CPU (360f) | `31` / `5,204` / `0.0051 ms/frame` | `verifyVoxelFoundation.ts` |
| Character Mode D (Hybrid) | Meshes / tris / avg anim CPU (360f) | `87` / `10,250` / `0.0030 ms/frame` | `verifyVoxelFoundation.ts` |
| Texture Atlas (`256²`) | Maps / estimated VRAM (w/ mips) | `17` / `~5.67 MB` | `verifyVoxelFoundation.ts` |
| Foundry GLBs (4 total) | Combined disk size (`public/assets/foundry`) | `1.1 MB` (`alina_hero` `417.8 KB`, `scavenger_brigand` `393.5 KB`, `waystone_arch` `165.0 KB`, `cypress_pine` `70.6 KB`) | `verifyFoundryPipeline.ts` |
| EnvironmentalState | 10s rain convergence (`30/60/120fps`/turn) | `0.8458` / `0.8458` / `0.8458` / `0.8458` | `verifyTollBellAndEnv.ts` |

## 3. Live Browser WebGL Gameplay Benchmarks — Status

**Status:** `UNAVAILABLE / MANUAL CAPTURE REQUIRED`  
Automated browser driving could not attach to Chrome (`DevToolsActivePort` not enabled on this host), so **no live WebGL FPS, 1% low FPS, JS heap, or GPU timing numbers are fabricated here.**

| Scenario | Avg FPS | Median ms | P95 / P99 ms | Draw Calls | Triangles | JS Heap | Status |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Outdoor idle | — | — | — | — | — | — | Pending live capture |
| Continuous traversal | — | — | — | — | — | — | Pending live capture |
| Dense vegetation | — | — | — | — | — | — | Pending live capture |
| Active combat | — | — | — | — | — | — | Pending live capture |
| Multiple enemies | — | — | — | — | — | — | Pending live capture |
| Environmental destruction | — | — | — | — | — | — | Pending live capture |
| Toll-Bell activation | — | — | — | — | — | — | Pending live capture |
| Hidden chamber | — | — | — | — | — | — | Pending live capture |
| Chamber transitions | — | — | — | — | — | — | Pending live capture |
| Extended gameplay (mem) | — | — | — | — | — | — | Pending live capture |

### How to Capture Live Telemetry
1. Serve the production build (`npx vite preview --port 3000`) or use the running dev server (`http://localhost:3000/`).
2. Enter **Mossbound Tollhouse** — the built-in telemetry bar displays live **FPS, median ms, p95 ms, draw calls, triangles, geometries, textures, voxel count, debris cap, and path bend**.
3. Open DevTools Console and query `window.__VOLUMETRIC_DEBUG__.getTelemetry()` to snapshot JSON metrics across each scenario.
4. For automated capture via Chrome DevTools, enable `chrome://inspect/#remote-debugging` and re-run the browser benchmark pass.


## 4. Built-In In-Game Benchmark Recorder (Phase A Added)
A reusable **In-Game Benchmark Recorder** (`src/game/rendering/BenchmarkRecorder.ts`) is now integrated directly into the **Mossbound Tollhouse** HUD telemetry bar (no Chrome remote debugging required):
1. Open `http://localhost:3000/` and enter **Mossbound Tollhouse**.
2. Pick any of the 10 scenarios from the top-right dropdown (`Outdoor idle`, `Continuous traversal`, `Dense vegetation`, `Active combat`, `Multiple enemies`, `Environmental destruction`, `Toll-Bell activation`, `Hidden chamber`, `Chamber transitions`, `Extended gameplay`).
3. Click **`REC`** to start recording, play the scenario, and click **`STOP (N)`** to save it.
4. Click **`JSON`** or **`CSV`** to download the full report (avg FPS, median FPS, 1% low FPS, median/P95/P99/max ms, draw calls, triangles, geometry/texture counts, JS heap delta, initial load ms, chamber transition ms, WebGL renderer/vendor, resolution & DPR).
5. The same API is also exposed on `window.__VOLUMETRIC_DEBUG__.benchmark` (`start`, `stop`, `clear`, `getReport`, `exportJson`, `exportCsv`).

### Phase B Gate Status
- **Volume V — Resonance** implementation is **paused cleanly** pending either:
  1. Your exported JSON/CSV live benchmark capture + brief audiovisual check, OR
  2. Explicit authorization to proceed into Volume V Phase I (*The Material World*).


## 5. First Real Browser Telemetry Capture (User-Submitted JSON — Firefox 161, Metal)
- **Browser / Backend:** Firefox `161.0` (`macOS`, `12` cores), `ANGLE (Apple, ANGLE Metal Renderer: Apple M1), or similar`, `1381×908`, `DPR 2`, `volumetricEnabled: true`, `alinaMode: "foundry"`.
- **Initial Load Time:** **`215 ms – 292 ms`**
- **Chamber Transitions:** **`66 ms – 461 ms`** (`[66, 429]` and `[268, 425, 461, 279, 279, 273]`)

| Scenario | Duration | Samples | Avg FPS | Median FPS | 1% Low FPS | Median ms | P95 / P99 ms | Max ms | Geo Start→End | Tex Start→End |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Outdoor idle (run 1) | `3.1s` | 369 | **119.0** | 125 | 55.6 | 8.0 | 9 / 14 | 25 | 164 → 165 | 59 → 59 |
| Outdoor idle (run 2) | `11.9s` | 1,423 | **119.8** | 125 | 82.0 | 8.0 | 9 / 10 | 17 | 289 → 289 | 76 → 76 |
| Extended gameplay (run 1) | `57.6s` | 6,517 | **119.3** | 125 | 61.1 | 8.0 | 9 / 12 | 49 | 289 → 159 | 76 → 42 |
| Extended gameplay (run 2) | `43.8s` | 5,112 | **118.8** | 125 | 50.4 | 8.0 | 9 / 12 | 213 | 165 → 289 | 59 → 77 |

> **Telemetry Fix Applied:** Earlier captures reported `avgDrawCalls: 1, avgTriangles: 1` because `EffectComposer`'s final `OutputPass` auto-reset `renderer.info.render` on every pass. `Hd2dSceneRenderer` now sets `renderer.info.autoReset = false` and calls `renderer.info.reset()` once before `composer.render()` so future exports report true full-scene draw calls and triangles.
> **Note:** Firefox does not expose `performance.memory`, so `heapStartMb`/`heapEndMb` remain `null` (Chrome/Chromium required for JS heap deltas).

## 6. Volume V Phase II Full-Scene Capture (Build `e2228ce` — Firefox 161, Metal)
- **Exported:** `2026-12-19T21:44:42.028Z`
- **Browser / Backend:** Firefox `161.0` (`macOS`, `12` cores), `ANGLE (Apple, ANGLE Metal Renderer: Apple M1), or similar`, `1381×908`, `DPR 2`, `volumetricEnabled: true`, `alinaMode: "foundry"`.
- **Initial Load Time:** **`221 ms`**
- **Chamber Transitions (8×):** **`72, 435, 271, 274, 269, 273, 400, 273 ms`** (mean `283.4 ms`, max `435 ms`)

| Scenario | Duration | Samples | Avg FPS | Median FPS | 1% Low FPS | Median ms | P95 / P99 ms | Max ms | Draw Calls (Avg/Max) | Triangles (Avg/Max) | Geo Start→End | Tex Start→End |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Extended gameplay | `164.1s` | 19,076 | **119.0** | 125 | **55.1** | **8.0** | **9 / 13** | 245 | **792 / 999** | **249,882 / 341,685** | 259 → 237 (-22) | 71 → 40 (-31) |

### Key Findings & `213–245 ms` Hitch Root Cause
1. **Zero regression vs. Phase I:** Avg FPS stayed at **`119.0`** (`median 125`, `P95 9 ms`, `P99 13 ms`, `1% low 55.1`) across **19,076 frames** with full-scene draw-call/triangle accounting enabled.
2. **True GPU workload confirmed:** Averaged **`792` draw calls** (`999` max) and **`249,882` triangles** (`341,685` max) — well within M4 Pro / Metal headroom at 120 Hz.
3. **Zero GPU resource leaks:** Across **8 chamber transitions**, active geometries dropped (`259 → 237`) and active textures dropped (`71 → 40`).
4. **Root cause of `maxMs: 213–245 ms` hitch:** Directly matches the **synchronous `renderer.dispose()` + `new Hd2dSceneRenderer(...)` rebuild** inside `GameEngine.loadWorld()` during chamber transitions (`269–435 ms` transition spikes). Resonance simulation and steady-state gameplay show no recurring stalls (`P99 = 13 ms`).
5. **Unavailable metric:** `heapStartMb` / `heapEndMb` remain `null` because Firefox does not expose `performance.memory`.

### Chamber Transition Profiling & Fix (`e09c866`)
- **Before caching `detectSoftwareWebGL()`:** `[TransitionProfile] total=277.0ms dispose=3.0ms construct=274.0ms`
- **After caching `detectSoftwareWebGL()`:** `[ConstructProfile] theme=granary webgl=1.0ms pmrem=35.0ms tex=1.0ms rigs=15.0ms total=62.0ms` (**4.4× faster** room construction; remaining top costs are `pmrem` `35 ms` and unused character rigs `15 ms`).

## 7. Volume V Final / Volume VI Phase I Full-Scene Capture (Build `9dd6f00` — Firefox 161, Metal)
- **Exported:** `2026-12-20T00:00:48.019Z`
- **Browser / Backend:** Firefox `161.0` (`macOS`, `12` cores), `ANGLE (Apple, ANGLE Metal Renderer: Apple M1), or similar`, `1381×624`, `DPR 2`, `volumetricEnabled: true`, `alinaMode: "foundry"`.
- **Initial Load Time:** **`61 ms`** (**3.6× faster** than `221 ms` baseline)
- **Chamber Transitions (6×):** **`425, 279, 274, 72, 396, 271 ms`** (mean `286.2 ms`, max `425 ms`)

| Scenario | Duration | Samples | Avg FPS | Median FPS | 1% Low FPS | Median ms | P95 / P99 ms | Max ms | Draw Calls (Avg/Max) | Triangles (Avg/Max) | Geo Start→End | Tex Start→End |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Extended gameplay | `163.7s` | 19,076 | **119.3** | 125 | **59.6** | **8.0** | **9 / 12** | 248 | **943 / 1,228** | **279,307 / 374,957** | 184 → 357 | 58 → 67 |

### Delta vs. Phase II Baseline (`e2228ce`)
- **Initial load:** `221 ms` → **`61 ms`** (**-72%**)
- **Avg FPS:** `119.0` → **`119.3`**
- **1% Low FPS:** `55.1` → **`59.6`** (**+4.5 FPS**)
- **P99 frame time:** `13 ms` → **`12 ms`** (**-1 ms**)
- **Draw calls (avg / max):** `792 / 999` → `943 / 1,228` (all 6 material props + reagent pickups live in Tollhouse)
- **Geometries / Textures note:** Recording started in a lighter scene (`184` geo / `58` tex) and ended in full outdoor Mossbound Tollhouse (`357` geo / `67` tex); matching chamber-return counts confirm normal scene-dependent footprint rather than monotonic leak.
- **Unavailable metric:** `heapStartMb` / `heapEndMb` remain `null` (Firefox does not expose `performance.memory`).

## 8. Post-Brasswright UI Overhaul Capture (Build `99f0bff` — Firefox 161, Metal)
- **Exported:** `2026-12-20T00:24:34.813Z`
- **Browser / Backend:** Firefox `161.0` (`macOS`, `12` cores), `ANGLE (Apple, ANGLE Metal Renderer: Apple M1), or similar`, `1381×624`, `DPR 2`, `volumetricEnabled: true`, `alinaMode: "foundry"`.
- **Initial Load Time:** **`285 ms`**
- **Chamber Transitions (4×):** **`442, 182, 414, 272 ms`** (mean `327.5 ms`, max `442 ms`)

| Scenario | Duration | Samples | Avg FPS | Median FPS | 1% Low FPS | Median ms | P95 / P99 ms | Max ms | Draw Calls (Avg/Max) | Triangles (Avg/Max) | Geo Start→End | Tex Start→End |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Extended gameplay | `112.2s` | 13,086 | **119.3** | 125 | **58.7** | **8.0** | **10 / 13** | 243 | **890 / 1,160** | **237,556 / 375,411** | 220 → 297 | 72 → 68 |

### Matched Comparison vs. Pre-Overhaul (`9dd6f00`)
- **Avg FPS:** `119.3` → **`119.3`** (**0.0% regression**)
- **1% Low FPS:** `59.6` → **`58.7`** (-0.9 FPS)
- **P95 / P99 frame time:** `9 / 12 ms` → **`10 / 13 ms`** (both well under `20 / 33.3 ms` targets)
- **Max frame time:** `248 ms` → **`243 ms`** (-5 ms)
- **Draw calls (avg / max):** `943 / 1,228` → **`890 / 1,160`**
- **Textures (start → end):** `72 → 68` (-4, zero leak)
- **Unavailable metric:** `heapStartMb` / `heapEndMb` remain `null` (Firefox does not expose `performance.memory`).

## 9. Volume VI Phase III-B Max-Size Capture (Build `541414e` — Firefox 161, Metal)
- **Exported:** `2026-12-20T01:17:57.079Z`
- **Duration / Cap:** **`442.8 s` (7 min 23 s) / `36,000` samples** — hit `BenchmarkRecorder`'s built-in 36,000-sample cap (note: at 120 Hz, 10 minutes requires `~72,000` samples).
- **Browser / Backend:** Firefox `161.0` (`macOS`, `12` cores), `ANGLE (Apple, ANGLE Metal Renderer: Apple M1), or similar`, `1381×624`, `DPR 2`, `volumetricEnabled: true`, `alinaMode: "foundry"`.
- **Initial Load Time:** **`543 ms`**
- **Chamber Transitions (4×):** **`431, 431, 266, 281 ms`** (mean `352.3 ms`, max `431 ms`)

| Scenario | Duration | Samples | Avg FPS | Median FPS | 1% Low FPS | Median ms | P95 / P99 ms | Max ms | Draw Calls (Avg/Max) | Triangles (Avg/Max) | Geo Start→End | Tex Start→End |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Max-size session (labeled `Outdoor idle`) | `442.8s` | 36,000 | **119.8** | 125 | **80.0** | **8.0** | **9 / 10** | **63** | **919 / 1,151** | **271,737 / 354,723** | 377 → 478 | 74 → 60 |

### Key Highlights
- **Best frame pacing recorded to date:** **`119.8 avg FPS`**, **`80.0` 1% low**, **`9 ms` P95**, **`10 ms` P99**, **`63 ms` worst frame** across `36,000` samples.
- **Textures dropped cleanly (`74 → 60`)**; geometries rose (`377 → 478`) across scene change / active damage state.
- **Unavailable metric:** `heapStartMb` / `heapEndMb` remain `null` (Firefox does not expose `performance.memory`).

## 10. Volume VI / Volume VII Phase I Capture (Build `a25f19d` — Firefox 161, Metal)
- **Exported:** `2026-12-20T01:58:18.870Z`
- **Duration / Ring Buffer:** **`418.4 s` (7 min 0 s) / `49,837` of `49,837` frames retained (`0` dropped samples!)** — validates the upgraded `75,000`-sample `O(1)` ring buffer.
- **Browser / Backend:** Firefox `161.0` (`macOS`, `12` cores), `ANGLE (Apple, ANGLE Metal Renderer: Apple M1), or similar`, `1381×624`, `DPR 2`, `volumetricEnabled: true`, `alinaMode: "foundry"`.
- **Initial Load Time:** **`400 ms`** (improved from `543 ms`)
- **Chamber Transitions (4×):** **`278, 82, 427, 277 ms`** (mean `266.0 ms`, min `82 ms`, max `427 ms`)

| Scenario | Duration | Samples (Observed/Dropped) | Avg FPS | Median FPS | 1% Low FPS | Median ms | P95 / P99 ms | Max ms | Draw Calls (Avg/Max) | Triangles (Avg/Max) | Geo Start→End | Tex Start→End |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Extended capture (labeled `Outdoor idle`) | `418.4s` | 49,837 / **0** | **119.9** | 125 | **84.5** | **8.0** | **9 / 10** | **55** | **962 / 1,165** | **300,444 / 367,313** | 305 → 358 | 76 → 40 |

### Delta vs. Previous Best (`541414e`)
- **Avg FPS:** `119.8` → **`119.9`** (new best!)
- **1% Low FPS:** `80.0` → **`84.5`** (**+4.5 FPS**, new best!)
- **P95 / P99 frame time:** `9 / 10 ms` → **`9 / 10 ms`** (well below `20 / 33.3 ms` targets)
- **Worst frame (`maxMs`):** `63 ms` → **`55 ms`** (**-8 ms**, new best!)
- **Initial load:** `543 ms` → **`400 ms`** (**-143 ms**)
- **Chamber transitions mean:** `352.3 ms` → **`266.0 ms`** (**-86.3 ms**, with `82 ms` warm transition)
- **Textures (start → end):** `76 → 40` (**-36**, zero leak)
- **Unavailable metric:** `heapStartMb` / `heapEndMb` remain `null` (Firefox does not expose `performance.memory`).

## 11. Volume VII Phase II-B Capture (Build `a1c6bae` — Firefox 161, Metal)
- **Exported:** `2026-12-20T02:26:45.493Z`
- **Duration / Ring Buffer:** **`442.5 s` (7 min 23 s) / `52,420` of `52,420` frames retained (`0` dropped samples)**
- **Browser / Backend:** Firefox `161.0` (`macOS`, `12` cores), `ANGLE (Apple, ANGLE Metal Renderer: Apple M1), or similar`, `1381×624`, `DPR 2`, `volumetricEnabled: true`, `alinaMode: "foundry"`.
- **Initial Load Time:** **`76 ms`** (down from `400 ms`)
- **Chamber Transitions (10×):** **`428, 279, 275, 80, 396, 280, 276, 65, 263, 267 ms`** (mean **`260.9 ms`**, min **`65 ms`**, max `428 ms`)

| Scenario | Duration | Samples (Observed/Dropped) | Avg FPS | Median FPS | 1% Low FPS | Median ms | P95 / P99 ms | Max ms | Draw Calls (Avg/Max) | Triangles (Avg/Max) | Geo Start→End | Tex Start→End |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Extended capture (labeled `Outdoor idle`) | `442.5s` | 52,420 / **0** | **119.8** | 125 | **81.9** | **8.0** | **9 / 10** | **62** | **897 / 1,134** | **281,953 / 361,729** | 334 → 346 | 73 → 43 |

### Delta vs. Phase I (`a25f19d`)
- **Avg FPS / 1% Low:** `119.9 / 84.5` → **`119.8 / 81.9`** (negligible `<0.1%` avg delta; well above `60 FPS` target)
- **P95 / P99 frame time:** `9 / 10 ms` → **`9 / 10 ms`** (steady!)
- **Initial load:** `400 ms` → **`76 ms`** (**-324 ms**)
- **Chamber transitions (10× mean):** `266.0 ms` → **`260.9 ms`** (**-5.1 ms**, min **`65 ms`**)
- **Draw calls (avg / max):** `962 / 1,165` → **`897 / 1,134`** (**-65 avg**)
- **Resource stability (across 10 transitions):** geometries `334 → 346` (+12), textures `73 → 43` (**-30**, zero leak).
- **Unavailable metric:** `heapStartMb` / `heapEndMb` remain `null` (Firefox does not expose `performance.memory`).

## 12. Art Pass IV Final Acceptance Status (Pending Live 10-Minute Capture)
- **Baseline to Compare Against:** `a1c6bae` (`119.8` avg FPS, `81.9` 1% low, `9 / 10 ms` P95/P99, `62 ms` max, `897 / 1,134` draw calls, `281,953 / 361,729` tris, `76 ms` load, `260.9 ms` mean transition).
- **Build Ready for Capture:** `f3d0ad9` + Art Pass V animation resolver groundwork (`59/59` staged GLBs, `0` TS errors, `vite build` `516ms`).
- **Pending Manual Capture Items:** 10-minute interactive browser capture covering all 4 heroes, mixed encounters, repeated enemy instances, boss encounters, chamber transitions, tactical pause, and turn-based planning, plus gameplay screenshots of the 4 heroes, mixed encounters, and final 3 bosses. No synthetic or substituted metrics are recorded.
