# Environmental Recovery & Decay (Volume VI Phase III)

Authoritative module: [EnvironmentalRecovery.ts](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/game/EnvironmentalRecovery.ts)

## Core Guarantees
- **Single Logical Clock:** Driven exclusively by unpaused logical simulation time (`logicalTimeSec`). Zero wall-clock / offline progression.
- **Analytical Equivalence:** Exponential evaluation (`exp(-k * envMult * dt)`) yields identical outcomes across `30 FPS`, `60 FPS`, `120 FPS`, `1.0 s` turn steps, and large elapsed-time jumps (`30 s`, `5 min`, `15 min`, `1 h`).
- **Structural Permanence:** Surface soot, ash, light settled debris, and temporary resonance seam discoloration fade over time — **destroyed timber barricades and fractured masonry (`structuralDamage`) never auto-repair**.
- **Automatic Pruning:** Records that finish recovering with `structuralDamage === 0` are pruned automatically to keep persistent storage sparse and bounded.
- **Production Integration (Phase III-B):** Wired into `SaveData.environmentalRecovery` ([save.ts](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/game/save.ts)), `GameEngine` pause/tick/damage lifecycle, and sparse `activeIds` scanning (excludes `permanent`, `manual`, and `encounter_reset` records from per-tick updates). Full floating-point internal precision eliminates cumulative rounding drift.
