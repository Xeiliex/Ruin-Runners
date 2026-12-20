# World Persistence Specification (Volume VI Phase I-B)

Connected production integration points in [GameEngine.ts](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/game/GameEngine.ts):
1. **Stage start:** Restores `save.persistentWorld` with `expectedSlotId: 'default'` and applies deltas to `this.props` and `this.resonanceSim` via `applyPersistentRecordsToWorld()`.
2. **Timber barricade / masonry destruction:** Records `fractured` state, `hp: 0`, `collisionBlocked: false`, `rewardClaimed: true`, and mirrors serialized state to `this.save.persistentWorld`.
3. **Reagent pickups:** Records `collected` state with `rewardClaimed: true` so revisits never re-award pickups.
4. **Secret entrances:** Records `unlocked`, `opened`, `discovered`, `rewardClaimed: true` preserving Toll-Bell progression guarantees.

> **Scope note:** Synthetic scaling benchmarks (0, 10, 100, 1,000 entities) are measured via `npx tsx src/game/verifyVolumeVI.ts` and kept separate from live browser gameplay FPS.
