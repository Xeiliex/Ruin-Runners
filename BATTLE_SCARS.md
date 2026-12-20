# Volume VI Phase II — Battle Scars

Authoritative modules:
- [PersistentWorldState.ts](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/game/PersistentWorldState.ts) (`computeDamageSeverity()`, `deriveScarSeed()`, compact scar metadata on `PersistentEntityRecord`)
- [GameEngine.ts](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/game/GameEngine.ts) (persists partial + complete structural damage strictly for eligible structural materials: `Timber=4`, `Stone=1`)
- [Hd2dSceneRenderer.ts](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/game/Hd2dSceneRenderer.ts) (shared-material progressive damage presentation — zero extra draw calls per impact!)

## Design Guarantees
- **Deterministic visual history:** `deriveScarSeed(targetId)` ensures restored damage tilt/appearance matches identically across revisits and restarts.
- **No permanent glowing effects:** `resonanceSeam` renders as a subtle matte desaturated seam, never leaving expired magical glows active.
- **Bounded sparse storage:** Scars overwrite in place on the entity record (zero unbounded array growth on repeated hits).
- **Encounter-scoped reagents:** Experimental alchemy reagents stay encounter-scoped (`alchemyEconomy.claimedPickupIds`), while structural damage and secret discoveries persist durably.
- **Real save-slot identity:** Uses `slot_${getActiveSlot()}` instead of a fixed placeholder.
