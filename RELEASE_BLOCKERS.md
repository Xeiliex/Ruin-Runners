# Release Blockers & Triage (Campaign Acceptance)

## P0 — Release Blocking
- **None in automated regression suites** (`13/13` suites PASS, `0` TS errors, clean `351 ms` Vite build).
- **Foundry Art Pass I & II Integrated:** All **20/20 approved GLBs** (`7.90 MB` total) staged in `public/assets/foundry/damage/`, verified valid glTF v2 (`verifyFoundryDamageLoader.ts` **8/8 PASS**), wired into `Hd2dSceneRenderer`, and excluded from `dist/src/assets/Battle-Scars-All`.
- **DEV Isolation Closed:** All campaign-mutating callbacks (`handleLiveXpGained`, `handleLootCollected`, `handleLoreDiscovered`, `handleBellConsumed`, `handleBellFoundInStage`, `handleBellEquippedChange`, `handleStageEnd`) skip `commitSave` when `isDevEncounterActive()` is true.

## P1 — Required Production Polish / Pending Interactive Checks
- **Interactive Browser Verification:** Live screenshots and rendered multi-stage captures (Tollhouse, Oakhaven, The Scar, Alderbrook Ridge, camp/equipment, solo & 2H dev encounter) remain pending Chrome remote debugging access. Built-in `BenchmarkRecorder` (`REC → STOP → JSON`) is live for manual capture.
- **Narrative Director Review:** Proposed spoiler-safe drafts ready in [NARRATIVE_SPOILER_SAFE_ALTERNATIVES.md](file:///Users/wintercoker/Desktop/Ruin-Runners-main/NARRATIVE_SPOILER_SAFE_ALTERNATIVES.md) (live lore untouched pending approval).
- **Remaining Brasswright Screens:** `StageResultModal` and `PrologueFinaleModal` aligned (`e8e28f4`); `TitleScreen`, `TownHub`, and `PartyGearPanel` remain polish candidates.

## P2 — Optional Enhancements
- Replace procedural fallback damage variants (`DamageArtwork.ts`) with authored local Project Foundry `.glb` exports.
- Unique biome landmark props for stages `#7–#11`.

## Deferred — Future *Tactics Bell* Development
- Additional companions beyond canonical unlock flow, formations, combination attacks, relationship mechanics, and Volume VIII tactical UI.
