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
- **Foundry Damage Variant Registry ([DamageArtwork.ts](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/game/rendering/DamageArtwork.ts)):** Registers all **7 planned Foundry asset families / 20 variants** with deterministic `selectDamageVariantId()` and graceful procedural fallback (`SharedDamageArtworkPool`).
- **Localized Fracture & Settled Debris:** Anchors crack/splinter/fissure seams directly at quantized `(localImpactX, localImpactY, localImpactDir)` and places bounded deterministic debris (`1–6` fragments by severity, jagged broken support post on destroyed timber), rebuilt strictly when a prop's damage signature changes and cleanly disposed on `renderer.dispose()`.
- **Real save-slot identity:** Uses `slot_${getActiveSlot()}` instead of a fixed placeholder.
