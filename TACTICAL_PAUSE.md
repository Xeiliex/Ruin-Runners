# Tactical Pause (Volume VII Phase II)

UI component: [BrasswrightTacticalPause.tsx](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/components/brasswright/BrasswrightTacticalPause.tsx)  
Simulation engine: [CombatSimulation.ts](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/game/combat/CombatSimulation.ts)

## Separation from System Pause
- **System Pause (`Esc`):** Settings, controls, save operations, retreat to camp.
- **Tactical Pause (`T`):** Battlefield inspection, target cycling, **3-order action queue** for Alina, resource reservation (`getReservedMpForActor`), remove/clear orders, and instant resume with zero wall-clock catch-up burst.

## Key Safety Guarantees
- **Resource Overcommit Protection:** Queued `use_ability` orders reserve `10 MP` each so subsequent orders cannot overcommit limited MP.
- **Snapshot & Presentation Separation:** `CombatSnapshot` stores `encounterId`, `accumulatorSec`, and `lastPresentedSeq`; `consumeUnpresentedEvents()` ensures restored snapshots never replay already-presented SFX/VFX/damage numbers.
- **Single Environmental Clock:** When hosted in `GameEngine`, `CombatSimulation` runs with `ownsEnvClock: false` so `EnvironmentalRecovery` and `ResonanceSimulation` are never double-advanced.
- **Save Failure Transparency:** `App.tsx` uses `persistSaveWithStatus()` and keeps `savedRecord` at the last confirmed save while displaying a Retry banner on write failure.
