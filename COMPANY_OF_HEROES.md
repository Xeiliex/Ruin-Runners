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

## Phase IV-B Playable Party Integration
- **`GameEngine.syncActorsIntoCombatSim()`:** Registers the active canonical hero (`p.hero`) plus companion (`garren` or `alina`) simultaneously as independent actors with separate HP, MP, positions, cooldowns, and `companionStance`, preserving live timers across repeated pauses.
- **`GameEngine.applyCombatSimEvents()`:** Syncs MP expenditure and incoming enemy damage dynamically for **any** hero in `HERO_ORDER` (no hardcoded `'alina'` assumption).
- **`App.tsx` Party Switcher & Auto-Select:** Passes `party`, `selectedActorId`, and `onSelectActor` into `<BrasswrightTacticalPause />`; `handleEndPlayerTurn()` automatically selects whichever player hero receives the next turn.
- **Headless Simulation Benchmark (NOT rendered FPS):** `verifyVolumeVIIPhase4.ts` benchmarks `2v4`, `2v8`, and `2v16` across 120 ticks alongside all 10 automated regression suites. Interactive browser screenshots/FPS capture remain pending Chrome remote debugging access.
