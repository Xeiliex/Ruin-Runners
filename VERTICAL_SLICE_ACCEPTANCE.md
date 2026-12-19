# Mossbound Tollhouse — Vertical Slice Acceptance Report
**Baseline Commit:** `e0e1404056d3668525e635140e3b210791f87d66`  
**Stabilization Scope:** Corrective engineering, regression verification, authoritative simulation weather, Project Foundry runtime verification, and production baseline documentation (no Volume V systems added).

---

## 1. Corrections Completed

### A. Mossbound Toll-Bell & Secret Entrance State Machine (`src/game/TollBellProgression.ts`, `src/game/GameEngine.ts`, `src/game/types.ts`)
- **Defect:** Previously, `triggerTollBell()` set `other.opened = true` on the first unkeyed `secretDoor` without a stable identifier, and the postern entrance was enterable before ringing the bell. Unlocking, visual opening, and discovery credit (`secretsFound`) were conflated into a single `opened` boolean.
- **Correction:** Separated `unlocked`, `opened`, and `discovered` states on `WorldProp`. Linked the Mossbound Toll-Bell (`targetDoorId: TOLLHOUSE_POSTERN_DOOR_ID`) strictly to the concealed postern entrance (`doorId: TOLLHOUSE_POSTERN_DOOR_ID`, `requiresBell: true`).
  - Before ringing the bell: approaching/interacting with the postern is blocked with an accurate prompt (`[F / A]`) directing the player to the Mossbound Toll-Bell.
  - Ringing the bell (direct `[F / A]` interaction OR melee strike): unlocks and visually opens ONLY its linked entrance, preserves shockwave/shield-break/stagger/audio/debris effects, leaves unrelated secret doors & key-locked vaults untouched, and does **not** award discovery credit prematurely.
  - Entering the unlocked chamber awards `secretsFound` credit **exactly once** (`discovered = true`); exit and re-entry award zero duplicate credit.
  - Key-operated vault behavior (`requiresKey: true`) is unchanged (consumes 1 Brass Vault Key on first unlock, 0 on re-entry).
- **Regression Verification (`src/game/verifyTollBellAndEnv.ts`):** All 8 automated scenarios passed (`[PASS] 1..8`).

### B. Authoritative Simulation-Owned Weather (`src/game/rendering/EnvironmentalState.ts`, `src/game/GameEngine.ts`, `src/game/CampEngine.ts`, `src/game/Hd2dSceneRenderer.ts`)
- **Defect:** `GameEngine` and `CampEngine` stepped `envState.step(dt, this.renderer.getWeather())`, pulling authoritative simulation input back from Three.js.
- **Correction:** Moved weather ownership into `EnvironmentalState` (`getWeather()`, `setWeather()`, `resolveDefaultWeatherForTheme()`, and `weather` serialized in `SerializedEnvironmentalState`). Switched integration to capped exponential substeps (`h <= 0.05s`) so `30fps`, `60fps`, `120fps`, and single large turn steps converge (`0.8458` across all four over `10s` of rain). `Hd2dSceneRenderer` now strictly consumes `state.envState.getWeather()`. Pause halts `step()` cleanly (`dt <= 0` is a no-op).

---

## 2. Verification Matrix

| Category | Result | Evidence |
| --- | --- | --- |
| TypeScript (`tsc --noEmit`) | **PASS** | `0` errors (`npm run lint`) |
| Production build (`vite build`) | **PASS** | `0` errors, `1,738` modules, `395 ms` |
| Character grounding | **PASS** | `0.00000 m` floor sink across 360 frames (Modes C & D), `0.00000 m` GLB `minY` for `alina_hero` & `scavenger_brigand` |
| Animation | **PASS** | `verifyVoxelFoundation.ts` (360-frame locomotion/combo/jump/land + 6 footstep triggers) & `FoundryEnemy` 5-clip check |
| Combat | **PASS** | Existing timing/hitboxes preserved; Toll-Bell shockwave breaks shields & staggers foes |
| Environmental interaction | **PASS** | `verifyTollBellAndEnv.ts` scenarios 1–3 + voxel destruction (`1/frame` remesh cap, `<=160` debris cap) |
| Secret discovery | **PASS** | `verifyTollBellAndEnv.ts` scenarios 4–8 (single credit, no key/vault cross-activation, clean restart) |
| Camera and occlusion | **PASS (code/automated)** | Curvilinear `StagePathCurve` `0.00000 m` round-trip error; visual cutaway & depth-fail X-Ray silhouette require live browser spot-check |
| Audio | **PASS (code-audited)** | `startRuinAmbience()`/`stopRuinAmbience()` lifecycle, mute handling, `playFootstep()` cooldown, `playWaystoneBellStrike()` & `playLoreDiscovery()` verified in code |
| Save compatibility | **PASS** | `SerializedEnvironmentalState.weather` is optional (`weather?: WeatherKind`), preserving backwards compatibility with prior snapshots |
| Foundry runtime integration | **PASS** | `verifyFoundryPipeline.ts`: all 4 GLBs (`alina_hero`, `scavenger_brigand`, `tollhouse_waystone_arch`, `mossbound_cypress_pine`) pass header, SHA-256, `minY`, socket, clip, fallback & disposal checks |
| Runtime performance (Live WebGL FPS) | **BLOCKED (headless host)** | Automated Chrome remote debugging unavailable; see `PERFORMANCE_BASELINE.md` for verified metrics & manual capture checklist |
| Memory stability (Extended play) | **BLOCKED (headless host)** | Code-verified disposal (`release()`, `disposeUnused()`, `stopRuinAmbience()`); requires extended live browser heap run |

---

## 3. Readiness Recommendation

**READY WITH DOCUMENTED MINOR LIMITATIONS**

All code-level correctness defects identified during review (Toll-Bell unlock/discovery separation, unrelated door protection, simulation-owned frame-rate-independent weather) are resolved and backed by automated regression suites, TypeScript checks, voxel/Foundry verification, and a clean production build. The sole remaining acceptance gap is **live hardware-accelerated browser gameplay FPS / screenshot / 90–180s video capture**, which is blocked in this headless sandbox environment and documented with exact capture steps in `PERFORMANCE_BASELINE.md` and `KNOWN_ISSUES.md`.


## Phase A Update — Reusable Benchmark Recorder & Volume V Gate
- Added `src/game/rendering/BenchmarkRecorder.ts` wired across `GameEngine`, `Hd2dSceneRenderer` (persisting across chamber transitions), `App.tsx`, and `CombatHud.tsx` (`REC` / `STOP` / `JSON` / `CSV` + all 10 named scenarios).
- **Unit & Integration Check:** `BenchmarkRecorder` verified via `npx tsx` (`avgFps=60.1`, `low1Fps=45.5`, `p95=16.5`, CSV export valid). `npm run lint` (`0` errors), `verifyTollBellAndEnv.ts` (all green), and `vite build` (`319 ms`, `0` errors) all pass.
- **Volume V Gate Decision:** Per Phase B criteria (*"If these conditions remain blocked, deliver the runtime findings and stop before Volume V implementation"*), **Volume V Phase I is held ready and has NOT been started** until the live browser benchmark JSON/CSV and audiovisual check are reviewed (or explicitly waived).
