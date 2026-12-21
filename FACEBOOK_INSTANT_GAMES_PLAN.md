# Ruin Runners — Facebook Instant Games Port Plan

**Status:** Draft, 2026-12-21
**Game:** Ruin Runners of Aressia (Tactics Bell Prologue) — HD-2D / 2.5D side-scrolling action-RPG
**Stack today:** React + TypeScript + Three.js + Vite, already a web game
**Goal:** One codebase that ships as (a) the standalone web build and (b) a Facebook Instant Game running inside Facebook / Messenger on phones and desktop, with touch controls, cloud saves, and a first load that respects mobile data.

> Platform rules change. Every Meta requirement in this plan (partner program, bundle format, SDK version, review criteria, AI-content disclosure) must be re-verified in the Meta developer dashboard at submission time. Figures below marked *measured* come from a local production build on 2026-12-21; figures marked *target* are our own budgets, not Meta guarantees.

---

## 1. Baseline (measured 2026-12-21)

| Item | Measured | Notes |
| --- | --- | --- |
| TypeScript check | Pass, 0 errors | ~3.4 s |
| Production build | Pass | ~2.9 s, 1,758 modules, one chunk-size warning |
| Main app chunk | 997 kB raw / 290 kB gzip | Code-split candidate |
| Three.js chunk | 704 kB raw / 177 kB gzip | |
| React chunk | 228 kB raw / 72 kB gzip | |
| CSS | 74 kB raw / 14 kB gzip | |
| Title-screen transfer | ~1.91 MB uncompressed locally | ~0.55 MB gzipped JS/CSS |
| Title → camp session | ~5.3–5.7 MB uncompressed | Includes a 2.42 MB JPEG and hero GLBs |
| Full `dist/` | **60 MB** | 52 MB `assets/` + 8.2 MB copied `src/assets/` |
| GLB files in bundle | 78 | Creatures 13 MB, characters 11 MB, damage 8 MB, architecture 6.3 MB |
| NPC portraits | 9.6 MB | Four PNGs at ~2.4 MB each |
| Touch controls | None | 18 keyboard actions + gamepad only |
| FBInstant integration | None | No SDK, no `fbapp-config.json` |
| Save storage | `localStorage` only | 3 slots, JSON export/import, migration exists |
| Asset URLs | Root-relative (`/assets/...`) | 66 references in source; built `index.html` also absolute |
| Fonts | External Google Fonts | Fallback typography if the request fails |
| Desktop perf (existing docs) | ~119 FPS, 9 ms P95 on Apple silicon | But ~900–960 avg draw calls, up to ~1,228 max, ~280k–300k triangles |

Observed layout issues at phone sizes:

- Landscape title (844×390): menu items below "Training Grounds" fall off-screen with no obvious scroll.
- Portrait camp (390×844): hero pushed off the left edge, top HUD truncated.
- Landscape camp frames well once loaded, but the bottom hint still shows keyboard controls.
- Title screen is dark/empty with no hero or gameplay art; it undersells the HD-2D camp/combat visuals.

## 2. Targets (our budgets)

| Budget | Target |
| --- | --- |
| Initial download to interactive title | ≤ 3 MB compressed, hard ceiling 5 MB |
| Download to first playable camp/combat | ≤ 8 MB cumulative, rest streamed per stage |
| Total Instant Games bundle | ≤ 35 MB after diet (Meta cap is far higher; smaller = faster review/QA and updates) |
| Frame rate | 60 FPS on a mid-range Android (e.g. Galaxy A-series class), 30 FPS floor on low tier with effects reduced |
| Draw calls (mobile tier) | ≤ 350 average in camp and combat |
| Device pixel ratio | Cap 1.0 low / 1.5 medium / 2.0 high |
| Load to title on 4G | ≤ 5 s with progress reported to the platform |
| Chamber/stage transition | ≤ 300 ms perceived, with preload masking the rest |
| Orientation | Landscape-first; portrait shows a rotate prompt, not broken gameplay |

## 3. Non-goals for the first Facebook release

- No portrait gameplay mode.
- No multiplayer / co-op.
- No selling Artificial Bells. Bells shattering permanently is core design; monetization must not undercut it.
- No separate Facebook-only fork of game logic. Platform differences live behind one adapter (Phase 4).
- The Tactics Bell crossover link is not assumed to work inside Instant Games (see Risks).

---

## Phase 0 — Decisions and account prep (parallel track, start now)

Meta requires acceptance into the Approved Partner Program before an Instant Game can go live, with a verified Facebook Business account, a developer account, and the app associated with that business. Review is typically quoted at 1–4 weeks, and rejection can mean a long wait before reapplying — so prepare early, submit polished.

- [ ] Decide the single public name and subtitle (Ruin Runners vs Tactics Bell lead) and use it consistently in repo, metadata, title screen, and the Facebook listing. "Ruin Runners" alone reads as an endless runner; the subtitle/icon/first screenshot must signal action-RPG immediately.
- [ ] Create/verify the Facebook Business account and developer account; associate the app.
- [ ] Prepare partner-application materials: studio description, links to the live web build, screenshots, short gameplay video.
- [ ] Host the current web build publicly (any static host) so there is a playable link for the application and for feedback while approval is pending. Promote it from a Facebook Page in the meantime — that is the fastest legitimate "playable from Facebook" route before Instant Games approval.
- [ ] Audit AI-generated assets (e.g. the generated JPEG in `public/assets/aistudio/`) against Meta's current AI-content disclosure/quality rules; replace, remove, or disclose as required at submission time.
- [ ] Scrub the repo for player-facing leaks before any public push: absolute local file paths in docs, story bible / design docs inside the shipped bundle, template package name, stale metadata name.

**Acceptance:** business + developer accounts verified; public web build live; name locked; application draft ready but not submitted until Phase 6 quality bar is met.

**Effort:** 0.5–1 day of work, plus Meta-side waiting time.

## Phase 1 — Bundle diet and relative paths

The single highest-leverage phase. Everything here also improves the web build.

### 1a. Remove what players should never download

- [ ] Remove the `copy-unbundled-src-assets` plugin in `vite.config.ts` and the root-relative `/src/assets/...` URLs it exists to support. Import images through Vite (or reference them from `public/` via the asset resolver in 1c) so only used assets ship. Expected saving: ~8.2 MB, including a `.blend` file and a duplicate hero GLB.
- [ ] Remove `public/assets/aistudio/` from the shipped bundle (generated JPEG 2.42 MB + story bible markdown). If the image is used in-game, re-export it optimized (see 1b) and load it lazily where it is actually shown — it currently loads during title → camp.
- [ ] Prune superseded model generations. Baseline / armed / V-A / V-A2 hero and creature variants all ship today; ship only the variants the resolver can actually select, keep the rest in the Foundry repo, not the game bundle.
- [ ] Remove unused client dependencies (`@google/genai`, `express`, `dotenv` are not imported by client source) to slim installs and audit surface.

### 1b. Compress what remains

- [ ] NPC portraits: resize to display size (≤512 px on the long edge) and convert PNG → WebP. Expected saving: ~9 MB.
- [ ] Backdrop/portrait JPEGs under `src/assets/images/`: resize + WebP/AVIF where supported, quality ~80.
- [ ] GLBs: run through glTF optimization (Draco or Meshopt geometry compression, texture resize/re-encode, prune unused nodes/animations). Verify animation clips and materials survive per hero/creature; keep an uncompressed master outside the bundle.
- [ ] Bundle fonts locally (Cinzel, JetBrains Mono, Plus Jakarta Sans subsets, WOFF2) and remove the Google Fonts requests from `index.html`.

### 1c. Relative asset paths

- [ ] Set Vite `base: './'` for the Facebook build (build-time flag so the web build can keep its own base).
- [ ] Introduce one `assetUrl(path)` resolver and route all 66 root-relative references (`src/game/data.ts`, `FoundryActorRegistry.ts`, etc.) through it. No string in source should start with `/assets/` or `/src/`.
- [ ] Verify the built game works when served from a subpath (e.g. `https://host/some/sub/dir/`) and from a plain static folder with no rewrites — that is the Instant Games serving model.

### 1d. Code-splitting and staged loading

- [ ] Split the 997 kB main chunk by route/scene: title, camp/town UI, combat, codex/modals. Title should not download combat-only code.
- [ ] Formalize per-stage asset manifests: title loads title assets only; camp loads camp set; each ruin loads its own architecture/creatures/damage set, with the next stage preloaded during play where memory allows.
- [ ] Add a bundle-size report to the build output (or CI) with the Section 2 budgets as warnings, so regressions are visible in every build.

**Acceptance:** `dist/` ≤ 35 MB; title transfer ≤ 3 MB compressed; game runs from a subpath; no `.blend`, story docs, or duplicate models in the bundle; build report shows budgets.

**Effort:** 2–4 days.

## Phase 2 — Touch controls and phone layout

Facebook play is phone-first. Keyboard/gamepad support stays for desktop; touch is additive, driven by the same `ControlAction` set in `src/game/controls.ts`.

### 2a. Touch scheme

| Input | Touch equivalent |
| --- | --- |
| Move (X/Z depth) | Left virtual thumbstick (floating origin, deadzone matched to gamepad feel) |
| Light attack / combo | Large right-side ATK button; timing branches preserved |
| Heavy / launcher | HVY button above ATK |
| Dash / Bell-Step | DASH button; double-tap stick direction as alternative |
| Jump / double jump | JMP button |
| Skill / AOE / Ultimate | Three smaller arc buttons, cooldown radial + label (non-color-only, per ACCESSIBILITY.md) |
| Toll bell / cycle bell | Prominent bell button with equipped-bell icon + count; long-press or swipe to cycle |
| Link swap | Hero portrait tap |
| Interact / talk / vault | Context button that appears near prompts (replaces "F Talk / Shop") |
| Heal | Ration button with count |
| Pause / directory | Top-corner button, clear of the Facebook nav overlay safe area |

- [ ] Implement a `TouchControls` overlay component emitting the same actions as keyboard/gamepad; auto-show on touch devices, hide when a gamepad/keyboard is in use.
- [ ] Add touch-specific assists: auto-facing toward nearest enemy in range, generous combo input buffering, aim assist for ranged heroes/AOEs (replacing right-stick twin-stick aiming).
- [ ] Replace keyboard hints ("WASD Move · Space Jump…") with touch hints when touch is active.
- [ ] Tutorialize in Training Grounds with touch prompts; first expedition should teach move → attack → dash → bell in under two minutes.

### 2b. Layout

- [ ] Landscape-first: portrait shows a designed rotate prompt (art + "Ruin Runners plays in landscape"), never the truncated HUD.
- [ ] Fix landscape title menu overflow (844×390): compact spacing / two-column menu so every item is reachable without scroll.
- [ ] Respect safe areas (`env(safe-area-inset-*)`) and leave clearance for the Facebook navigation overlay; no interactive element under it.
- [ ] Phone HUD pass: larger tap targets (≥44 px), fewer simultaneous pills, alchemy/material prompts simplified per the existing Known Issues UI roadmap.
- [ ] Title screen art pass: Alina + camp/ruin key art, so the first screen sells HD-2D instead of a dark silhouette.

**Acceptance:** full loop (title → camp → expedition → stage result → camp) completable by touch alone on a phone-sized viewport; no keyboard hint text on touch; no clipped menu items at 844×390 or 740×360; portrait shows rotate prompt.

**Effort:** 3–5 days including playtesting.

## Phase 3 — Mobile performance tier

Desktop numbers (~119 FPS) hide a workload (~900+ draw calls, ~300k triangles, bloom + tilt-shift DoF) that mid-range phones in a WebView will not sustain. `src/game/rendering/RenderQuality.ts` already provides a quality-preset hook — build on it.

- [ ] Define Low / Medium / High tiers with automatic first-run detection (GPU string, memory, benchmark frame) plus a manual override in settings, persisted per player.
  - Low: DPR 1.0, bloom/DoF off, shadows minimal/off, wildlife/fog density reduced, voxel detail reduced.
  - Medium: DPR ≤1.5, bloom on, DoF off, reduced particles.
  - High: current desktop presentation.
- [ ] Cut draw calls toward the ≤350 mobile target: instance repeated vegetation/props/grass, merge static voxel architecture per chamber, atlas small textures, cull off-screen chambers aggressively.
- [ ] Pause simulation and audio on visibility change / platform pause; resume cleanly. (Also a review-quality requirement: broken pause/mute is a common rejection reason.)
- [ ] Mute button reachable in one tap from gameplay HUD; respect the existing persisted mute setting.
- [ ] Preload next chamber during transitions to mask the ~260 ms average transition hitch measured on desktop.
- [ ] Test on real hardware: at minimum one mid-range Android and one iPhone, inside the Facebook app (not just mobile Chrome/Safari), recording FPS, 1% lows, load times, and memory using the existing BenchmarkRecorder.

**Acceptance:** 60 FPS target / 30 FPS floor on the mid-range Android test device in camp and combat; no thermal runaway in a 15-minute session; pause/mute verified; benchmark JSON attached to the release notes.

**Effort:** 3–5 days.

## Phase 4 — Platform adapter, FBInstant, and cloud save

### 4a. Adapter

- [ ] Create `src/platform/` with a small interface: `init()`, `setLoadingProgress(pct)`, `startGame()`, `getPlayer()`, `loadCloudSave()`, `saveCloudSave(data)`, `share(payload)`, `leaderboard(id)`, `rewardedAd(placement)`, `pause/resume` events.
- [ ] Two implementations: `WebPlatform` (no-op/stub, current behaviour) and `FacebookPlatform` (FBInstant SDK, latest version Meta requires — SDK 8.x / Zero Permissions at time of writing). Build flag selects; game code never touches `FBInstant` directly.
- [ ] Boot sequence on Facebook: load SDK script in `index.html` (Facebook build only) → `FBInstant.initializeAsync()` → report real loading progress as title assets load → `FBInstant.startGameAsync()` when the title is interactive. The game must still boot if the SDK fails or is absent (graceful fallback to web behaviour).
- [ ] Add `fbapp-config.json` at the bundle root with the navigation menu version Meta requires, and a packaging script that produces the upload ZIP with `index.html` + `fbapp-config.json` at the root (not nested in a folder).
- [ ] Entry-point handling: read entry point data (e.g. challenge/share payloads) after start, deep-link into the relevant stage/challenge.

### 4b. Cloud save

- [ ] Sync the existing save schema through Instant Games player data; keep `localStorage` as cache/offline fallback.
- [ ] Conflict rule: compare `updatedAt` + progress summary (stamps, clears, level); newest wins, but never silently discard a save with more campaign clears — prompt or merge stamps/clears/relics.
- [ ] Debounce cloud writes (stage end, camp return, purchase, bell shatter) and handle quota/size limits by storing the compact save, not export JSON with history.
- [ ] Keep JSON export/import on web; hide or adapt it on Facebook where file download/upload is unreliable.
- [ ] Migrate existing web players: if a local save exists and cloud is empty, upload local as the initial cloud save.

**Acceptance:** same build boots on web and in the Facebook test app; loading progress reaches 100 only when interactive; save made on phone appears on desktop Facebook and vice versa; killing the app mid-stage loses at most the current stage.

**Effort:** 2–3 days.

## Phase 5 — Social and monetization (after soft launch)

Ship Phase 4 to testers first. Add these only once retention basics are proven.

- [ ] Leaderboards: stage clear time, highest combo, outpost stamps. Submit on stage result; show friends-first where the platform supports it.
- [ ] Shareable stage-clear / bell-shatter cards and friend challenges (beat my clear time / combo) via entry-point payloads.
- [ ] Rewarded ads only, at natural breaks: revive once per expedition, +1 ration, bonus salvage on stage result. No interstitials mid-combat; cap frequency.
- [ ] In-app purchases if pursued: cosmetics, extra skirmish packs, supporter bundle. Never bells, never power that trivializes posture/telegraph design. Server-side receipt validation if IAP ships.
- [ ] Analytics funnel: title → camp → first expedition → first bell → first clear → Day-1 return, with platform/tier dimensions. No external analytics SDK without checking Meta policy first.

**Acceptance:** each feature behind the platform adapter; web build unaffected; ad/IAP placements pass Meta review requirements current at submission.

**Effort:** 3–6 days spread post-launch.

## Phase 6 — QA and submission

- [ ] Device matrix: mid-range Android, low-end Android, recent iPhone, older iPhone, desktop Facebook (Chrome/Firefox/Safari). Test inside Facebook and Messenger, not only browsers.
- [ ] Checklist pass: cold start, resume from background, incoming call/notification interruption, rotation, low storage, offline → online, save conflict, mute persistence, gamepad on desktop still works.
- [ ] Quality-review self-check against Meta's current guidelines: no major bugs/crashes, controls work, progress saves, load time acceptable, pause/mute present, AI-content disclosure handled (Phase 0).
- [ ] Store listing assets: icon, cover, screenshots (camp, combat, bell moment, hub), short description leading with the bell mechanic and HD-2D art, age/content declarations.
- [ ] Submit partner application (if not already approved) with the polished build, then app review, then quality review. Budget the quoted review windows (partner 1–4 weeks; app/quality reviews days to ~2 weeks) into the launch date — do not announce a date before approval.
- [ ] Roll out to testers → limited audience → full, watching crash rate, load failures, and funnel drop-off at each step.

**Effort:** 2–4 days of work plus review waiting time.

## Phase 7 — Launch and live ops

- [ ] Announce via Facebook Page + web build cross-promotion; web version links to the Instant Game and vice versa where policy allows.
- [ ] Weekly bundle/perf regression check using the Phase 1 build report and BenchmarkRecorder captures.
- [ ] Content cadence that fits the platform: rotating skirmishes/commissions already exist — surface them as weekly challenges with leaderboards.
- [ ] Support path: in-game version display, known-issues link, save-recovery instructions.

---

## Risks and open questions

| Risk / question | Impact | Mitigation / decision needed |
| --- | --- | --- |
| Partner Program rejection | Cannot go live; long reapply wait | Apply with polished build + live web version + video; keep web + Page route as fallback |
| Mid-range phone GPU cannot hold HD-2D presentation | Bad reviews, quality-review failure | Phase 3 tiers are mandatory, not polish; test on real hardware early (end of Phase 2) |
| Touch scheme makes combat feel worse | Retention collapse in first expedition | Prototype touch in Training Grounds first; assists + simplified branches; playtest before building social features |
| Tactics Bell crossover external link | May not be allowed/work inside Instant Games | Decide: bundle a teaser/entry inside the package, or make Ruin Runners standalone-complete on Facebook |
| AI-generated assets and disclosure | Review rejection or takedown | Audit in Phase 0; replace the generated JPEG or disclose per current policy |
| Save size / cloud quota | Cloud save failures | Store compact schema; test worst-case save (all heroes, full inventory) size |
| Name confusion ("runner" vs action-RPG) | Wrong audience, early bounce | Subtitle, icon, first screenshot, first 30 seconds must signal action-RPG |
| External requests (fonts, analytics, links) | Load failures, policy issues | Bundle everything; adapter-gate anything external |

## Suggested sequence

1. **Week 1:** Phase 0 accounts + public web build; Phase 1 bundle diet and relative paths.
2. **Week 2:** Phase 2 touch + layout; first real-device test at the end of the week.
3. **Week 3:** Phase 3 performance tiers; Phase 4 adapter + cloud save; internal Facebook test app build.
4. **Week 4:** Phase 6 QA, listing assets, submissions. Partner/review waiting time runs from here.
5. **Post-approval:** soft launch, then Phase 5 social/monetization based on funnel data.

Total engineering estimate: roughly **3–4 focused weeks** to a submittable build, plus Meta review time. The game content is not the bottleneck — touch, mobile performance, and bundle discipline are.

## Definition of done (first Facebook release)

- [ ] Approved Partner Program acceptance and app/quality review passed
- [ ] Touch-only full loop verified on Android and iPhone inside Facebook
- [ ] Initial load ≤ 5 MB, bundle ≤ 35 MB, subpath/ZIP serving verified
- [ ] Cloud save round-trips phone ↔ desktop
- [ ] 60/30 FPS tier targets met on test hardware, benchmark attached
- [ ] Pause, mute, rotation, and interruption handling verified
- [ ] Listing leads with Alina, HD-2D art, and the shattering-bell hook
