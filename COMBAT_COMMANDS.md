# Combat Command Specification (Volume VII Phase I)

Supported `CombatCommandKind` values in [CombatSimulation.ts](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/game/combat/CombatSimulation.ts):
`move`, `stop`, `face`, `attack`, `use_ability`, `use_preparation`, `interact_target`, `attack_structure`, `cancel`, `wait`.

## Deterministic Queue Ordering
Pending commands sort strictly by:
1. `issuedAtSec` (ascending)
2. `priority` (descending)
3. `actorId` (lexicographically ascending)
4. `commandId` (lexicographically ascending)

## Rejection Statuses
- `rejected_invalid` — unknown actor, missing coordinates, invalid target
- `rejected_duplicate` — duplicate `commandId` (already queued or processed)
- `rejected_paused` — direct mutation submitted via `submitCommand()` while paused
- `rejected_resource` — active cooldown or insufficient MP
- `rejected_defeated` — source actor already defeated
