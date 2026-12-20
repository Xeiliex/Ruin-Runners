# Turn-Based Combat — Measured Steel (Volume VII Phase III)

Shared simulation engine: [CombatSimulation.ts](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/game/combat/CombatSimulation.ts)  
UI timeline bar: [BrasswrightTurnTimeline.tsx](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/components/brasswright/BrasswrightTurnTimeline.tsx)

## One Shared Battlefield, Three Modes
Turn-based combat uses the **exact same** `CombatSimulation`, `CombatCommand`, validation, `TacticalEnvironment` LOS/cover checks, `CombatRandom` stream, and action lifecycle as real-time and tactical-pause modes — ZERO separate combat engine.

- **`getMode()` / `setMode('realtime' | 'turn_based')`** persisted in `CombatSnapshot`.
- **`getInitiativeTimeline()`** ranks actors deterministically by `(nextReadySec asc, actorId asc)`.
- **`advanceToNextDecision()`** advances logical simulation time cleanly through windup, recovery, and cooldowns until the next alive actor reaches a decision boundary, freezing so wall-clock time never consumes a player turn.
- **`previewAction(cmd)`** reuses exact simulation validation & `evaluateLineOfSight()` queries so UI previews never disagree with resolved combat outcomes.
