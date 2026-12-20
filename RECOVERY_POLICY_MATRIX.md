# Recovery Policy Matrix (Volume VI Phase III)

| Policy | Behavior | Examples | Auto-Pruned? |
|---|---|---|---|
| `permanent` | Never decays automatically | Destroyed barricades, secret discoveries, claimed unique rewards | No |
| `gradual` | Exponential logical-time fading (`+0.45× moisture`) | Ash, soot, surface scorch, light settled debris, resonance seams | Yes (when `structuralDamage === 0`) |
| `environmental` | Strong moisture dependency (`0.35 + 1.45× moisture`) | Disturbed / flattened / desiccated vegetation | Yes |
| `delayed` | Holds steady until `createdAtSec + delaySec`, then fades | Deep masonry stress seams | Yes (when `structuralDamage === 0`) |
| `manual` | Reserved for future deliberate repair | Player-rebuilt supports | No |
| `encounter_reset` | Cleared on encounter end (`clearEncounterScoped()`) | Experimental supplies & run-only conditions | On reset |
