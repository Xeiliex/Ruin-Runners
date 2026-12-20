# Combat Authority & Tactical Execution (Volume VII Phase II-B)

Authoritative modules: [CombatSimulation.ts](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/game/combat/CombatSimulation.ts), [GameEngine.ts](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/game/GameEngine.ts)

## Authority Ownership Matrix

| State / Concern | Authoritative Owner | Presentation Consumer |
|---|---|---|
| Shared-encounter commands, sequential queue, windup, recovery, cooldowns, RNG | `CombatSimulation` | `BrasswrightTacticalPause` & `GameEngine` |
| Live world transforms, defeated enemy rewards, VFX/SFX playback | `GameEngine` (applying `consumeUnpresentedEvents()` once) | `Hd2dSceneRenderer` |
| Environmental moisture & weather | `EnvironmentalState` (`ownsEnvClock: false` in `CombatSimulation`) | `Hd2dSceneRenderer` |
| Recovery decay (vegetation, soot, debris, seams) | `EnvironmentalRecovery` | `DamageArtwork` |
| Structural persistence & secrets | `PersistentWorldState` | `SaveData` & `WorldFacts` |

## Key Phase II-B Corrections
1. **True Per-Actor Sequential Queue:** Commands submitted at the same paused logical instant preserve FIFO order via `queueSeqByCmdId`. An ordinary queued action waits until active `windup`, `recovery`, `cooldownSec`, and pending movement finish.
2. **Reservation vs. Committed Expenditure:** `getReservedMpForActor(actorId, excludeCommandId)` prevents overcommitment across queued orders without double-charging the command currently committing. Invalid/defeated targets release reservations automatically and advance cleanly.
3. **State-Preserving Actor Sync:** `GameEngine.syncActorsIntoCombatSim()` updates transforms/HP/MP while preserving live `cooldownSec`, `actionPhase`, `activeCommandId`, and timers, and prunes stale defeated enemies/removed structures.
4. **Live Event Application:** `applyCombatSimEvents()` applies resolved `damage_inflicted`, `cover_destroyed`, `projectile_intercepted`, and MP expenditure directly to the live playable encounter exactly once via `consumeUnpresentedEvents()`.
5. **Deep Event-Trace Determinism:** Full JSON event trace (`seq`, `tick`, `logicalTimeSec`, `kind`, `sourceActorId`, `targetId`, `amount`, `detail`) matches byte-for-byte across `30 FPS`, `60 FPS`, `120 FPS`, and discrete turn steps.
