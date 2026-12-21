# Project Choreography — Animation architecture audit & first implementation job
**Reviewed:** Ruin-Runners `4ae7d91` · 2026-12-21. Static source audit; no live WebGL or Blender animation playback tested in this pass. Do not treat hypothesized visual effects as reproduced bugs.

## Executive finding

The game already has multiple useful character pipelines: voxel/hybrid procedural animation, specialized armed Alina authored animation, general Foundry actor GLBs, and sprite fallbacks. The correct next step is to unify the **presentation contract**, not create a third animation engine. Retain the existing working visual modes and do not bind future assets to the wrong Alina loader.

Most urgent: the specialized Alina authored clip sampler uses the inverse of the observed elapsed action clock. Before spending hours authoring clips or simulating cloth, verify and correct time, action identity, interruptions and freeze behavior end to end.

## Immediate execution contract (A only)

**Baseline proof:** the existing shared helper, given elapsed 0/.1/.2/.3/.4 seconds, duration .4 and a 1-second clip, returns .999/.750/.500/.250/.000 seconds. This is an observed pure-function result, not proof of a live rig playback defect.

1. Pin current main. Inspect the elapsed clock at its producer and each consumer; explicitly distinguish the CombatSimulation phase clock if it has different semantics.
2. Write a failing start/end regression first. Expected monotonic samples for the elapsed example: 0/.25/.50/.75/1 (or a documented end clamp). Prove pause, invalid duration, repeated actions sharing a clip, and interruption behavior.
3. Fix only the presentation contract and the consumers proven wrong. Do not blindly change all timers, balance, hit windows, or animation assets. Separate identity/marker work into a follow-up checkpoint if the narrow timing fix is ready first.
4. Run the named checks in section 4. Capture the loaded asset, actual clip/time, action ID and pose at each checkpoint; flag missing live/camera evidence. Stop before integrating new GLBs or choosing a cloth solver.

**Definition of done:** code/test diff is reviewable, authoritative traces are unchanged, sampled clip time agrees with the observed clock, and unverified visual claims are clearly labeled. Push a small commit and report the next blocker.

## 1. Source map and precise findings

Paths below are relative to the repo, primarily `src/game/`.

| Severity | Observed code | Consequence / follow-up |
|---|---|---|
| P0 | `GameEngine.ts` action starts set `p.actionTimer = 0`, update increments it by dt (approximately line 2900); busy action ends at `>= p.actionDuration`. `rendering/character/FoundryAlina.ts` updates one-shot phase with `1 - p.actionTimer / p.actionDuration` (around 240). | Elapsed clock vs remaining clock mismatch. As written, specialized clip samples late → early, and cosmetic slash phase is reversed. Confirm with actual samples before fix; test start/mid/contact/end. |
| P0 | `rendering/FoundryAnimationResolver.ts` `computeSimDrivenClipTime` also uses the inverted formula; `verifyFoundryAnimationResolver.ts` tests midpoint (0.2 / 0.4) and frozen, which cannot expose inversion. | Replace ambiguous timer convention with explicit elapsed/duration and start/end tests. Inspect other clocks before changing shared helper: CombatSimulation's phase timer may differ. |
| P0 | `Hd2dSceneRenderer.ts` `wantHeroGlb = p.hero !== 'alina' || !armed` (~5118): armed Alina in foundry mode uses `FoundryAlina`, not latest generic armed registry entry. `rendering/foundry/FoundryAssetRegistry.ts` id `alina_hero` points to `AlinaCombatV2.glb` with older `alina_hero.glb` fallback and `alina_hero.meta.json`. | An asset dropped into `alina_runner_va2.glb` will not automatically replace combat Alina. Add a separate versioned candidate asset/spec and comparison toggle; align matching manifest/hash/clip list, don't overwrite existing art. |
| P1 | Specialized `resolveDesiredClip` supports distinct Light1–3, BellStep and named special skills, but jump/fall/hurt fall through to Idle; launcher, plunge, airAttack, counter and several spells fall back to Slash. Generic resolver doesn't expose aerial/landing states; renderer folds light chain into attack, heavy and plunge into combo, uses run by velocity. | New choreographed jump/landing and action clips would be unused until explicit state mappings are implemented. Define canonical semantics and retain fallbacks. |
| P1 | Generic renderer restarts actions only when selected clip string changes, and sets loop/clamp via hardcoded names on creation. Resolver already returns loop/clamp/fades/markers, but playback path currently consumes fades and markers, not entire policy; generic mixer advances by render dt when unpaused. Specialized switchClip similarly skips identical names. | Consecutive moves sharing a fallback clip can fail to restart; generic timing can drift relative to simulation. Use per-action identity and authoritative elapsed phase for one-shots; policy applied consistently. Prove repeated-action behavior in tests. |
| P1 | Generic marker sampling computes modulo duration and only collects when phase increases; crossing wrap can miss a marker. Initial idle starts without resolved marker state. Specialized footstep cadence is synthetic. | Explicit event cursor per action/loop with wrap-aware collection; avoid duplicates on pause, rewind, reload or re-entry. Markers remain cosmetic only; simulation event stream owns impact/damage. |
| P1 | `FoundryAlina.update` sets safeDt=0 when paused but still selects clips, sets time and grounded/stride bookkeeping. `CharacterAnimator.update` clamps dt to minimum .001 even on freeze. Renderer passes mixerDt=0 but some surface/weather and VFX updates use rawDt. | Freeze tests must inspect transforms, cloth and event counters, not just mixer time. Decide decorative ambience policy separately; keep inspection-only pose preview clearly isolated. |
| P1 | Specialized rig reports `leftSoleLocalY: 0` and `rightSoleLocalY: 0` constants; generic loads and normalizes by bounding box height (1.92m) and baseline minY. | These are not evidence of skinned foot contact during animations. Measure actual foot/sole proxies per pose and root normalization; avoid claiming zero sink from procedural grounding tests for authored GLBs. |
| P1 | `FoundryAlina.applyEquipment` delegates to hybrid and syncs main-hand weapon, while bind assigns skinned mesh material wholesale. Generic actor clones materials and skeleton per instance. | Authored armor/cloak appearance does not automatically inherit every existing equipment setting; separate rigid and cloth channels, selective material application, per-instance lifetime. Preserve current socket interface. |
| P2 | Current renderer has lighting/post-processing and benchmarks; older full-scene capture reports ~792 draw calls avg, occasional transition construction hitches. | New meshes/cloth/lighting should fit measured frame time, not just triangle count. No additional scene reconstruction on gear swap. |
| P2 | Keystone II aligns new decks to platform lane constants, but original Phase I three use legacy lateral range -2.65..+0.35m (vs PhysicsWorld -142/52..24/52m), and old strip implementation lacks end/underside closure. | Preserve approved visuals pending side-by-side review; explicitly probe original deck edges and underside; harmonize with exact collision datum only as separately accepted small fix. |

## 2. Proposed architecture (not implemented)

```text
GameEngine / CombatSimulation / PhysicsWorld
    authoritative state + elapsed time + action identity + transforms + event sequence
                  |
          PoseInput adapter (pure, read-only)
                  |
           Semantic resolver + clip manifest
                  |
          Per-actor presentation state / playback policy
                  |
       Blender clip sample & blends (body first)
                  |
       ground-contact correction / weapon socket placement
                  |
       optional secondary garment + braid offsets (after body)
                  |
       cosmetic VFX / SFX event cursor + render
```

A pure adapter takes an immutable snapshot of the actual engine state: actor ID, action identity (proposed presentation sequence), semantic move, elapsedSec, durationSec, grounded/vertical velocity, speed/facing, path yaw, simulation advancement and freeze. Do not invent action IDs based on wall-clock time or animation names. Prefer an existing stable event/action identity where available; if player actions lack one, add only a presentation sequence on explicit authoritative action transition with regression tests. Don't use clip names as action identity. For turn/RTWP use existing command/phase events, not a new action scheduler. Use logical simulation time, not render drift, for strikes; locomotion can integrate speed only when simulation advances. Clamp elapsed to [0,duration] and state explicitly how instant actions, zero durations, canceled and repeated actions behave. No root-motion displacement or gameplay changes.

Canonical proposed map (current engine actions; asset names are candidates, not shipping clips):
| Simulation state | Preferred candidate | Fallback |
|---|---|---|
| idle / run | Idle / Run | existing approved clip |
| jump takeoff / ascent / fall / landing | JumpStart / Airborne / Fall / Land | pose or existing movement representation, no false attack |
| attack1 / attack2 / attack3 | Light1 / Light2 / Light3 | Attack / Slash |
| heavy1 / heavy2 / heavyFinisher | existing signature move per hero, Heavy1 / Heavy2 / HeavyFinisher | Combo / Attack / Slash |
| dash / dashAttack / counterStrike | BellStep / DashAttack / Counter | Dash/Run (movement), Attack/Slash (strike) |
| launcher / airAttack / plunge | Launcher / AirAttack / Plunge | approved existing strike or aerial fallback |
| skill / aoeCast / ultCast / bellCast | exact hero-specific signature or casting clip | existing signature mappings / cast / attack |
| hurt / linkEntry | Hurt / LinkEntry | reaction/idle fallback, never change simulation state |

Guard is supported by generic resolver but not a listed `PlayerAction`; map only if an actual supported guard/defense presentation state exists. Landing is a transition from grounded state, not a new gameplay action. Store author-defined clip durations, contact markers and socket tracks; if marker timing does not align to engine attack window, adjust clip sampling/authoring, not balance. No fabricated event timing.

### Cloth interface and priorities
Follow [PROJECT_FOUNDRY_ALINA_MOVEMENT_CLOTH_JOB.md](PROJECT_FOUNDRY_ALINA_MOVEMENT_CLOTH_JOB.md). Blender modifier behavior does not automatically survive GLB. Baked bone motion is the validated fallback. If Winter approves runtime cloth, compare small spring chains (preferred starting point) and an optional low-resolution constrained cage only if needed. Avoid mixer conflict: separate secondary bones or additive offsets after sampling; reset each frame from base sampled pose before applying offsets, with no cumulative transforms. Use bounded fixed simulation step, documented catch-up cap, pin locations and simplified body collisions; no physics contact with actual terrain unless separately approved. Freeze exactly while gameplay is frozen; hold last resolved pose; no hidden accumulator catch-up. Reset on teleport, switch hero/rig, reload/chamber and mode switch. Optionally sample deterministic external weather state, never independent time to produce gameplay divergence. Per-actor storage and explicit disposal. Only one candidate at first; off by default until measurements and approval.

### Wardrobe, foot grounding and VFX
Use existing CharacterEquipmentVisual + socket naming; versioned independent mesh pieces and selective per-material moisture/soot, no blanket material substitution. On export, provide metric sole contact markers left/right, bind height and shader/material role, sockets, rig version. Validate posed skinned bounds in game-camera view, not just bind bounds. Grounded pose correction uses current landing datum; airborne root follows exact simulation Y and visual limbs only. Use both facings and the curved stage tangent. Sword grip and blade tip markers define cosmetic trail ribbon geometry; render trail from previous sampled poses with correct action reset, do not move hit volumes. Author impacts keyed to authoritative events consumed once. Preserve existing accessibility warnings and no extra flashing.

## 3. Implementation work orders and dependency gates

**A — Clock and contract (game worker, first; no new art needed).**
- Read current GameEngine timer and CombatSimulation phase meanings, document adapter for each. Add pure elapsed phase tests at 0, quarter, half, three-quarter, end, overshoot, zero duration, paused; demonstrate old inverted behavior as failing regression with actual existing elapsed clock.
- Apply corrected specialized playback one-shot time, introduce generic resolver contract only as needed; test same clip reused across attack identities, transitions/fallback, loop wrap/marker deduplication, pause/resume, identity reset. Verify actual `actionTimer` convention, not just isolated helper. Keep scope narrow: don't change damage/commands/AI, don't remove sprite/voxel/hybrid modes.
- Use game engine existing verification tests, lint/build, add focused playback verification. No auto-approval from midpoint-only tests.

**B — Foundry candidate and preview (depends on Winter's decisions and A).**
- Build one original Alina rig revision, in-place clips, detachable garments, skeleton sockets, turntable and motion captures using existing Foundry job. Validate GLB re-import, real skin/motion bounds and animation inventory. Integrate a new explicit optional specialized candidate in separate game commit. No overwriting old asset names or default promotion. Compare baseline and candidate in F8/inspection tools and gameplay. Add canonical semantic fallbacks where verified.

**C — Atelier/secondary motion (depends on B).**
- One wardrobe variation matrix, candidate cloth baked vs live if approved, separate secondary channels. Test equipment swaps without rebuilding whole character scene, stable transforms, no shared state leaks. Only approved garment gets simulation. Document CPU costs/quality modes.

**D — Combat feel / integration (depends on C or existing fallback).**
- Calibrate animation telegraph, anticipation, visible blade contact, follow-through, audio, cosmetic trails and recovery to actual combat windows. Test launch/air/plunge and character landing, tactical pause freeze/turn sequence. Cosmetic feedback can never change hit timing or command semantics. Keep art iterations bounded; acceptance on one Tollhouse encounter.

**E — Extend to other heroes/enemies (not until A–D accepted).**
- Reuse contract, not same choreography. Preserve distinctive hero-specific gear and named boss selection. Add per-actor manifests/LOD and appropriate locomotion by anatomy. Review each family before default enablement.

## 4. Tests to require from the game worker
- Deterministic phase sample for elapsed .0/.1/.2/.3/.4 at duration .4, increasing clip time; paused retains same pose. Repeated same clip has new action identity and resets once; interruption doesn't trigger previous cosmetic events.
- Existing game authority trace (30/60/120 and discrete turns) unchanged; authoritative action timing, damage, resources, save unaffected. No visual effect causes gameplay mutation.
- Inspect actual GLB boot marker trajectory for idle, run, distinct attacks, launch/land, both facings, original benchmark edges and Phase II deck. Compare feet with physics plane at contacts (initial proposed tolerance 2 cm), root position with game position, blade grip stays attached. Report if rig cannot expose markers instead of reporting synthetic 0.
- Freeze full body/cloth transforms, mixer, stride/spring state and marker counters across 2s paused; then resume with no skipped/blown-up simulation or duplicate attack SFX. Verify inspection mode (deliberate preview) separately.
- Fallback absent/malformed new GLB, old rig missing a new clip, changed equipment, unload/reload, repeated chamber transitions, target memory stability.
- Existing checks: `node --import tsx src/game/verifyFoundryAnimationResolver.ts`, `src/game/verifyFoundryActors.ts`, `src/game/rendering/voxel/verifyVoxelFoundation.ts`, `src/game/rendering/verifyKeystoneTraversal.ts`, relevant combat/turn verification suites (list actual scripts used), `npm run lint`, `npm run build`. These tests cover subsystems, not proof of polished animation. Use BenchmarkRecorder for real gameplay numbers.

## 5. Weekend art direction meeting with Winter
What is most important in the reference: fabric profile, movement cadence, character proportions, broader airborne forms, or all four? Choose original silhouettes and the first garment before rolling out. Does he want weighty cloth or dramatic athletic flourish? Which camera poses are most compelling? What should characters wear outside combat compared with an armored expedition? Confirm hardware and acceptable frame budget. Use the six questions already in the Foundry job; write decisions into Foundry's DECISIONS.md, then revise the approved asset contract. No final solver/garment or new lore decided here.

## Status
Source audit and pure helper sampling only; live WebGL animation, pause, foot contact and clipping remain unverified. Choreography A is a work order, not an implemented fix; no new art was generated.
