# Ruin-Runners of Aressia — Development Roadmap

A living roadmap for the **HD-2D / 2.5D Action-RPG Prologue** leading up to *Alina's* descent into the Alderbrook hillside cave and the Stillbell incident.

---

## Permanent exploration principle — Project Palimpsest

**Every good game deserves a few things that players discover for themselves.** Aressia should reward curiosity, observation, experimentation and understanding, not require players to consume every piece of content. Its ruins are layered records of history, and optional discoveries can give different players different experiences of the same campaign. Essential progression remains accessible; secrets must be fair, coherent, lore-safe and never mandatory.

See [Project Palimpsest in the Art Production Roadmap](ART_PRODUCTION_ROADMAP.md#cross-cutting--project-palimpsest) for the five discovery layers, design constraints and first proposed Tollhouse review. This is a permanent design pillar, not a new implemented feature or an open-world conversion.

## Beta roadmap

The current build is ready for beta playtesting. Production readiness depends on the release checks below.

| Priority | Beta work | Acceptance check |
| --- | --- | --- |
| 1 | Campaign and crossover *(Audited)* | Verified all 6 Ruins' zone/boss/exit chains, cave meeting (`caveMouth` -> `PROLOGUE_FINALE`), bonus hero unlock gating (`playableHeroes`), and `VITE_TACTICS_BELL_URL` crossover handoff (`StageResultModal.tsx`). Unified `loadSave`/`importSaveJson` via `normalizeSave` (`save.ts`) to migrate legacy v3/v4 saves, infer `completedFinale` & `unlockedStageIndex` from clears/ranks, and merge nested hero/material records. Full unassisted human playtest & live hosted Tactics Bell URL check remain for beta sign-off. |
| 2 | Rooms and interaction *(Audited)* | Verified all 4 camp shop doorways (`CAMP_SHOP_ROOMS` hysteresis `-208` / `-165`), removed the `+12px` doorframe horizontal snap in `CampEngine.ts`, verified `enterVault`/`leaveVault` state restoration & `vaultChestId` rewards (`GameEngine.ts`), and bounded `resolveCrowdSeparation` (`PhysicsWorld.ts`) with `gain` clamp + `worldMinX..worldMaxX` clamping so enemies cannot be shoved out of bounds. Cross-FPS manual playtest remains for beta sign-off. |
| 3 | A lived-in frontier *(Tuned)* | Vines, lizards, birds, and insects (`AmbientWildlife.ts`) now tune density, palette, wind sway, and shelter behavior by biome (`StageTheme`), weather (`WeatherKind`), and low-end/software WebGL (`isSoftwareGl`). Low-end FPS measurement remains for beta pass. |
| 4 | Tavern mission variety *(Done)* | Expanded `OUTPOST_COMMISSIONS` to 15 authored requests (Sky-Spire, Boss Gauntlet, Under-Hall Secret Vault, and 3 rotating repeatable Supply Runs A/B/C) with stage unlock gates, persistent `boardRotation`, and `commissionCompletions` save tracking in `TownHub.tsx`. |
| 5 | Animation and combat *(Polished)* | Added per-hero anticipation / contact / recovery 3-phase animation curves (`alina`, `sareth`, `garren`, `vespera` weight, lunge, recoil, tilt, and caster float signatures) plus velocity-scaled landing squash-and-stretch anchored to the feet in `Hd2dSceneRenderer.ts` for both combat and camp sparring. Unassisted keyboard & gamepad balance playtest remains for beta sign-off. |
| 6 | Release candidate *(Audited)* | Added `metCompanions` save migration (`save.ts`), `role="dialog" aria-modal="true"` on `DialogueModal.tsx`, Tavern Encounter mini-story (`TAVERN_MEETINGS` in `dialogue.ts` / `TownHub.tsx`) introducing Sareth, Ser Garren, and Vespera one at a time before the Alderbrook cave, plus cut-sheet 2× sub-pixel hero highlights and idle breathing animation (`PixelArtSprites.ts`, `Hd2dSceneRenderer.ts`). Production build verified (`tsc --noEmit` + `vite build`, app chunk under 500 kB). Live hosted build / cross-browser QA & sustained FPS measurement remain for final release sign-off. |

## Completed Foundations (v0.1 – v0.5)

- [x] **v0.1 — HD-2D Three.js Diorama Engine & Core Loop**
  - Perspective tilt-shift diorama renderer (`EffectComposer` + selective `UnrealBloomPass` + miniature DoF shader).
  - 3 post-clear bonus heroes with live **Link-Arts Tag Swapping** (`Q`, `1–4`).
  - Procedural WebAudio combat, UI, and bell foley (`sound.ts`).
- [x] **v0.2 — Frontier Campaign, Skirmishes & Outpost Hub**
  - 6 campaign ruin stages across 6 distinct biomes (`tollhouse`, `granary`, `watchtower`, `abbey`, `kiln`, `caveApproach`).
  - 3 repeatable Frontier Skirmish Bounties (`Eiyuden Chronicle: Rising`-style Charter Stamp Card & Outpost Shop/Forge/Inn upgrades).
  - 5 plot-accurate **Single-Use Artificial Bells** (`stillchime`, `sunderToller`, `tideknell`, `hollowChime`, `curfewBell`) that crack and shatter on toll.
- [x] **v0.3 — 2.5D 3-Axis Physics, Hero AOEs & Ultimates**
  - Purpose-built `PhysicsWorld.ts`: full `(X, Y, Z)` courtyard depth movement (`WASD`), coyote time, variable-height jump + double jump (`Space×2`), 8-way ground/air dash canceling (`Shift`), 62% mid-attack steering, and cylinder crowd separation.
  - Unique **Custom AOEs** (`U` / Middle-Click) and **Signature Ultimates** (`V` / `O`) with 3D rune zones, volumetric pillars, and ULT gauge for all 4 heroes.
- [x] **v0.4 — 3/4 HD-2D Sprites & Z-Depth Readability**
  - Rebuilt `96×88` articulated 3/4 hero sprites (`alina`, `sareth`, `garren`, `vespera`) with internal sel-out crease seams, two-eye faces, and bloom-safe materials.
  - 3-lane courtyard flagstones (Rear Colonnade · Brass-Trimmed Center Causeway · Front Parapet), foreground stone bollards, balcony floor footprints, `0.8m` hero tactical ring + plumb line, enemy `Z`-lane alignment rings, and HUD Depth Track.
- [x] **v0.5 — Combat Mastery & Graphics Pass 2**
  - Hero-unique Heavy Branch combos (`J → M`, `J → J → M`, `J → J → J → M`), Dash-Attacks (`Shift → J/M`), 3-Hit Aerial Juggle + Spike Finisher, Bell-Step Perfect Dodge & Riposte Counter, and Live Style Rank (`D` → `SS`).
  - All 14 enemies & bosses rebuilt with `drawLayer` sel-out seams and bespoke boss weapons/anatomy; torch halos, archway ivy, swaying banners, and animated water/magma shimmer.

---

## Implemented Milestone — v0.6: Living Nature, Interactive Weather & Snow, Playable 2.5D Salvage Camp & Viewport-Fitted UI

- [x] **Living Nature & Multi-Layer Wind Animation**:
  - Articulated multi-branch wind-swaying 3D trees and meadow grass tufts (`InstancedMesh`) replacing static cone trees, with gust amplification during storms.
  - 3-layer parallax drifting fog ribbons (`z = -18.5, -6.8, +4.35`) driven by independent wind speeds and diorama camera parallax.
- [x] **Dynamic Weather & Interactive Accumulating Snow (`SnowField.ts`)**:
  - Live weather system (`breeze`, `snow`, `rain`, `mist`, `embers`) with wind-slanted rain streaks, ground puddle splash ripples, snow caps on platforms/trees/rooves, and real-time courtyard snow accumulation.
  - Snow responds physically to gameplay actions: footsteps, continuous dash trenches, jump takeoffs & landings, air plunges, weapon swings, AOEs, Ultimates, and Bells (including fire-melt pockets for Alina & Vespera).
- [x] **Playable 2.5D Wayside Salvage Camp (`CampEngine.ts`)**:
  - Walkable 2.5D camp stage featuring Frontier timber arches, elevated overlook decks, **Salvage Forge** (Master Bram), **Bell Kiln** (Chime-Wright Tala), **Camp Hearth & Cauldron** (Hearth-Cook Mara), **Charter Board** (Old Fenn), resting party companions, interactive wobbling **Training Dummy** with live practice combos, **Ruin Trail Gate**, and live Weather Toggle (`Breeze` / `Snow` / `Rain`).
  - Animated `80×76` pixel-art sprites for all 4 artisan NPCs (`smith`, `brasswright`, `cook`, `quartermaster`).
- [x] **Full-Viewport Responsive UI Scaling**:
  - Combat viewport, Salvage Camp overlay, station modals (`max-h-[86dvh]`), and Title Screen cleanly fitted to `w-screen h-dvh overflow-hidden` without tab clipping or outer scrollbars.
- [x] **v0.6.5 — 3D NPC Workshop Buildings, JRPG Shopkeeper Menus & HUD Cleanup**:
  - 4 bespoke 3D frontier buildings in the Salvage Camp behind their stations (`Bram's Salvage Smithy`, `Tala's Brasswright Foundry`, `Mara's Hearth-Kettle Lodge`, and `Fenn's Charter Hall`), complete with snow-capped roofs, chimneys, awnings, hanging shop signs, and doorway lanterns.
  - 4 hand-painted close-up NPC shopkeeper bust portraits (`npc-smith.png`, `npc-brasswright.png`, `npc-cook.png`, `npc-quartermaster.png`) integrated into `CampShopLayout` JRPG 2-column shop counters with reactive shopkeeper dialogue boxes, clean ledger selection rows, and pinned transaction footers.
  - Overworld Camp & Combat HUD decluttered into compact translucent pills, a single `Camp Directory` station dropdown, portrait-based hero switchers, and a centered ARPG tactical dock.
- [x] **v0.6.6 — Party Dialogue System, PBR Building Textures, Real See-Through Windows & Walk-In Indoor Camera**:
  - Interactive JRPG companion dialogue system (`dialogue.ts`, `DialogueModal.tsx`) for all 4 heroes (`Alina`, `Sareth`, `Ser Garren`, `Vespera`) featuring pair-aware banter, ruin/weather commentary, combat tactic insights, Gear & Attributes shortcuts, and lead-hero swapping directly from camp (`[F]`).
  - Procedural PBR building textures (`Hd2dTextures.ts`: Tudor half-timber plaster, kiln terracotta brick, dressed ashlar stonework, weathered oak planks, scalloped roof shingles) paired with bump maps.
  - True 4-segment hollow window cutouts with recessed oak frames, sills, 3D cross mullions (`+`), translucent glass panes (`opacity: 0.24`), and interior warm lighting so interiors are genuinely visible from outside.
  - Seamless walk-in buildings (`PhysicsWorld.ts`, `CampEngine.ts`, `Hd2dSceneRenderer.ts`) with smooth 3D camera zoom/follow tracking indoors and automatic front-wall & front-roof cutaway fade.

---

## Implemented Milestones (v0.7 – v1.0)

### v0.7 — Fair Ranged Counterplay, Boss Choreography, Outpost Depth & Codex (Completed)
- [x] **Fair Cross-Plane Ranged Rules & Melee Bell-Deflect**:
  - Ranged foes (`Valen Arbalest`, `Rogue Pyromancer`, `Fen Wisp`, `Hollow Wraith`) now align onto your courtyard Z-plane before winding up, lock their shot vector at windup start, and project true 3D sightlines + ground lane ellipses so shifting Z (`W/S`) cleanly dodges.
  - Melee swings & Dash Strikes can **Bell-Deflect** incoming bolts, arrows, and orbs back as guaranteed blue crits (`DEFLECT!`).
- [x] **Gold Counterable vs. Crimson Unblockable Telegraphs & Posture-Break Meters**:
  - Distinct **`◆ GOLD COUNTER`** vs. **`▲ CRIMSON DODGE!`** overhead & boss-bar telegraphs; Heavy/Skill/AOE hits interrupt Gold windups (`COUNTER INTERRUPT!`) for heavy stagger.
  - Boss & Elite **Posture / Stagger-Break Meters** trigger a stunned `1.45×` guaranteed-crit punish window (`STAGGER BREAK!`) when depleted.
- [x] **Weapon Resonance Sockets & Charter Stamp Ranks IV–V**:
  - Master Bram's Salvage Smithy now supports **6 Salvage Echo Resonance Sockets** (`Cinder Edge`, `Stillchime Core`, `Vaelor Ward`, `Echo Siphon`, `Storm Fletch`, `Sovereign Seal`).
  - Added Skirmish IV (*Trial of the Shattered Kiln*), Skirmish V (*Alderbrook Vanguard Gauntlet*), and 3 Rank IV–V Outpost Commissions.
- [x] **Standalone Move-List & Bestiary Codex**:
  - Expanded the Tactics Codex with dedicated **Move-List** (inputs, branches, Bell-Step, Bell-Deflect, Gold/Crimson rules, hero kits) and **Bestiary** (threat & counterplay field guide) tabs alongside the Skill Tree and Salvage Ledger.

### v0.8 — Audio & Combat Game Feel (Completed)
- [x] **Procedural WebAudio Adaptive Music Loops (`sound.ts`)**:
  - Multi-stem D Dorian frontier synthesizer dynamically crossfading between `title`, `camp`, `explore`, `combat`, and `boss` intensity modes (warm pad, plucked lute arpeggios, driving combat bass & war drums, and urgent boss lead motif) with automatic autoplay unlock and SFX ducking.
- [x] **Hero-Specific Weapon Swing & Impact Foley**:
  - Distinct blade-ring (Alina), bowstring twang & arrow thwack (Sareth), heavy armored broadsword cleave & crunch (Ser Garren), and crackling soulfire flare (Vespera) in both expeditions and Salvage Camp sparring.
- [x] **Dynamic Camera Zoom-Punch & Dramatic Framing (`Hd2dSceneRenderer.ts`, `GameEngine.ts`)**:
  - Responsive 3D camera dolly-in, hero/target focus framing, and dynamic vignette intensify during Ultimates, Heavy Finishers, Aerial Spikes, Bell-Step Counters, Gold Interrupts, Posture Breaks, and Artificial Bell Shatters.

### v0.9 — Vertical Levels, Secret Key-Vaults, Controls & Replayability (Completed)
- [x] **Multi-Tier Vertical Level Design (`GameEngine.ts`, `Hd2dSceneRenderer.ts`)**:
  - Expanded ruins into **3 elevated vertical tiers** (`584` → `462` → `342` → `228` Sky-Balcony) with grounded masonry piers under tall sky-ledges and automatic vertical camera lift when climbing high.
- [x] **Secret Areas & Key-Gated Side-Quest Vaults**:
  - Added glowing **Brass Vault Key** (`sideQuestKey`) side objectives guarded by Key-Keeper Elites on high sky-balconies and **Sealed Vault Gates** (`secretDoor`) that unlock hidden Epic+ loot, Ancient Bronze, Silver, and Salvage Echo bursts.
- [x] **New Next Stages, Boss Rush & Replayability Modifiers (`data.ts`, `TownHub.tsx`)**:
  - Added **Ruin VII: Under-Hall of the Stillbell**, **Skirmish VI: Redgap Sky-Spire Ascent**, and **Skirmish VII: Bell-Tower Boss Gauntlet** (multi-boss **Boss Rush** mode).
  - Added **Normal (1×)** / **Veteran (1.5×)** / **Ascendant (2×)** expedition difficulty & loot/Echo multipliers at the Ruin Trail Departure Gate.
- [x] **Native Gamepad API Controller Support (`controls.ts`, `GameEngine.ts`)**:
  - Plug-and-play Xbox / PlayStation / Switch layout (`A/B/X/Y/LB/RB/LT/RT/L3/R3/Start/Back` + deadzoned Left-Stick 2.5D movement + Right-Stick twin-stick aiming for ranged heroes & AOEs).
- [x] **Remappable Keyboard Bindings (`controls.ts`, `ControlsModal.tsx`)**:
  - Click-to-rebind rows for all 18 actions persisted in `localStorage` with `Reset Defaults`, accessible from both the Title Screen and Pause Menu.

### v1.0 — Prologue Polish & Build Foundations
- [x] **Vite / Rolldown Dynamic Code-Splitting (`vite.config.ts`)**:
  - Split `three-vendor` and `react-vendor` bundles cleanly using `rolldownOptions.output.codeSplitting` and replaced deprecated `__dirname` with `import.meta.dirname`.
- [x] **3-Slot Save Management & Portable JSON Export / Import (`save.ts`, `ControlsModal.tsx`)**:
  - Added 3 independent save slots with backward-compatible Slot 1 migration, per-slot delete, `.json` export download, and validated `.json` import.
- [x] **TypeScript Lint & Production Build Verification**:
  - Clean `tsc --noEmit` and `vite build` pass across the entire codebase (zero errors).
