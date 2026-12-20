# Production Asset Inventory

| Category | Asset | Status | Notes |
|---|---|---|---|
| **Hero** | `AlinaCombatV2.glb` (`public/assets/foundry/characters/`) | **Production-ready** | Flat-shaded PBR tuned, grounded, x-ray occlusion gated |
| **Enemy** | `scavenger_brigand.glb` (Foundry) | **Production-ready** | Coexists cleanly with sprite/procedural fallbacks |
| **Environment** | `waystone_arch.glb`, `cypress_pine.glb` | **Production-ready** | Shared material registry & voxel terrain |
| **Voxel World** | 49 greedy-meshed voxel kits (`62k` voxels in Tollhouse) | **Production-ready** | `94.2%` triangle reduction |
| **Damage Kits** | 7 families / 20 variants (`DamageArtwork.ts`) | **Procedural fallback** | Awaiting optional local Project Foundry `.glb` exports |
| **Biomes `#7–#11`** | Theme reuse (`watchtower`, `abbey`, `kiln`, `granary`) | **Needs polish** | Unique lighting/landmark props would increase biome variety |
| **UI** | Brasswright HUD, Alchemy Drawer, Tactical Pause, Turn Timeline | **Requires rollout** | Remaining Town/Inventory/Title screens still P1 polish |
