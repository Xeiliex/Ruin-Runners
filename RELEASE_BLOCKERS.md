# Release Blockers & Triage (Campaign Acceptance)

## P0 — Release Blocking
- **None in automated regression suites** (`12/12` suites PASS, `0` TS errors, clean `334 ms` Vite build).

## P1 — Required Production Polish / Pending Interactive Checks
- **Interactive Browser Verification:** Live screenshots and rendered multi-stage captures (Tollhouse, Oakhaven, The Scar, Alderbrook Ridge, camp/equipment, solo & 2H dev encounter) remain pending Chrome remote debugging access. Built-in `BenchmarkRecorder` (`REC → STOP → JSON`) is live for manual capture.
- **Narrative Director Review:** Resolve flagged **Critical** premature reveals in [NARRATIVE_REVEAL_MATRIX.md](file:///Users/wintercoker/Desktop/Ruin-Runners-main/NARRATIVE_REVEAL_MATRIX.md) (`FIVE TO HOLD TWO` tablet `lore.ts:252-255`, `data.ts:1144`, Cassian Vane `lore.ts:279`, Greater Bell locations `lore.ts:207, 220, 231, 244, 268`).
- **Remaining Brasswright Screens:** `StageResultModal` and `PrologueFinaleModal` aligned (`e8e28f4`); `TitleScreen`, `TownHub`, and `PartyGearPanel` remain polish candidates.

## P2 — Optional Enhancements
- Replace procedural fallback damage variants (`DamageArtwork.ts`) with authored local Project Foundry `.glb` exports.
- Unique biome landmark props for stages `#7–#11`.

## Deferred — Future *Tactics Bell* Development
- Additional companions beyond canonical unlock flow, formations, combination attacks, relationship mechanics, and Volume VIII tactical UI.
