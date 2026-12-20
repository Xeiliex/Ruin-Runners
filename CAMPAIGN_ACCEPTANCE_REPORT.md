# Campaign & Party Acceptance Report (Volume VII Phase IV-C)

## Production Direction
*Ruin Runners of Aressia* remains a standalone **Alina-centered action-RPG prequel** to *Tactics Bell*, while housing shared deterministic simulation systems (`CombatSimulation`, `TacticalEnvironment`, `EnvironmentalRecovery`, `PersistentWorldState`) for future tactical play.

## Party Eligibility vs. Deployment (`data.ts` + `GameEngine.ts`)
Three independent concepts are now strictly separated:
1. **Narrative meetings** — authored lore & story progression in `SaveData`.
2. **Playable hero eligibility** — `playableHeroes(save)` (`alina` at start; `sareth` after `sunken-granary`; `garren` after `drowned-abbey`; `vespera` after `oakhaven-cellars` or `completedFinale`).
3. **Active battlefield deployment** — `GameEngine.syncActorsIntoCombatSim()` deploys **only** `this.devPartyOverride ?? playableHeroes(this.save)` and prunes non-eligible player actors. Opening Tactical Pause (`T`) or toggling Turn-Based (`G`) **never** injects an unearned companion.

## Acceptance Matrix (`verifyVolumeVIIPhase4C.ts`)

| Scenario | Expected Result | Verified |
|---|---|---|
| Fresh campaign | `Alina` alone (`['alina']`) | PASS |
| Partial progression (`sunken-granary`) | `['alina', 'sareth']` (no Garren) | PASS |
| Partial progression (`drowned-abbey`) | `['alina', 'sareth', 'garren']` (no Vespera) | PASS |
| Completed campaign | All 4 canonical heroes preserved | PASS |
| Legacy boolean save | Existing progression retained (`false → alina`, `true → all 4`) | PASS |
| Isolated dev encounter | `Alina` + `Garren` independently controllable; `0` `SaveData` contamination | PASS |
| Campaign ruin count | All authored stages preserved (`STAGES.length >= 6`) | PASS |

## Outstanding Manual Playtesting Items
- Interactive browser screenshots for solo campaign vs. two-hero dev encounter (Chrome remote debugging unavailable in this environment).
- Final manual playthrough check of all 6 ruins, Wayside Salvage Camp, Alderbrook cave finale, and controller prompts.
