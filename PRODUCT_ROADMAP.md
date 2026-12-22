# Ruin Runners — Product Roadmap

**Product checkpoint:** 2026-12-21 · baseline `91e55a5` · this is the master coordination document, not a replacement for existing technical specifications.

## Product identity

Ruin Runners of Aressia is a complete, standalone HD-2D / 2.5D action-RPG prologue and a proving ground for the world, art and simulation of Tactics Bell. It must be enjoyable without the sequel. Its four enduring pillars are **embodiment, combat, discovery, consequence**. Protect established lore, player agency, and the eventual Tactics Bell turn-based and real-time-with-pause combat modes. Simulation owns action timing, hit outcomes, movement, resources, environment state and save data; visuals express those outcomes.

> Every good game deserves a few things that players discover for themselves.

Project Palimpsest is permanent: Aressia is layered history, and optional discovery rewards observation, exploration, experimentation and understanding. Essential progression remains accessible; different players can have different experiences without missing mandatory information. See [Art Production Roadmap](ART_PRODUCTION_ROADMAP.md#cross-cutting--project-palimpsest).

## Production milestones

| Milestone | Workstreams | Exit gate |
|---|---|---|
| 1. Foundation | Volumetric, material rules, persistence, physics and combat | Established foundations; maintain regression coverage and distinguish live from synthetic verification |
| 2. Embodiment | Foundry, Choreography, Atelier | One approved Alina rig, readable original motion, grounded feet, weapon sockets, provisional cloth comparison; final cloth decisions explicitly approved |
| 3. Believable world | Keystone, Atmosphere | One naturally traversable ruin; approved light, weather, camera and readable collision/route |
| 4. Hidden world | Palimpsest, Antiquity | One fair, optional discovery and meaningful environmental history; direct and curious play paths both complete |
| 5. Reactive world | Resonance, Bestiary | One distinctive encounter and supported material consequence, persisted/revisited safely; preserve authority and reveal gates |
| 6. Production release | Campaign acceptance, accessibility, performance, save/recovery, packaging | Human playtest, comparable measured performance, verified builds and compatibility, approved art, clean release checklist |

Milestones 2–3 are active; 4–5 are design/expansion gates, not promises to implement every proposed feature. The order prioritizes one polished playable sequence over expansion. Facebook/Instant Games and other platform-specific distribution or monetization are deferred; portable packaging and production hygiene may be considered separately when approved. See the [distribution proposal](FACEBOOK_INSTANT_GAMES_PLAN.md) only as future backlog, not product requirements.

## Gold-standard vertical slice — Mossbound Tollhouse

One hero, one route, one memorable encounter. Prove these in the actual game camera before expanding elsewhere:

- Definitive Alina silhouette, grounded foot contact, original animation and clear weapon contact.
- Reversible cloth/secondary motion studies; no final solver or costume selection without Winter.
- Architectural traversal that feels like a real surviving building, with correct landing datum, openings and readable cutaways.
- Meaningful combat telegraph, input responsiveness and existing material interaction; no presentation-driven damage.
- Optional clue-to-discovery chain, lore-safe environmental storytelling and a credible reason to revisit.
- Coherent audio, lighting, readable HUD and stable performance with keyboard/controller and supported combat modes.
- Save/reload, route completion and fallback behavior; direct and curious paths remain valid.

Capture baseline SHA, device/browser, graphics preset, same-camera comparisons, actual tests and outstanding gaps. Historical metrics are not current proof.

## Next executable jobs and ownership

1. **Game worker:** Choreography A, regression-first elapsed clock, repeat/action identity, pause and cosmetic-event correctness. [Technical plan](PROJECT_CHOREOGRAPHY_TECHNICAL_PLAN.md).
2. **Foundry:** independent editable Alina motion/cloth candidate and Keystone environment studies. [Alina job](PROJECT_FOUNDRY_ALINA_MOVEMENT_CLOTH_JOB.md), [asset contract](FOUNDRY_ASSET_CONTRACT.md). No overwrite of approved art or runtime integration.
3. **Winter:** review pose sheets, cloth variants, and the six cloth questions in the Foundry job; approve costume, solver and candidate visuals. No irreversible design decisions during the break.
4. **Game worker + Foundry:** versioned optional integration after approval, using existing registry contracts and fallbacks. Full baseline/after checks.
5. **Palimpsest:** review first Tollhouse clue chain only after the existing vertical-slice acceptance gates; no new canon or required quest.

Winter retains creative direction and approval. Foundry owns source assets, exported candidates and validation. Game workers own reviewed implementation and tests. Separate experiments from shipped assets; small checkpoints, no sweeping rewrites.

## Document hierarchy

- [Development roadmap](ROADMAP.md) — campaign milestones and release readiness.
- [Art production roadmap](ART_PRODUCTION_ROADMAP.md) — workstreams, visual and technical gates; includes Palimpsest.
- [Graphics roadmap](GRAPHICS_ROADMAP.md) — existing graphics milestones and benchmarks.
- [Choreography technical plan](PROJECT_CHOREOGRAPHY_TECHNICAL_PLAN.md) — first engine job and source audit.
- [Foundry character job](PROJECT_FOUNDRY_ALINA_MOVEMENT_CLOTH_JOB.md), [Foundry asset contract](FOUNDRY_ASSET_CONTRACT.md), [asset pipeline](ASSET_PIPELINE.md) — art production and integration boundary.
- [Narrative reveal matrix](NARRATIVE_REVEAL_MATRIX.md), [world persistence](WORLD_PERSISTENCE.md), [material interactions](MATERIAL_INTERACTIONS.md), [combat authority](COMBAT_AUTHORITY.md) — existing design/engineering constraints remain authoritative for their domains.
- [Release blockers](RELEASE_BLOCKERS.md), [vertical slice acceptance](VERTICAL_SLICE_ACCEPTANCE.md), [performance baseline](PERFORMANCE_BASELINE.md) — evidence and limitations.

## Pause and resume

This checkpoint preserves the product direction during Winter's planned break. Keep working experiments reversible and separate from approved runtime assets. On return: pull main, read this file, review Foundry outputs and answer garment/cloth questions, then select a single next milestone. Do not interpret the break as authorization for unattended changes, publishing, new lore, or monetization.
