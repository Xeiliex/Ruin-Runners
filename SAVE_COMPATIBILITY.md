# Save Compatibility & Migration (Volume VI Phase I-B)

Authoritative modules:
- [types.ts](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/game/types.ts) (`SaveData.persistentWorld?: SerializedPersistentWorld`)
- [save.ts](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/game/save.ts) (`normalizeSave()`)
- [PersistentWorldState.ts](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/game/PersistentWorldState.ts) (`restore()`)

| Scenario | Behavior |
|---|---|
| Legacy save without `persistentWorld` | Safely migrates to empty state (`undefined`); zero player data modified |
| Unknown schema `version !== 1` | Rejected (`rejected_version`); active valid state preserved |
| Cross-slot payload mismatch | Rejected (`rejected_slot_mismatch`) unless `allowSlotImport: true` is explicitly passed |
| Malformed envelope / missing `records` array | Rejected (`rejected_envelope`); active valid state preserved |
| Malformed record (`NaN`, negative timestamp, invalid class/policy) | Individual record skipped safely; valid records retained |
| Separate save slots | Isolated by `slotId` and `localStorage` slot key |
| Repeated load operations | Idempotent (deterministic sorted map replacement) |
