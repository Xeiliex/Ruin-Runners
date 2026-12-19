# Known Issues & Technical Debt

## P0 — Blockers
- *None known in code or automated verification.*

## P1 — Material Verification Gaps / Follow-ups
- **UI Overhaul Roadmap (Alchemy Drawer, Material Inspection & Controller HUD):** Replace the functional Phase III-B Alchemy popover and verbose text-heavy material prompts with a cohesive, diegetic Brasswright-styled UI (clear iconography, progressive disclosure, keyboard/controller navigation, and readable non-color-only state badges).
- **Live Browser WebGL Telemetry & Visual Capture:** Phase II `164.1 s` Firefox 161.0 / Metal capture is complete (`119.0 avg FPS`, `P95 9 ms`, `P99 13 ms`, `792` avg draw calls, `249,882` avg tris, `0` GPU leaks). A matching 10-minute Phase III-B capture (plus JS heap via Chromium) remains to be logged.
- **Audio Transition Polish (Verify by Ear):** Verify mountain wind ambience volume balance against `playWaystoneBellStrike()` and chamber enter/exit transitions on speakers/headphones.

## P2 — Minor Polish & Housekeeping
- **Intermediate Development Assets in Game Repo (`src/assets/chars/Alina-ulre7q7m/`, `3.4 MB`):**
  - Currently retained intentionally (not deleted) as a fallback and historical reference:
    - `Alina.blend` (`135 KB`) — working Blender source (mirrored to Project Foundry)
    - `Alina.glb` (`165 KB`), `AlinaCombat.glb` (`977 KB`), `AlinaCombatV2.glb` (`977 KB`) — intermediate unreferenced exports
    - `AlinaRig.glb` (`329 KB`) — active `fallbackUrl` for `FoundryAssetRegistry` `alina_hero`
    - `Front.png` (`502 KB`), `Back.png` (`450 KB`), `report.json` (`78 B`) — reference renders
  - Consider pruning unreferenced intermediate `.glb`/`.blend` copies in a dedicated cleanup pass once Mode E is finalized.
- **Bundle Size Warning:** Vite reports `index` and `three-vendor` chunks > 500 kB minified (standard for Three.js + game engine; non-blocking).
