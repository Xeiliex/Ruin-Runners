# Asset Pipeline — Project Volumetric

## 1. Supported Formats & Source of Truth
Project Volumetric supports a clean dual pipeline so engineers and artists can iterate rapidly without blockers:

1. **Native MagicaVoxel `.vox` Pipeline (`src/game/rendering/voxel/VoxelAssetLoader.ts`):**
   - `parseMagicaVoxel(buffer, opts)` decodes standard RIFF `.vox` chunks (`VOX `, `MAIN`, `SIZE`, `XYZI`, `RGBA`) and maps MagicaVoxel Z-up coordinates `(mvX, mvY, mvZ)` into Three.js Y-up `(x = mvX, y = mvZ, z = mvY)`.
   - `serializeMagicaVoxel(asset)` exports any procedural `VoxelAsset` into a valid `.vox` binary file so artists can open it directly in MagicaVoxel, hand-sculpt additional detail, and drop the `.vox` file back into the runtime loader.
2. **Procedural High-Density Asset Library (`src/game/rendering/voxel/VoxelAssets.ts`):**
   - Deterministic, seed-stable procedural builders generating the 8 Mossbound Tollhouse benchmark assets (`tollhouse_stone_wall`, `tollhouse_collapsed_arch`, `tollhouse_broken_pillar`, `tollhouse_flagstone_slab`, `tollhouse_rubble_pile`, `tollhouse_abandoned_cart`, `tollhouse_bronze_artifact`, `tollhouse_moss_cluster`).

## 2. Asset Metadata Schema
Every `VoxelAsset` carries explicit metadata (`VoxelAssetMetadata` in `VoxelTypes.ts`):

```ts
export interface VoxelAssetMetadata {
  id: string;                       // Stable cache key (e.g. 'tollhouse_collapsed_arch')
  name: string;                     // Human-readable title
  voxelSize: number;                // World-space voxel cube size in meters (0.08–0.10)
  pivot: [number, number, number];  // Local anchor in voxel coords ([sx/2, 0, sz/2] = bottom-center)
  destructible: boolean;            // Marks candidates for Phase D localized destruction
  provenance: 'procedural' | 'magicavoxel' | 'external';
  license: string;                  // Explicit license/provenance tracking
}
```

## 3. Scale & Coordinate Conventions
- **World Scale:** `WORLD_SCALE = 1 / 52` (52 simulation pixels = `1.0` Three.js world unit / meter).
- **Architectural Voxel Scale:**
  - Large masonry (walls, archways, flagstones): `0.095–0.10m` per voxel.
  - Medium structures (pillars, rubble, carts, moss): `0.085–0.09m` per voxel.
  - Hero props & metalwork (cracked bronze toll artifact): `0.08m` per voxel.
- **Pivots:** Standing assets use bottom-center pivots `[sx * 0.5, 0, sz * 0.5]` so placement at `y = 0` seats cleanly on the courtyard floor. Floor slabs use `[sx * 0.5, 2.2, sz * 0.5]` so relief pavers sit proud of the surface without z-fighting.

## 4. Recommended External Authoring Workflow (MagicaVoxel / Blender)
1. **Export seed or sculpt fresh:** Open a `.vox` export (or new file) in MagicaVoxel using the 24-color `TOLLHOUSE_PALETTE` material bands (indices 1–6 stone, 7–9 damp stone, 10–13 moss, 14–17 timber/linen, 18–21 iron/bronze, 22 verdigris, 23 ember, 24 snow).
2. **Keep volumes compact:** Target `<= 64×64×64` per modular architectural piece so CPU greedy meshing stays under ~20 ms on cold load and `Uint8Array` memory stays tiny (< 256 KB per asset).
3. **Optional Blender / glTF Hero Props:** For non-voxel organic hero landmarks or foliage meshes, import low-poly `.glb` meshes through Three.js `GLTFLoader` under the same directional lighting and `MeshStandardMaterial` roughness discipline.

## 5. Provenance & Licensing
- All 8 current Mossbound Tollhouse voxel assets are **Project Original** procedural assets authored in `src/game/rendering/voxel/VoxelAssets.ts` with zero third-party license risk.
- Any future external `.vox` or `.glb` assets added to `public/assets/voxel/` must record author, source URL, and license (`CC0`, `CC-BY`, or custom) in `VoxelAssetMetadata.license` and a companion `ASSET_CREDITS.md` manifest.


## Repository Asset Audit (Stabilization Pass)
- **Active Runtime Foundry Exports (`public/assets/foundry/`, `1.1 MB` total):**
  - `characters/alina_hero.glb` + `.meta.json` (`417.8 KB`, 30 bones, 3 clips, 7 sockets)
  - `creatures/scavenger_brigand.glb` + `.meta.json` (`393.5 KB`, 19 bones, 5 clips, 2 sockets)
  - `architecture/tollhouse_waystone_arch.glb` + `.meta.json` (`165.0 KB`, 5 semantic meshes, 1 socket)
  - `vegetation/mossbound_cypress_pine.glb` + `.meta.json` (`70.6 KB`, 2 semantic meshes)
  - `foundry_manifest.json`
- **Retained Development / Fallback Files (`src/assets/chars/Alina-ulre7q7m/`, `3.4 MB` total — NOT deleted):**
  - `AlinaRig.glb` is referenced as `fallbackUrl` in `FoundryAssetRegistry.ts`.
  - `Alina.blend`, `Alina.glb`, `AlinaCombat.glb`, `AlinaCombatV2.glb`, `Front.png`, `Back.png`, and `report.json` are intermediate development artifacts retained for reversibility.
