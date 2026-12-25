# Project Foundry — PF-CHAR-07B: Sculpt, Expression and Deformation

**Director:** Winter Coker · **Commissioned:** 2026-12-25  
**Production reference:** Ruin-Runners main `f1b7050b01e005364442ec93a244f813adb4ac75` (refresh and log actual SHA before execution).  
**Authority:** [Product roadmap](PRODUCT_ROADMAP.md), [Art production roadmap](ART_PRODUCTION_ROADMAP.md), [PF-CHAR-06](PROJECT_FOUNDRY_PF_CHAR_06.md), [Asset contract](FOUNDRY_ASSET_CONTRACT.md), [Choreography](PROJECT_CHOREOGRAPHY_TECHNICAL_PLAN.md). The product roadmap and Tactics Bell lore are unchanged.

## Shared execution boundary

- Independent local Project Foundry workspace on the home Mac (confirm actual location; historical convention `~/Desktop/Project-Foundry/jobs/`). Extract archives beside, never over, earlier jobs. The public repository receives planning text only; no native assets, private references, experimental exports or secrets.
- Use installed Blender and existing offline inputs; no Meshy credits, paid services, artist engagement, external asset uploads, or Antigravity work unless separately authorized. Avoid resource-heavy parallel builds; execute only one gated job at a time. If manual artistic work is needed, stop and provide precise editable instructions instead of declaring success from automated geometry.
- Maintain Alina's young-adult determined expression, auburn braid, hybrid stylized human proportions and faceted/organic art direction. Original motion influenced by the existing move reference; no tracing existing costume/animation. Preserve the character identity independent of wardrobe and the reusable other-body pathway.
- Gameplay owns movement, damage, targeting, action durations, environmental state and saves. Presentation must remain replaceable, including both RTWP and turn-based clocks. No new canon, gear stats, required quests or deployment. No overwrite of approved production asset. No runtime integration into the production repository under these three orders; a separate approved game-worker task follows the lab gate.
- Return provenance, source and output SHA-256, tool versions, exact test commands/results, deviations and unresolved issues. Render actual motion MP4s, not just stills or automated scores. Report measured results separately from targets; do not silently approve failures. Preserve previous versions and keep an obvious fallback.

**Status:** Queued for reversible local artistic work; begins with explicit 07A review. Stop before 07C promotion.  
**Next:** [PF-CHAR-07C](PROJECT_FOUNDRY_PF_CHAR_07C.md).

## 1. Inputs and baseline

Recover `Project_Foundry_PF_CHAR_07A_Anatomy_and_Grounded_Movement.zip` from the director's Foundry archive/Library. Verify SHA-256 `9c2388d793a1951a30edf8a63890f0805529ab83a966377aea1f8c326c188075`; embedded blend SHA-256 `d10aa33283700f7e653c9a5736db273f150f47b1c1d9b60a0d9ea36c97081e96`. Review README, validation.json and both motion reels. If inaccessible or mismatched, stop and report. Keep the original Scene and isolated PF07A scene intact; duplicate to the new candidate. The old 06H.1–06H.3 hand, object and curiosity studies remain references and preserved actions.

07A evidence (historical, rerun before claiming current parity): 64 original joint bindings retained, 2 additional ball-of-foot joints in candidate (66 total); 84/84 original actions, 212/212 source meshes and 842/842 original shape-key sets retained. 289 grounded samples; sole clearance ~0.9 mm, kneeling trouser clearance ~4 mm, planted ankle drift ~0.005 mm; nail-to-skin unsigned nearest distance <0.59 mm in five poses. These do not prove pressure, balance, anatomical quality or object grip. 07A still has rubbery/smooth hands, limited facial expression, waistband gap and unresolved cloth/boot deformation. The original runtime remains separate.

## 2. Work sequence

1. **Visual diagnosis first.** Compare neutral front/profile/three-quarter, resting and curled hands (dorsal and palmar), grounded kneel/rise from side/front. Annotate defects at studio scale and actual game camera. Use licensed or self-authored anatomy references and the existing Alina concept as identity guidance. Establish explicit changes for director review.
2. **Identity and face.** Refine forehead, cheek/jaw planes, nose/lip transitions, eyelid rims over the eyeballs, brow tension, ears, neck transitions, and asymmetric layered braid/hair planes. Build editable subtle determined, neutral, curious and blink expressions; avoid plastic specular, excessive pore noise, permanent smile or exaggerated photorealism. Keep original identity as a selectable baseline. Eyes must track and blink without visible gaps or intersecting lids. Do not rely on armor to conceal anatomy.
3. **Hands first-class.** Refine palm arch/thenar and hypothenar masses, staggered knuckles, webbing, taper, joint creases, thumb opposition, nail beds and wrist transition. Preserve editable skin and fingers; fix volume loss with corrected weights and pose-driven shape keys where warranted. Validate each finger's curl and splay, relaxed asymmetric hand, pinch, cylindrical grasp and power grip on independently authored plain test props; props remain rigid. Check against both hands and visible contact rather than only nearest-point distance. Document any intentional topology change, migrate weights and shape keys on a versioned body, and do not silently invalidate the old wardrobe.
4. **Weight-bearing deformation.** Refine shoulders/elbows/wrists, knee compression, calves, ankle folds, and boot forefoot. A kneel is a deliberate lunge with projected mass supported by front foot/rear toe and then knee, not a posed statue. Compare knee/foot surface contact and actual motion of the pelvis/torso. Correct the shirt overlap locally; keep clothes separate. Author at least neutral, weight shift, walk contact, forward step, kneel/rise, reach/grasp, and lunge stress poses; preserve established action names and timing, and append named studies rather than overwrite.
5. **Artistic correction loop.** Use Blender Sculpt/Edit Mode, local shape keys and careful manual review, not a new series of primitive approximations. Preserve-volume review is acceptable but note any deformation not reproduced by linear glTF skinning. Do not promise a finished likeness solely from a script.

## 3. Deliver and stop

- `Alina_PF_CHAR_07B.blend` (original lineage plus separate candidate); authored scripts where useful, editable shape keys/control notes, body version and migration map, before/after contact sheets and wireframes.
- Actual rendered face/blink/gaze, hand/prop contact and grounded-action MP4s; matching camera, framing, lighting and outfit for comparisons. Include game-camera crops.
- `validation.json`: reopened file audit of original actions, mesh/shape fingerprints and rest bindings; all finite weights and normalized sums; check actual skin/nail/prop surfaces, joint limits, planted sole/knee contact, no unexpected foot sliding or gross interpenetration across frames. Report signed contact where reliable, not just unsigned distance. Target no worse than 07A on equivalent sampled physical poses; quantify changes and explain deviations. Check smooth continuity at clip transitions and seek/replay, and distinguish visual review from numerical tests.
- `README.md` with candidate selection, Blender playback instructions, exact issue list, approval checklist and comparison archive. Source-only alternate if technical export is premature; no production GLB.

**STOP B:** Winter must approve hand appearance/contact, face identity/expression, knee/ankle mechanics, and overall human feel. If any fail, return a scoped rework list and keep 07A/06K stable. Do not advance by passing geometry tests alone.
