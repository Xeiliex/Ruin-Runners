# Release Blockers & Triage (Campaign Acceptance)

## P0 — Release Blocking
- **None in automated regression suites** (`11/11` suites, `114+` checks PASS, `0` TS errors, clean `323 ms` Vite build).

## P1 — Required Production Polish / Pending Interactive Checks
- **Interactive Browser Verification:** Live screenshots and 10-minute captures covering solo campaign, two-hero dev encounter, `Turn-Based (G)` / `End Turn (E)`, and Alderbrook Ridge finale threshold (Chrome remote debugging unavailable in this environment).
- **Brasswright UI Rollout:** Extend Brasswright visual language to remaining Title, Town Hub, and Gear screens for uniform polish.
- **Narrative Director Review:** Confirm `#7–#11` mandatory vs. optional status and check `#9–#10` lore tablets against *Tactics Bell* reveal pacing.

## P2 — Optional Enhancements
- Replace procedural fallback damage variants (`DamageArtwork.ts`) with authored local Project Foundry `.glb` exports.
- Unique biome landmark props for stages `#7–#11`.

## Deferred — Future *Tactics Bell* Development
- Additional companions beyond canonical unlock flow, formations, combination attacks, relationship mechanics, and Volume VIII tactical UI.
