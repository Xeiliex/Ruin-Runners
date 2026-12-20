# Project Foundry — Art Pass I Integration Report

**Checkpoints:** `68bae42` (14 GLBs staged + Vite exclusion) · `34a4328` (real `GLTFLoader` parsing + `Hd2dSceneRenderer` integration) · `d569fcc` (DEV callback guards + real 14-GLB suite)

## 1. Staged Runtime Assets (`public/assets/foundry/damage/` — `5.45 MB` total)
All 14 approved GLBs copied from `src/assets/Battle-Scars-All/exports/architecture/` and confirmed present in `dist/assets/foundry/damage/`. The `Battle-Scars-All` authoring package is excluded from `dist/` via `vite.config.ts` filter.

| Asset | SHA-256 |
|---|---|
| `timber_barricade_dmg_minor.glb` | `459e38cd91623ccd26ca6498ee7a4b6868133509f721de658ee2d10f2b3258f2` |
| `timber_barricade_dmg_moderate.glb` | `2623b0cd3c69144ad472436c6e318bc9ab82df1b3bab6ebc8f2c70b37cb750b4` |
| `timber_barricade_dmg_severe.glb` | `ecfc0484fad7df7f5a67230f4256093c539af50fdc9fd3e850096891cd80355a` |
| `timber_barricade_dmg_destroyed.glb` | `0a84de12e03c1748507673b5f80ee2871c3151ab9d37371bd6e4bfd8d36e69fb` |
| `waystone_masonry_dmg_minor.glb` | `94f9f081b01a95cf256d6c389ebaa3b204a9093c926dbb0a810f527ec4cdccc2` |
| `waystone_masonry_dmg_moderate.glb` | `e0f87cda8950f989eff38f7cd702b2f609f9a458e053aaf23d07365ff71593ec` |
| `waystone_masonry_dmg_severe.glb` | `6a655f5d6813d3f49a5492d4fcd4741315f314548c849fcc12734d22f3900d57` |
| `waystone_masonry_dmg_destroyed.glb` | `16820789b80bc6c1c2023883ab0117f375c7b6ccf4b73b195cab9d2572fffb53` |
| `debris_splinter_01.glb` | `93445912613cad00912e130e53b5bc60517bbed8a2cdc1686944383591b71a62` |
| `debris_splinter_02.glb` | `9c6823cddd443afe138199216650d745e8926c5edab006b36edaa2dcb772b04f` |
| `debris_splinter_03.glb` | `50298928d090cc538dcb019291b635a3c7dc6505d44ec7bf5c226ec2e4a1d2ff` |
| `debris_rubble_01.glb` | `cef2aeba2dd2fd8bf685a2450c834eb17cbc1b8bca8f9603d8aed38a35dfea72` |
| `debris_rubble_02.glb` | `28c956ca7d18590add7e811432a90ac841feaa65b5014440cdb98ab58fd5f686` |
| `debris_rubble_03.glb` | `fcafd30b555e8002328475d2acfa736d09bf03e6968efbd0adbfb8583c775996` |

## 2. Rendering & Isolation Guarantees
- **Real `GLTFLoader` Parsing (`FoundryDamageLoader.ts`):** Validates mesh presence, finite bounding boxes, and material slots; caches reusable templates; protects against stale async responses via `generation` + `capturedSig`; disposes all cached geometries & materials on teardown.
- **No Duplicate Geometry:** Swapping in parsed authored GLBs calls `targetGroup.clear()` before adding authored structure + debris.
- **Dev Switch:** `Hd2dSceneRenderer.setUseAuthoredDamage(bool)` toggles between authored GLBs and procedural fallback (`SharedDamageArtworkPool`).
- **Complete DEV Isolation (`App.tsx`):** `handleLiveXpGained`, `handleLootCollected`, `handleLoreDiscovered`, `handleBellConsumed`, `handleBellFoundInStage`, `handleBellEquippedChange`, and `handleStageEnd` all guard against `isDevEncounterActive()`.

## 3. Closeout Corrections & Art Pass II Registry
- **Placeholder Suppression (`Hd2dSceneRenderer.ts`):** When an authored GLB swaps in, `placeholderMesh.visible` is set to `false` (zero overlapping geometry or z-fighting); restored to `true` for intact or procedural fallback.
- **Full GPU Disposal (`FoundryDamageLoader.ts`):** `dispose()` frees unique cached `BufferGeometry`, `Material`, AND PBR `Texture` slots (`map`, `normalMap`, `roughnessMap`, `metalnessMap`, `emissiveMap`, `aoMap`) and increments `generation` to cancel stale async loads.
- **DEV Comparison Switch (`App.tsx` + `GameEngine.ts`):** Added `import.meta.env.DEV`-only **`DMG: GLB` / `DMG: PROC`** toggle wired to `engine.setUseAuthoredDamage(bool)`.
- **Encounter Counter Rollback (`GameEngine.ts`):** `devSavedSnapshot` now snapshots and restores `stageGold`, `stageXp`, `stageEchoes`, `enemiesDefeated`, `chestsOpened`, and `materialsFound`.
- **Art Pass II Registry (`FoundryDamageLoader.ts`):** Added `ART_PASS_II_FAMILIES`, `ALL_FOUNDRY_DAMAGE_VARIANT_IDS` (20 total), `getArtPassIIVariants()`, and `resolveArtPassIIVariant()` supporting `crystal_prism_chipped`, `crystal_prism_fractured`, `metal_conduit_dented`, `metal_bronze_tarnished`, `bramble_crushed`, and `bramble_desiccated` (procedural fallbacks active until supplied).

## 4. Verification & Pending Visual Evidence
- **All 13 automated suites PASS** (`verifyFoundryDamageLoader.ts` **8/8 PASS** including Art Pass II IDs & malformed/truncated GLB rejection).
- **Pending interactive browser capture:** Live authored-vs-procedural screenshots and rendered FPS comparison remain open because Chrome remote debugging is unavailable in this environment. Historical FPS and headless simulation throughput have **not** been substituted.

## 5. Art Pass II — Material Identity Production Integration (`ce0e412`, `9ba3a38`)
All **6 approved Art Pass II GLBs** (`2.45 MB` total) staged read-only from `/Users/wintercoker/Desktop/Project-Foundry/exports/` into `public/assets/foundry/damage/` (**20/20 total manifest**, `7.90 MB` combined):

| Asset | Game Material ID | SHA-256 |
|---|---|---|
| `crystal_prism_chipped.glb` | `13` (Crystal) | `7d74e4a9dd8a7d1a54c14f23df2b04e7081da0612838c84a2ee452912fae366f` |
| `crystal_prism_fractured.glb` | `13` (Crystal) | `9ddbbdc2dbe26e6de8b1bc38adb6c1aa08259be3c83a9ab51bc4fd37de84ef6d` |
| `metal_conduit_dented.glb` | `5` (Iron) | `72083a2020e9c45db0223b6bb72e0e4deb1d7dd1114983c711190d0961298893` |
| `metal_bronze_tarnished.glb` | `6` (Bronze) | `6b803bc0991578496ca9d1fcfe910f1260ff28bc3e11796525addcee44892653` |
| `bramble_crushed.glb` | `11` (Vegetation) | `525f6175ee84c14b4c0018baa207815b71b7a780bec5b41c15f6ab4d52677c33` |
| `bramble_desiccated.glb` | `11` (Vegetation) | `36bb4928f50d999d1c3edcd8d618109d8307502e57d424e29a2d51eb1fabb06c` |

- **Renderer Integration (`Hd2dSceneRenderer.ts`):** Vegetation (`11`) resolves directly from authoritative `vegStage` (`desiccated` vs. `flattened`/`disturbed`); Iron (`5`) and Bronze (`6`) remain strictly separate materials; Crystal (`13`) resolves `chipped` vs. `fractured`.
- **Full Encounter Rollback (`GameEngine.ts`):** `devSavedSnapshot` now also snapshots & restores `relicRecovered`, `maxCombo`, `damageTaken`, `secretsFound`, `loreFoundThisRun`, `bellsUsedThisRun`, `bellFoundThisRun`, and `lootDrops`.

## 6. Art Pass IV — Heroes & Creatures (`f23bdaf`)
Staged **14 new GLBs** read-only from `/Users/wintercoker/Desktop/Project-Foundry/exports/` (**15 registered hero & creature GLBs, `7.26 MB` total**):
- **Heroes (`public/assets/foundry/characters/`):** `alina_runner`, `alina_runner_armed`, `garren_knight`, `garren_knight_armed`, `sareth_ranger`, `sareth_ranger_armed`, `vespera_firebinder`, `vespera_firebinder_armed`
- **Creatures (`public/assets/foundry/creatures/`):** `scavenger_brigand_ivb`, `valen_crossbowman`, `iron_choir_shieldbearer`, `iron_choir_bell_cultist`, `rogue_collegium_pyromancer`, `fen_wisp`
- **Registry & Verification:** Added [FoundryActorRegistry.ts](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/game/rendering/FoundryActorRegistry.ts) (lazy caching, full geometry/material/texture `dispose()`, `generation` stale-async guard) and [verifyFoundryActors.ts](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/game/verifyFoundryActors.ts) (**5/5 PASS**, all **15/15** hero & creature GLBs valid glTF v2).
- **Combined Foundry Runtime Inventory:** **59/59 verified GLBs** (`14` Battle Scars + `6` Material Identity + `6` Campaign Landmarks + `33` registered Hero, Creature & Boss actors, `14.99 MB` actor pool).

## 7. Art Pass IV Acceptance — Full 12/12 Boss Roster, Hero Wiring & Animation Sync (`4af34be` + corrections checkpoint)
- **Final 3 Campaign Bosses Staged (SHA-256 verified against `Finale-IVC-QA.json`):**
  - `archive_sentinel_vex_echo.glb` (`bellmarch-archives`, `Archive Sentinel Vex-Echo`, `bossInquisitor`, `5364` tris, `7` clips incl. `Shockwave`)
  - `prelate_marshal_cael.glb` (`iron-choir-bastion`, `Prelate-Marshal Cael`, `bossInquisitor`, `3532` tris, `7` clips incl. `Shockwave`)
  - `hollow_ridge_stalker.glb` (`alderbrook-ridge`, `Hollow Ridge-Stalker`, `bossStalker`, `1908` tris, `6` clips, custom quadruped rig with `WeaponGrip` jaw socket)
- **Strict Named Boss Eligibility (`FoundryActorRegistry.ts`):** `resolveEnemyFoundrySpec()` now requires `isBoss !== false`, matching `stageId`, AND matching `bossName` for all 12 named campaign bosses — preventing leakage into ordinary enemies, under-crypt guardians, dev substitutes, or Boss Rush (`Choir Gauntlet Triad`).
- **Hero Integration (`Hd2dSceneRenderer.ts`):** Armed/unarmed Foundry heroes (`garren`, `sareth`, `vespera`, plus unarmed camp `alina_runner`) lazily load via `resolveHeroFoundrySpec(p.hero, armed)` with `THREE.AnimationMixer` while preserving `AlinaCombatV2` as the default armed combat hero for Alina. `GameEngine.ts` now passes `this.player.hero` (not hardcoded `'alina'`) to `resolveEquipmentVisualFromSave()`.
- **Request Deduplication & Per-Instance Materials (`FoundryActorRegistry.ts`):** Added in-flight `Promise` deduplication map (`inFlight`), `SkeletonUtils.clone()` per-instance skeletons, cloned `MeshStandardMaterial[]` per actor with base emissive/color saved in `userData`, and `disposeFoundryActorInstance()` for leak-free cleanup.
- **Animation & Status Feedback (`types.ts`, `GameEngine.ts`, `Hd2dSceneRenderer.ts`):**
  - Added `EnemyEntity.lastAttackAnim?: 'attack' | 'volley' | 'shockwave'` captured inside `executeEnemyAttack()` **before** `e.attackPattern += 1`, preserving the Inquisitor's repeating dash → volley → shockwave sequence.
  - `windup` clips clamp (`LoopOnce`, `clampWhenFinished = true`) to hold windup poses until execution.
  - Added `simulationFrozen?: boolean` to `renderFrame()` so hero and enemy `AnimationMixer.update()` freeze strictly during pause, tactical pause, and paused turn-based planning.
  - Restored per-instance hit flash, crimson/gold windup telegraph, burn, slow, and elite emissive tinting on cloned GLB materials.
- **Automated Verification Results:**
  - `npm run lint` (`tsc --noEmit`): **PASS** (0 errors)
  - `verifyFoundryActors.ts`: **7/7 PASS** (`33/33` valid glTF v2, `12/12` enemies, `12/12` strictly gated bosses, `24/24` rigged animation clip checks + `Shockwave` on Mael/Vex-Echo/Cael + `WeaponGrip` on Ridge-Stalker)
  - `verifyFoundryLandmarks.ts`: **6/6 PASS** (`6/6` landmarks, `6.06 MB`)
  - `verifyFoundryDamageLoader.ts`: **8/8 PASS** (`20/20` damage GLBs, `7.90 MB`)
  - `npm run build`: **PASS** (`vite build` in `522ms`)
- **Open Manual Acceptance Items:**
  - Interactive 10-minute browser performance capture (comparing against historical `119.8` avg FPS, `81.9` 1% low, `9/10 ms` P95/P99 baseline) and live gameplay screenshots of all 4 heroes, mixed encounters, and final 3 bosses remain pending direct browser capture. No synthetic metrics have been substituted.

## 8. Final Art Pass IV Corrections (`f3d0ad9`) & Art Pass V Groundwork
- **Hero `Slash` Attack Fallback (`Hd2dSceneRenderer.ts`):** All 8 equipped Foundry hero GLBs contain `['Idle', 'Run', 'Slash']`. Hero clip selection now falls back from `attack` → `slash` as a non-looping (`LoopOnce`, `clampWhenFinished = true`) action.
- **Strict `dt = 0` Pause Freeze (`FoundryAlina.ts`, `FoundryEnemy.ts`, `Hd2dSceneRenderer.ts`):** Removed the `Math.max(0.001, dt)` floor when frozen (`dt <= 0 ? 0 : Math.min(0.05, dt)`) and passed `mixerDt` (`state.simulationFrozen ? 0 : rawDt`) into `AlinaCombatV2`, legacy `FoundryEnemy`, new hero GLBs, and all creature/boss mixers.
- **Default Brigand IV-B (`FoundryAssetRegistry.ts`):** Switched `scavenger_brigand.url` to `scavenger_brigand_ivb.glb` while preserving `fallbackUrl: '/assets/foundry/creatures/scavenger_brigand.glb'`.
- **Art Pass V Animation Resolver (`FoundryAnimationResolver.ts`):** Added extensible, presentation-only resolver supporting semantic states, explicit fallback chains, looping/one-shot playback policies, simulation-driven clip timing (`computeSimDrivenClipTime()`), and cosmetic event markers (`collectCrossedAnimMarkers()`). No new authored animations added.
- **Automated Verification Results:**
  - `npm run lint` (`tsc --noEmit`): **PASS** (0 errors)
  - `verifyFoundryActors.ts`: **10/10 PASS** (incl. 8/8 hero `Idle/Run/Slash` check, `scavenger_brigand_ivb` default + fallback check, and strict `dt=0` freeze check)
  - `verifyFoundryAnimationResolver.ts`: **7/7 PASS**
  - `npm run build`: **PASS** (`vite build` in `516ms`)
