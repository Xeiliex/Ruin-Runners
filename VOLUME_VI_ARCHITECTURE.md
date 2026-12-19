# Project Volumetric — Volume VI: Echoes (Phase I — The World Remembers)

## Architecture Summary

[PersistentWorldState.ts](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/game/PersistentWorldState.ts) provides a **sparse, simulation-owned, deterministic** persistence layer recording meaningful deltas relative to authored stage geometry.

### Key Design Decisions
- **Stable Composite Keys:** `${worldId}:${stageId}:${roomId}:${targetId}` — never depends on transient renderer instance IDs, array indices, or dynamic runtime IDs.
- **5-Tier Lifetime Classification:** `transient`, `temporary`, `encounter`, `persistent`, `recoverable` (see [ENVIRONMENTAL_STATE_MATRIX.md](file:///Users/wintercoker/Desktop/Ruin-Runners-main/ENVIRONMENTAL_STATE_MATRIX.md)). Only `persistent` and `recoverable` entries enter durable storage.
- **Bounded Sparse Storage:** Untouched rooms store zero records. Repeated updates to the same target overwrite in place (`50 edits → 1 record`). Records restored to authored state with no claimed reward or discovery are pruned automatically.
- **Save Compatibility:** Optional `persistentWorld?: SerializedPersistentWorld` (`version: 1`) on `SaveData`. Legacy saves missing the field migrate cleanly to an empty map; invalid/obsolete entries are skipped without corrupting player progression; separate save slots remain strictly isolated.
- **Logical Time Only:** No wall-clock / offline progression. Equivalent timed commands produce identical deterministic sorted JSON output.

## Verification
- `npx tsx src/game/verifyVolumeVI.ts`: **ALL PASS** (20 categories)
- `npx tsx src/game/verifyVolumeV.ts`: **16/16 PASS**
- `npx tsx src/game/verifyTollBellAndEnv.ts`: **11/11 PASS**
- `npm run lint` (`tsc --noEmit`): **0 errors**
- `npm run build`: **PASS**
