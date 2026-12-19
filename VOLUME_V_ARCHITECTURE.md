# Project Volumetric — Volume V: Resonance (Phase I — The Material World)

## Overview

Phase I introduces the first playable, rendering-independent integration of **material inspection**, **deterministic alchemical transmutation**, **atomic resource expenditure**, and **measurable gameplay consequences** inside **Mossbound Tollhouse**.

## Shared Simulation Foundation

- **Module:** [ResonanceSimulation.ts](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/game/ResonanceSimulation.ts)
- **Single Source of Truth:** Reads physical and alchemical properties directly from [MaterialRegistry.ts](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/game/rendering/voxel/MaterialRegistry.ts) (`hardness`, `fractureResistance`, `flammability`, `resonanceAffinity`, `alchemicalEssence`) with zero duplicate material definitions.
- **Lore Continuity:** Uses **Borrowed Resonance** (finite experimental dev resource, `3` charges per run) distinct from ancient Bells and non-renewable modern field bells. All tuning constants (`EXPERIMENTAL_EMBRITTLE_COST = 1`, `EXPERIMENTAL_BRITTLE_DAMAGE_MULTIPLIER = 2`) are explicitly marked experimental.
- **Determinism & Compatibility:**
  - Stable target IDs (`tollhouse_brittle_timber_01`, `tollhouse_resistant_stone_01`, `tollhouse_invalid_marker_01`).
  - Bounded substep simulation clock (`step(dt)`) paused immediately via `setPaused(true)` while leaving read-only `inspectTarget()` fully available.
  - Idempotent command execution (`commandId` deduplication via `appliedCommandIds`).
  - Atomic resource expenditure (deducts strictly once on `'applied'`, `0` on any rejection).
  - Monotonic ordered consequence events (`transmutation_applied`, `transmutation_rejected`, `target_damaged`, `target_fractured`).
  - Full JSON serialization round-trip preserved across secret-chamber transitions via `captureWorld()` / `loadWorld()`.

## Controlled Prototype Targets (Mossbound Tollhouse)

| Target ID | Material | Eligibility | Cost | Gameplay Effect |
|---|---|---|---:|---|
| `tollhouse_brittle_timber_01` | Timber (`4`) | `eligible` | 1 Borrowed Resonance | Turns pale cyan-cracked (`brittle`); fractures in **2 standard attacks** instead of **4** |
| `tollhouse_resistant_stone_01` | Stone (`1`) | `resistant` | 0 | Rejected (`hardness 0.78`, `fractureResistance 0.72`); no resource spent |
| `tollhouse_invalid_marker_01` | Iron (`5`) | `invalid` | 0 | Rejected as non-transmutable; no resource spent |

## Verification

Run:
```bash
npx tsx src/game/verifyVolumeV.ts
npx tsx src/game/verifyTollBellAndEnv.ts
npm run lint && npm run build
```

All **12 Volume V checks** and **11 Toll-Bell/EnvironmentalState checks** pass with zero regressions, identical outcomes across 30/60/120 FPS and 1.0 s logical turn steps, and clean `tsc --noEmit` + Vite production build.

## Known Limitations / Deferred Scope

- Visual transformation currently tints and pulses the prop mesh (`brittle` ash-cyan glow + scale collapse on `fractured`) rather than running full per-voxel crack geometry replacement.
- Borrowed Resonance is tracked per stage/run as experimental dev data; permanent campaign inventory integration, alchemy trees, elemental propagation, persistent world scars, and turn-based UI remain deferred to later volumes.
