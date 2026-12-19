# PROJECT VOLUMETRIC — VOLUME IV
## EMBODIMENT: CHARACTER ART, ANIMATION AND PHYSICAL PRESENCE

### Mission

Continue development of Ruin Runners at http://localhost:3000/.

Volume III: The Living World is approved for controlled integration.

The primary objective of Volume IV is to bring character fidelity, animation, equipment, physical presence and environmental interaction up to the standard established by the improved voxel environments.

Retain the existing Three.js engine, gameplay systems and working voxel architecture.

Execute implementation rather than producing another research-only report.

## 1. Preserve and validate Volume III

Inspect the current source and Git status. Preserve existing user changes and establish a reversible checkpoint.

Reuse:

- MaterialRegistry.ts
- EnvironmentalState.ts
- VoxelDestruction.ts
- TollhouseArchitectureKit.ts
- AlinaHighDetailSprite.ts
- AlinaVoxelCharacter.ts
- Existing VoxelRenderer and VoxelMesher systems
- Existing F9 and F10 comparison controls

Do not duplicate working functionality.

Verify that environmental state is:

- Pause-safe.
- Correctly isolated between locations.
- Serializable.
- Restored after saving and loading.
- Correctly retained or reset according to existing expedition rules.

Verify actual runtime frame pacing and resource usage. Existing asset triangle reduction and build-time measurements are not substitutes for runtime profiling.

## 2. Character rendering direction

Develop the articulated voxel character approach as the primary experimental direction.

Retain the classic and high-detail sprite renderers as alternatives and fallbacks.

Investigate a hybrid character pipeline combining:

- High-density voxel or optimized volumetric geometry.
- Detailed surface artwork.
- Articulated animation.
- Modular clothing and equipment.
- Material-aware lighting.
- Selective conventional geometry where it improves quality.

Avoid oversized block-like anatomy.

The desired result is a finely crafted fantasy miniature with recognizable anatomy, expressive posture and equipment detail.

Do not force voxelization where conventional geometry produces a better artistic result.

## 3. Alina master character

Use Alina as the initial production-quality character benchmark.

Consult the existing story bible and character references.

Preserve her established:

- Copper braid.
- Facial identity.
- Practical adventuring clothing.
- Steel-blue cloak.
- Equipment and weapon identity.
- Narrative progression.

Improve:

- Head and facial proportions.
- Torso and shoulder anatomy.
- Hands and boots.
- Layered clothing.
- Hair and braid articulation.
- Armor and equipment details.
- Natural silhouette.
- Material separation.
- Character grounding.

Do not introduce post-Stillbell characteristics prematurely.

Keep visual character scale configurable for testing without changing collision or gameplay reach.

## 4. Modular character appearance

Introduce or extend a reusable character appearance interface.

Support stable attachment points for:

- Head and hair.
- Torso.
- Arms and hands.
- Legs and feet.
- Main-hand weapon.
- Off-hand weapon or shield.
- Back-mounted equipment.
- Belt accessories.
- Cloak and cloth elements.

Separate equipment definitions from visual assets.

Equipment changes should update the appropriate visual representation without requiring a complete character rebuild.

Do not introduce new inventory mechanics merely to demonstrate modular appearance.

Use existing equipment state where available.

Design the interface for eventual reuse by Tactics Bell.

## 5. Animation system

Reuse existing combat animation events and gameplay timing.

Improve visual animation through:

- Idle breathing and subtle posture shifts.
- Walk and run cycles.
- Acceleration and deceleration.
- Turning and directional changes.
- Attack anticipation.
- Attack execution.
- Follow-through.
- Recovery.
- Blocking.
- Dodging.
- Hit reactions.
- Landing.
- Death and incapacitation.

Where appropriate, implement:

- Animation blending.
- Upper-body and lower-body separation.
- Weapon attachment transforms.
- Foot placement.
- Secondary braid and cloak motion.
- Additive reactions.

Use bounded, inexpensive secondary motion rather than full cloth simulation.

Visual animation must not alter attack timing, hitboxes, movement speed, invulnerability windows or damage calculations.

Prevent animation transitions from introducing unintended input delays.

## 6. Character material integration

Integrate character appearance with the existing material registry.

Support appropriate visual treatment for:

- Skin.
- Hair.
- Cloth.
- Leather.
- Iron and steel.
- Bronze.
- Wood.
- Crystal or magical equipment where established by lore.

Introduce a small character surface-state representation for cosmetic:

- Moisture.
- Dirt.
- Soot.
- Snow.
- Equipment wear.

These effects should respond to existing environmental conditions and events.

Avoid allocating environmental state per character voxel.

Do not introduce new gameplay penalties from cosmetic surface conditions without approval.

## 7. Physical presence

Improve the relationship between characters and their surroundings.

Implement or refine:

- Contact shadows.
- Character grounding.
- Footstep effects appropriate to the surface.
- Dust and moisture disturbances.
- Landing effects.
- Weapon impact effects.
- Directional hit reactions.
- Nearby vegetation disturbance.
- Lighting response to torches and magical effects.

Reuse the material-aware reactions introduced in Volume III.

Keep physical reactions visually meaningful but computationally bounded.

Avoid uncontrolled ragdoll physics.

## 8. Character-specific movement identity

Design the animation interface to support different movement profiles.

Alina should feel distinct from:

- Sareth.
- Ser Garren.
- Vespera.

Consider differences in posture, weight, equipment, movement rhythm, combat stance and attack follow-through.

Consult existing character descriptions and mechanics.

Do not change character statistics or combat roles.

Implement Alina first. Expand to other characters only after the benchmark has been reviewed.

## 9. Camera and presentation

Introduce a restrained, configurable camera presentation layer.

Investigate:

- Exploration framing.
- Combat framing.
- Discovery framing.
- Boss encounter framing.
- Camp and dialogue framing.

Create an optional closer character presentation mode for inspection and comparison.

Maintain player control and combat visibility.

Avoid excessive camera shake, abrupt zooming and automatic framing that hides incoming enemies.

Preserve the existing camera as a fallback.

## 10. Environmental art refinement

Continue improving the visual consistency of the world.

Prioritize:

- Less repetitive grass.
- Varied vegetation silhouettes.
- Ferns, roots and localized ground cover.
- Layered mountain ridgelines.
- Atmospheric separation between landscape layers.
- Distinctive architectural landmarks.
- Improved terrain transitions.

Avoid increasing environmental density at the expense of character readability.

Do not undertake another complete environment overhaul during this character-focused volume.

## 11. Controlled Volume III rollout

Extend the shared material registry and material-specific reactions to remaining expeditions and Wayside Salvage Camp.

Proceed one location at a time.

For each location:

- Preserve existing gameplay and layout.
- Verify material assignments.
- Verify collision and navigation.
- Verify environmental state isolation.
- Test scene transitions.
- Check resource disposal.
- Record performance.

Use region-specific architectural and material palettes.

Do not copy Mossbound Tollhouse's visual identity indiscriminately into every region.

Stop expansion if a shared-system regression is discovered.

## 12. Character comparison laboratory

Extend the existing F10 comparison functionality.

Provide:

A. Classic procedural sprite.

B. Improved high-detail sprite.

C. Refined articulated voxel character.

D. Hybrid volumetric character, if feasible.

Create reproducible comparison conditions:

- Identical camera.
- Identical lighting.
- Identical character scale.
- Identical equipment.
- Identical animation sequence.

Include idle, run, attack, dodge and hit reactions.

Capture screenshots or recordings when browser tooling permits.

If automated capture is unavailable, provide an accessible in-game comparison mode and clearly report the limitation.

Do not declare a visual winner without review.

## 13. Performance budgets

Measure the cost of character rendering independently of environmental rendering.

Track:

- Frame-time median and 95th percentile.
- Draw calls.
- Rendered triangles.
- Character mesh and material counts.
- Animation update cost.
- Texture and geometry counts.
- Resource growth after character and scene changes.

Reuse shared geometry and materials.

Avoid per-frame mesh reconstruction.

Use appropriate instancing, batching, animation LOD and visibility culling.

Preserve adjustable quality settings.

Target smooth 60 FPS where practical on the development machine.

Report actual measurements and identify the test conditions.

## 14. Execution priorities

P0 — Checkpoint, Volume III persistence verification and runtime baseline.

P1 — Refined Alina articulated character.

P1 — Modular appearance and equipment attachment system.

P1 — Improved animation and physical grounding.

P1 — Controlled A/B/C/D character comparison.

P2 — Material-aware character appearance and environmental reactions.

P2 — Camera and presentation improvements.

P2 — Controlled Volume III rollout to other locations.

P3 — Remaining character conversions after review.

Prioritize visible improvements in the running game over speculative architecture.

## 15. Acceptance criteria

Deliver:

- A substantially refined Alina character prototype.
- Functional modular equipment attachment points.
- Improved locomotion and combat animation.
- Material-aware cosmetic character responses.
- A reproducible character rendering comparison.
- Existing gameplay functioning without regressions.
- Verified environmental persistence behavior.
- Runtime performance measurements.
- A concise implementation summary.

Run existing tests, TypeScript checks, voxel verification and production builds.

Inspect the actual running game wherever browser access permits.

Document unresolved problems instead of claiming unverified success.

## 16. Constraints

- Retain Three.js.
- Retain the existing voxel architecture.
- Preserve the story bible.
- Preserve combat timing and hitboxes.
- Preserve existing saves or document an explicit migration.
- Preserve quests, loot, controls and progression.
- Preserve artificial bell mechanics.
- Do not reveal the true Stillbell prematurely.
- Maintain future compatibility with turn-based and real-time-with-pause combat.
- Do not introduce paid dependencies without approval.
- Do not overwrite unrelated user changes.
- Keep implementation incremental and reversible.

Update existing architecture, benchmark and roadmap documentation.

Stop for review after the Alina benchmark and initial controlled integration are complete.

Begin implementation now.