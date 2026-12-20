# Tactical Environment (Volume VI Phase IV — The Changing Battlefield)

Authoritative module: [TacticalEnvironment.ts](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/game/TacticalEnvironment.ts)

## Shared Queries (Simulation-Owned)
- `evaluateCover(target)` — returns `coverStrength`, `concealmentStrength`, `blocksMovement`, `blocksProjectiles`, `blocksLineOfSight`, `traversalOpen`, `usableAsCover`, `usableAsConcealment`.
- `evaluateLineOfSight(from, to, targets)` — deterministic XZ segment query reporting blocking or concealing targets.
- `selectEnemyCoverPosition(enemyPos, threatPos, targets)` — deterministic cover-seeking for **Scavenger Brigand** (prefers highest accessible cover, shortest distance, then ascending `targetId`; automatically repositions when cover breaks).

## Zero Duplicate State
Concealment derives directly from `EnvironmentalRecovery`'s `vegetationStage`. Cover and traversal derive directly from persistent `structuralDamage`.
