# Initiative & Action Costs (Volume VII Phase III)

Initial configurable timing parameters inside [CombatSimulation.ts](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/game/combat/CombatSimulation.ts):

| Parameter | Default | Role |
|---|---:|---|
| `COMBAT_FIXED_DT` | `1/60 s` | Shared logical simulation tick |
| `WINDUP_SEC` | `0.25 s` | Commitment → resolution delay |
| `RECOVERY_SEC` | `0.20 s` | Post-resolution recovery before next queued action |
| `ATTACK_COOLDOWN_SEC` | `0.55 s` | Readiness delay after standard attack / structure strike |
| `endTurn()` wait delay | `0.55 s` | Readiness push when explicitly passing/waiting |
| `use_ability` MP cost | `10 MP` | Reserved on queue, committed strictly once on execution |

Tie-breaking for simultaneous readiness is deterministic: **earliest `nextReadySec`**, then **lexicographically ascending `actorId`**.
