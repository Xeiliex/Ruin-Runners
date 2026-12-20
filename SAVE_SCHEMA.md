# Save Schema & Integrity Guarantees (Volume VI Phase V)

Authoritative modules: [save.ts](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/game/save.ts), [PersistentWorldState.ts](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/game/PersistentWorldState.ts), [EnvironmentalRecovery.ts](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/game/EnvironmentalRecovery.ts)

## Supported Schema Versions
- **Campaign Save:** `tactics_bell_prologue_save_v3` (slots `1`, `2`, `3`)
- **`SaveData.persistentWorld`:** `version: 1` (slot-scoped via `slot_${slot}`; legacy `'default'` placeholder safely migrated into the active slot while genuine cross-slot mismatches like `slot_2 → slot_1` are rejected)
- **`SaveData.environmentalRecovery`:** `version: 1` (analytical logical-time records; fully recovered records pruned automatically)

## Integrity & Recovery Safeguards (`save.ts`)
- **`persistSaveWithStatus(data, slot)`** returns `{ ok: boolean; error?: string }` so quota/storage failures are never silently masked as success.
- **Reversible Backup Key:** Before overwriting a slot, the previous **valid JSON** payload is copied to `${slotStorageKey(slot)}_backup` (corrupted previous payloads never overwrite a good backup).
- **Invalid JSON Recovery:** `loadSave(slot)` falls back to the backup slot automatically if primary JSON fails to parse.
- **Unsupported Schema Protection:** Unknown newer schema versions return `rejected_version` and preserve existing valid in-memory state.
- **Duplicate Record Collapse:** Repeated edits to the same composite `world:stage:room:target` key overwrite deterministically to a single sparse record.

## Sync Boundaries
- Structural damage & secret discovery mutations (`GameEngine.ts`)
- Secret chamber entry/exit (`enterSecretRoom`)
- Vegetation desiccation registration (`GameEngine.ts`)
- Stage completion (`finishStage`)
- Manual save / export / import (`save.ts`)
