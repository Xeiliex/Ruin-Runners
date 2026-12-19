# Environmental State & Persistence Classification Matrix

Authoritative modules:
- [PersistentWorldState.ts](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/game/PersistentWorldState.ts)
- [ResonanceSimulation.ts](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/game/ResonanceSimulation.ts)
- [EnvironmentalState.ts](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/game/rendering/EnvironmentalState.ts)

| Classification | Intended Lifetime | Examples | Durable Save? |
|---|---|---|---|
| **Transient** | Single-frame / short VFX & audio | Hit sparks, slash arcs, dust bursts, bell shockwave | **No** |
| **Temporary** | Bounded logical simulation time | Iron conduction (`6.0s`), Bronze amplify (`8.0s`), Vegetation desiccate (`10.0s`), Crystal charge (`20.0s`) | **No** (excluded by `recordChange()`) |
| **Encounter** | Current run / encounter | `AlchemyEconomy` reagents/preparations, `borrowedResonance` pool, queued commands | **Encounter snapshot only** |
| **Persistent** | Survives revisits & save/reload | Destroyed timber barricade (`fractured`), fractured masonry (`structuralDamage`), collected reagents (`rewardClaimed`), discovered secret entrances | **Yes** (`recoveryPolicy: 'never'`) |
| **Recoverable** | Persists until explicit recovery policy | Optional resettable barricades (`on_death_retry` / `on_stage_restart`) | **Yes** (pruned by `applyRecoveryPolicy()`) |
