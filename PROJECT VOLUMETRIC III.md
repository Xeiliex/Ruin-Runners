# RUIN RUNNERS — PROJECT VOLUMETRIC
## PASS III: THE LIVING WORLD

### Mission

Continue implementation of Ruin Runners at http://localhost:3000/.

The previous voxel architecture and environmental art passes are functional. Preserve them.

The objective of this pass is to evolve the environment from decorative geometry into a visually detailed, material-aware world capable of responding to gameplay.

Execute implementation, not just planning.

### 1. Establish checkpoint

- Inspect current Git status and existing implementation.
- Preserve all user changes.
- Establish a reversible development checkpoint.
- Capture current screenshots and performance measurements.
- Reuse existing systems rather than duplicating them.

### 2. Material registry

Implement a centralized material registry compatible with the current voxel renderer.

Initial materials:

- Stone
- Timber
- Iron
- Bronze
- Soil
- Vegetation
- Glass
- Crystal
- Cloth

Material definitions should optionally include:

- Density
- Hardness
- Fracture resistance
- Flammability
- Thermal conductivity
- Moisture absorption
- Electrical conductivity
- Roughness
- Metallic response
- Emissive response
- Weathering behavior
- Resonance affinity
- Alchemical essence references

Use shared material identifiers. Do not duplicate complete material definitions for every voxel.

Treat alchemical and resonance properties as configurable game-design data. Do not invent canonical lore without consulting the story bible.

### 3. Material-aware environmental reactions

Connect existing combat and environmental events to appropriate material responses.

Implement a limited, functional prototype demonstrating:

- Stone impacts producing dust and fragments.
- Timber impacts producing splinters.
- Fire producing localized scorching.
- Metal impacts producing sparks.
- Movement disturbing loose debris.
- Weather affecting appropriate surface materials.

Reuse existing particles, destruction systems and shaders.

Avoid one rigid body or draw call per voxel.

Preserve existing combat damage, attack timing and hitboxes.

### 4. Environmental state

Introduce or extend world-owned environmental state.

Support localized state for:

- Structural damage
- Temperature
- Moisture
- Snow
- Scorching
- Residue

Store only necessary mutable state.

Use sparse or chunk-based representations where appropriate.

The renderer consumes authoritative environmental state but does not own gameplay consequences.

Ensure paused simulation does not unintentionally advance persistent environmental changes.

Design for future compatibility with both turn-based and real-time-with-pause combat.

### 5. Architectural craftsmanship

Improve existing voxel architecture through construction-aware procedural generation.

Generate structures using:

- Foundations
- Structural supports
- Masonry courses
- Pillar bases
- Capitals
- Lintels
- Archways
- Roof supports
- Decorative details

Apply deterioration after constructing the intact architectural form.

Deterioration may include:

- Missing masonry
- Cracks
- Collapse
- Erosion
- Moss
- Roots
- Weathering
- Historical battle damage

Avoid random noise as a substitute for believable construction.

Use deterministic seeds and reusable architectural definitions.

### 6. Terrain and scene composition

Break up the appearance of continuous uniform masonry platforms.

Introduce visually distinct:

- Worn paths
- Exposed earth
- Broken paving
- Drainage channels
- Foundation edges
- Raised architectural sections
- Accumulated rubble
- Small environmental landmarks

Preserve existing navigation and collision behavior.

Improve vegetation through irregular clustering, varied silhouettes, natural color variation and localized ground cover.

Improve distant scenery with layered ridgelines and atmospheric perspective.

Maintain combat visibility.

### 7. Character fidelity prototype

Create an isolated visual comparison for Alina.

Compare:

A. Current procedural sprite.

B. Improved high-detail sprite.

C. High-density articulated voxel or hybrid character.

Preserve her copper braid, clothing, equipment, character identity and narrative progression.

Improve:

- Anatomy
- Silhouette
- Facial identity
- Clothing layers
- Equipment detail
- Hair movement
- Idle animation
- Locomotion
- Attack anticipation
- Impact and recovery

Keep gameplay animation events independent of visual representation.

Do not replace all characters until the prototype has been reviewed.

### 8. Lighting and atmospheric polish

Improve existing lighting rather than replacing the rendering pipeline.

Prioritize:

- Contact shadows
- Architectural ambient occlusion
- Material-specific lighting responses
- Localized fog
- Torch illumination
- Atmospheric depth
- Character grounding
- Controlled emissive effects

Preserve the successful warm and cool environmental palettes.

Avoid excessive bloom, visual noise and darkness that compromises combat readability.

### 9. Environmental storytelling

Make each location communicate its original function and history.

For Mossbound Tollhouse, use appropriate merchant, travel, taxation and abandoned infrastructure details.

For secret chambers, emphasize concealed architecture, historical objects and visual clues.

Use existing lore, relics, ledgers and environmental context.

Do not invent conflicting factions, historical events or magical rules.

Preserve the distinction between artificial bells and true bells.

Do not prematurely reveal the Stillbell.

### 10. Interface refinement

Review persistent HUD elements and floating contextual labels.

Improve visual hierarchy and reduce unnecessary overlap.

Consider contextual display for:

- Location titles
- Loot labels
- Interaction prompts
- Combat notifications
- Environmental discoveries

Preserve access to all existing gameplay information.

Do not redesign the entire interface during this pass.

### 11. Performance

Measure before and after implementation.

Track:

- FPS and frame-time percentiles
- Draw calls
- Triangle counts
- Geometry and texture counts
- Voxel mesh rebuild times
- Resource growth during scene transitions

Reuse geometry and materials.

Pool debris and particles.

Limit environmental updates to affected regions.

Do not rebuild unchanged voxel geometry.

Use configurable quality settings.

Do not report unmeasured performance improvements.

### 12. Execution order

P0: Current build checkpoint and baseline.

P1: Shared material registry.

P1: Material-specific impact effects.

P1: Construction-aware architectural improvements.

P1: Terrain, vegetation and lighting refinement.

P2: Localized persistent environmental state prototype.

P2: Alina character fidelity comparison.

P2: Contextual interface polish.

P3: Expand successful systems after review.

### 13. Acceptance criteria

Deliver a functional playable benchmark demonstrating:

- Visibly improved architectural craftsmanship.
- Reduced environmental repetition.
- At least three distinct material-dependent impact responses.
- A localized persistent environmental change.
- Improved terrain and vegetation composition.
- A character rendering comparison.
- Existing combat, loot, progression and pause behavior.
- Measured performance results.
- No unacceptable regression in gameplay or stability.

Run existing tests, TypeScript checks and production builds.

Verify changes in the running browser build.

Provide before-and-after screenshots, modified files, measurements and outstanding issues.

### 14. Constraints

- Retain Three.js.
- Retain the working voxel architecture.
- Do not rewrite the game engine.
- Preserve existing controls, combat and progression.
- Preserve save compatibility.
- Preserve established lore.
- Preserve future dual combat-mode compatibility.
- Do not introduce paid dependencies without approval.
- Keep changes incremental and reversible.

Update relevant existing architecture and asset documentation rather than creating redundant documents.

Stop for review after the benchmark is complete.

Begin implementation now.