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
