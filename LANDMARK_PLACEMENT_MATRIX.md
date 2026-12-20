# Campaign Landmark Placement Matrix (Project Foundry — Art Pass III)

Authoritative loader: [FoundryLandmarkLoader.ts](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/game/rendering/FoundryLandmarkLoader.ts)  
**All landmarks are static presentation assets — zero collision boxes are derived from GLB bounds.**

| Stage ID | Asset GLB | `worldXFraction` | `worldZ` (m) | Scale | `rotationY` | SHA-256 |
|---|---|---:|---:|---:|---:|---|
| `mossbound-tollhouse` | `mossbound_toll_gatehouse.glb` | `0.22` | `-6.5` | `1.00` | `0` | `424c683cbcd1811876f9a36c6e7e82cd555d88ad207b9e6d559817c3da7bb728` |
| `oakhaven-cellars` | `oakhaven_countinghouse_vault.glb` | `0.62` | `-6.2` | `1.00` | `0` | `73d3c8d6ce1e4701b22d5dafd3f8db503d96ce4dae76d27448ad2c5e0a3e732a` |
| `scar-outer-rim` | `scar_vitrified_fracture.glb` | `0.52` | `-8.0` | `1.15` | `0` | `049da3d8f1cfa8d17b826227716f9cfe247e8ea54fd580c9983e54f4e1f2dd9a` |
| `bellmarch-archives` | `bellmarch_archive_resonator.glb` | `0.55` | `-6.4` | `1.00` | `0` | `4e3e8823b6957528b8a2a6ebbc205329eff9f656637592ec796a2d616fd908fb` |
| `iron-choir-bastion` | `iron_choir_siege_arbalest.glb` | `0.48` | `-6.8` | `1.00` | `-0.35` | `4d2ff18e3002eeed2e1025df00d3204ef400983c197b4f7640c619db6048704d` |
| `alderbrook-ridge` | `alderbrook_cave_entrance.glb` | `0.91` | `-5.4` | `1.08` | `-π/2` | `f50c2a0c7f9eb84ec604d3db96789abe5b0b14d0ec15f515e55e34dcad2ab012` |

- **Lazy Stage-Only Loading:** Only the active stage's landmark is fetched on entry (`getCacheSize() === 0` initially).
- **Alderbrook Threshold Safety:** Positioned cleanly behind the finale transition trigger (`x = 0.91`, `z = -5.4`); interior remains concealed with zero Stillbell reveal.
- **Toggle:** `Hd2dSceneRenderer.setShowLandmarks(visible)` supports clean comparative inspection.
