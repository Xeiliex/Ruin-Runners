# Project Foundry — PF-CHAR-07D: Character and World Integration Trials

**Director:** Winter Coker · **Commissioned:** 2026-12-25  
**Production reference:** Ruin-Runners main `f1b7050b01e005364442ec93a244f813adb4ac75` (refresh and log actual SHA before execution).  
**Authority:** [Product roadmap](PRODUCT_ROADMAP.md), [Art production roadmap](ART_PRODUCTION_ROADMAP.md), [PF-CHAR-06](PROJECT_FOUNDRY_PF_CHAR_06.md), [Asset contract](FOUNDRY_ASSET_CONTRACT.md), [Choreography](PROJECT_CHOREOGRAPHY_TECHNICAL_PLAN.md). The product roadmap and Tactics Bell lore are unchanged.

## Shared execution boundary

- Independent local Project Foundry workspace on the home Mac (confirm actual location; historical convention `~/Desktop/Project-Foundry/jobs/`). Extract archives beside, never over, earlier jobs. The public repository receives planning text only; no native assets, private references, experimental exports or secrets.
- Use installed Blender and existing offline inputs; no Meshy credits, paid services, artist engagement, external asset uploads, or Antigravity work unless separately authorized. Avoid resource-heavy parallel builds; execute only one gated job at a time. If manual artistic work is needed, stop and provide precise editable instructions instead of declaring success from automated geometry.
- Maintain Alina's young-adult determined expression, auburn braid, hybrid stylized human proportions and faceted/organic art direction. Original motion influenced by the existing move reference; no tracing existing costume/animation. Preserve the character identity independent of wardrobe and the reusable other-body pathway.
- Gameplay owns movement, damage, targeting, action durations, environmental state and saves. Presentation must remain replaceable, including both RTWP and turn-based clocks. No new canon, gear stats, required quests or deployment. No overwrite of approved production asset. No runtime integration into the production repository under these three orders; a separate approved game-worker task follows the lab gate.
- Return provenance, source and output SHA-256, tool versions, exact test commands/results, deviations and unresolved issues. Render actual motion MP4s, not just stills or automated scores. Report measured results separately from targets; do not silently approve failures. Preserve previous versions and keep an obvious fallback.

**Status:** Queued; blocked until [07B](PROJECT_FOUNDRY_PF_CHAR_07B.md) and [07C](PROJECT_FOUNDRY_PF_CHAR_07C.md) pass director gates. Independent standalone proving ground, no production changes.

## 1. Reopen the proven environment

Recover `Project_Foundry_PF_CHAR_06K_World_Contact_and_Consequence.zip` from Foundry archives, extract into a new versioned test directory and verify its recorded hashes. Preserve its 06J kinetic and 06I exploration pages. Recover accepted 07C candidate and old 06H runtime with manifests. Pin Node/Blender/browser versions; original lab is dependency-bundled, start via `bash start.command` on Mac (local static Python server, verify port). Run baseline commands before changing the lab:

```sh
node world.test.mjs
node combat.test.mjs
node adapter.test.mjs
node arena.test.mjs
node test.mjs
shasum -a 256 -c SHA256SUMS
```

Historical 06K/07A results: 19/19 world and 14/14 combat tests, 34 bones/17 clips/5 modules adapter sampling, instancing, exploration and GLB checksum. Prior 06K browser QA blocked by unavailable Chromium executable. Those results are not a substitute for new tests or actual visual review.

## 2. Trial scope and authority

Use the existing `combat.mjs`, `world.mjs`, `environment.mjs`, `save.mjs`, and `world-view.mjs` APIs. Keep the original systems, material values, fixed-tick clock, collision, attack/telegraph timing, world saves and replaceable model architecture. Plug the approved 07C adapter in as an optional presentation flag; keep original model and fallback available. State and event consumers never depend on GLB geometry/bone transforms. Record state traces with candidate on/off, compare identical intent schedules, and do not change gameplay to make poses fit.

Build a compact original test route with the existing survey baseline, optional nonmagical archaeological artifact (ordinary object; no new Bell lore), and a sentinel encounter. Discovery follows Project Palimpsest: ordinary archaeological context, optional inspect/store, no mandatory quest or auto-spoiler. Reuse the available 06I/06H.2/06H.3 interaction logic/cues where supported. If new scenario interaction state is necessary, isolate a lab-only deterministic test extension with explicit save schema/version and no production assumptions; do not conflate presentation marker with inventory authority.

## 3. Required playable trials

| Scenario | Evidence |
|---|---|
| Grounded traversal | Uneven flagstone, soil, changed height, walk/run/step/jump/land (only existing mechanics), grounded boots, knee/ankle correctness and both facings; simulation height authoritative. |
| Discovery | Optional reach, grasp, lift, inspect, rotate, store; prop attachment/detachment follows authorized event and maintains rigid transform; gaze and expression readable; direct path still works. |
| Combat | Sentinel light chain/heavy, guard/parry/dodge, stagger and recovery; action identities, contact ticks and outcomes identical; weapon visually rigid and aligned, no presentation-driven hitboxes. |
| Material consequence | Timber breaks and persists, stone/iron reacts distinctly, solid obstruction prevents passage until destroyed, no duplicate character hit; debris disturbed by movement, bounded pool. |
| Weather | Rain increases moisture, changes traction/footprints via authoritative state; material/garment depiction responds without runtime simulation drift; clear/dry and revisit. |
| Clock and continuity | RT pause freezes pose, cloth, environment and events; TB planning freezes until resolve; exactly 96 ticks per 06K beat; equal command schedule and frame partitions produce identical authoritative snapshots. |
| Restore and fallback | Save during swing/turn, after damage/weather and with pending intent; reload and compare continued outcomes, reject malformed save without mutation; candidate missing/disabled gives original model; outfit changes cannot alter state. |

Measure actual posed contacts in runtime rather than only Blender; verify root and terrain alignment, with candidate vs old camera matching. Any visual IK/foot correction is local, bounded and presentation-only; no new collision/nav or physics solver, no unsupported terrain behavior advertised.

## 4. Validation and evidence

- Preserve all original tests; add adapter-specific motion, clip/marker, freeze, repeated action, transition and lifetime tests, and candidate-on/off deterministic state traces including checkpoints. Tests must load actual exported GLB (not only fake transforms); check per-instance isolation and resource disposal. Baseline tests must pass with both adapters or explicitly isolate purely adapter-specific tests.
- Browser smoke test on actual local Chrome/Safari: launch, model load/fallback, both clocks, destroy obstacle, save/load, inspect artifact, swap wardrobe, resume from pause. Record actual screenshot/video and any console errors. Use equivalent scene/camera/preset and device metrics for old/new: median/p95 frame time, draw calls, triangles, memory indicators, startup and swap latency; state whether GPU timer available, do not invent performance. Compare against baseline and flag regression before broadening.
- Produce actual MP4 of a continuous sequence and matched captures at game scale, showing hands, boots and interaction contact plus weather and persistent aftermath. Numeric tests alone cannot certify artistry.
- Deliver `Project_Foundry_PF_CHAR_07D_Character_and_World_Integration_Trials.zip` with local launch script, standalone viewer, sources, versioned candidates and fallback, replay/save fixtures, README controls and scenario guide, validation results including failure logs, measured performance comparison and production readiness matrix. Record original archive/GLB hashes and prove exports separate. No external network dependency added.

**STOP D:** Winter reviews one coherent Mossbound-style trial and signs off identity, motion, cloth, discovery, consequence, usability and measured performance. Return a narrow integration proposal referencing actual production loader/registry/Choreography and exact fallback/rollback, not a code or deployment change. The production game worker may undertake that separately only after authorization. Preserve product roadmap and previous labs even if any result is rejected.
