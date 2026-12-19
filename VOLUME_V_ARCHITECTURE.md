# Project Volumetric — Volume V: Resonance (Architecture)

## Overview

Volume V establishes a shared, rendering-independent simulation foundation for **material inspection**, **configurable material affinity**, **environmental modifiers**, **bounded single-hop conductivity**, and **atomic resource expenditure** inside **Mossbound Tollhouse**.

- **Checkpoint 1 (Stabilization):** `e987891` — Pause-guarded mutations, queued command revalidation, stale-target safety.
- **Checkpoint 2 (Phase II):** `e2228ce` — Material Affinity & Environmental Resonance (`Timber`, `Stone`, `Iron`).
- **Checkpoint 3 (Phase III Corrective Engineering):** `53e6ec6` — Process-specific costs from `MaterialRegistry`, Iron conduction no-recipient guard (`rejected_no_recipient`).
- **Checkpoint 4 (Phase III Implementation):** Full 6-material matrix (`Bronze`, `Vegetation`, `Crystal` live) + isolated [AlchemyEconomy.ts](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/game/AlchemyEconomy.ts) with 3 experimental preparations.

## Key Modules

- [MaterialRegistry.ts](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/game/rendering/voxel/MaterialRegistry.ts) — Single source of truth for physical/alchemical properties and `EXPERIMENTAL_MATERIAL_INTERACTIONS`.
- [ResonanceSimulation.ts](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/game/ResonanceSimulation.ts) — Pure simulation engine consuming `EnvironmentalState` (`moisture`, `temperature`, `structuralDamage`, `residue`).
- [MATERIAL_INTERACTIONS.md](file:///Users/wintercoker/Desktop/Ruin-Runners-main/MATERIAL_INTERACTIONS.md) — Full 6-material interaction matrix, tactical routes, and safety guarantees.
- [verifyVolumeV.ts](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/game/verifyVolumeV.ts) — 18 automated regression checks covering all Phase II requirements.

## Enriched Consequence Event Schema

Every event emitted by `ResonanceSimulation` exposes:
`eventId`, `seq`, `simTimeSec`, `kind`, `commandId`, `sourceActor`, `sourceMaterial`, `targetId`, `materialId`, `process`, `previousState`, `resultingState`, `resourceSpent`, `damageApplied`, `remainingHp`, `secondaryTargetId`, `secondaryOutcome`, `modifiers`, `reason`.

## Deterministic Conduction Rules

- Bounded single-hop only (Iron cannot chain to another Iron conductor).
- Radius cap: `260 px`.
- Tie-breaking: shortest 3D Euclidean distance, then lexicographically ascending `targetId`.
- Active conductivity expires deterministically after `6.0 s` of unpaused simulation time.

## Verification Status

- `npx tsx src/game/verifyVolumeV.ts`: **18/18 PASS**
- `npx tsx src/game/verifyTollBellAndEnv.ts`: **11/11 PASS**
- `npm run lint` (`tsc --noEmit`): **0 errors**
- `npm run build` (`vite build`): **PASS** (`334ms`)
