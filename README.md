# Ruin-Runners — Tactics Bell Prologue

An HD-2D / 2.5D side-scrolling action-RPG prologue set in Aressia (*in the vein of Eiyuden Chronicle: Rising*), starring **Alina**, with **Sareth, Ser Garren, and Vespera** unlocked after the story clear.

**▶ Play it free in your browser: https://xeiliex.github.io/Ruin-Runners/**

![A flooded, crystal-lit ruin in Aressia](src/assets/images/backdrop_sunken_ruins_1797013488506.jpg)

## Features
- **High-Detail 64×64+ Multi-Frame Pixel Art & Three.js HD-2D Dioramas**: 21-frame 76×68 hero animations, 64×64–92×86 enemy & boss sprites, tapered multi-ribbon weapon trails, dynamic torch/spell lighting, bloom, and tilt-shift miniature depth-of-field.
- **Single-Use Artificial Bells**: Craft or buy 5 volatile counterfeit bronze bells (*Glass-Bronze Stillchime*, *Cracked Sunder-Toller*, *Salt-Silver Tideknell*, *Collegium Hollow-Chime*, *Iron-Choir Curfew Bell*) that unleash acoustic battlefield effects (`[R]`) and **shatter permanently upon ringing**.
- **Frontier Outpost Hub & Charter Stamp Card**: Complete resident commissions for Old Fenn, Master Orlan, Quartermaster Mira, Bounty Warden Vance, and Scribe Elian to upgrade your camp from *Wayside Salvage Camp* (Lv. 1) to *Sovereign Ruin-Runner Hall* (Lv. 5).
- **Combat & 12 Story Ruins**: Chain combos, upward launchers (`W + J`), aerial plunges (`Air S + J`), and postgame Link-Arts X-slashes (`Q` / `1–4`) across 12 authored story expeditions, plus repeatable Frontier Skirmish contract bounties.

## Controls

Keyboard and gamepad are both supported, and every key can be rebound in-game (Controls & Saves).

| Action | Default key |
| --- | --- |
| Move / change lane | `A` `D` / `W` `S` |
| Jump / double jump | `Space` |
| Dash / Bell-Step dodge | `Shift` |
| Light attack | `J` |
| Heavy branch / launcher | `M` |
| Signature skill / AOE / ultimate | `K` / `U` / `V` |
| Toll Artificial Bell / cycle bell | `R` / `B` |
| Link swap companion | `Q` |
| Interact | `F` |
| Heal (ration) | `H` |
| Stats & loot satchel | `I` |
| Pause / camp directory | `Esc` |

## Run Locally

**Prerequisites:** Node.js (v20+)

1. Install dependencies:
   ```powershell
   npm install
   ```
2. Start the local Vite dev server (opens on **http://localhost:3000**):
   ```powershell
   npm run dev
   ```
   *(On Windows, you can also double-click `start-game.bat`.)*

## Continue into Tactics Bell

After winning **Approach to Alderbrook Ridge**, select **Continue to Tactics Bell** to open **The Niche in the Rain**. In local development the link uses Tactics Bell at `http://localhost:8003/`. Set `VITE_TACTICS_BELL_URL` to the game’s public URL before building for deployment. The finale link opens the main game’s entry screen, where players can start the prologue or resume their own Tactics Bell checkpoint. Ruin Runners progression stays in its own save.
