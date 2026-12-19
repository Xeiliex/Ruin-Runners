# Project Volumetric — Material Interaction Matrix (Volume V Phase II)

Authoritative source of truth: [MaterialRegistry.ts](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/game/rendering/voxel/MaterialRegistry.ts) (`EXPERIMENTAL_MATERIAL_INTERACTIONS`).
All rules are experimental dev tuning aligned with established story bible terminology (**Borrowed Resonance**, distinct from ancient Bells and non-renewable modern field bells).

## Interaction Matrix

| Material | Process | Status | Base Cost | Environmental Modifiers | Consequence |
|---|---|---|---:|---|---|
| **Timber** (`4`) | `embrittle` | **Playable** | `1` | `moisture >= 0.60` dampens effect (`1.5×` vs. `2×`) | Intact → `brittle`; breaks in **2 hits** (dry) or **3 hits** (wet) vs. **4 hits** untreated |
| **Stone** (`1`) | `fracture` | **Playable** | `1` | Requires `structuralDamage >= 0.35` **or** `moisture >= 0.60` | Intact resists (`0` cost); vulnerable stone → `brittle` (fissured, `2×` attack damage) |
| **Iron** (`5`) | `conduct` | **Playable** | `1` | `electricalConductivity >= 0.50` | Enters `conducting` (`6.0s`); transfers **1 bounded resonance pulse** to nearest compatible target within `260 px` (tie-break: ascending `targetId`) |
| **Bronze** (`6`) | `amplify` | **Playable** | `1` | Non-recursive `1.25×` (`8.0 s`) | Amplifies one compatible resonance event; rejects recursion; expires cleanly |
| **Vegetation** (`11`) | `desiccate` | **Playable** | `1` | `-0.50` moisture (`10.0 s`) | Enters `desiccated` (`1.5×` attack damage); recovers naturally on expiry |
| **Crystal** (`13`) | `store` / `discharge` | **Playable** | `1` | Capacity `2` (`20.0 s`) | Stores strictly deposited charges; `dischargeCrystal()` conserves exact count (0 duplication) |

## Three Tactical Routes (Mossbound Tollhouse)

1. **Route A — Conventional Combat:** Attack enemies and break obstructions normally without spending Borrowed Resonance.
2. **Route B — Environmental Manipulation:** Inspect (`[F / A]`) and embrittle dry/wet Timber or damage & fracture Stone masonry to reduce durability and open tactical space.
3. **Route C — Resonance-Assisted Combat:** Activate the **Iron Conduit Relay** to send a single bounded resonance pulse (`0` extra cost) to the nearest eligible nearby target (strictly no chain reactions).

## Safety Guarantees

- Pause rejects direct transmutation and attack mutations (`rejected_paused`) while keeping read-only inspection and FIFO command queueing (`queueCommand()` → `flushQueuedCommands()` on resume) fully available.
- Duplicate `commandId` values and stale/unknown target IDs are rejected cleanly with `0` resource expenditure.
- Snapshot serialization (`version: 2`) preserves targets, queued commands, event history, `simTimeSec`, conductivity timers, and `appliedCommandIds` across chamber transitions.
