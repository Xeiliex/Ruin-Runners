# Project Foundry — PF-CHAR-04: Embodiment

**Director:** Winter Coker · **Execution:** local Project Foundry / Blender on Mac  
**Date:** 2026-12-22 · **Status:** Authorized reversible character art R&D; review before integration.  
**Parent milestone:** Embodiment in [PRODUCT_ROADMAP.md](PRODUCT_ROADMAP.md).  
**Previous job:** [PF-CHAR-03 Kinetic Alina](PROJECT_FOUNDRY_PF_CHAR_03.md).  
**Integration partner:** [Project Choreography](PROJECT_CHOREOGRAPHY_TECHNICAL_PLAN.md).  
**Roadmap remains authoritative.** No runtime or gameplay edits in this job.

## Intent

Alina should read as a deliberately designed, expressive stylized fantasy character, not a collection of articulated cubes. Keep the hybrid faceted/voxel world; characters may have organic topology, selective smooth shading and tailored fabric. Draw identity from Alina's established auburn braid, blue/teal garments, practical leather, steel, bronze and sword silhouette. Draw movement principles from the supplied reference sheet (gesture, dynamic silhouettes, acceleration, asymmetry, follow-through, readable contact), never trace individual poses, costumes or effects. Original artwork only.

The goal is a single excellent character at gameplay camera scale and in close review, not a large new asset library. Maintain both garments and athletic/weighted hybrid motion.

## 0. Start at home, preserve everything

- Verify the actual Mac Foundry workspace (expected `~/Desktop/Project-Foundry`) and game checkout. Record current Git SHA, Blender version, hardware and active loader / source asset hash. Do not assume this machine is the cloud workspace.
- Locate the extracted PF-CHAR-03 package already placed in the workspace. Read its README, DECISIONS, VALIDATION_REPORT, INTEGRATION_HANDOFF and original work order. If it is still a ZIP, extract to a fresh directory. Use its editable native source, never overwrite it.
- Save separate work-in-progress .blend files under `jobs/PF-CHAR-04_embodiment/` with source, exports, previews, validation and cache. Keep the current game GLB and all previous Foundry outputs untouched. Confirm rig and source against the deployed asset; stop on unexplained incompatibility.
- Audit `alina.jpeg`, `src/game/move-reference.jpeg`, `src/game/Armor-setup.jpeg`, the story and asset contracts. Review prior source and PF03 side by side. If the game source has moved, reconcile the rig contract before editing.

### Known PF03 evidence (not production acceptance)

Cloud Blender 4.3.2: original 30 joints retained, 4 new waist bones, 12 clips (10 shipped, 2 preview), 2676 triangles, one skin, 7 primitives, 4 materials, 683220 bytes; GLB reimport passed. Current body still blocky; clip duration drift up to 31.667 ms; sampled skeletal cloth hem error ~8–11 cm cloak and ~5–6 cm waist panels; actual sole grounding, full equipment clearance and runtime performance not established. A three-second in-place study is not a finished movement set. Do not promote PF03.

## 1. Character architecture / form (P0 first gate)

Create an original refined variant on a COPY of the current rig. Preserve existing joint names, hierarchy, bind matrices, sockets, unit scale and origin; do not proportionally rescale the skeleton to solve appearance. If a rig alteration is unavoidable, stop and show options. Reuse established body and palette as reference, not as an immutable mesh.

- Sculpt or edit a coherent human silhouette: shaped head/jaw/cheeks with readable brow and eyes, organic but stylized neck/torso, deliberate shoulder and hip volume, tapered forearms, coherent hands, knees and ankles. Avoid a tiny head, exaggerated toy limbs, featureless block joints or photorealism inconsistent with the world.
- Keep purposeful faceting on hair plates, armor edges and selected seams. Use topology that deforms naturally at shoulders/elbows/hips/knees; selectively smooth the face, skin and fabric. Shape the copper braid in grouped strands with clear swept flow and its existing chain. Preserve Alina's identity; no redesign into the reference character.
- Build removable, readable underlayers, leather/steel armor and bronze fastening details. Use bevels and geometry where silhouette matters, vertex colors and restrained texture where details become subpixel. Distinguish rigid armor from soft underlayers.
- Wardrobe: blue shoulder cloak with plausible attached clasp, split waist/tabard panels with reinforced hems; balance waist clearance, drape, mobility and color hierarchy. Create variants of cut/length on the same rig, not separate incompatible characters.
- Deliver matched front/profile/rear/three-quarter orthographic views of baseline vs candidate, a close facial view and game-scale silhouettes using the actual gameplay camera or a documented proxy. Include wireframe/joint overlay, neutral and compressed poses. No VFX or dramatic lighting used to conceal structural defects.
- **Checkpoint:** director reviews silhouette, face and costume before final sculpt/detail investment. If an approved choice is available live, proceed; otherwise save both alternatives and continue only reversible tests.

## 2. Motion and cloth (P0)

Build original poses on the same rig, emphasizing kinetic clarity rather than speed. Keep approved engine movement and contact timing unchanged. Author independent preview actions for idle/run-stop, rapid turn, jump start/air/land, three-hit sequence; distinct preparation, committed arc, follow-through and recovery; physically readable feet and weight transfer. Motion in-place; no gameplay root motion. Compare plain silhouettes and sword alignment without trails. Use actual boot sole landmarks, SwordGrip and blade-tip proxy; record normalized phase and intended contacts, measured world-height at contacts (initial tolerance 2 cm), slide and penetration. Check both facings at camera scale, flat ground and a representative traversable platform.

- Ask Winter now that he is home: cloak length, waist-panel length, textile weight and stiffness, response to wind/rain, impact and movement; pause behavior; graphics/performance preference. Preserve the previously approved both-garment, hybrid-motion choice. Until answered, do reversible cloth tests only; do not assume permission for live runtime physics.
- Reuse PF03 separate cages and attachment groups as a baseline; improve geometry, pin anchors and collision proxies, particularly shoulders, hip/pouch, scabbard, thigh, braid and weapon. Test the two garments together, run from neutral with preroll, record exact mass/stiffness/bend/damping/substeps/collision distances. Compare no-secondary-motion, offline sim, and fitted skeletal version at identical times. Record pin drift, stretch, intersections, hem displacement, settle. Aim for <2 cm representative hem error as a review target, report actual results and worst frame even if missed.
- Fit several landmarks per cloth chain with bounded rotations and consistent correspondence; consider length/attachment or weight refinement if needed. Do not pretend that GLB exports live Blender Cloth. Keep editable cages, sources and cache recipe. Add bones only with a compatibility rationale and separate approval if beyond PF03's four waist joints.
- Correct PF03 animation time drift: preserve original shipped clips' source timestamps and semantic durations within numerical tolerance (proposed 1 ms), original tracks/rest compatibility and socket transforms. If export samples at an incompatible rate, investigate non-quantized export or validated original-track preservation/remapping, never reverse or arbitrarily retime in Blender to compensate for engine bugs. Explicitly compare source/candidate samples and clip endpoints. If not exact, keep proposed animation study separate and mark integration blocked.

## 3. Budgets and proof

- Initial candidate target <=8k triangles including garments and test weapon, <=4 material roles where feasible. Up to 15k requires measured art/performance reason. One skin if practical; no gratuitous meshes or per-plate draw calls. Record actual exported primitives, counts, texture bytes, bounds, normals, COLOR_0, UVs if needed, skin weights (normalized, <=4), joint hierarchy/rest delta, socket names, times, SHA-256 and compression. Preserve material separation in the editable source. Current binder may use shared vertex-color material; document any mismatch rather than editing loader.
- Run native Blender review on the Mac; reimport into a blank scene, exercise all shipped clips and the proposed preview actions. Validate actual sole bounds, named contacts, blade path, and clothing/equipment intersections. Show side/rear views and worst-case frames; record unresolved faults. Compare motion at 24/30/60 fps playback without changing timing. Real render/game performance is a later gate, not implied by a triangle count.
- Deliver versioned editable .blend master, separate cloth scene and reproducible helpers; optional candidate GLB + metadata; PNG comparison/contact sheets, three short motion videos (run-stop/turn, jump-land, combo); `DECISIONS.md`, `VALIDATION_REPORT.md`, `INTEGRATION_HANDOFF.md` with actual results, source revision, hashes, unresolved questions, and exact rerun steps. Keep outputs in local Foundry; no large binary commits to game repo.

## 4. Stop at review, no game integration

Preserve all gameplay, existing assets and progression, lore, the seven-bell system, discovery philosophy, hidden content, product roadmap and dual turn-based / real-time-with-pause direction. Author only presentation. No new damage, hit windows, physics authority, traversal logic, stats, collision or save changes. Choreography must resolve elapsed phase, restart, pause, interruption and event safety before an optional registry candidate can be tested. Keep shipped fallback intact. No runtime cloth library, live material simulation or final solver decision until separately authorized.

**Definition of this pass:** one refined original Alina silhouette on the preserved rig; both tailored detachable garments; visible improvement at camera scale; documented real comparison of motion and cloth; validated export or clearly incomplete export; director review before promoting. If time is constrained, complete the form checkpoint before adding more motion work. Quality, not asset count.
