# Project Foundry — PF-CHAR-07B.2: Hair Suite
Date: December 26, 2026. Scope: additive isolated prototype, based on verified PF-CHAR-07B.1 Hair Wrangler Ready. Preserve 07A, 07B, 07B.1, all 90 original actions, 66-joint rig, lore, game modes, and production roadmap. No production/deployment/repo changes; no Meshy or Antigravity resources; do not advance to 07C without artistic approval.

| Job | Implementation | Acceptance gate |
|---|---|---|
| PF-HAIR-01 Artistic grooming | Copy original guides; add asymmetry, six shorter loose accent guides, taper and density tuning. Preserve opaque shell and braid identity. | Edit guides independently, root placement unchanged for copied guides, visual silhouette and shade review. |
| PF-HAIR-02 Hair cards | Create 60 ribbon cards from representative evaluated fibers; procedural RGBA fiber atlas, UVs and head attachment. Detached GLB in head-bone local space. | Reopen, triangle/texture audit, reimport, verify head-relative stability. Runtime shading, alpha overdraw and LOD/performance approval separate. |
| PF-HAIR-03 Secondary motion | Copy grounded action, bake bounded spring response to head acceleration plus a small timed gust onto existing four braid bones. Preserve original action; keep stress and contact-limited versions separate. | Deterministic baked playback, endpoint parity and unchanged body tracks. Check sampled braid-shirt signed-distance proxy, explicit failure if new penetration; no runtime simulation/physics certified. |
| PF-HAIR-04 Modular hairstyles | Copper Braid, Ranger Crop, Travel Sweep: separate guide systems, independent opaque-volume copies and repeatable selection manifest. | Each evaluates and renders, guide collection recognized by actual Hair Wrangler prefix. Verify on separate future characters before calling universal wardrobe swap. |

## Next gates (not executed)
- Art director approval of silhouette, parting, flyaways, layered shell and braid. Manual refinement of hair and face remains.
- Actual Mac Hair Wrangler UI review; modifier controls; add-on default New Segment is not certified in Alina.
- Full mesh/cloth/cape/face collision audit; test sprint/turn/jump/combat and tactical freeze. Runtime must use authoritative simulation clock; baked tracks freeze when paused. 
- Actual shader comparison on Three.js, alpha-sort/overdraw, budget for multiple actors, coarse/medium/near LOD, card-vs-shell visibility contract. No production integration until approved.
- Retarget presets to diverse heads and wardrobe/helmet fit. Character identity is authored, not replaced by a preset.
