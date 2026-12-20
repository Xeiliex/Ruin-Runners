# Volume VII Architecture — One Battlefield (Phase I)

Authoritative module: [CombatSimulation.ts](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/game/combat/CombatSimulation.ts)

## One Shared Simulation, Three Execution Schedules
1. **Real-Time Action:** `step(frameDt)` accumulates time onto a fixed `60 Hz` tick (`COMBAT_FIXED_DT = 1/60`, clamped catch-up `maxCatchUpSteps = 8`).
2. **Real-Time with Tactical Pause:** `setPaused(true)` freezes logical time, cooldowns, movement, `ResonanceSimulation`, and `EnvironmentalRecovery`. `queueCommand()` remains available for read-only inspection & planning; mutations are rejected via `rejected_paused`.
3. **Discrete Turn-Based:** `advanceDiscrete(durationSec)` executes the **exact same** command queue, validation, RNG stream, and resolver.

## Zero Duplication — Reused Authoritative Systems
- `TacticalEnvironment` (`evaluateCover`, `evaluateLineOfSight`)
- `ResonanceSimulation` (material processes, Borrowed Resonance)
- `EnvironmentalRecovery` (logical-time recovery progression)
- `EnvironmentalState` (ambient moisture & weather)

## Incremental Integration (`GameEngine.ts`)
- `GameEngine` instantiates `combatSim`, exposes `getCombatSimulation()`, and advances/pauses it in lockstep with the main simulation loop while keeping the existing playable combat path fully intact as fallback.
