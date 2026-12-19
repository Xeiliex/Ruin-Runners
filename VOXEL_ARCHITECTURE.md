# Voxel Architecture — Project Volumetric

## 1. Architectural Strategy: Hybrid Three.js Renderer
Project Volumetric introduces a dedicated, reversible voxel rendering subsystem inside the existing Three.js + React + TypeScript HD-2D engine (`Hd2dSceneRenderer.ts`) without rewriting gameplay, physics, collision, save persistence, audio, or UI.

- **Retained Engine Core:** Three.js WebGL2 renderer, `EffectComposer` (selective `UnrealBloomPass` + `TiltShiftColorGradeShader`), custom GLSL atmospheric/fluid/resonance shaders, 2.5D courtyard collision (`GameEngine.ts`), and 39-frame hand-crafted pixel-art characters (`PixelArtSprites.ts`).
- **Isolated Voxel Subsystem:** Located under `src/game/rendering/voxel/` with quality/feature-flag controls in `src/game/rendering/RenderQuality.ts`.

## 2. Module Layout

| Module | Responsibility |
| :--- | :--- |
| `src/game/rendering/voxel/VoxelTypes.ts` | Compact flat typed-array volume representation (`Uint8Array` `paletteIndices` + `materials`), `VoxelMaterialId`, `VoxelAssetMetadata`, `VoxelMeshStats`, and `VoxelVolumeBuilder`. |
| `src/game/rendering/voxel/VoxelPalette.ts` | Grounded dark-fantasy palette (`TOLLHOUSE_PALETTE`) and 4 shared PBR material buckets (`matte`, `damp`, `metal`, `emissive`). |
| `src/game/rendering/voxel/VoxelMesher.ts` | Hidden-face removal, 4-neighbor smooth baked vertex AO (with AO-aware quad diagonal flip), AO-safe 2D greedy meshing, sRGB-to-Linear vertex colors, and revision-keyed `BufferGeometry` cache. |
| `src/game/rendering/voxel/VoxelAssetLoader.ts` | Standard MagicaVoxel `.vox` RIFF binary parser (`parseMagicaVoxel`) and serializer (`serializeMagicaVoxel`) with Z-up ↔ Y-up coordinate mapping. |
| `src/game/rendering/voxel/MaterialRegistry.ts` | Pass III centralized shared material registry (`15` materials covering Stone, Timber, Iron, Bronze, Soil, Vegetation, Glass, Crystal, Cloth) with physical, PBR, weathering, impact, resonance & configurable alchemical properties. |
| `src/game/rendering/EnvironmentalState.ts` | Pass III authoritative, pause-safe, sparse (`2m × 2m`) world-owned environmental state (`structuralDamage`, `temperature`, `moisture`, `snow`, `scorch`, `residue`) consumed by Three.js without owning gameplay consequences. |
| `src/game/rendering/character/ModularCharacter.ts` | Volume IV reusable modular character appearance interface (`16` named attachment sockets, equipment sync from `SaveData`, scalar `CharacterSurfaceState`, distinct hero movement profiles & independent render stats). |
| `src/game/rendering/character/CharacterAnimator.ts` | Volume IV 2-segment kinetic skeletal animator (damped joint blending, upper/lower-body separation, smooth facing turns, combat keyframe choreography, bounded secondary braid/cloak inertia & footstep/landing events). |
| `src/game/rendering/voxel/AlinaVoxelCharacter.ts` | Volume IV Master Alina rig supporting Mode C (Articulated Voxel) and Mode D (Hybrid Volumetric: selective smooth beveled blade & sculpted travel cloak) without rebuilding body geometry on gear swaps. |
| `src/game/rendering/AlinaHighDetailSprite.ts` | Volume IV Approach B (`128×116` reference-matched Hi-Detail Alina sprite) for reproducible `A / B / C / D` lab comparison (`F10`). |
| `src/game/rendering/voxel/VoxelAssets.ts` | High-density (`0.068–0.10m`) procedural architectural, destructible prop, and diegetic entrance/exit library (`49` total assets across core, architectural kit, and story kits). |
| `src/game/rendering/voxel/VoxelRenderer.ts` | Shared-geometry and automatic `THREE.InstancedMesh` batching across the 4 shared PBR materials, visibility toggling, stats reporting, and deterministic GPU disposal. |
| `src/game/rendering/voxel/VoxelDestruction.ts` | Phase D localized destruction engine: mutable cloned volumes, budgeted remesh queue (`<= 1/frame`), and single-draw-call bounded `InstancedMesh` debris pool (`MAX_DEBRIS_VOXELS = 160`). |
| `src/game/rendering/StagePathCurve.ts` | Arc-length parameterized C2-smooth curvilinear spine (`sample`, `mapPoint`, `worldToLocal`, `buildCurvedStripGeometry`) enabling stages to bend, S-curve, or wrap while preserving exact 2.5D simulation math. |
| `src/game/rendering/RenderQuality.ts` | Quality presets (`low` / `medium` / `high` / `ultra`) and reversible benchmark flag (`?volumetric=0|1`, `localStorage`, live `F9` toggle). |

## 3. Data & Meshing Pipeline

```text
VoxelAsset (flat Uint8Array: x + z*sx + y*sx*sz)
   │
   ├─► 1. Hidden-Face Culling (skip faces adjacent to opaque voxels)
   ├─► 2. 4-Neighbor Corner AO (0..3 occlusion curve, AO-safe diagonal flip)
   ├─► 3. 2D Greedy Meshing (merges coplanar matching palette + bucket + constant-AO spans)
   ├─► 4. PBR Bucket Splitting (matte / damp / metal / emissive -> 1–4 BufferGeometries)
   └─► 5. Geometry Cache (keyed by assetId + revision) -> VoxelRenderer (InstancedMesh for count > 1)
```

### Key Engineering Guardrails
- **Never one `Mesh` per voxel:** Every voxel volume compiles into 1–4 merged `BufferGeometry` buffers (one per used PBR material bucket).
- **Zero AO distortion during greedy merge:** Quad expansion along axis `U` only merges cells where `ao00 === ao10 && ao01 === ao11`; expansion along `V` only merges where `ao00 === ao01 && ao10 === ao11`.
- **Automatic GPU Instancing:** Any asset placed more than once in `VoxelRenderer.populate()` automatically batches into `THREE.InstancedMesh` (e.g., 4 rubble piles = 2 draw calls total instead of 8).
- **Zero Per-Frame Allocations:** Static meshes build once on stage load (and hit cache on reloads) with zero per-frame geometry reconstruction.

## 4. Compatibility with Tactics Bell (Action-RPG & Turn-Based Readiness)
- **Camera & Spatial Framing:** Volumetric architecture is anchored strictly outside the playable courtyard combat lane (`z <= -2.95` for tall walls/arches/props; recessed `y = -0.05` threshold flagstones; low `z = 3.68` foreground moss), keeping the existing tilted 34° diorama camera, Z-depth rails, and airborne plumb line 100% readable.
- **Turn-Based / Tactical Compatibility:** Because `VoxelAsset` metadata explicitly tracks `voxelSize`, `pivot`, and `destructible` flags—and `VoxelRenderer` is decoupled from `GameEngine`—the same mesher and `.vox` loader can render isometric tactical grid elevation tiles, cover obstacles, and destructible cover blocks in any future Tactics Bell mode without changing core rendering code.

## 5. Reversible Feature Flag & Disposal
- In `Hd2dSceneRenderer.ts` (`theme === 'tollhouse'`), conventional archways inside `x = 1.5..26.0` are grouped in `classicBenchmarkGroup`, while the voxel benchmark lives in `volumetricBenchmarkRenderer`.
- Toggling `F9`, clicking the HUD pill, or calling `window.__VOLUMETRIC_DEBUG__.toggle()` flips `.visible` immediately at the exact same camera, lighting, weather, and combat state.
- `Hd2dSceneRenderer.dispose()` calls `this.volumetricBenchmarkRenderer?.dispose()` to release all materials and instanced buffers cleanly on stage transitions.


## Volume IV-B: Character Grounding Convention & Alina Dual-Approach Architecture

### Unified Ground-Contact Convention (`y = 0.000m`)
All character renderers share a single authoritative sole-contact ground convention (`py3 = to3dY(p.y)` = exact ground/platform surface):
- **Mode A (Classic Sprite — Default Fallback):** `192×176` (`96×88` logical) sprite whose painted boot sole lies at row `82/88`; centered at `py3 + 1.14m` so soles meet `py3 = 0.000m`.
- **Mode B (Hi-Detail Sprite):** `128×112` reference sprite (`AlinaHighDetailSprite.ts`) with `footY = 111`; centered at `py3 + 1.32m` so soles meet `py3 = 0.000m`.
- **Mode C (Refined High-Density Sculpted Voxel — `AlinaVoxelCharacter.ts`):** `0.036m` voxel pitch (`0.032m` broadsword), overlapping rounded joint caps (zero gaps at `105°` bends), exact `ALINA_VOXEL_GROUNDING_METRICS` (`hipOffsetY = -0.02`, `thighLength = 0.324`, `shinToSoleLength = 0.396`).
- **Mode D (Handcrafted Hybrid Fantasy Miniature — `AlinaHybridCharacter.ts`):** Sculpted conventional miniature geometry (`LatheGeometry` female bodice & flared skirt, chin-tapered head, overlapping spherical joints, pleated cloth cloak, diamond-beveled winged broadsword) paired with hand-painted `128×128` pixel-style facial & bodice `CanvasTexture`s and exact `ALINA_HYBRID_GROUNDING_METRICS` (`hipOffsetY = -0.02`, `thighLength = 0.340`, `shinToSoleLength = 0.380`).

### Analytical Grounding Solver & `F7` Grounding Debug Overlay
- `CharacterAnimator.ts` solves `pelvis.position.y` analytically from actual damped leg angles (`pelvisPitch`, `hipX`, `kneeX`) against each rig's `SkeletonGroundingMetrics`, guaranteeing `Math.min(leftSoleLocalY, rightSoleLocalY) === 0.000m` across idle, run, 3-hit combos, dashes, hurt recoil, and landings without global Y hacks.
- `CharacterGroundingDebug.ts` (`F7`) renders live markers for authoritative simulation position (cyan), collision bounds (cyan wireframe), model origin (magenta), resolved ground/platform plane (green), and computed left/right sole contacts (yellow).
- Contact shadows (`+0.018m`) and tactical rings (`+0.021m`) sit cleanly beneath boot soles on both courtyard ground and elevated stone platforms (for both player and enemies).
