# Tactical Environment (Volume VI Phase IV — The Changing Battlefield)

Authoritative module: [TacticalEnvironment.ts](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/game/TacticalEnvironment.ts)

## Shared Queries (Simulation-Owned)
- `evaluateCover(target)` — returns `coverStrength`, `concealmentStrength`, `blocksMovement`, `blocksProjectiles`, `blocksLineOfSight`, `traversalOpen`, `usableAsCover`, `usableAsConcealment`.
- `evaluateLineOfSight(from, to, targets)` — deterministic XZ segment query reporting blocking or concealing targets.
- `selectEnemyCoverPosition(enemyPos, threatPos, targets)` — deterministic cover-seeking for **Scavenger Brigand** (prefers highest accessible cover, shortest distance, then ascending `targetId`; automatically repositions when cover breaks).

## Zero Duplicate State
Concealment derives directly from `EnvironmentalRecovery`'s `vegetationStage`. Cover and traversal derive directly from persistent `structuralDamage`.

## Phase IV-B Production Integration (`GameEngine.ts`, `PhysicsWorld.ts`, `Hd2dSceneRenderer.ts`)
- **Movement & Breach Traversal:** `solidWorldProps()` evaluates intact/damaged `Timber` and `Stone` `resonanceTarget` props via `evaluateCover()`. Destroyed structures immediately stop blocking player/enemy traversal, and `Vegetation`/debris never block movement.
- **Projectiles & LOS:** `updateProjectiles()` calls `evaluateLineOfSight()` across the previous→current XZ segment so non-piercing projectiles are cleanly intercepted by intact solid cover (`BLOCKED` feedback + spark), while passing freely through vegetation and destroyed breaches.
- **Scavenger Brigand AI:** Uses bounded decision (`0.8s`) and commitment (`2.2s`) timers with `selectEnemyCoverPosition()` + `isPositionNavigableForEnemy()` (rejects out-of-bounds, solid-overlap, and actor-occupied positions). Immediately clears and repositions when active cover is destroyed.
- **Concealment Detection:** Brigand/enemy detection range scales directly with authoritative `EnvironmentalRecovery` vegetation stage (`720 * (1 - concealment * 0.58)`: `449px` healthy, `553px` recovering, `670px` desiccated/disturbed).
- **Recovery Presentation & Save Boundaries:** `syncResonanceProps()` mirrors `residueIntensity`, `debrisIntensity`, `seamIntensity`, and `vegetationStage` onto `WorldProp` for discrete quantized renderer updates (`damageSigByPropId`, zero per-frame mesh rebuilds). `finishStage()` syncs both `persistentWorld` and `environmentalRecovery`.
- **Brasswright Tactical Inspection:** `interactPrompt` surfaces concise badges (`Strong Cover`, `Light Cover`, `Concealment`, `Recovering`, `Exposed`, `Damaged`, `Open Passage`).
