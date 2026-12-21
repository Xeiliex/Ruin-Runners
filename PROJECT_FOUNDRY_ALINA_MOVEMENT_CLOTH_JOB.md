# Project Foundry — Character Pass: Alina, Motion & Cloth

**Job:** PF-CHAR-02 · movement-led character refinement and cloth R&D
**Owner:** Project Foundry / Blender on Winter's Mac
**Game reference:** Ruin-Runners, reviewed base `cd55c19` (pull the latest before starting).
**Dependencies:** Existing Alina Foundry rig and asset pipeline. Runs independently of the Keystone environment job.

## IMPORTANT — ask Winter when he gets home

**Before selecting a final garment design, cloth simulation approach, or runtime cloth parameters, ask Winter for more specifics about what he wants from cloth simulation when he gets home.** Do not interpret this job as authorization to finalize a particular cape length, skirt/tabard shape, cloth solver, fabric behavior, or clothing design. Prepare the reversible prototype and the questions below while he is away; wait for his answers before final asset approval or engine integration.

Ask him:

1. Which garment should be simulated first: the blue shoulder cloak, a split tabard/coat hem, skirt-like armor panels, scarf, or a combination? What length and silhouette does he want?
2. Does he want cloth primarily to feel alive in locomotion and combat, or physically react to wind, impacts, rain and obstacles as well? How dramatic should the motion be?
3. Should Alina's movement be nimble/athletic with quick snaps, grounded/heavy with deliberate cloth lag, or a blend? How much emphasis on broad attack arcs and exaggerated follow-through?
4. Does he prefer true runtime cloth simulation for the hero, lightweight spring-bone dynamics, or a hybrid with authored/baked cloth for combat? Which Mac/GPU is the target baseline?
5. Does he want gear swaps to change cloth silhouette and material behavior (weight, stiffness, wetness, damage) eventually? How much clipping or performance tradeoff is acceptable?
6. Should cloth freeze completely during tactical pause, settle during pause, or move only when the combat presentation advances? Recommend freezing during pause by default; ask before making any alternate behavior.

Record the answers in the job's local `DECISIONS.md` and revise the prototype accordingly. **Do not postpone the initial rig and preview work; do postpone the irreversible design or runtime solver decision.**

## 1. Creative direction

Alina is the copper-haired, blue-clad Aressian ruin-runner and Bell-bearer, not the character in the move demo. Maintain her identity, the Tactics Bell story, established proportions, existing armor/equipment progression and the hybrid voxel/faceted HD-2D world. The aim is a character who feels like she belongs in the now believable ruin architecture: grounded feet, an athletic fighting stance, sensible garment construction and readable motion at the real game camera scale.

Read the actual reference files in the game repository, not an invented substitute:

- `src/game/move-reference.jpeg`: action sheet with compact aerial tucks, wide braced lunges, shoulder/hip rotation, diagonal and sweeping weapon arcs, varied anticipation and recovery, garment silhouettes changing with the motion. Extract these *principles* into new Alina poses and her own choreography. Do not trace the sheet, recreate its characters, costumes, pose sequences, weapon design, slash artwork or frames. It is a motion reference, not a character replacement.
- `src/game/Armor-setup.jpeg`: layered articulated armor reference. Use the broad lessons of separate rigid plates, joint clearance, attachment straps and materials; do not reproduce the specific design, ornament or textures.
- `alina.jpeg`: established character concept; preserve recognizable auburn braid, blue/teal clothing, steel armor, bronze/leather accents and sword silhouette. Cross-check against the lore and approved runtime model; ask Winter where references conflict.

### Design priorities

1. A clean, distinct silhouette with believable hips, shoulders, legs and hands. Keep the readable faceted/voxel language without excessively blocky joints or exaggerated toy proportions.
2. Physically constructed clothing: stitched/seamed panels and fastenings, a convincing cloak collar/clasp and layered waist pieces that hang from actual attachments; rigid armor does not bend like cloth.
3. Action readable at game scale: weight over the lead foot, counter-rotation of the shoulders/hips, knees bending on landing, clear anticipation → strike → recovery, cloth trailing then settling. Preserve stance, weapon and face readability. No giant effects masking the model.
4. Make Alina move through the world, not slide across it. GameEngine still determines world movement and hit timing. Avoid foot skating and floating or sinking at elevated deck landings.
5. Copper braid and cloth follow motion with different frequencies/weight; no jitter, intersecting armor, or cloth stretching through the body. Prefer tasteful, restrained motion over constantly fluttering fabric.

## 2. Existing runtime contract (do not overwrite assets or engine)

Read `src/game/rendering/FoundryActorRegistry.ts`, `FoundryAnimationResolver.ts`, `character/FoundryAlina.ts`, `character/CharacterAnimator.ts` under `src/game/rendering/`, `src/game/Hd2dSceneRenderer.ts`, `FOUNDRY_ASSET_CONTRACT.md`, `FOUNDRY_INTEGRATION_REPORT.md`, `ASSET_PIPELINE.md`, and the Blender workspace README/toolkit. Locate actual asset sources in the independent Project Foundry workspace, currently expected at `/Users/wintercoker/Desktop/Project-Foundry`. Confirm path and revision. Preserve all existing game and Foundry sources.

At the reviewed base the latest armed actor export is `public/assets/foundry/characters/alina_runner_va2.glb`. Inspection of its GLB animation names shows `Attack`, `CinderLunge`, `Combo`, `Guard`, `Hurt`, `Idle`, `Run`, `Slash`. Its skeleton includes existing `CapeL0..2`, `CapeC0..2`, `CapeR0..2`, `Braid0..3` and equipment sockets such as `SwordGrip`, `Socket_Cloak`, `Socket_BackMount`, `Socket_Headgear`, `Socket_LeftPauldron`, `Socket_RightPauldron`, `Socket_OffHand`. There is also `AlinaCombatV2.glb` with `Idle`, `Run`, `BellStep`, `Light1`, `Light2`, `Light3`, `EmberPommelRend`, `CinderCyclone`, `SunburstExecution`, `Slash`; the older `alina_hero.glb` metadata records a 1.755m model, 30-bone rig and 2556 triangles. Treat these as references, not instructions to copy over a working export. Confirm the active rig in the current checkout before making changes.

Keep **both** existing animation systems and fallback assets functional until a separate integration task: `FoundryActorRegistry` / `FoundryAnimationResolver` (generic semantic clips) and `FoundryAlina` (specialized combat clips). Keep existing skeleton naming, sockets, rest pose, weapon alignment, origin and compatibility clips. Additional clips are optional candidates, not replacements. Keep in-place animations; authoritative simulation owns displacement, jump trajectory, damage, attack windows, targeting, resources, combat commands and either future combat mode. Cosmetic event markers must not trigger damage.

## 3. Prototype work order

### A. Editable character / armor / garment

- Duplicate the approved Blender source into a fresh job revision, preserving original armature, animations and rig. Do not build a wholly unrelated skeleton. Create named `BODY`, `ARMOR_RIGID`, `CLOTH_DEFORM`, `BONES`, `COLLISION_PROXY`, `WEAPON_SOCKET`, `PREVIEW` collections as appropriate.
- Refine silhouette, subtle faceted skin/hair, articulated plate clearances, padded cloth/underlayers, leather attachments and localized material wear. Retain practical equipment and identity.
- Create a detachable **short/medium provisional cloak panel** on the established cloak socket, with a pinned collar, stable topology, sensible seams, even quad flow and enough longitudinal/lateral subdivisions for folds (not dozens of rigid disconnected voxel blocks). This is only a reversible test swatch pending Winter's choice; do not finalize garment length/shape. Keep rigid plates parented/skinned appropriately, not cloth simulated.
- Maintain cloak deformation chains on existing cape bones and a clean bone-driven fallback. Design any additional cloth bone chains with stable names and parent links; do not replace existing naming. Use restrained material colors and detail appropriate to the game camera, including a separate CLOTH material where useful.

### B. Original movement studies

Create key-pose contacts and then short animation loops or one-shots. Preserve game timing; durations are proposed preview timings, not new combat balance.

| Priority | Study | Goals |
|---|---|---|
| P0 | Idle, Run, stop/turn | Neutral ready stance; alternating planted feet; opposing torso/hip rotation; cloth lag and decay on stop. |
| P0 | Short jump takeoff, airborne tuck, fall, landing | Foot push-off, leg tuck, believable compression and recovery; keep root at engine-supplied height. |
| P0 | Light 3-hit motion family, guard, hurt | Original distinct strike silhouettes with readable anticipation/contact/recovery and correct sword grip; guard weight shift. |
| P1 | Heavy attack, dash/Bell-Step, aerial attack, plunge, launcher | Momentum expressed through silhouette and cloth follow-through without changing animation-driven world translation or hitboxes. |
| P1 | CinderLunge, EmberPommelRend, CinderCyclone, SunburstExecution | Maintain distinct named lore-compatible move identity; coordinate cape/hem with actual authored motion. |

Use front, 3/4, side and gameplay camera views for key poses, and compare to in-game Alina-scale proxy on a flat plane and a Keystone deck. Do not copy individual reference poses; make original poses appropriate to her sword, armor and current moves. Use both facing directions and report clipping at direction reversals. Prepare a semantic mapping table for existing generic and specialty clip names plus new proposed `JumpStart`, `Airborne`, `Fall`, `Land`, `Dash`, `AirAttack`, `Plunge`, `Launcher` (runtime support for new semantics is a separate engine task).

### C. Cloth physics R&D — compare three approaches

**C1 — Blender offline cloth benchmark (do this now):** use a low-resolution quad simulation cage, pin weighted vertices at the collar/clasp and use collision proxies on shoulders, back, pelvis and thigh regions. Configure gravity, damping, bending stiffness, collision thickness and substeps. Start from rest/pre-roll; run repeatable Idle → Run → abrupt Stop → Jump/Land → Strike → recovery test. Capture several variants (stiff wool, softer cloth); record every Blender setting and bake cache per test. Surface proxy must not snag on decorative buckles. Apply surface detail with deformation from the cage rather than simulation on the dense hero mesh. Keep the original editable simulation setup and a reproducible cache path inside the job.

**C2 — Runtime-friendly skeletal cloth (do this now as a standalone bake/export experiment):** compare the baked cloth silhouette to a small set of existing cape chains or deformation bones driven by sampled cloth motion/artist keys. Bake those transforms into standard skeletal GLB animation clips; export a deterministic fallback with cloth already moving. Keep body clip tracks and cloth tracks explicitly separated in the source. glTF does not transport Blender's live cloth modifier/physics cache into Three.js as live physics. Validate by importing the GLB into a fresh scene; verify that the cloth moves as skinned geometry with no missing animation or vertex weights. Use bounded angles and spring-like lag. Do not rely on Blender-only drivers or constraints in the exported file.

**C3 — Proposed live runtime simulation (design only until Winter answers):** recommend a hybrid: skinned cloth base with optional small secondary spring chains driven after the animation mixer, or a constrained mass-spring/position-based cage when a genuine per-vertex solution is warranted. Assess how a CPU solver would transfer local displacement to the skinned surface, with pinned attachment vertices and simplified capsule/sphere body collision. Avoid direct competition with authored mixer transforms: either additive offsets applied after sampling to separate secondary bones or a distinct deform surface. Fixed-step updates, bounded catch-up, stable damping, deterministic seed/noise, freeze during simulation pause, reset on teleport/reload/character switch, no dependency on FPS or damage logic. Use an off-by-default quality flag and baked fallback; no general-purpose cloth library until measured need. Rain/wind/terrain collision and cloth tearing are later optional, not promised in this pass. Do not implement runtime solver or alter engine until Winter reviews the C1/C2 prototypes and answers above.

### D. Engine integration proposal (documentation only)

Provide small design sketch for renderer-only optional `ClothPresentation` component consuming pose, root velocity, grounded transition, scene wind (if later approved), and `simulationFrozen`. Distinct ownership of bones/offsets; reset/reseed per spawn/chamber; use engine simulation time rather than raw render dt. Root and feet stay anchored to simulation; gameplay bounds do not follow cloth. Separate rig state per hero instance, unload/dispose on renderer transitions. No global mutable material/solver cache; no updates while simulation frozen. Propose an in-game comparison toggle among current asset, baked cloth and live optional mode. Missing new GLB or missing clip returns to the existing approved model/fallback. Include a performance test matrix at 30/60/120 fps render cadence, paused/resumed, camera swaps, snow/rain, rapid turn/dash, aerial landings and overlapping platforms. Distinguish measurements from expected behavior.

## 4. Export / budgets and QA

- Export binary `.glb`, meters, Y-up, right-handed, front +Z, ground-contact pivot sole y=0. Blender is internally Z-up; exporter converts axes once. Verify identity scale/no negative transforms, armature rest pose, root, weapon/equipment sockets, no root-motion tracks moving character across the world. Compare actual height/foot datums to current approved asset and report deviations.
- Existing actor budget from metadata: <=15,000 triangles; use a provisional goal <=8,000 total for this prototype (including cloth, body and held equipment), <=4 material slots where feasible, 1 skin, max 4 weights per vertex, modest texture dimensions 256/512 PNG or WebP according to contract. Report actual figures; don't regress other actors. Choose ~80–200 cage vertices for early cloth R&D then measure; not a final specified cloth resolution. Avoid high-density visible cloth, double sided overdraw or excessive dynamic collision pairs without profiling.
- GLB PBR for cloth (rough, matte), brushed steel and restrained bronze/leather; texture data maps linear, base color sRGB. Keep original palette. No texture copying from inspiration images.
- Run existing Foundry validation and fresh GLB re-import. Check mesh/bone counts, attachment names, clips and durations, weight normalization, normals/UVs, origin/sole/contact, hand/weapon, no missing materials/textures, no unexpected root motion, cage pins and clipping. Verify reproducibility and distinguish simulation cache from what can actually play back in GLB.
- Produce neutral front/side/back/3/4 contact sheet and original game-camera views, moving comparison with C1 vs C2 and rig/control overlays, plus before/after the currently approved runtime Alina (local screenshots only if accessible). At least three short clips/loops: run-to-stop, jump/land, original combo motion with cloth follow-through. Show clear differences in the cloth prototypes, not just more detail on the character. Include the worst clipping pose if any.

## 5. Deliverables and stop gate

Work in a new Foundry subfolder, e.g. `jobs/alina_motion_cloth_01/`, following existing directory conventions. Deliver editable `.blend`, scripted rig/cage/validation/export helpers where useful, simulation settings and cache recipe, GLB prototype `alina_runner_motion_cloth_poc.glb` (never overwrite `alina_runner_va2.glb` / `AlinaCombatV2.glb`), metadata manifest including clips, sockets, materials, bounds, unit/axis, mesh/triangle counts, bone names, collision proxy description and baked/export limitations, preview images/videos, `DECISIONS.md`, and `VALIDATION_REPORT.md`. Document Blender version, render device, inspected game SHA, source revision, tests run, failures and local verification needed. Keep exports in this job folder pending approval. Do not push Foundry binaries or change the game repo from this job.

**Done for this preliminary pass means** the original Alina identity remains intact; movement principles read clearly; cape/cloth prototype visibly reacts to action with bending and inertia; there is both a Blender physics study and a verified skeletal-export fallback; existing game assets/behavior remain untouched; and Winter receives the questions at the top before selecting the final cloth behavior/integration. Stop here for approval, then schedule a separate game-side integration pass.
