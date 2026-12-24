# Christmas Push — Ruin Runners / Tactics Bell
**Date:** 2026-12-24 · **Directive:** Springboard to Christmas playtest, not a release.  
**Director:** Winter retains creative approval; Foundry/ChatGPT coordinates art, work orders and acceptance; new worker ("Alina-facing worker", confirm actual handle) handles stage composition; Antigravity performs bounded engine integration/verification. Workers coordinate through this document and review branches; no presumed direct access between assistants.  
**Baseline reviewed:** `78caa1cb39401690505cca468ff7556a82f82048` (Kiln identity); re-pin current main before each job.  
**Protect:** [Product roadmap](PRODUCT_ROADMAP.md), [Art roadmap](ART_PRODUCTION_ROADMAP.md), [World art direction](WORLD_ART_DIRECTION.md), [Foundry contract](FOUNDRY_ASSET_CONTRACT.md), [PF-CHAR-06](PROJECT_FOUNDRY_PF_CHAR_06.md), [Choreography](PROJECT_CHOREOGRAPHY_TECHNICAL_PLAN.md). Neither a reset nor a wholesale rewrite. No new canon, progression, hit windows, inventory, save schema, monetization, or combat-mode policy.

## Mission

One convincing playable ruin, one stronger character foundation, and a reusable visual language. The six recent stage identity passes are useful scaffolding; stop broad rollout until a human same-camera playtest confirms architectural depth. More generated props, repetitive platforms, saturated biome palettes and numerical triangle counts are not the goal.

## 1 — Readback of current implementation

Since PF-CHAR-06 was preserved, 11 commits have added a StageSpec editor, shared kit renderer, landmarks/props, a forest instancing pass, foreground depth and differentiated stages (Scar, Watchtower, Granary, Abbey, Kiln). Source inspection at the baseline, not a live screenshot/benchmark:

- Six StageSpecs exist; 14/14/16/17/18/16 pieces for Tollhouse/Scar/Watchtower/Granary/Abbey/Kiln respectively, all six have zero free rects and five zone banners. Common traversal pieces still recur. Tollhouse has four gatehouse balconies; Granary five rear wall walks and four collapsed ledges; Abbey four arch spans and three gatehouse balconies. Granary and Kiln have straight bends. This is evidence for shared visual rhythm, not proof that every room looks the same.
- `src/game/stagekit/kitRenderer.ts` renders procedural decks/supports and then async GLB overlays for many same pieces. Several assets use bbox fitting to overall height/width; the bounding-box top is not necessarily a playable deck (e.g. parapets, broken crest). The fallback geometry is still present after successful asset load. Inspect double surfaces, incidental overlaps and whether actual asset deck meets the authoritative rect, rather than presuming source findings are reproduced defects.
- `src/game/stagespecs/stageSpec.ts` owns generated platform rects, including piece scale and optional y-overrides. Editor has hardcoded 4800-length Tollhouse view; multi-rect y override currently collapses the distinct levels into one y, while stair renderer uses each r.y; inspect/test before changing. The reachability graph is a broad heuristic with full ground as node, not a real movement/collision test. Its draw-call estimate is not a profiler.
- `src/game/stagekit/foregroundDepth.ts` adds seeded foreground silhouettes and theme-specific colors. Good for parallax framing, but foreground dressing cannot by itself create spatial rooms. Do not put new near-camera art in combat visibility.
- World art direction lists previous harvest, quality gates, and deferred flags. Revalidate any new assets against actual game scale, palette, license, origin, geometry/material cost and text rejection; do not assume the reported Meshy credit balance is current.
- Existing procedural and Foundry paths are valuable and should remain available as fallback. Mutable/destructible instances demand special care: do not conceal, duplicate, bypass or change authoritative persistent damage state.

## 2 — Jobs, ownership, and concurrency

| Priority | Worker | Work | Gate |
|---|---|---|---|
| P0 | New worker / Alina-facing | Christmas Stage Composition, Mossbound Tollhouse ONLY | Four or five same-camera approach/route captures and no gameplay drift |
| P0 | Foundry / ChatGPT + Winter locally | PF-CHAR-06A (anatomy) and limited environment connector proof | Neutral editable body source / source provenance; independently review connector |
| P1 | Meshy operator (Winter or designated worker) | At most 2 initial environment candidates; prompt restrictions below | Asset intake, compare existing vs candidate, no batch spend |
| P1 | Antigravity (constrained for 24h) | One narrow integration/verification checkpoint | Source/rect/damage freeze tests; live toggle/screenshots and bounded frame regression |
| P2 | All / director | Review accepted work and package Christmas vertical slice | Human approval, clean main, report actual limitations |

The stage worker cannot edit shared character work; Foundry cannot alter gameplay renderer/physics. Antigravity must not regenerate assets, restyle every stage, implement new systems or touch work in progress. Use separate branches or independent local Foundry directories. Before each commit fetch latest main and record SHA; do not overwrite another worker's files. Only push the agreed checkpoint; no force pushes. New worker first, Antigravity after handoff. Stop at first review gate.

## 3 — Stage Composition job (copy this section to new worker)

**Scope:** one Tollhouse route, presenting the existing authored ruin as coherent rooms. Review current localhost before changes. Capture same default camera/frame at five beats: entry (0.08–0.16), gate/threshold (0.20–0.30), crossing (0.40–0.57), courtyard/combat (0.62–0.76), final guard/reliquary approach (0.82–0.92). Fractions are initial review locations, not new events or canon.

Composition principles:
- **Foreground:** near dark, asymmetrical partial ruin silhouette, roots/stone below sightline; deliberate gaps for combat.
- **Playable middle:** ground route plus visibly supported ledges attached to actual building. Show the underside, battered footings, retaining walls and stairs; avoid floating identical platforms or prefab-on-ground appearance.
- **Rear architecture:** rooms and passages, not evenly spaced objects. Connect repeated modules with wall returns, broken cornices, recesses, buttresses and coherent masonry courses; maintain meaningful vistas behind a ruin. Alternate compressed threshold -> broad court -> compressed vault/arch -> release; not a continuous flat row.
- **Deep background:** a distant silhouette, fog/contrast falloff and sky gaps differentiate rooms. Avoid dense layer of same-size trees or uniform colored wash. Use existing atmosphere controls, no new heavyweight post FX.
- **Micro history:** old door sockets, filled arch, broken beam ends, repair mortar, damp line, erosion and sparse salvage; purely visual, no new interactables or text/secret labels. Preserve existing reveal range, required paths and lore canon.
- **Readable action:** negative space around player, enemy windup and landings. Architecture supports gameplay, never hides it. Check both facing directions, combat effects and high/low platforms in actual camera.

First produce a baseline annotated review + diagnosis. Then draft only a reversible visual variant using existing assets and verified stage-contract-safe placement (stage editor if applicable). No blind changes to gameplay rects, zones, bends, world length, physics, enemy placement or save instance IDs. If visual-only placement cannot be expressed by existing StageSpec, propose narrowly isolated presentation layer with explicit anchor/datum — do not overload gameplay piece IDs. Document actual contract and before/after hashes of authority inputs. If assets cause collision discrepancies, report; do not hide with an invisible new collider.

Deliver: branch/commit, exact changed files; before/after five matched frames and short traversal MP4 (actual game); stage/kit placement overlay; loaded/missing assets, actual actor contacts and reveal/occlusion tests; baseline/post actual draw calls and CPU/GPU frame percentiles same graphics preset. Report any untested hardware or incomplete clip. Avoid claiming performance from estimated calls.

**STOP:** not all twelve stages. Winter/Foundry approve Tollhouse first, then propose applying grammar to one contrast biome (Granary or Kiln).

## 4 — Foundry environment job PF-KS-XMAS-01 (review-only)

Create a background architecture connector rather than another isolated landmark: modular recessed limestone arcade bay with grounded plinth, continuous courses, carved arch/jambs, asymmetric broken upper line and damp/moss base. A recessed back wall provides genuine depth instead of painted darkness; no secret opening, interaction label, collision, deck or implied route. Connect to neighboring wall/terrace at same datum and avoid occluding lane.

- Original editable Blender geometry; 4.8m nominal width, ~3.9m height, ~1.5m depth; Y-up export, +Z front, base Y=0. No terrain disc. Matte weathered limestone, sparse moss, dark timber/iron historical traces. Single render mesh/material preferred, vertex color candidate acceptable for review if loader preserves it; texture-backed adapter option only if needed; no baked text.
- Re-import GLB; log actual bounds, triangles, bytes, material/vertex color channels and names. Preview front/3/4 and compare actual game camera against existing architecture. Review-only asset, no production commit or new collider until accepted.
- If it doesn't beat existing geometry, keep as reference for Meshy or manual refinement, not additional clutter.

## 5 — Meshy allocation: connector pieces, not complete levels or dressed people

No purchase, auto-submission or credits spent by this directive. Winter controls account. First compare current assets; only generate if missing.

**M1 — Tollhouse broken connecting wall / arcade return**: Single modular segment of an ancient borderland limestone tollhouse, one recessed blind arch with deep reveal, continuous staggered masonry courses, thick buttress/return at one side, broken stepped upper edge, dark timber socket traces, lichen and damp moss at base. Width about 4.8m, height about 3.9m, depth 1.3m, flat sole, no floor disk, no doorway implying traversable entrance, no ground terrain or other props. Warm muted weathered limestone, rough matte stone, selective charcoal crevices, subtle moss. Read from 3/4 side-view game camera. No text, letters, logos, saturated green, smooth toy gloss, modern objects, ornate new heraldry.

**M2 — Abbey drowned wall return (hold until M1 review)**: Single thick ruined processional wall return with recessed blind window, broken sill and stepped footing, waterline damage, dark slate/limestone, subdued algae stain on base. No water plane, landscape, characters or signs; neutral grounded sole, same miniature scale and matte stylized palette. No inscriptions, saturated teal, gilding, glowing crystals or cathedral diorama base.

Use a single candidate each, not full-stage mesh. Export editable/source format where available plus GLB and textures; record generation ID, actual license, mesh budget, texture pixels, material count, bounds, no text. Keep private source local, validate post-normalization; no public publication without rights and review. Hold or reroll only after director review. No Meshy character generation until neutral base pipeline passes.

## 6 — Antigravity scarce-time job (after stage worker evidence)

1. Read baseline and worker patch. Confirm actual repro first (duplicate surfaces/float, deck seams, wrong asset fit or pivot). Do not implement unobserved hypotheses.
2. Fix one proved blocker: audited local deck anchor / fallback overlap / loading-state swap. Keep procedural contact geometry wherever authored asset does not match deck. For mutable pieces unique instance identity and persisted severity must still affect every visible representation. No global bbox-as-collision fallback.
3. Test multi-level stair override parity if relevant; do not change authority semantics without explicit approval. Add fixture that samples visual and rect top at each tread, including fallback, asynchronous load and failure. Keep separate review branch and toggle if needed; no save migration.
4. Run `npm run lint`, `npm run build`, existing relevant named verifier(s) and actual room smoke. Test fallback asset absence, teardown/re-entry, pause and same action timing. Capture baseline/post same scene actual render stats and short motion clip; no synthetic zero-ground claim.
5. Stop after one reviewed patch, report unresolved gaps. Do not use remaining quota expanding staging, character pipeline or changing combat.

## 7 — Foundry character track (parallel locally)

Winter has returned: PF-CHAR-06 is released from hold **only for Gate A**. Start from official Blender Human Base Meshes bundle, select stylized adult female and male bases, verify provenance, preserve original. Do not generate another armored Meshy body. One primary female base, male reusable future reference; anatomy, face, eyes, hands, feet, neutral A-pose and unit/origin review in fitted modesty underlayers. No automatic promotion, no rig replacement. Audit actual 30-joint and prior additive 4-joint contract after body proportions approved. Pose/wardrobe gates remain sequential. Existing Alina visual stays in game meanwhile.

Deliver editable .blend, wireframe and three-quarter/front/side, scale/sole, topology, licence, base template version and any defects. Winter approves before moving to Gate B; no final outfit/cloth solver yet. Independent local source workspace retains earlier experiments.

## 8 — Christmas checkpoint schedule

**First 2 hours:** three worker handoffs, current main pin, playable baseline captures; Gate A source intake; connector/P0 art review.  
**Next 4–6 hours:** new worker develops visual composition only; Foundry prepares intermediate art + garment-free base review; Meshy M1 only if real gap; return evidence to director.  
**After approval:** Antigravity narrow integration/repro (small commit).  
**Christmas review:** same-camera playthrough plus first body review, compare to baseline, confirm roadmap and safe fallback. If any task slips, preserve stable branch, do not promote rejected candidate simply because date arrives.

**Success is one stage that feels like a place, one character foundation worth dressing, and a repeatable workflow.** Keep the existing game playable and the world intact.
