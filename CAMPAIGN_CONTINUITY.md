# Campaign Continuity Architecture (Volume VI Phase V — Final Consolidation)

Authoritative read-only query interface: [WorldFacts.ts](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/game/WorldFacts.ts)

## State Ownership Matrix

| System | Authoritative Owner | Stable Identity | Lifetime | Serialization Boundary |
|---|---|---|---|---|
| **Campaign & Progression** | `SaveData` (`save.ts`) | `slot_${1\|2\|3}` | Persistent | `persistSaveWithStatus()` (with `_backup`) |
| **Destroyed Barriers / Masonry Damage / Secret Doors / Unique Claims** | `PersistentWorldState` | `world:stage:room:target` | Persistent | `SaveData.persistentWorld` (`v1`) |
| **Vegetation Recovery / Residue / Light Debris / Seams** | `EnvironmentalRecovery` | `world:stage:room:target` | Recoverable (logical time) | `SaveData.environmentalRecovery` (`v1`) |
| **Weather / Ambient Moisture** | `EnvironmentalState` | Active stage room | Encounter / stage | Stage snapshot |
| **Resonance Processes & Targets** | `ResonanceSimulation` | `targetId` | Encounter / stage | Stage snapshot |
| **Reagents & Preparations** | `AlchemyEconomy` | `reagentId` / `prepId` | Encounter scope | Stage snapshot (never permanently depleted) |
| **Cover / Concealment / LOS** | `TacticalEnvironment` (pure queries) | Derived from authoritative state | Transient (zero stored state) | Never serialized |
| **Enemy Cover Destination / Alert State** | `GameEngine` (`EnemyEntity`) | Runtime entity | Transient | Never serialized |

## Read-Only World Facts API (`WorldFacts.ts`)
Derived strictly from `PersistentWorldState`, `EnvironmentalRecovery`, and `evaluateCover()` (zero duplicate campaign flags):
- `hasEntranceBeenDiscovered()`
- `isBarrierDestroyed()`
- `isRouteAccessible()`
- `hasUniqueRewardBeenClaimed()`
- `getStructuralCondition()`
- `hasRegionRecovered()`
- `isCoverPositionUsable()`
- `buildContinuitySummary()`

## Synthetic Storage Scaling (`verifyVolumeVIPhase5.ts`)
| Modified Entities | Encoded Size | Serialize | Restore |
|---:|---:|---:|---:|
| `0` | `44 B` | `0.003 ms` | `0.004 ms` |
| `10` | `3,528 B` | `0.024 ms` | `0.038 ms` |
| `100` | `34,983 B` | `0.091 ms` | `0.139 ms` |
| `1,000` | `350,933 B` | `0.776 ms` | `0.875 ms` |
| `5,000` | `1,760,933 B` | `2.313 ms` | `5.143 ms` |

*Practical note:* Browser `localStorage` typically caps around ~5 MB per origin, so sparse persistence comfortably handles thousands of modified world entities across a full campaign.

## Verification Status & Next Step
- **All 6 automated verification suites PASS** (`verifyVolumeVIPhase5`, `verifyVolumeVIPhase4`, `verifyVolumeVIPhase3`, `verifyVolumeVI`, `verifyVolumeV`, `verifyTollBellAndEnv`), `npm run lint` (0 errors), `npm run build` (`347 ms`).
- **Pending live runtime verification:** 10-minute in-game `BenchmarkRecorder` JSON export (Chrome remote debugging is unavailable in this environment; browser FPS/heap metrics are never fabricated).
- **Volume VII readiness:** Shared simulation boundaries, deterministic logical-time progression, stable composite identities, and pure tactical queries are intact and ready pending live playtest sign-off.
