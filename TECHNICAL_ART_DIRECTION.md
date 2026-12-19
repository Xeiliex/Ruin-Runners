# Technical Art Direction — Volumetric HD-2D Dark Fantasy

## 1. Visual Identity
*Tactics Bell: Ruin-Runners of Aressia* targets **Volumetric HD-2D Dark Fantasy**: the atmospheric warmth, directional shadows, and miniature diorama depth of HD-2D fused with fine, tactile MagicaVoxel-scale ruined stone masonry, damp moss, aged timber, and oxidized metalwork.

- **Not Toy Blocks:** Voxels are fine architectural units (`0.08–0.10m`), never chunky 1-meter cubes. Every wall, arch, and prop carries stepped plinths, beveled cornices, recessed alcoves, fractured masonry edges, and layered creeping moss.
- **Grounded Dark-Fantasy Palette:** Weathered warm limestone (`#574f45`–`#9c907b`), rain-darkened damp plinth slate (`#323330`–`#565a53`), deep forest & lichen moss (`#264222`–`#689143`), aged dark oak (`#2e1e13`–`#69482e`), forged dark iron (`#2c2f36`), tarnished bell bronze (`#8f6626`–`#c49238`), and oxidized verdigris patina (`#3d7363`).

## 2. Calibrated PBR Material Buckets
To deliver genuine surface contrast without draw-call bloat, all voxel surfaces route into 4 shared `MeshStandardMaterial` buckets in `src/game/rendering/voxel/VoxelPalette.ts`:

| Bucket | Materials Mapped | Roughness | Metalness | Visual Role |
| :--- | :--- | :---: | :---: | :--- |
| `matte` | Weathered Stone, Moss, Timber, Verdigris, Snow | `0.89` | `0.04` | Dry carved stone, velvet moss, aged planks — stays below bloom threshold. |
| `damp` | Rain-Darkened Plinth Stone, Wet Mortar | `0.40` | `0.12` | Catches subtle wet grazing highlights at wall bases and recessed flagstone corners. |
| `metal` | Forged Iron, Cast Bell Bronze | `0.36` | `0.82` | Crisp specular gleam on iron tie-bolts, cart rims, and exposed bronze bell lips. |
| `emissive` | Residual Hearth Ember | `0.45` | `0.00` | Warm amber pinpoint accent inside recessed wall lantern alcoves (`emissiveIntensity: 1.35`). |

## 3. Lighting, Shadows & Baked Ambient Occlusion (Grounded in `voxels.svg`)
- **3-Plane Sculptural Directional Contrast:** Following the `voxels.svg` reference, `VoxelMesher.ts` balances face shading across sunlit top (`+Y: 1.09`), front (`+Z: 0.99`), shaded sides (`+X: 0.91`, `-X: 0.84`), rear (`-Z: 0.81`), and underside (`-Y: 0.68`). Combined with a stronger warm key `DirectionalLight`, cooler `HemisphereLight` shadow fill, sharper architectural rim light, and tighter shadow bias (`-0.00035`, `normalBias: 0.018`), every masonry step and scattered debris shard reads crisply.
- **Baked Voxel AO:** `VoxelMesher.ts` bakes 4-neighbor vertex ambient occlusion (`AO_CURVE = [1.0, 0.82, 0.65, 0.46]`) directly into linear vertex colors, deepening mortar joints, plinth crevices, and collapsed masonry cavities without expensive screen-space SSAO.
- **Controlled Bloom:** Existing `UnrealBloomPass` threshold (`1.35`) ensures stone, moss, and timber never wash out while embers, torches, and combat resonance rings glow cleanly.

## 3b. Diegetic Background Entrances, Exits & Curved Stage Composition
- **Blended Secret Entrances (`tollhouse_secret_entrance` + `tollhouse_secret_slab`):** Secret passages sit flush inside the ruined stone background wall behind overhanging moss and cracked ashlar seams—no loud floating neon crystals. A faint warm interior draft hints at the hidden room; unlocking smoothly retracts the concealed masonry slab downward into the shadowed vaulted arch.
- **Blended Stage Exits (`tollhouse_exit_gatehouse`):** Stage exits are monumental buttressed stone gatehouse archways with raised rusted iron portcullis teeth, moss, and twin recessed ember sconces that merge directly into the surrounding cliffs and ruin walls.
- **Bending & Wrapping Stage Geometry (`StagePathCurve`):** Mossbound Tollhouse curves gracefully through a C2-continuous S-bend (`0° -> +32° -> -26° -> +22°`), pivoting the 3D diorama camera, curved cobblestone road, mountain backdrop, volumetric walls, and shadows smoothly around architectural corners while keeping pixel-art character silhouettes camera-aligned and screen controls intuitive.

## 4. Combat & Character Readability Rules
1. **Pixel-Art Hero Priority:** Characters (`Alina`, `Sareth`, `Garren`, `Vespera`) remain crisp, hand-crafted pixel-art billboards with clean ground shadows, base rings, and depth rails.
2. **Clear Combat Lanes:** Tall volumetric masonry stays behind `z = -2.95` and low foreground moss stays below knee height along `z = +3.68`, preventing occlusion of enemies, hit telegraphs (`DODGE!` / `COUNTER`), or loot drops.
3. **Value Separation:** Background masonry sits in grounded mid-dark values so bright golden/crimson combat telegraphs, slash arcs, and hero silhouettes pop immediately in motion.

## 5. Bell Lore Visual Discipline
Per narrative canon:
- **True Bells** are ancient, mythic, and distinct; **the Stillbell is never shown or foreshadowed prematurely in Mossbound Tollhouse.**
- The Mossbound Tollhouse bronze artifact (`tollhouse_bronze_artifact`) depicts a **cracked, tilted, verdigris-streaked pre-Collapse counterfeit toll-chime casing** bolted onto a mossy stone plinth and iron yoke—grounded, rusted, and mundane rather than glowing or magical.
