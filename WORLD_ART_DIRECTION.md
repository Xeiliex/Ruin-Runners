# World Art Direction — Ruin Runners (proposed for repo root)

Status: PROPOSED 2026-12-23, derived from TECHNICAL_ART_DIRECTION.md, the six existing
Foundry landmarks, Alina concept sheet, and the Meshy world-item harvest scoring below.
**REVISIT (Winter, 2026-12-23): style pass after integration; reroll weak items with
remaining Meshy balance (2,670 credits); fix baked-text items. This doc is the gate
every new generation must pass before integration.**

## Identity

Volumetric HD-2D dark fantasy, miniature-diorama read. Weathered borderland ruin,
handcrafted, grounded. Not toy blocks, not generic low-poly, not Victorian, not
theme-park ornate. Silhouette first: an item must read at game camera distance in
one glance, mid-dark values so heroes/telegraphs pop.

## Palette (from TECHNICAL_ART_DIRECTION.md)

| Role | Range |
|---|---|
| Weathered warm limestone | `#574f45`–`#9c907b` |
| Rain-darkened damp slate | `#323330`–`#565a53` |
| Forest / lichen moss | `#264222`–`#689143` |
| Aged dark oak | `#2e1e13`–`#69482e` |
| Forged dark iron | `#2c2f36` |
| Tarnished bell bronze | `#8f6626`–`#c49238` |
| Verdigris patina | `#3d7363` |
| Alina accent (characters/hero props only) | deep teal tunic, navy cloak, copper braid |

Saturation discipline: muted earth; ember amber is the only warm glow accent.
Reject: saturated brick red, bright lawn green, navy+gold heraldic polish,
pastel/cartoon gradients.

## Materials / texture treatment

- Matte hand-painted PBR; roughness ~0.85–0.95 stone/timber/moss, metal only on
  iron/bronze fittings. No glossy plastic, no chrome.
- One material per world item, named `PF_<Item>` (material-adapter consistency).
- Texture: landmarks 1024, camp/props/vegetation 512, JPEG q85 source;
  build converts embedded textures to WebP q85 automatically.
- Baked AO feel in texture is welcome; baked text is NEVER acceptable.
- Weathering: moss at bases/waterlines, damp darkening low, verdigris on bronze,
  fracture/chip edges. Pristine = off-style.

## Silhouette & proportions

- Chunky miniature proportions, exaggerated readable masses, stepped plinths,
  fractured edges. Fine detail lives in texture, not geometry.
- Landmarks: single focal mass, arched opening or tower read, sits behind combat
  lane (worldZ ≤ -5), never occludes heroes.
- Props: one object or tight cluster; no sprawling diorama bases with ground discs
  unless the item is a landmark.

## Scale table (spec heights, sole Y=0, centered X/Z)

| Class | Height | Tris budget | Texture |
|---|---:|---:|---:|
| Landmark | 3.5–6.0 m (existing band 4.0–5.9) | ≤14k (vaelor 19.9k = exception, revisit) | 1024 |
| Camp hero prop | 1.7–3.0 m | ≤5k | 512 |
| Vegetation | reeds 1.2 / arch 2.6 / tree 4.5 m | ≤2k | 512 |
| Prop cluster | 0.9–1.6 m | ≤3.5k | 512 |
| Bell/coffer (hand scale) | 0.15 / 0.5 m | ≤1.6k | 512 |

Meshy `auto_size` heights are untrusted (abbey arrived 15–20 m); always bake
rescale to this table on integration. `target_polycount` counts quad faces on
standard profile (~2× tris); use 6,000 for landmarks.

## Prompt suffix v2 (all generations)

> stylized low-poly game prop, matte hand-painted texture, weathered borderland
> ruin, muted limestone and moss, aged dark oak, tarnished bronze accents,
> verdigris patina, miniature diorama proportions, single object, plain
> background, no characters, no ground disc

Negative / avoid list (state explicitly; Meshy has no true negative field, so
phrase as exclusions in prompt): **no text, no letters, no words, no signage
lettering, no logos, no Victorian street furniture, no modern objects, no
glossy plastic, no saturated colors, no heraldic crest, no pristine surfaces.**

Lesson from harvest: "no text" alone failed 3/24 (CONTRACT, DEPARTURE,
gibberish). For boards/gates/coffers add: "blank parchment, blank wooden sign,
unlettered, plain unmarked surfaces" — and still inspect texture before accept.

## Acceptance checklist (side-by-side vs existing landmarks)

1. Silhouette reads at game distance; focal mass clear.
2. Palette inside table above; no saturation outliers.
3. Weathering present (moss/damp/fracture); not pristine.
4. Zero baked text/letters/logos anywhere in texture.
5. Single mesh/material, named `PF_*`, sole Y=0 after rescale, spec height.
6. Tris/texture within class budget; file ≤ ~1.2 MB landmark / 0.25 MB prop
   after downscale (pre-WebP).
7. Sits behind combat lane without occluding heroes (screenshot proof).
8. Beats or fills a gap vs existing asset — "newer" is not a reason
   (no-wasted-work rule).

Fail any of 2–4 → hold/reroll, do not integrate.

## Harvest scoring (24 generations, 2026-12-23)

| Item | Verdict | Notes |
|---|---|---|
| sunken-granary v1 | **Winner, integrated** | Flooded vault, moss, on-palette |
| sunken-granary v2 | Loser, kept | Cleaner/iconic; swap candidate |
| ironback-watchtower v1 | Loser, kept | Narrow, banner strong |
| ironback-watchtower v2 | **Winner, integrated** | Better structure; rescaled 10→6 m |
| drowned-abbey v1 | **Winner, integrated** | Broken, mossy waterline; 15→6 m |
| drowned-abbey v2 | Loser, kept | Cleaner facade, less ruin |
| ashen-kiln | Integrated, flag | Brick red too saturated — revisit tint/reroll |
| vaelor-highlands | Integrated, flag | 19.9k tris over budget; crest borderline heraldic |
| salt-causeway | Integrated, flag | Ornate shrine, busy vs ruin restraint |
| camp-forge | Integrated | Chunky stylized, cohesive with camp |
| camp-bell-kiln | Integrated | Dark, grounded; crucible glow good |
| camp-hearth-kettle | Integrated | Warm, reads well |
| camp-contract-board | Integrated, **text flag** | Baked "CONTRACT" — texture fix/reroll |
| camp-practice-dummy | **HELD, reroll** | Straw target frame, not a dummy; weakest item |
| camp-departure-gate | Integrated, **text flag** | Baked "DEPARTURE" ×2 — texture fix/reroll |
| artificial-bell-base | Reference only | Good bronze/crack; variant base, not placed; Stillbell stays hand-modeled |
| lead-lined-coffer | Integrated, **text flag** | Gibberish "PEAY/ELAY", navy too polished |
| waystone-pylon | Integrated | On-style, bronze ring, moss |
| veg-fen-reeds | Integrated, flag | Green too bright/saturated |
| veg-dead-tree | Integrated, flag | Pale/grey, low contrast |
| veg-bramble-arch | Integrated | Good ruin+vine read |
| props-crates | Integrated, flag | Dark polished, furniture-like |
| props-barrels | Integrated as single | One tipped barrel, not a cluster; renamed honestly |
| props-lantern-post | **HELD, reroll** | Victorian street lamp — off-world |

## REVISIT list (balance 2,670 credits)

1. Reroll practice dummy + lantern post with suffix v2 (smart, 15 cr each).
2. Texture-fix or reroll text items: contract board, departure gate, coffer.
3. Tint/desaturate pass: kiln brick, fen reeds; darken dead tree.
4. Vaelor tri reduction (remesh) or accept as exception.
5. Style pass screenshot review in camp + all 12 stages after Winter playtest.
6. Bundle: dist 40.8 MB exceeds 35 MB Facebook target — meshopt or texture
   diet decision before Facebook port (parked).

## Damaged-state style (destructible environments — key feature, preserved)

Destructibles are the voxel pillar/prop system: `DamageArtwork` procedural pool +
`FoundryDamageLoader` authored variants (20 damage GLBs: timber barricade and
waystone masonry minor→destroyed, splinter/rubble debris, crystal, conduit,
bronze, bramble). Integration did not touch that system.

New Meshy landmarks/props are **explicitly non-destructible** for now, same as
the six existing landmarks: background presentation behind the combat lane, no
collision, no damage state. Rationale: single fused mesh with no severity
variants; faking damage by tint/scale would cheapen the real system.

Damaged-state look when variants are made (REVISIT follow-up, generation or
Blender): fracture follows masonry courses/timber grain, debris matches parent
material (stone rubble / timber splinters), moss survives on standing parts,
fresh fracture faces are paler limestone, scorch only near ember sources,
severity reads minor=cracks, moderate=partial collapse, severe=breach,
destroyed=debris field + stub. Variants must share spec height/origin so swaps
don't pop.
