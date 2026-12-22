# Project Foundry — PF-CHAR-04: Embodiment

**Director:** Winter Coker · **Execution:** local Project Foundry / Blender on Mac  
**Date:** 2026-12-22 · **Status:** Authorized reversible character art and advanced cloth R&D; review before integration.  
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

- Follow the approved cloth direction below: mixed fabrics, advanced environmental interaction including persistent cosmetic wear/damage, and strict tactical freeze. Ask Winter only about still-open tailoring choices (cloak/waist length, cut, visual damage severity, repair appearance and performance preference). Keep both garments and hybrid movement; do reversible offline tests. No permission for live runtime physics or gameplay persistence is implied.
- Reuse PF03 separate cages and attachment groups as a baseline; improve geometry, pin anchors and collision proxies, particularly shoulders, hip/pouch, scabbard, thigh, braid and weapon. Test the two garments together, run from neutral with preroll, record exact mass/stiffness/bend/damping/substeps/collision distances. Compare no-secondary-motion, offline sim, and fitted skeletal version at identical times. Record pin drift, stretch, intersections, hem displacement, settle. Aim for <2 cm representative hem error as a review target, report actual results and worst frame even if missed.
- Fit several landmarks per cloth chain with bounded rotations and consistent correspondence; consider length/attachment or weight refinement if needed. Do not pretend that GLB exports live Blender Cloth. Keep editable cages, sources and cache recipe. Add bones only with a compatibility rationale and separate approval if beyond PF03's four waist joints.
- Correct PF03 animation time drift: preserve original shipped clips' source timestamps and semantic durations within numerical tolerance (proposed 1 ms), original tracks/rest compatibility and socket transforms. If export samples at an incompatible rate, investigate non-quantized export or validated original-track preservation/remapping, never reverse or arbitrarily retime in Blender to compensate for engine bugs. Explicitly compare source/candidate samples and clip endpoints. If not exact, keep proposed animation study separate and mark integration blocked.

### Director-approved cloth direction — 2026-12-22

**Mixed fabric · Advanced environmental interaction · Strict tactical freeze.** These are approved art and system design constraints, not permission to enable a runtime solver or change gameplay.

| Feature | Blue shoulder cloak | Split waist/tabard panels |
|---|---|---|
| Fabric character | Supple, lighter woven cloth; broad flowing silhouette | Denser wool-like cloth; reinforced hems; deliberate folds |
| Motion | Longer lag and follow-through; flutter in gusts; gradual settle | Shorter lag; more controlled swing; stronger bend resistance; faster settle |
| Wetness | Darker, heavier-looking, reduced flutter and more cohesive drape | Denser, subdued response; gradual changes and recovery |
| Wear | Hem/edge abrasion, small tears, localized dirt and scorch variants | Hip/thigh contact wear, seam fray, dirt and localized tears |

Keep a recognizable clean wardrobe baseline and maintain Alina's established identity. Exact cut, length, real-world textile values and final palette remain review choices. Use PF03 masses (.16 cloak / .25 waist) and bending stiffness (5 / 14) only as reproducible starting values on equivalent cages, not as universal textile constants. Record changed mesh resolution, physical scale, stiffness, damping, density/areal mass and solver settings. Tune from matched motion and actual measurements rather than treating these numbers as final physical properties.

### Advanced environmental cloth — authoring and runtime design

Create a **reversible offline test matrix** in Blender. Author geometry/material states on identical rig, attachment, scale and camera. Environmental responses must be observable without altering character action, root motion, damage, hitboxes, stats or traversal. Do not use an actual destructive simulation as a prerequisite for demonstrating worn variants.

| Test | Required evidence |
|---|---|
| Dry, still air | Neutral drape, fabric contrast, stable settled pose; establish baseline |
| Locomotion and strike | Acceleration, braking, turn, jump/land, three-hit follow-through; record lag and settle |
| Breeze and gust | Controlled wind from front/side/rear, recovery after gust; no extreme stretch or wraparound |
| Rain / wet cloth | Dry, damp and saturated comparison; test bounded relative mass/damping changes in separate caches, coherent folds and subdued flutter; shade change is distinct from physics |
| Contact and impacts | Shoulder/hip/weapon/equipment and terrain-proxy clearance; localized transient deflection, no gameplay knockback; abrasion/scorch preview from representative material events |
| Persistence and repair | Clean, worn, locally damaged and repaired visual variants on the same rig, attachment and UV/vertex-color contract; demonstrate repeatable reload from a test manifest, not actual game-save changes |
| Strict freeze | Pause at mid-swing and mid-gust; identical pose, garment state and environmental presentation across paused display frames; no wind, settling, drying, damage progression or wall-clock catch-up. Resume from the held state on the next authoritative simulation step. |

Use separate cache folders per condition and repeat the same test from the same initial state/seed. Record actual sample rate, lag/settle time, hem error, pin drift, intersections, stretch, and worst-frame images. A Blender timeline-hold demonstration is evidence for the offline study only, not a tested game pause implementation. Explicitly distinguish mocked environmental events and authored wear variants from computed cloth deformation. For fabric impacts, use cosmetic deformation and authored material/mesh variations, not new game collision. Compare repair recovery as a visual state change, not automatic healing or a new inventory mechanic.

Proposed future integration data contract (design-only; reconcile with current authoritative state and material registry before implementation):

- Resolve authoritative environmental inputs (wind, moisture/wetness, temperature/heat exposure, material/contact events and movement) at simulation cadence; if an input is unavailable, use neutral defaults. Never read elapsed wall-clock time to accumulate state while paused.
- Separate reversible presentation conditions (wetness, dirt, transient deflection) from persistent cosmetic condition (wear, fray, tear/scorch). Persistent changes should be sparse, bounded, event-driven and stable per character/garment identity; proposed normalized condition channels and discrete authored damage variants are not a new canonical save schema. No continuous topology tearing in runtime as a default. Use reproducible variant IDs/seed and preserve gear-specific state across swaps, reloads and revisits when an authoritative persistence contract is separately approved. Do not manufacture scars from rendering frames or introduce damage/repair rules.
- For future runtime, Choreography supplies authoritative pose, velocity, current action phase and pause state; cloth follows them without feeding back into locomotion, combat, collision, resources or lore. The presentation system may render a held snapshot arbitrarily often. Freeze solver positions, velocities, time accumulator, wind phase, wetness evolution, wear and transitions; retain the state for resume, clear excess wall-clock delta, avoid accumulating deferred steps or replaying damage events. No special visual settling during tactical pause.
- The same contract must work for real-time-with-pause and eventual turn-based: update only when the authoritative simulation advances, not because the renderer draws. In discrete turns, use explicitly authorized action-phase presentation samples; freeze outside those phases. No second independent simulation clock.
- Keep selectable candidate/fallback architecture in the handoff: authored/baked garment actions and material variants as reliable fallback; bounded runtime secondary-motion, if approved later, is optional. No new solver/library, renderer integration, save schema, weather rules or material-authority change in PF-CHAR-04. Record quality levels, reset/teleport, load and actor swap behavior as questions for future approval.

### Acceptance additions

Deliver an environmental contact sheet with matched dry/damp/wet/worn/damaged/repaired views, a short dry-versus-wet/gust comparison and a pause-hold/resume demonstration. Include test manifests (condition, parameters, initial seed, source rig and asset hash), raw measurements, visual evidence and per-condition status. Demonstrate stable cosmetic variant IDs and reversible reloading in an offline test; disclose any unimplemented cases. Prioritize P0 anatomy, both garments and grounding first, then environmental experiments; incomplete tests must be explicitly marked, not passed by inference. Obtain director review of final fabric cut, visual damage severity, repair appearance, and device performance; game persistence, repair, and runtime physics remain separately gated.

## 3. Budgets and proof

- Initial candidate target <=8k triangles including garments and test weapon, <=4 material roles where feasible. Up to 15k requires measured art/performance reason. One skin if practical; no gratuitous meshes or per-plate draw calls. Record actual exported primitives, counts, texture bytes, bounds, normals, COLOR_0, UVs if needed, skin weights (normalized, <=4), joint hierarchy/rest delta, socket names, times, SHA-256 and compression. Preserve material separation in the editable source. Current binder may use shared vertex-color material; document any mismatch rather than editing loader.
- Run native Blender review on the Mac; reimport into a blank scene, exercise all shipped clips and the proposed preview actions. Validate actual sole bounds, named contacts, blade path, and clothing/equipment intersections. Show side/rear views and worst-case frames; record unresolved faults. Compare motion at 24/30/60 fps playback without changing timing. Real render/game performance is a later gate, not implied by a triangle count.
- Deliver versioned editable .blend master, separate cloth scene and reproducible helpers; optional candidate GLB + metadata; PNG comparison/contact sheets, three short motion videos (run-stop/turn, jump-land, combo); `DECISIONS.md`, `VALIDATION_REPORT.md`, `INTEGRATION_HANDOFF.md` with actual results, source revision, hashes, unresolved questions, and exact rerun steps. Keep outputs in local Foundry; no large binary commits to game repo.

## 4. Stop at review, no game integration

Preserve all gameplay, existing assets and progression, lore, the seven-bell system, discovery philosophy, hidden content, product roadmap and dual turn-based / real-time-with-pause direction. Author only presentation. No new damage, hit windows, physics authority, traversal logic, stats, collision or save changes. Choreography must resolve elapsed phase, restart, pause, interruption and event safety before an optional registry candidate can be tested. Keep shipped fallback intact. No runtime cloth library, live material simulation, persistent game state/schema changes, new damage/repair mechanics or final solver decision until separately authorized.

**Definition of this pass:** one refined original Alina silhouette on the preserved rig; both tailored detachable garments; visible improvement at camera scale; documented real comparison of motion, mixed-fabric cloth and advanced environmental conditions including pause-hold and offline cosmetic persistence; validated export or clearly incomplete export; director review before promoting. If time is constrained, complete the form checkpoint before adding more motion work. Quality, not asset count.
