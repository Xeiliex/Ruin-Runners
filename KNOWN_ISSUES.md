# Known Issues & Technical Debt

## P0 — Blockers
- *None known in code or automated verification.*

## P1 — Material Verification Gaps / Follow-ups
- **Live Browser WebGL Telemetry & Visual Capture Pending:** Automated headless Chrome capture is unavailable in this environment (remote debugging disabled). Live FPS, 1% low, P95/P99 frame times, JS heap stability, screenshots, and a 90–180s gameplay recording with audio should be recorded interactively on Apple M4 Pro before locking Volume V performance budgets.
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
