# RUIN RUNNERS — PROJECT VOLUMETRIC

## Role

Act as a senior game engine developer, technical artist, rendering engineer and performance engineer.

You are working on Ruin Runners, an HD-2D action RPG and narrative precursor to Tactics Bell.

The existing game is running locally at:

http://localhost:3000/

You have access to the local project source and development environment.

Your assignment is to incrementally improve graphical fidelity and environmental detail by introducing a hybrid voxel rendering architecture into the existing game.

Do not perform an indiscriminate engine rewrite.

## 1. Primary objective

Evolve Ruin Runners into a visually distinctive volumetric HD-2D dark fantasy RPG combining:

- Detailed voxel architecture.
- High-density voxel props.
- Pixel-art and optionally voxel-based characters.
- Physically based materials.
- Dynamic lighting and shadows.
- Atmospheric weather.
- Destructible environmental geometry.
- Persistent environmental consequences.
- Cinematic composition.
- Existing Three.js rendering capabilities.

The desired result is a detailed miniature fantasy world, not a conventional Minecraft-style aesthetic.

Visual inspiration may be drawn from the lighting and composition of The Last Night, the HD-2D presentation of Octopath Traveler II, the environmental destruction of Teardown, and high-density MagicaVoxel artwork.

Develop an original visual identity consistent with the Tactics Bell universe.

## 2. Inspect the existing implementation

Before changing source code:

1. Open the running game using the local browser.
2. Capture baseline screenshots of combat, camp, exploration, character presentation and weather.
3. Inspect the source tree and current Git status.
4. Identify the existing Three.js rendering architecture.
5. Record baseline performance metrics.
6. Inspect the story bible and existing asset integration documentation.
7. Identify gameplay dependencies on environmental geometry.
8. Identify current collision, navigation and interaction systems.

Pay particular attention to:

- Hd2dSceneRenderer.ts
- Hd2dTextures.ts
- PixelArtSprites.ts
- GameEngine.ts
- CampEngine.ts
- PhysicsWorld.ts
- SnowField.ts
- AmbientWildlife.ts
- Existing shaders and post-processing passes.

Verify all assumptions against the actual current source. The local build may be newer than previously reviewed archives.

Preserve existing uncommitted user changes.

## 3. Architectural requirements

Retain Three.js.

Implement voxel support as an additional rendering and asset subsystem.

Do not replace the existing simulation, physics, character animation or combat systems.

Maintain clear separation between:

- Authoritative game simulation.
- Environmental material state.
- Collision geometry.
- Navigation.
- Voxel asset data.
- Generated render meshes.
- Cosmetic visual effects.

The game must not require one physics body, scene object or draw call per voxel.

Visual voxel density must be independent of tactical movement resolution.

Support eventual integration with both real-time-with-pause and turn-based combat in Tactics Bell.

## 4. Proposed subsystem organization

Adapt this structure to the actual project conventions:

```
src/game/
  rendering/
    voxel/
      VoxelTypes.ts
      VoxelAsset.ts
      VoxelPalette.ts
      VoxelChunk.ts
      VoxelMesher.ts
      VoxelRenderer.ts
      VoxelMaterialRegistry.ts
      VoxelAssetLoader.ts
      VoxelDamageSystem.ts
      VoxelDebugRenderer.ts
    AssetRegistry.ts
    MaterialLibrary.ts
    RenderQuality.ts
    EnvironmentRenderer.ts
    CharacterRenderer.ts
  world/
    EnvironmentState.ts
    SurfaceState.ts
    WorldEvent.ts
    DestructibleState.ts
  art/
    SpriteAtlas.ts
    CharacterAppearance.ts
```

Avoid premature abstraction. Introduce modules only when they have a defined responsibility and integration path.

## 5. Voxel data representation

Investigate compact representations using typed arrays.

Support:

- Occupancy.
- Palette indices.
- Material identifiers.
- Optional damage state.
- Optional emissive properties.
- Asset-local coordinate systems.
- Configurable voxel resolution.
- Deterministic procedural variation.

Use sparse storage or chunked storage where appropriate.

Do not allocate large dense voxel volumes unnecessarily.

Separate immutable asset data from mutable runtime instances.

Unmodified instances should share geometry and materials.

Use copy-on-write or localized modification storage for destructible instances where practical.

## 6. Mesh generation

Implement or evaluate:

- Hidden-face removal.
- Greedy meshing.
- Chunk-based mesh generation.
- Per-vertex ambient occlusion.
- Material-aware face merging.
- Geometry caching.
- Frustum culling.
- Level of detail.
- Shared geometry for repeated assets.
- Incremental rebuilding of damaged chunks.

Use InstancedMesh for suitable repeated objects.

Do not use one cube mesh per voxel for production rendering.

Evaluate asynchronous mesh generation using Web Workers if profiling establishes a need.

Retain existing mesh-based terrain and vegetation when voxelization provides no meaningful visual or gameplay benefit.

## 7. Asset pipeline

Introduce support for external voxel assets.

Evaluate:

- MagicaVoxel .vox files.
- glTF/GLB assets.
- Procedurally generated voxel volumes.
- Exported optimized voxel meshes.
- Blender-authored geometry.

Support an offline asset conversion pipeline where appropriate.

Create reusable asset metadata describing:

- Asset identifier.
- Dimensions.
- Voxel resolution.
- World scale.
- Origin and pivot.
- Material palette.
- Collision representation.
- Destructibility.
- Interaction points.
- LOD variants.
- Asset licensing and provenance.

Preserve procedural asset fallbacks.

Prefer original or appropriately licensed assets.

## 8. Technical art direction

Develop a visual style called Volumetric HD-2D Dark Fantasy.

Use relatively fine voxels for important architecture and props.

Avoid uniform oversized cubes.

Use variations in:

- Stone color.
- Surface erosion.
- Moss.
- Cracks.
- Moisture.
- Mineral deposits.
- Bronze oxidation.
- Wood grain.
- Soot.
- Snow.
- Material roughness.

Preserve clear character silhouettes and readable combat spaces.

Introduce architectural detail through structural layering, recesses, ornamentation and irregular damage.

Do not rely exclusively on bloom or particle effects to improve visual quality.

## 9. Initial visual benchmark

Select a representative section of Mossbound Tollhouse.

Create a contained experimental scene or feature-flagged replacement for existing geometry.

Include:

- A detailed stone wall.
- A partially collapsed archway.
- A broken pillar.
- Stone flooring.
- Moss and vegetation.
- Rubble.
- An abandoned wooden prop.
- A bronze or iron artifact.
- Existing characters and combat effects.
- Existing lighting and weather.

Use a combination of voxel and conventional geometry.

Capture before-and-after screenshots using identical camera positions and comparable lighting conditions.

Do not replace the entire level until the benchmark has been reviewed.

## 10. Character improvements

Preserve existing procedural pixel-art characters as the default.

Investigate two optional asset pipelines:

A. Rigged 3D characters rendered into high-quality sprite atlases.

B. High-density voxel characters with skeletal or segmented animation.

Create an experimental Alina representation for comparison if practical.

Preserve her established character identity, copper braid, weathered clothing and equipment.

Do not introduce post-Stillbell physical characteristics prematurely.

Evaluate:

- Silhouette readability.
- Facial identity.
- Hair.
- Layered clothing.
- Equipment.
- Idle animation.
- Locomotion.
- Attack anticipation.
- Impact and recovery.
- Damage reactions.
- Compatibility with existing combat animation timing.

Character rendering must be replaceable without modifying gameplay hitboxes or attack logic.

Do not force the voxel character approach if it produces inferior results.

## 11. Destruction prototype

Implement a contained destructible voxel wall prototype.

The destruction system should:

- Receive authoritative damage events.
- Identify affected material regions.
- Remove or damage local voxels.
- Rebuild only affected geometry.
- Generate pooled cosmetic debris.
- Update simplified collision geometry when required.
- Preserve persistent damage state.
- Support serialization.
- Maintain deterministic results where gameplay depends on them.

Support material-dependent behavior.

Stone should fracture differently from timber, metal and soil.

Avoid creating thousands of independent rigid bodies.

Limit physical debris and use cosmetic particles for secondary fragments.

Do not introduce structural collapse throughout the game until the prototype is stable.

## 12. Environmental material simulation

Investigate generalizing the existing SnowField concept into a world-owned environmental surface system.

Potential material properties include:

- Temperature.
- Moisture.
- Snow.
- Soot.
- Structural damage.
- Alchemical residue.
- Aether exposure.

Use existing weather and environmental effects as inputs.

Rendering should consume environmental state rather than own authoritative gameplay state.

The system should eventually support:

- Fire damage.
- Scorched vegetation.
- Snow accumulation and melting.
- Corrosion.
- Alchemical transmutation.
- Persistent combat scars.
- Changes to destructible cover.

Keep the initial implementation limited to a small demonstrable feature.

## 13. Bell and aether effects

Respect the existing Tactics Bell story bible.

Maintain the distinction between artificial single-use bells and true bells.

Artificial bells may exhibit:

- Casting imperfections.
- Unstable resonance.
- Material fractures.
- Fragmentation.
- Short-lived environmental distortion.

True bells must remain narratively exceptional.

Dormant true bells should not appear as generic glowing magical loot.

Do not reveal or introduce the Stillbell prematurely.

Preserve the existing narrative sequence and progression.

## 14. Performance requirements

Measure before optimizing.

Record:

- Average FPS.
- Median frame time.
- 95th-percentile frame time.
- Draw calls.
- Rendered triangles.
- Geometry counts.
- Texture counts.
- CPU mesh-generation time.
- Scene transition times.
- Resource growth across repeated transitions.

Introduce configurable graphics presets.

Evaluate:

- Device pixel ratio caps.
- Shadow map resolution.
- Post-processing cost.
- Voxel detail levels.
- Vegetation density.
- Particle budgets.
- Chunk visibility.
- Geometry and material reuse.

Target smooth 60 FPS on the development machine where practical, but report actual measurements rather than claiming success without evidence.

Avoid regressions in gameplay speed when frame rate changes.

Audit the existing software-rendering fallback and paused environmental updates.

Do not sacrifice simulation correctness for visual fidelity.

## 15. Gameplay preservation

The following are non-negotiable:

- Preserve existing combat mechanics.
- Preserve attack timing and hitboxes.
- Preserve movement and collision behavior.
- Preserve existing quests and progression.
- Preserve camp functionality.
- Preserve save compatibility or provide an explicit migration strategy.
- Preserve character identities.
- Preserve established lore.
- Preserve artificial bell mechanics.
- Maintain future compatibility with both combat modes.
- Keep decorative geometry from blocking movement or obscuring essential combat information.

Add new rendering capabilities behind feature flags where appropriate.

## 16. Implementation phases

### Phase A — Discovery and baseline

Inspect the game, source, story bible and performance.

Produce screenshots and a concise technical implementation plan.

### Phase B — Voxel foundation

Implement voxel data representation, loading, mesh generation and material integration.

Create isolated tests.

### Phase C — Environmental benchmark

Build the Mossbound Tollhouse comparison scene.

Integrate existing lighting, characters and weather.

### Phase D — Destruction

Implement and test localized voxel damage and persistence.

### Phase E — Character experiment

Compare improved sprites, pre-rendered 3D sprite atlases and optional voxel characters.

### Phase F — Optimization

Profile the integrated prototype.

Optimize bottlenecks supported by measurements.

### Phase G — Expansion

Only after benchmark approval, extend the asset pipeline to other ruins, camp structures, props and creatures.

## 17. Validation

After each implementation phase:

- Run TypeScript checks.
- Run existing tests.
- Run the production build.
- Launch the local development build.
- Inspect the actual rendered output.
- Test representative gameplay.
- Capture screenshots.
- Compare performance with the baseline.
- Document changed files.
- Document outstanding problems.

Do not report an implementation as complete solely because it compiles.

## 18. Required documentation

Create or update:

- VOXEL_ARCHITECTURE.md
- TECHNICAL_ART_DIRECTION.md
- ASSET_PIPELINE.md
- GRAPHICS_BENCHMARKS.md
- GRAPHICS_ROADMAP.md

Use these documents to record decisions, limitations, performance measurements and integration requirements for the main Tactics Bell project.

## 19. Execution authorization

Begin with discovery, baseline measurements and a source-grounded implementation plan.

Proceed with the isolated voxel foundation and a reversible visual benchmark.

Do not perform a wholesale conversion of the existing game.

Do not undertake irreversible changes or broad gameplay refactoring without approval.

Stop for review after producing the first functional voxel environment benchmark and its before-and-after comparison.

The goal is not simply to add voxels.

The goal is to establish a reusable graphical and environmental technology foundation for the entire Tactics Bell universe.