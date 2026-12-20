# Combat Simulation & Determinism Contract (Volume VII Phase I)

- **Seeded RNG (`CombatRandom`):** Isolated Mulberry32 stream strictly for authoritative gameplay rolls (crits, damage variance). Never polluted by VFX particles, camera shake, or audio variation.
- **Action Lifecycle:** `idle → windup (0.25s) → resolution → recovery (0.20s) → completed` (or `interrupted` on defeat / `action_cancelled` before resolution).
- **Ordered Events (`CombatEvent`):** Monotonic `seq`, `tick`, `logicalTimeSec`, `sourceActorId`, `targetId`, `amount`, `detail`.
- **Snapshots (`CombatSnapshot` v1):** Deterministic sorted actor/structure serialization including `rngState`, `nextEventSeq`, `pendingCommands`, and `processedCommandIds`.

Verified in [verifyVolumeVIIPhase1.ts](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/game/verifyVolumeVIIPhase1.ts): exact identical HP, breach state, RNG state, and event count across **30 FPS, 60 FPS, 120 FPS, and discrete turn steps**.
