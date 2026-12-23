# Project Foundry — Alina Character Artist Commission Brief

**Project:** Ruin Runners of Aressia / Tactics Bell · **Director:** Winter Coker  
**Related job:** [PF-CHAR-05: The Alina Sculpt](PROJECT_FOUNDRY_PF_CHAR_05.md)  
**Date:** 2026-12-22 · **Status:** Request-for-quote / candidate selection only. No hiring, payment, engagement, sharing of private game assets, or permission to integrate is authorized by this document.

## Artist-facing creative brief

We are developing an original fantasy action-RPG prologue with a hybrid volumetric/voxel-influenced environment and original organic stylized 3D characters. We're looking for a character artist to create one signature hero, Alina, against our director-approved original concept sheet. We value a mature, hand-crafted stylized fantasy aesthetic with purposeful planar forms, a strong silhouette, expressive face, believable fabric, sculpted hair and natural adult proportions. The game is shown primarily from a tactical HD-2D / three-quarter camera, but the asset should also hold up in close-up. We are not requesting a copy of any existing game character, licensed outfit, model, or artwork.

### Identity and visual language

- Copper/auburn swept hair into a genuinely interwoven braid; natural facial anatomy simplified into deliberate planes; confident, expressive but not photo-realistic. Avoid plastic doll shape, oversized cuboid head/boots, disconnected primitive facial features and glossy plastic materials.
- Athletic adventurer silhouette consistent with approved artwork: teal tunic, dark blue shoulder cloak, split waist panels in denser material with muted ochre edge, practical leather belts and bracers, restrained steel armor with aged bronze fastenings, natural hands and shaped footwear. Keep broad folds and material distinctions legible from game camera.
- Use concept sheet as the visual target, not dimensionally exact orthographic data. Agree silhouette and garment construction with director; views can differ in generated concept. Scar, asymmetrical pauldron, exact cloak length, accessories and weapon details are provisional. Ask before adding lore-specific details.
- Clothing must support the future animation pipeline: removable cloak and separate split waist panels, plausible attachment points, clearance for hip/knee/shoulder movement and braid. Rigid armor must remain distinguishable from fabric and body. Cloak and waist panel fabrics should feel physically different. No cloth solver, damage system, or animation production required from artist in the base quote.

### Required base quote: original model, materials, editable source

1. Reference-based blockout / sculpt with two optional face or silhouette refinements if needed; director approval of form before details.
2. Clean, game-ready retopology, intentional edge flow at face/neck/shoulder/elbow/hand/hip/knee/ankle, sensible mesh separation, clean normals, UVs and appropriate hidden-surface treatment (no unexplained holes, nonmanifold artifacts or accidental doubles). A high-poly sculpt plus baked maps is welcome if it improves the final look; stylized direct low-poly sculpt also acceptable. No model generated from our reference with a third-party service without prior approval; no unlicensed kitbash or undisclosed stock model.
3. **8,000–15,000 total triangles provisional** including hair, clothing and armor, not a hard floor; lower counts are welcome if equal quality, revision by agreement where justified. Keep one shared skin feasible; aim for four consolidated material roles and modest primitives, without baking mutually detachable cloth into the body. Report actual counts, textures, UV sets, dimensions, source/pipeline.
4. Matte, authored hand-painted/stylized PBR surface treatment. Target one 1K atlas or efficient small set (2K source atlas optional if justified; optimized 1K/512 variant as feasible). Include base color, roughness and normals if baked, metallic and AO where useful. Include or agree vertex-color fallback for current loader. No unnecessary material per plate, opaque shadow baked into vertex colors, or dramatic studio lighting used to disguise geometry flaws.
5. Deliver editable native `.blend` including structured original meshes, sculpt/high-poly source if used, modifiers where appropriate, packed or accompanying texture source/maps, UVs, pivots and transforms; exported neutral candidate `.glb` in agreed scale/orientation and preview images. No dependency on a proprietary paid add-on to open the final Blender project. If external tools are used, disclose them, and supply editable Blender-compatible deliverables. Retain all original native authoring material and agreed source files.

**Separate optional quotes:** (A) weight transfer/skinning to supplied review rig with deformation tests, (B) additional expressions or wardrobe variants only if desired. Foundry can perform skinning, cloth setup, glTF clip validation, runtime checks, and Choreography. Do not make the model-and-texture quote contingent on animation, a custom cloth solver, or a new skeleton. Do not charge for or deliver a replacement game engine/rig. No authored production attack clips required.

### Technical handoff to be agreed before modeling

Director provides the approved concept PNG/JPG, view/camera and scale notes, sanitized neutral rig/sockets if needed, and a single baseline comparison image. Internal PF04 art is a reference for compatibility only; do not sculpt the new mesh out of the previous cube geometry. Reference pose can be an A-pose/T-pose coordinated with Foundry. Existing rig includes 30 original joints and 4 additive waist joints, SwordGrip and braid/cape chains. A different proportion character may **not** directly fit the old rig. Review bind positions against new shape before committing to the sculpt. Do not force cuboid anatomy to fit; if changes are necessary, propose a non-destructive compatible deformation rig/retarget plan for separate approval. Never modify game asset or original rig. Foundry will independently verify source animation timing, actual boot sole bounds, skinned deformation, socket alignment, missing nodes, materials and runtime compatibility; no claimant can guarantee this by simply delivering a GLB.

Reference pack provided only after director approval and on an agreed scope. Include concept sheet, the intentionally sanitized relevant rig/scale contract, camera screenshots and material palette. **Do not send full game repo, story bible, unreleased lore, credentials, or unrelated assets.** Existing source master and baseline rig should be shared only as needed and under agreed confidentiality/access.

## Review milestones and acceptance

| Milestone | Artist deliverable and acceptance evidence |
|---|---|
| 1. Paid sculpt/blockout milestone (if agreed) | Native editable WIP, face and full body front/side/rear/3/4, silhouette in gameplay camera, comparison to concept, optional rig overlay. This is the creative approval gate. Stop if likeness, silhouette, material direction or proportions fail. |
| 2. Retopology and texture | Approved face/body sculpt translated into clean production mesh, wireframe and UV views, actual triangle/material counts, matte body/armor/cloth detail, neutral and gameplay-scale views. Separation of removable cloth and rigid armor checked. |
| 3. Final neutral asset and source delivery | Editable Blender project opens without missing assets, source maps and agreed export, complete asset inventory/provenance, agreed scale/origin and material fallback proof. If skinning quoted, include bent limbs, run/crouch test, shoe/hand alignment and clipping review. |
| 4. Internal Foundry (not artist base scope) | Validate/fit rig, test garment secondary motion, verify canonical clips against original data, validate re-import and game camera, optional candidate only. No direct production integration by artist. |

Agree written scope, revision rounds per milestone (suggest two reasonable rounds), fixed milestone prices, schedule and cancellation/handoff terms before hiring. No payment amount or release condition is binding until director agrees with selected artist/service. Use a mutually agreed payment channel; no request for free finished test assets, no obligation to buy an expensive audition. Treat sculpt milestone as a limited paid work package so director can stop before retopology if form is unsatisfactory, subject to agreed terms. Ask each artist to quote base model/material package and optional rigging independently, estimated time per gate, rights/provenance, and availability. No budget assumed; choose artist only on approval. 

## Artist screening / selection

Request links to actual *game-ready*, rendered stylized humanoid work with wireframes, deformation/retopology evidence and matte hand-authored materials, preferably a face close-up and playable-scale examples. Look for consistent quality between portfolio concept and actual mesh; reject portfolios with only renders, unverified base-mesh provenance, identical generic faces, sculpt-only/no retopo or strong style mismatch. Have applicant identify their own contribution to sample work. Ask whether they can work with Blender-native deliverables and preexisting rig constraints, whether they use generative services or third-party assets and how they handle source files, revisions and permissions. Do not require unpaid test modeling.

Suggested internal rubric: artistic fit/face and silhouette 40%, topology/cloth design and camera readability 25%, source/material workflow 20%, communications/schedule/quote clarity 15%. Compare actual evidence, not marketing. Cost and turnaround are director choices, not automatically the cheapest bid. Obtain multiple comparable quotes if feasible; never publish this request, message candidates, or make financial commitments without Winter's approval.

## Rights, credit and delivery terms to negotiate

Request written agreed terms allowing commercial game use, modifications and derivative asset production, porting, promotional use and distribution in shipped games for the project, with ownership or a sufficiently broad exclusive license as director and artist agree. Clarify transfer of native sources and WIP under milestone/cancellation terms, retained artist portfolio/credit permissions and disclosure/approval of all third-party or generated components. Confirm any marketplace licenses are compatible with intended use and delivery; avoid rights assumptions from possession of a file. Final legal language to be reviewed by the parties as needed. Do not send unreleased assets publicly by default.

## Internal Foundry follow-up

Preserve PF03/PF04/PF05 experiments and source game, product roadmap, original gameplay, lore and both tactical modes. Once the director selects and approves the artist's actual final neutral geometry and deliverables, resume PF05 rigging and validation gates. Reuse exact canonical animation sampler preservation only after verify against source, garment fit and cloth caches as review candidates, no production asset replacement. Advanced wind/wetness/wear and strict freeze remain existing design requirements, not base external artist deliverables. Continue independent asset work in Foundry without commissioning unrelated characters or world props. 

**Current decision:** Winter is leaning toward a commissioned artist rather than repeated procedural modeling; no artist has been selected, scope priced or hired. This RFQ is a preparation draft for his review. 
