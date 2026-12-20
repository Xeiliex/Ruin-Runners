# Turn-Based Combat — Measured Steel (Volume VII Phase III)

Shared simulation engine: [CombatSimulation.ts](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/game/combat/CombatSimulation.ts)  
UI timeline bar: [BrasswrightTurnTimeline.tsx](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/components/brasswright/BrasswrightTurnTimeline.tsx)

## One Shared Battlefield, Three Modes
Turn-based combat uses the **exact same** `CombatSimulation`, `CombatCommand`, validation, `TacticalEnvironment` LOS/cover checks, `CombatRandom` stream, and action lifecycle as real-time and tactical-pause modes — ZERO separate combat engine.

- **`getMode()` / `setMode('realtime' | 'turn_based')`** persisted in `CombatSnapshot`.
- **`getInitiativeTimeline()`** ranks actors deterministically by `(nextReadySec asc, actorId asc)`.
- **`advanceToNextDecision()`** advances logical simulation time cleanly through windup, recovery, and cooldowns until the next alive actor reaches a decision boundary, freezing so wall-clock time never consumes a player turn.
- **`previewAction(cmd)`** reuses exact simulation validation & `evaluateLineOfSight()` queries so UI previews never disagree with resolved combat outcomes.

## Phase III-B Production Integration
- **HUD Mount (`src/App.tsx`):** `<BrasswrightTurnTimeline />` mounts at top-right when `turn_based` is active, paired with an accessible **`Real-Time (G)` / `Turn-Based (G)`** toggle button (also bound to `G`).
- **Active Actor Ownership:** `validateCommand()` rejects out-of-turn submissions with `rejected_not_your_turn` while in `turn_based` mode; defeated actors are automatically skipped.
- **Enemy Turn Automation:** `executeEnemyTurn(enemyId)` submits enemy decisions through the exact same `submitCommand()` and `evaluateLineOfSight()` cover rules (striking blocking cover when obstructed, attacking Alina directly when LOS is clear).
- **Verified:** All 7 assertions in [verifyVolumeVIIPhase3.ts](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/game/verifyVolumeVIIPhase3.ts) pass alongside all prior Volume V–VII suites. Live interactive screenshot capture and 10-minute turn-based `BenchmarkRecorder` export remain open for user playtest verification.
