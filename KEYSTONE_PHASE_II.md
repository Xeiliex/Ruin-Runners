# Project Keystone — Phase II: Traversable Ruin Architecture

## Scope

Phase I's approved three Mossbound Tollhouse assemblies (indices 0, 3, 6) remain unchanged. Phase II extends the renderer-only architecture to other standard ruin platforms: remaining Tollhouse decks plus granary, watchtower, abbey, kiln, and cave approach (including contracts using those themes). Camp/training and one-/two-platform chambers retain the previous presentation. No stage layout, physics, combat, save, lore, or quest changes.

- `KeystoneTraversal.ts` defines themed timber, open stone arcade and buttressed gallery profiles; variation in regional colors, rear silhouette and material logic.
- Continuous curved, fully closed visual decking uses the exact simulation longitudinal span/top and authoritative `PLATFORM_Z_MIN/MAX` lane values. Existing ten-pixel landing tolerance remains gameplay-only. Planks use small visual seams on a continuous sub-deck. No visual spring, brace or post creates a collider.
- Ground-seated foundations, support caps, rear timber/stone remnants, actual open voussoir rings, deck underside/end faces and subdued material trim create a plausible load path. Short broken rear treatments retain character visibility and room for jump landmarks. Foreground has its own fadeable material and does not cast opaque shadows during fade; snow remains independently controlled by the renderer.
- Static geometry is merged by material within each assembly before rendering; no legacy slab/duplicate voxel structure is built for these assemblies. Allocated geometries/materials are registered for renderer disposal; shared scene materials are not owned by the assembly. These are generated placeholders for approved authored Project Foundry modules, not replacements for that job.

## Verification

Run `node --import tsx src/game/rendering/verifyKeystoneTraversal.ts` (or `npx tsx ...` on a normal local machine), `npm run lint`, and `npm run build`.

The regression script uses standard stage-layout fixtures for all campaign/contract stages, actual simulation lane constants and path frames; validates exact strip/end face/underside, unchanged platform data, landing height with near-edge ray probes, grounding, finite geometry, cutaway/snow/disposal ownership, draw batch/triangle budgets and camp/chamber exclusions. Fixtures mirror the current GameEngine layout; they do not exercise the live player. Results: 225 new assembly cases across six themes, max 8 static mesh batches (including AO/snow) and 1,332 triangles per assembly, original 3 benchmark IDs excluded from the new resolver. These are geometry counts, not measured GPU draw calls/FPS.

## Local review required before Foundry integration

1. Mossbound Tollhouse: follow the whole high road, turn around, use mid-stage and late-stage platforms, test both depth-lane edges, jump/drop-through and fight underneath. Verify player/weapon visibility from every camera bend; ensure upper fragments do not visually overlap or imply a blocker not in simulation.
2. Granary, watchtower, abbey, kiln, cave approach: verify local materials and load paths; review stacked platforms and short contracts for merging/clipping with existing landmark architecture. Check wet/snow variants.
3. Enter/leave a secret room and camp/training, confirm no regression. Compare frame time, actual draw calls and memory to Phase I on the target Mac. Headless geometry tests cannot establish visual quality or real hardware performance.
4. Once Project Foundry's actual architecture kits are approved, replace selected visual batch components with anchored authored assets and keep the exact closed procedural deck/fallback/collision ownership. Do not import a rigid full-width GLB across a curved path.
