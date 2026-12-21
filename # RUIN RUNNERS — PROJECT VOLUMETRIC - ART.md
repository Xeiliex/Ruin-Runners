# RUIN RUNNERS — PROJECT VOLUMETRIC: ART PASS II

## Mission

Continue development of the existing Ruin Runners voxel-enabled HD-2D engine.

The game is running at http://localhost:3000/.

The initial voxel implementation is functional. Do not restart the voxel architecture initiative or replace working systems.

The next objective is to significantly improve graphical fidelity, artistic density, character presentation and environmental storytelling.

Execute the following improvements incrementally. This is an implementation assignment, not merely a research or planning assignment.

## 1. Art direction

Adopt a visual direction called **Volumetric Hi-Bit Fantasy**.

Combine:

- High-density voxel architecture.
- Handcrafted pixel-art aesthetics.
- Detailed miniature environments.
- Physically grounded materials.
- Cinematic atmospheric lighting.
- Readable action-RPG combat.
- Persistent environmental damage.

Avoid oversized Minecraft-like blocks, generic low-poly scenery, excessive bloom and repetitive procedural structures.

The environment should appear handcrafted even when generated procedurally.

## 2. Work from the current build

Inspect the current source, Git status and running game.

Preserve existing changes and functional voxel systems.

Capture baseline screenshots of Mossbound Tollhouse using reproducible camera positions.

Review the current implementation before introducing new modules. Reuse existing voxel mesh generation, material, destruction and asset-loading systems wherever possible.

Do not duplicate functionality.

## 3. Environmental art overhaul

Prioritize Mossbound Tollhouse as the visual benchmark.

Replace repetitive primitive architecture with reusable, detailed voxel assets.

Create an initial architectural library containing:

- Six wall variants.
- Four damaged wall variants.
- Four pillar designs with bases and capitals.
- Three archway designs.
- Three broken archway designs.
- Four masonry floor variants.
- Stone stairs and retaining walls.
- Architectural carvings and reliefs.
- Collapsed structural sections.
- Rubble and debris clusters.

Use deterministic variation in dimensions, damage, color, material and vegetation.

Architectural damage must appear structurally plausible.

Introduce missing stones, exposed foundations, irregular edges, weathering, moss, roots and accumulated dirt.

Do not merely increase voxel resolution without improving asset design.

## 4. Environmental storytelling

Make Mossbound Tollhouse recognizable as an abandoned tollhouse rather than a generic ruin.

Introduce contextually appropriate assets:

- Abandoned merchant carts.
- Broken toll barriers.
- Coin scales.
- Crates, sacks and barrels.
- Damaged signs.
- Old trade documents.
- Discarded equipment.
- Regional architectural details.
- Evidence of previous travelers and conflicts.

Use the existing story bible to determine appropriate symbols, factions, materials and historical details.

Do not invent conflicting lore.

Arrange props intentionally into small environmental storytelling scenes.

Decorative objects must not alter existing navigation or gameplay unless explicitly designated as interactive.

## 5. Scene composition

Organize rendering into distinct visual depth layers:

1. Foreground vegetation and framing.
2. Playable combat corridor.
3. Near-background architecture.
4. Midground vegetation and structures.
5. Distant landscape.
6. Sky and atmospheric effects.

Improve parallax, depth separation and atmospheric perspective.

Introduce distinctive landmarks throughout the expedition.

Avoid repeating identical columns, arches and wall arrangements at predictable intervals.

Maintain clear visibility of characters, enemies, loot and attack telegraphs.

Foreground elements that obscure combat should fade or otherwise become non-obstructive.

## 6. Terrain and vegetation

Replace visually repetitive grass placement with biome-aware vegetation clusters.

Introduce:

- Ferns.
- Weeds.
- Moss.
- Wildflowers.
- Exposed roots.
- Fallen branches.
- Leaf litter.
- Small stones.
- Dirt patches.
- Uneven terrain edges.

Improve distant mountains through layered silhouettes, irregular ridgelines and atmospheric haze.

Use voxel geometry where artistically appropriate and conventional optimized meshes where they provide superior results.

Keep visual terrain detail independent of existing collision geometry.

## 7. Character fidelity

Improve Alina first.

Preserve her established appearance, copper braid, practical equipment, clothing and narrative progression.

Evaluate three approaches using the existing animation and combat interfaces:

A. Enhanced hi-bit pixel sprites.

B. Rigged 3D characters rendered into sprite atlases.

C. High-density voxel characters with articulated animation.

Produce an isolated visual comparison before replacing the default character renderer.

Prioritize:

- Recognizable facial features.
- Natural proportions.
- Layered clothing.
- Hair and braid movement.
- Equipment detail.
- Material variation.
- Idle breathing.
- Weight transfer.
- Attack anticipation.
- Impact reactions.
- Recovery animations.

Keep character visual representation independent of hitboxes, damage calculation and combat timing.

Retain existing character rendering as a fallback.

## 8. Material and lighting improvements

Extend the existing material system with:

- Per-voxel color variation.
- Material-specific roughness.
- Contact shading.
- Baked or per-vertex ambient occlusion.
- Weathering masks.
- Moss and moisture variation.
- Localized emissive materials.
- Material-dependent destruction effects.

Improve torch lighting, character grounding shadows and architectural contact shadows.

Reduce flat lighting without making combat areas excessively dark.

Use restrained bloom.

Reserve supernatural visual effects for aether, resonance and appropriate magical phenomena.

## 9. Environmental reactions

Extend existing destruction and environmental systems where practical.

Implement or improve:

- Stone fragments from damaged masonry.
- Timber splinters from wooden props.
- Dust from impacts.
- Localized scorch marks.
- Disturbed vegetation.
- Persistent damage on designated destructible assets.

Reuse existing voxel damage systems.

Use pooled particles and limited physical debris.

Do not instantiate a rigid body or render object for every voxel.

Authoritative damage state must remain independent of the renderer.

Preserve compatibility with future turn-based and real-time-with-pause combat.

## 10. Asset production pipeline

Develop a reusable asset workflow for both Ruin Runners and Tactics Bell.

Support existing procedural assets and evaluate MagicaVoxel, Blockbench, Blender and glTF integration where useful.

Every new asset should have:

- Stable identifier.
- Material definition.
- World scale.
- Origin and pivot.
- Collision policy.
- Destructibility policy.
- Reusable geometry.
- Licensing or provenance information.

Generate original assets programmatically when external assets are unavailable.

Do not depend on paid services or assets without approval.

## 11. Performance

Measure actual performance before and after changes.

Preserve or improve existing frame pacing.

Reuse geometry and materials.

Use instancing, hidden-face removal, greedy meshing and localized mesh rebuilding where supported by the current implementation.

Avoid unnecessary per-frame allocations, texture uploads and geometry reconstruction.

Maintain adjustable graphics quality.

Target 60 FPS where practical on the local development machine, but report actual measurements.

Do not confuse recording frame rate with game rendering performance.

## 12. Execution priorities

Execute in this order:

P0 — Inspect current build and establish visual/performance baseline.

P1 — Detailed architectural asset library and material improvements.

P1 — Mossbound Tollhouse composition and environmental storytelling.

P1 — Vegetation, foreground and background improvements.

P2 — Alina character rendering comparison.

P2 — Environmental impact and destruction polish.

P3 — Expand successful techniques to other locations after review.

Do not spend the entire execution cycle writing documentation or proposing architecture.

Deliver visible improvements in the running game.

## 13. Validation and constraints

After each milestone:

- Run existing tests and TypeScript checks.
- Run the production build.
- Inspect the game at localhost:3000.
- Capture comparable screenshots.
- Test movement, combat, loot, pause and progression.
- Record performance changes.
- Document modified files and unresolved issues.

Preserve:

- Existing gameplay and controls.
- Character identities.
- Story bible and narrative progression.
- Artificial bell mechanics.
- Save compatibility.
- Existing combat timing and hitboxes.
- Existing camp functionality.
- Future support for both Tactics Bell combat modes.

Do not reveal the true Stillbell prematurely.

Do not perform a wholesale engine rewrite.

## 14. Completion criteria

The Mossbound Tollhouse benchmark should demonstrate:

- Noticeably more detailed architecture.
- Less visible procedural repetition.
- Distinctive environmental storytelling.
- Improved vegetation and landscape depth.
- Better material and lighting integration.
- Existing combat functioning correctly.
- No unacceptable performance regression.

Deliver a playable benchmark, before-and-after screenshots, a concise implementation report and a prioritized list of remaining improvements.

Stop for review before converting every expedition.

Begin implementation now.