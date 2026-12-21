# Ruin Runners — Art Production Roadmap
**Design checkpoint:** 2026-12-21 · source reviewed at `4ae7d91`
**Status:** approved direction to investigate; production approval stays with Winter. This document coordinates existing systems and work orders, not a second engine roadmap.

## The target

**A tactile, destructible architectural world inhabited by expressive, physically grounded characters.** The story must stay recognizably Tactics Bell. The move sheet at `src/game/move-reference.jpeg` informs original posing, momentum and garment motion; it is not a costume, character, animation-frame or VFX tracing specification. Continue Alina's identity from `alina.jpeg`, lore, and the accepted character model. Architecture remains faceted/voxel-influenced (fine-scale masonry, timber, metal, irregular weathered silhouettes); characters use articulated meshes and selective smooth skinning where it improves motion. Do not force cloth, faces or elbow joints into architectural voxel dimensions.

The aim is not more triangles everywhere. Each frame should communicate place, character, readable gameplay and consequence. Keep an intentionally narrow art gate: **one playable, polished Mossbound Tollhouse sequence** before distributing expensive new systems to the entire campaign.

## Permanent design pillar — Project Palimpsest

**Every good game deserves a few things that players discover for themselves.** Aressia must contain more than the player is required to experience. Curiosity, observation, experimentation and accumulated knowledge are legitimate gameplay mechanisms. The objective is not to make the prologue open-world, but to give its existing ruins and camp the density, history and optional discoveries of a much larger world. Two players should be able to finish the same campaign and have genuinely different stories to tell.

A palimpsest is a document in which traces of earlier writing survive beneath later writing. Treat Aressia as a historical palimpsest: construction, occupation, conflict, abandonment and recovery leave overlapping evidence. Build a coherent history before hiding an object or route. Secret placement must make sense even if nobody finds it.

## Start here — handoff to Antigravity and Foundry

Pull current main and record its SHA. Work on separate, reviewable checkpoints; never commit generated experiments over accepted assets.

| Order | Owner | Deliverable / stop condition |
|---|---|---|
| 1 | Game worker | Choreography A: prove/fix elapsed animation time, action restart, pause and cosmetic event cursors. See the exact work order in the [technical plan](PROJECT_CHOREOGRAPHY_TECHNICAL_PLAN.md#3-implementation-work-orders-and-dependency-gates). No new rig required. |
| 2 (parallel) | Foundry | Reversible Alina rig + motion contact sheet and an environment kit prototype using the existing job files. Keep editable .blend sources and versioned export manifests separately. |
| 3 | Winter | Review original character poses, environment comparison, and answer the six [cloth questions](PROJECT_FOUNDRY_ALINA_MOVEMENT_CLOTH_JOB.md#important--ask-winter-when-he-gets-home). Stop final garment/solver selection until answered. |
| 4 | Game worker + Foundry | Integrate one optional candidate in Mossbound Tollhouse; preserve shipped models and gameplay. Align feet, sword sockets, collision/deck datum and clip events in the real camera. |
| 5 | Winter + game worker | Record the acceptance matrix below and approve or revert candidate by candidate. Only then broaden to other regions or heroes. |

**Do not start Atelier, Atmosphere, Antiquity, Bestiary, Resonance or Palimpsest as independent engine rewrites.** They are downstream art passes. Do not implement every pass in one prompt or merge unreviewed prototypes by default.

### Required return from each worker

- SHA/branch, changed files and specific task IDs; identify any unresolved blockers.
- For art: editable source, versioned GLB/metadata, re-import validation, camera-scale stills or clips.
- For engine: lint, build, named verification scripts with actual results, and same-scene before/after performance evidence when hardware is available.
- State what was not tested. Keep player saves, combat authority, lore, and both real-time-with-pause and turn-based support intact. Push only the agreed checkpoint.

## Production control

| Project | Purpose | Existing foundation / deliverable | Next gate |
|---|---|---|---|
| Keystone | Grounded traversable architecture | Phase I three Tollhouse assemblies; Phase II six-theme procedural extension; environment Foundry job already supplied separately | Live review all themes, then authored kit in one benchmark |
| Foundry | Definitive Alina, clothing and cloth R&D | [Alina movement/cloth job](PROJECT_FOUNDRY_ALINA_MOVEMENT_CLOTH_JOB.md) | Winter's garment/solver choices; approved poses and exported candidate |
| Choreography | Original combat motion and animation authority | [Technical plan](PROJECT_CHOREOGRAPHY_TECHNICAL_PLAN.md) | Resolve timing, action identity and grounding before new clips |
| Atelier | Modular equipment, garments, appearance | `ModularCharacter.ts`, equipment sockets, current gear/save and material systems | One body, three compatible gear looks, functional swap |
| Atmosphere | Cinematic light and readable compositions | Existing sky, fog, shadows, bloom, tilt shift, render-quality controls | Repeatable fair A/B captures on actual hardware |
| Antiquity | Ruin-specific visual storytelling | Voxel story props, architecture kit, landmark registry, world facts | One coherent inhabited-then-ruined Tollhouse location |
| Bestiary | Enemy movement identities | Foundry actor registry, creature/boss assets and telegraphs | One scavenger and one nonhumanoid reference encounter |
| Resonance | Distinct visual/audio grammar of material magic | MaterialRegistry, ResonanceSimulation, EnvironmentalState, persistence and recovery | One existing legal material reaction demonstrated clearly |
| Palimpsest | Layered exploration, hidden history and systemic discovery | Keystone, Antiquity, existing secret entrances, world facts, material rules and persistent scars | One optional clue-to-discovery chain in Tollhouse, approved before implementation |

## Workstream briefs

### P0 — Keystone + Foundry
Environment: retain the three accepted benchmark compositions, author modular glTF pieces in independent Project Foundry workspace, use semantic attachment sockets, keep the curved deck/collision datum engine owned. Test all Phase II regions (including short contracts) for stacked-platform overlap, cutaway readability, traversal, snow, and nearby landmarks. Existing one-/two-platform chambers and camp were deliberately excluded from Phase II. Do not roll out authored geometry to every scene until its first integration is accepted.

Character: do not overwrite the currently shipped assets. Produce editable Blender rig, skin weights, a provisional detachable garment, motion studies and Blender cloth/baked bone comparison. The reference suggests expressive waist panels, sweeping motions, braced stances and aerial tucks; Alina gets an original blue/silver practical silhouette, auburn braid, tailored cloth/armor layers. **When Winter gets home, ask him the six questions at the top of the existing Foundry job before final garment/solver approval.** Do not presume the live solver, cloak length, fabric weight, pause policy, or final animation aesthetic are approved. Work now on reversible prototypes.

### P1 — Choreography
Design each hero's motion from their own personality/equipment, not simply animation playback-speed variants. Alina: agile, planted sword mechanics; Garren: deliberate armored weight; Sareth: directional scout mobility; Vespera: deliberate casting shapes. Those are proposed movement studies, not changes to combat balance. Start with Alina. Capture anticipation/contact/recovery, light chain, heavy branch, dash, launch/aerial/plunge, landing, hurt and idle/run/turn. Original weapon trail geometry must follow the displayed blade without driving hitboxes. Match existing authoritative move rules. Detailed integration plan and concrete code gaps in the companion technical plan.

### P1 — Atelier
Existing save fields already derive weapon tier/rarity, armor tier, cloak eligibility, headgear and aura. Reuse those mappings. Make a wearable manifest mapping gear IDs/visual variant IDs to skeleton/attachment socket, material family, optional cloth cage/bone group, exclusions, and compatible rig version. Prototype:
- Skin/underlayer: stable deforming body.
- Rigid shoulder/shin plates and guards: rigid bone attachments, range-of-motion clearance.
- Fitted garments and split waist panels: skinned cloth, selected simulated sections.
- Cloak, braid: independent bounded secondary movement.
- Sword, scabbard, belts and pouches: sockets, rigid or deliberately limited movement.

Three test appearances (baseline, reinforced, gilded) from existing gear semantics; don't introduce stats or inventory items. Build standardized fitting mannequin and clip contact sheet. Validate on both facing directions, crouch, wide lunge, jump, hit, seating on upper deck. No equipment penetrates grip, joints, body, or another attachment unacceptably at the gameplay camera. Preserve save compatibility and let missing visual exports use approved fallbacks. Foundry sources remain independent.

### P2 — Atmosphere
First balance silhouette/readability in ordinary lighting: character faces and weapon edges readable both at noon and under an arch. Current Three.js scene uses ACES tone mapping, fog, directional/hemisphere fill, rim lighting, contact shadows, bloom, tilt shift, biome palettes. Tune existing controls; don't add full-screen ray-marched fog, costly dynamic lights, or extra post passes before measuring them. Establish light hierarchy: key/fill, local material response, short-range points near narrative landmarks, intentional background atmosphere. Restrict bloom/emissive to useful sources. Never blur hit telegraphs, the landing plane, interactable silhouettes or opponents. Add cheap local shafts or mist only as optional work with measured baseline. Freeze gameplay; weather/cinematic decorative motion policies documented separately. Capture identical cameras, exposure, resolution, quality and scene state with effects on/off.

### P2 — Antiquity
Design a location's history before adding props: intact-plan sketch → function → occupation → damage event → current scavenger/ecological traces. Use role-based groups (structural, narrative, navigation, dressing), material families and shared atlas, seed stable placements. No new canon or mandatory quest requirement. Begin with Tollhouse merchant/arcade/loading deck connection: ledgers/weights, closed storage, fractured gate and traces of abandonment, only where lore allows. Other prospective families:
- Granary: damaged storage bins, sacks and flood marks.
- Watchtower: supply and defensive remnants.
- Abbey: ruined religious architecture, restrained material and ritual remnants; check canon.
- Kiln: heat-worn stone and machinery, compatible alchemical traces.
- Cave approach: geological and weather cues, preserve finale concealment.

Derive actual stage-specific narrative from `lore.ts`, `dialogue.ts`, `data.ts`, WorldFacts and narrative reveal matrix, not theme name alone (multiple stages share a theme). Preserve existing chest/door coordinates, route clarity, collision/cover authority and saved scars. FoundryLandmarkLoader already gives stage-specific landmarks and safe lazy loading; extend it only where needed. No premature Stillbell imagery or fictitious true Bell lore.

### P3 — Bestiary
Current registry includes many creature/boss role-specific assets; not a blank slate. Audit actual gameplay roster and named boss eligibility, clip inventory, attack windup, response and model scale in game. Select one ordinary scavenger and one fen creature as contrast; key-frame silhouettes and author original movement appropriate to anatomical structure. Preserve existing attack timing and warnings, distinguish defeat/hurt from active windup, no presentation-only damage. Telegraph length/color/shape must remain readable. Prototype one boss attack after ordinary enemies pass; no wholesale asset replacement. Use stable actor manifest, versioned rig and same performance equipment/cloth gates, with cheaper LOD for background or crowds.

### P3 — Resonance
Build the aesthetic around existing causal rules, not a new magic system. MaterialRegistry defines timber embrittle, damaged/wet stone fracture, iron conduction, bronze amplification, vegetation desiccation, crystal storage. Their durations, conditions and resource costs are already simulation-owned. See [MATERIAL_INTERACTIONS.md](MATERIAL_INTERACTIONS.md), [BATTLE_SCARS.md](BATTLE_SCARS.md), [NARRATIVE_REVEAL_MATRIX.md](NARRATIVE_REVEAL_MATRIX.md). Reuse typed ResonanceEvent results; rejection is a distinct readable response and does not look like successful magic. Suggested original visual studies: timber stress seams, stone fracture following existing damage, bounded directional iron pulse, restrained bronze standing-wave response, vegetation changing silhouette/moisture, crystal holding/releasing energy. Specific motifs are proposals only. Sound designer develops different original material resonances, with accessibility equivalents. Never add VFX-driven damage, reveal the Stillbell, equate fake bells with true Bells, introduce resource costs, or imply unsupported material interaction. No recursive amplification; state remains persistent under existing policies.

### Cross-cutting — Project Palimpsest

Apply the discovery pillar to art and level reviews now; implement its first optional encounter only after the existing vertical-slice gates and director review. This is a design principle, not authorization for a new quest system, open-world conversion, or lore reveal.

| Discovery layer | Player experience |
|---|---|
| Surface | Main route, visible enemies, clear goals and accessible essential information. |
| Exploration | Optional niches, concealed chambers, alternate routes and credible traversable architecture. |
| Observation | Architectural anomalies, unusual sounds, inscriptions, material distinctions and traces of past use. |
| Experimentation | Discoverable combinations allowed by the existing material, resonance, weather and destruction rules. |
| Understanding | Earlier evidence becomes meaningful in light of later discoveries, without premature Bell revelations. |

**Design rules**
- Curiosity is rewarded; not every secret needs loot, an achievement, a marker, or an immediate explanation. Knowledge, vistas, alternate routes, atmosphere and small moments of delight count.
- Give observant players fair, diegetic evidence. Never rely solely on color, audio, hidden pixel hunting, or inaccessible controls; accessible hints remain optional and equivalent.
- The mandatory campaign remains legible and completable without exhaustive exploration. A missed secret must not silently invalidate progression, lock out required lore, or punish an ordinary playthrough.
- Optional discoveries can change with world state and revisit conditions where existing persistence and recovery rules support it. Use stable IDs, saved state and existing reward-once policies; no duplicate rewards, permanently blocked critical routes or cross-slot leakage.
- Prefer a few authored, coherent discoveries and reusable existing rules over clutter, random loot or hand-scripted exceptions. Environmental evidence may be subtle; actual interactions and outcomes must be consistent.
- Preserve Tactics Bell canon, the Seven Bells' mystery and the prologue reveal order. Check [NARRATIVE_REVEAL_MATRIX.md](NARRATIVE_REVEAL_MATRIX.md), [WORLD_PERSISTENCE.md](WORLD_PERSISTENCE.md), [MATERIAL_INTERACTIONS.md](MATERIAL_INTERACTIONS.md), [BATTLE_SCARS.md](BATTLE_SCARS.md) and [ENVIRONMENTAL_RECOVERY.md](ENVIRONMENTAL_RECOVERY.md). New canon, consequential branching or any true Bell revelation requires Winter's approval.

**First candidate — Mossbound Tollhouse (proposal, not implemented)**

1. Inspect the existing Tollhouse layout, authored landmarks, secret entrances and narrative gates. Reuse an existing optional alcove/route rather than inventing another quest or expanding the map.
2. Sketch one clue-to-discovery chain: historic construction evidence (e.g. a blocked stair, drainage trace or unusual fitting) gives a reason to investigate; an existing supported navigation or environmental interaction reveals a coherent optional result. A later revisit or learned fact may reinterpret that evidence, only where existing state permits.
3. Foundry supplies reversible clue/architecture studies and readable camera-scale previews. Game worker verifies the route's actual collision/interaction authority, available material reactions, persistence and keyboard/controller access before implementation.
4. Review two unassisted play paths (direct and curious), then a revisit/save/reload. Both must complete the required route; the curious player should infer the optional discovery without a mandatory marker; state and rewards remain correct across save slots. Verify equivalent non-audio/non-color cues and current combat-mode compatibility. Report missed clues, false affordances, frame-time differences, and any need for new mechanics separately.

Keep proposed solutions, exact secret locations and late-game reveals in developer-facing work orders rather than player-facing menus, guides or public patch notes. The title-screen Easter egg is an existing example of optional delight, not a gameplay precedent for granting cheats.

## Integrated vertical slice acceptance (long weekend)

**One stage, one hero, one route, one encounter.** Use Mossbound Tollhouse gameplay and the existing training yard where helpful. First record current main as baseline, then compare each addition independently. Not a promise to complete every project over the weekend.

| Gate | Evidence to capture | Owner / dependency |
|---|---|---|
| 0 Baseline | Pinned SHA, target hardware/browser/DPR, menu and idle, route/camera bends, clip inventory, telemetry JSON/CSV | Game worker + Winter |
| 1 Art | Alina original pose sheet/turntable; grounded clothing structure; one architectural composition with true openings | Foundry, Winter approval |
| 2 Motion | Straight run/stop/turn, each light hit and heavy branch, aerial sequence and landing, visibly aligned strike events | Choreography + approved base rig |
| 3 Cloth | Blender sim vs baked export comparison; agreed garment; pause/resume and reload test; measured opt-in runtime experiment only if approved | Foundry + Winter |
| 4 World | Traversal at exact landing and lane bounds, under-arch/cutaway fighting, old save/secret room/camp return, material reaction with existing game consequences | Keystone + Resonance |
| 5 Quality | 30/60/120 render cadence, mouse/controller, RTWP freeze/step and current turn execution, missing asset/clip fallback, capture comparison | Game worker |
| 5a Discovery review | One optional clue-to-discovery design; if approved and implemented, direct/curious/revisit playtests, no required-route regression | Palimpsest + Winter; does not block current Choreography A |
| 6 Release | Lint/build, relevant verification scripts, art acceptance, FPS/frame-time/resource comparison, documented known limits, clean Git | Winter + game worker |

### Initial performance targets (proposals, not achieved metrics)
Use the current built-in BenchmarkRecorder, not new profiling infrastructure. Historical baseline in `PERFORMANCE_BASELINE.md` reports 119 FPS avg, p95 9 ms and p99 13 ms, average 792 draw calls, 249,882 triangles in an older M-series/Metal run. That file also records transition hitches around 213–245 ms and inconsistent runtime labels; do not confuse its older hardware/documented measurements with a fresh run on Winter's Mac. Establish same-machine baseline at current SHA first. On target quality: strive for 60 FPS minimum (16.67 ms frame budget) and 120 FPS on capable hardware (8.33 ms), compare p95/p99 and hitches, no >10% unexplained p95 regression in comparable scenarios, no growing geometry/texture counts over repeated transitions. New cloth prototype goal <=0.3 ms p95 CPU per hero at 60 Hz; evaluate real measurements before choosing solver. Reduce crowd and background quality before degrading hero silhouette. Foundry candidate provisional <=8k triangles, <=4 material slots per hero inclusive of garment/equipment, static module limits from contract remain. Measure actual GPU draws and frame times separately from offline mesh counts.

## Owner and release boundaries
- Winter directs visuals, chooses cloth specifics, approves reference assets and new canon.
- Project Foundry uses Blender originals/scripts/validated review exports locally; no game repo writes or asset overwrites from Foundry.
- Game worker audits contracts and integrates approved exports with fallback and a comparison flag; separately owns code/test commits.
- Gameplay and environment simulation own timing, collision, targeting, resource expenditure, hit outcomes and persistent state. Presentation consumes results; no separate parallel damage or clock.
- Each pass is a small reviewable Git checkpoint; report actual tested vs proposed results. Preserve current action play and eventual turn-based/RTWP support. Do not merge all future work into a single mega-pass.

**Next executable job: Choreography A.** Start with the regression test; do not wait for new art.
