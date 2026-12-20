# Company of Heroes Foundation (Volume VII Phase IV)

Shared simulation: [CombatSimulation.ts](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/game/combat/CombatSimulation.ts)  
UI overlay: [BrasswrightTacticalPause.tsx](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/components/brasswright/BrasswrightTacticalPause.tsx)

## Generalized Party Architecture
- Supports multiple independent player-team actors (e.g., canonical **Alina** + **Garren**, zero new canon invented).
- Each member owns independent `actorId`, `hp/maxHp`, `mp/maxMp`, `x/z/facing`, `cooldownSec`, `actionPhase`, **3-order queue**, `getReservedMpForActor()`, and `companionStance`.
- `getPlayerParty()` returns the sorted party roster deterministically.

## Companion Stances (`executeCompanionAction()`)
All stances route strictly through the **same** `submitCommand()` / `validateCommand()` / `evaluateLineOfSight()` pipeline:
- **`hold` / `defend`:** Waits in position cleanly.
- **`follow`:** Moves toward the party leader when beyond `72px`.
- **`assist`:** Attacks the preferred target (or nearest alive enemy), striking blocking solid cover if LOS is obstructed.

## Turn Ownership & Safety
- Out-of-turn commands from any party member or enemy are rejected (`rejected_not_your_turn`).
- Authoritative enemy damage events sync directly to live `this.heroHp[heroId]` in `GameEngine.applyCombatSimEvents()` and check defeat cleanly (generalized across `HERO_ORDER`).
- Existing single-character saves remain 100% compatible.
