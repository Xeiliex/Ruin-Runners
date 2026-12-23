# Project Foundry — PF-CHAR-06: Anatomy, Rigging & Wardrobe Laboratory

**Director:** Winter Coker · **Date:** 2026-12-23  
**Status:** PRESERVED / HOLD — resume only at Winter's direction on the home Mac. This document is not authorization to start an unattended run.  
**Execution workspace:** `~/Desktop/Project-Foundry/jobs/PF-CHAR-06_character_lab/` (confirm actual existing conventions).  
**Parent:** [PF-CHAR-05B](PROJECT_FOUNDRY_PF_CHAR_05B.md) · [Asset contract](FOUNDRY_ASSET_CONTRACT.md) · [Choreography](PROJECT_CHOREOGRAPHY_TECHNICAL_PLAN.md) · [Art production roadmap / Atelier](ART_PRODUCTION_ROADMAP.md) · [Product roadmap](PRODUCT_ROADMAP.md).

## 1. Design pivot and non-goals

Build a character production system capable of dressing and animating Alina, rather than another fully dressed generated model. Preserve PF-CHAR-03/04/05/05B as experiments and retain the approved Meshy high sculpt and concept as silhouette, likeness and costume references. The original 2,176,788-triangle sculpt and 21,874-triangle remesh are not the anatomical foundation. The prior review videos show apparent sword bending, garment/body stretching, color bleeding and weak combat posing; the exact causes need source inspection, not assumptions.

Study the documented principles of Infinity Nikki (independently authored garments, layering compatibility, fabric families, stable secondary movement, artistic shape retention), not its proprietary implementation, likeness, outfits, interface or animations. Our target is original stylized Aressian adventurers in a tactile voxel-influenced architectural world.

No production changes, new inventory/stat systems, story canon, new combat modes, paid asset purchases, external uploads or live solver selection in this work order. Preserve AlinaCombatV2.glb, gameplay authority, save data, approved rig and canonical clip timing. Keep all native art and experimental exports in Foundry; the game repo holds this text work order only. Product roadmap and existing milestones remain authoritative.

## 2. The character equation

Character identity = body template + individually authored proportions/face + skin/eyes + hairstyle.
Outfit = compatible pieces + material variants + layer/coverage rules + accessories.
Performance = semantic animation + pose controls + socket transforms + bounded garment/hair response.
Condition = cosmetic depiction of authorized world/equipment state.

Keep identity, outfit, pose and condition separately editable. One character does not equal one costume. One outfit does not equal one new rig. One item does not necessarily fit every body; fit is explicitly certified per template and morph envelope.

### Proposed workspace

```text
Character_Lab/
  anatomy/         # immutable vendor sources, editable female/male bases, fit templates
  identities/      # Alina's face, build, hair, skin and stable body reference
  rigs/            # control rig, deformation skeleton, retarget and socket maps
  poses/           # neutral and stress poses; action catalog
  wardrobe/        # underlayers, tops, trousers, waist panels, cloaks, boots
  armor/           # separate rigid/articulated plates
  accessories/     # belts, satchels, jewelry, relics, scabbards
  weapons/         # rigid objects; independent of body skin
  materials/      # PBR families and dye/trim masks
  cloth_profiles/ # authoring parameters, pins, collision proxies, bake recipes
  assemblies/     # saved outfit combinations and previews
  exports/        # versioned candidates only
  validation/     # manifests, rig audit, fit and animation tests, human review
```

Keep the original source assets byte-identical, record licenses/URLs, version toolchain and hashes. Use stable item IDs rather than paths as identity. A binary source library can be backed up independently; no unapproved binary or private licensed input in the public game repository.

## 3. Gate A — Anatomy first (the only initial executable milestone)

- Obtain Blender's official Human Base Meshes bundle; start with Body Female – Stylized and Body Male – Stylized, if present. Verify actual bundle license and provenance before use; retain source and filename. Do not start from a blank sphere, primitive anatomy or armored Meshy geometry.
- Confirm installed Blender version, local source baseline, and existing runtime coordinate/frame conventions from actual shipped files. Export contract: right-handed Y-up, meters, +Z front, ground-contact pivot at y=0. Blender authoring axes differ; measure round-trip conversion once, not twice.
- Create editable female and male anatomy .blend masters with coherent closed body volumes where appropriate, intentional quad edge flow at articulation points, correct scale and neutral A-pose, eyes, hands, and feet. Use simple fitted modesty garments for review; no armor, cloak, sword or accessories welded into anatomy.
- Female base is the first deformation target. Male base is a reusable future input, not a second full production character. Preserve original vertex order once a template is released; topology changes bump body version and invalidate unverified fit certificates.
- Use the high sculpt only as an Alina identity/reference layer. Do not shrinkwrap the entire body to armored surfaces. Keep the generic body and Alina identity separate; defer final likeness to after the base/pose proof.

Deliver: `source/Foundry_Female_Base_v1.blend`, `source/Foundry_Male_Base_v1.blend` (or equivalent documented collection), measurements and mesh stats, provenance, multi-view neutral and wireframe renders, grounded sole and joint-landmark overlays. Report open defects honestly.

**STOP A:** ask Winter to approve anatomical style and proportions. Do not advance merely because a mesh imports.

## 4. Gate B — Pose laboratory

Separate ergonomic Blender controls (IK/FK, pole targets, constraints) from the export deformation skeleton. Audit canonical 30-joint baseline and prior 4 waist-bone research; preserve source names/hierarchy/bind/inverse-bind data and timestamps. Do not assume the legacy voxel-proportion rig fits realistic limbs. If it does not, compare a reference overlay and propose an explicit retarget adapter; require director approval before altering any runtime contract. An additive experimental control rig is not permission to alter the canonical runtime rig.

- Female base must pass neutral, walk/run contact poses, crouch, high step, knee lift, deep elbow bend, torso twist, jump takeoff/tuck/land, high/low sword guard and wide lunge. Inspect front, side and rear.
- Establish original motion studies driven from hips/feet through torso, shoulders, wrist and weapon; distinct anticipation/contact/recovery. The movement demo sheet informs energy, not traced frames or costume replication. Do not hide broken skinning with clothes.
- Pose with body only, then modesty layers, then one fitted garment. Validate hands/wrists and rigid SwordGrip test separately. Weapon must not bend, stretch or change length. Report actual local-to-socket alignment and foot contact, not assumed constants.
- Compare neutral, extreme and actual clip samples. Keep body/rig source editable and original actions untouched; record rest pose transform conventions, sampling rate, clip names, durations and actual action identities. Retargeted tests must report deltas; zero ms parity is a goal for legacy tracks, not an assumed result.
- Candidate output GLB is review-only, with lights/cameras/stage excluded. Re-import and verify joint mappings, skin influences, weights sum, finite values, bind transforms and actual deformation.

**STOP B:** pose sheet, MP4 contact and motion studies, rig mapping, ground and sword rigidity report. No garment system rollout until body passes.

## 5. Gate C — Wardrobe laboratory / Atelier bridge

Prototype a minimal wardrobe using *independent* objects sharing a compatible deform skeleton or rigid sockets. Do not fuse meshes or rebind weapons to body vertices.

| Layer / slot | Example | Movement strategy |
|---|---|---|
| Identity | body, face, eyes | body skin / optional future expressions |
| Hair | scalp, copper braid | head attachment, bounded secondary chain |
| Base | fitted shirt and trousers | body skin with transferred and corrected weights |
| Outer | tunic, boots, split waist panels | fitted skin, articulated or simulated sections |
| Protection | shoulder pauldron, bracers | rigid/articulated bone attachment |
| Outer accessory | cloak | multi-point pins, cloth cage or secondary chain |
| Carry | belt, pouches, scabbard, relic | rigid sockets / limited secondary motion |
| Weapon | sword | rigid socket, exact grip |

Garment asset workflow: draft pattern/shape around the approved mannequin, build believable seams and thickness, check rest clearance, transfer weights (manual corrections at joints), author pins and collision proxies, assign independent UV and materials, test pose range, then register fit certificate. Use single surfaces with deliberate thickness where appropriate; intentional cloth open boundaries are not automatically defective topology. Check self-intersections and normals.

Body coverage: hide covered regions of render geometry via a versioned mask (not deletion of source anatomy); keep separate stable collision proxies. Overlapping masks combine only for actual equipped pieces. Recompute on unequip. Never rely on visibility masks alone to conceal exposed clipping. Garment layer ordering is a fit rule, not just render order.

Equipment rules: distinguish attach slot, body coverage, physical layer, and exclusions. For example a long cloak may conflict with an oversized backpack; shoulder plates may require a cloak clearance variant. Unsupported combinations produce a deterministic fallback or fit warning, not destructive edits.

### First assembly matrix
A. Simple camp/test clothing (shirt, trousers, boots).  
B. Expedition (same layers plus cloak, belt, pouches).  
C. Armed expedition (B plus pauldron, split panels and rigid sword).

All three use one identity and same compatible deformation skeleton and animation library. A/B/C are design/test compositions, not new gameplay equipment or canon. Demonstrate selective piece on/off, deterministic outfit save/reload in Blender, unchanged anatomy checksum, no duplicate skeleton, and compatible clip playback. Test combinations in neutral, run, crouch, lunge and landing, with rear cloth visibility. Do not promise arbitrary mix-and-match until pairwise fit rules are evaluated.

### Proposed manifest example (illustrative, not a runtime schema)

```json
{
  "id": "cloak.travel.v1",
  "version": 1,
  "slot": "back",
  "layer": "outer-accessory",
  "fit": { "bodyTemplate": "adult-f-stylized.v1", "rig": "audited-contract-id", "certificate": "pending" },
  "coverage": [],
  "requires": [],
  "excludes": ["oversized_backpack"],
  "attachment": { "kind": "skinned", "pins": ["shoulder_left", "shoulder_right"] },
  "materialFamily": "wool.medium",
  "motion": { "profile": "wool_cloak.v1", "runtime": "pending", "pause": "freeze" },
  "asset": { "candidate": "cloak.travel.v1.glb", "sha256": "pending" },
  "fallback": "approved-base-appearance"
}
```

Actual IDs, sockets, body-region masks, hashes and rig identifiers must be validated against the real project. Store source version, mesh/UV/material/texture counts, units, skin/bind constraints, tested clips/poses, garment compatibility, exported bytes, LOD and provenance. Outfits reference item IDs, never embed clones of character identity. Record fit failures as unsupported rather than silently clipping.

**STOP C:** three assembled outfits, exploded assembly, wireframes, fit report and video of swapping items and same animation. Director approves construction before clothing refinement.

## 6. Gate D — Fabric laboratory

Locked creative choices: mixed fabric, advanced environmental interactions as future direction, hybrid movement, strict tactical-pause freeze. Runtime implementation is not locked by these choices.

- Medium wool cloak: heavier drape, delayed follow-through, damping; preserve designed silhouette.
- Linen waist panels and fitted tunic: folds and distinct inertia, leg clearance.
- Leather belts/panels: limited bending and stretch. Steel and weapon: rigid; no cloth weights.
- Author per-profile mass, stretch/shear/bend, damping, collision thickness, pin groups, simulation resolution and bake recipe. Use body, armor and garment proxies for collision; separate low-res simulation cage from render surface where beneficial. Avoid unnecessary simulations on fitted layers.
- Blender offline comparison: body-only movement vs skin-only garment vs collision-aware cloth simulation, same action clock. Bake and inspect cache; report collisions, deformation defects and whether the selected export actually reproduces motion in re-import. Blender cloth caches do not automatically become glTF skeletal animation; use a validated representation (e.g. fitted bone tracks), preserve editable simulation source, and label approximation limits.
- Test standing settling, acceleration/deceleration, turn, sprint, jump/landing, full sword swing, cloak/wall clearance where feasible, wet/dry authoring study. No live gameplay rain, fire or frost implementation. Future runtime wind and garment-state inputs must be bounded, deterministic when applicable and strictly freeze on tactical pause. No hidden wall-clock updates or solver catch-up on resume.
- Review garment pin points; ensure garment does not drag legs/body, armor stays rigid and sword is rigid. Re-test assembled outfits when profiles change.

**STOP D:** side-by-side MP4 clips, comparison with prior experiments, actual exported playback or explicit export limitation, performance/complexity notes, proposed runtime trade-off. Do not choose a final solver without Winter.

## 7. Larger concept (design backlog, not executable scope)

### Shared identity and fitted equipment
A small family of adult body types and original facial identities can support companions, NPCs and enemies; meaningful variation from proportions, posture, skin, hair, worn clothing and materials. Body-template morphs need certified clothing fit and compatible rigs; do not make all companions identical or auto-fit every garment. Armor plates and belts should reference anatomical landmarks. Alina's copper braid, teal tunic, navy cloak, split ochre-edged panels, practical steel and weathered leather remain reference direction. Maintain individual posture and authored movement identity for future characters.

### Gameplay and appearance remain independent
Existing game equipment/state/save systems are authority. Later Atelier integration maps existing equipment IDs to compatible appearance pieces; no new stat balance, collision or inventory semantics. Runtime candidate draws one per-actor skeleton, skin meshes, rigid socket meshes and bounded cosmetic state; asset caches may share immutable geometry/material inputs, not actor pose or mutable material instances. Avoid per-frame assembly and skeleton allocation. Cache/preload where appropriate; retain fallback on missing asset or invalid fit. Use current Choreography semantic action ID/elapsed clock, not render time, for combat and garment tracks. Root motion and hitboxes remain simulation-owned; cloth cannot cause damage.

### Environmental history on clothing
Longer term, use the existing world material/environment philosophy for textile presentation: moisture/darkening, snow accumulation, dust, scorch, repaired seams and wear; store only authorized/meaningful persistent state, not arbitrary per-vertex damage. Different materials react differently (wet wool vs leather vs steel), and weather-driven cosmetic changes must not create unauthorized stealth, protection or thermal modifiers. Gate mechanics separately. A repaired travel cloak may eventually tell a story without an explicit quest marker: character appearance becomes a small-scale palimpsest. No new lore or mandatory discovery is approved here.

### Material authoring and scalability
Reuse textile material families with base color, roughness, normals, optional weave/trim/dye masks. Use constrained, original palettes, readable stitching and selective geometric folds; no generic plastic shine. Budget per assembled look, not per garment alone: skin count, draw calls, triangles, texture memory, animation data and GPU/CPU frame percentiles. Compare in Mossbound Tollhouse at same preset/camera/hardware before approving a budget. Hero 20–35k triangles is a discussion starting point, not an override of the asset contract; measure, justify and seek approval. LODs/atlases/merging can be evaluated later without destroying source modularity. No expensive dynamic cloth on all NPCs by default.

## 8. Deliverables and acceptance matrix

Every stage: editable .blend, source/license/hash manifest, reproducible scripts where useful, per-object topology and material metrics, named validation outputs, actual review renders/videos, stop status and limitations. No generated experiment overwrites game files.

| Test | Required evidence |
|---|---|
| Body integrity | neutral and wireframe renders; actual topology, normals, no unintended holes/degenerate geometry |
| Rig | bone correspondence, measured bind/rest pose, skin weights, ground origin; source baseline unchanged |
| Pose | front/side/rear extreme bends, foot contact, hands and joints visibly plausible |
| Modularity | three outfits, independent removals, unchanged base checksum and same animation contract |
| Armor / weapon | rigid blade length and socket alignment across sampled frames; plate clearance |
| Cloth | independent movement, collision/pin behavior, settling and replay, no obvious body distortion |
| Materials | controlled color regions, correct UVs and PBR channels; no cross-boundary color bleeding |
| Export | reimported GLB, named clips and durations, visible deformation; disclose unavailable runtime features |
| Pause / gameplay | proposed design and test plan; actual runtime proof deferred to authorized integration |
| Art | Winter approves likeness, silhouette, movement and game-scale readability before promotion |

Proposed later sequence: PF-CHAR-07 reconstruct original Alina on certified foundation; PF-CHAR-08 choreography; PF-CHAR-09 optional versioned runtime wardrobe integration under Atelier; PF-CHAR-10 environmental appearance research. IDs and scope are proposed, not edits to the product roadmap. The Mossbound Tollhouse vertical slice remains the integration gate; no broad roster expansion.

## 9. Return-home checklist (do not execute unattended)

1. Pull latest main with a clean working tree; record SHA, read this order and master roadmap.
2. Locate original Foundry sources and verify Blender version. Preserve completed experiments.
3. Download/verify the official body bundle on the Mac; start only Gate A.
4. Confirm the intended body stylization (adult heroic natural proportions vs slightly exaggerated), facial identity direction and neutral pose. Review unarmored anatomy before clothing.
5. Send new assets, screenshots, metrics and blockers back for approval. Do not automatically proceed to B/C/D or promote to game.

## References

- [Blender Human Base Meshes bundle (official)](https://download.blender.org/demo/asset-bundles/human-base-meshes/)
- [Blender asset bundle documentation](https://developer.blender.org/docs/release_notes/3.6/asset_bundles/)
- [Blender Studio stylized base mesh training](https://studio.blender.org/training/stylized-character-workflow/base-meshes/)
- [Blender cloth examples: pins and collisions](https://docs.blender.org/manual/en/5.0/physics/cloth/examples.html)
- [Epic Games developer interview: Infinity Nikki](https://www.unrealengine.com/developer-interviews/behind-the-scenes-of-infinity-nikki-tracing-a-glamorous-turn-to-an-unreal-open-world?lang=en)
- [Apple Developer interview: Infinity Nikki material and cloth systems](https://developer.apple.com/news/?id=9mgkwjnm)
- [Three.js documentation](https://threejs.org/docs/)

**One body, many outfits, one compatible motion foundation. Alina is the first dressed character, not the last character built from scratch.**
