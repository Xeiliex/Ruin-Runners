# Cover & Concealment Matrix (Volume VI Phase IV)

| Material | Physical Cover (Intact → Destroyed) | Concealment | Blocks Movement / Projectiles / LOS |
|---|---:|---:|---|
| **Stone** | `0.85 → 0.00` | `0.85 → 0.00` | Yes while intact/damaged; **Open** at `1.0` |
| **Timber** | `0.45 → 0.00` | `0.35 → 0.00` | Yes while intact/damaged; **Open** at `1.0` |
| **Vegetation** | **`0.00`** (never blocks projectiles) | `0.65` healthy/restored · `0.40` recovering · `0.12` disturbed/desiccated | No (visual concealment only; recovers via `EnvironmentalRecovery`) |
| **Iron / Bronze / Crystal** | `0.00` | `0.00` | No |

## Verified Phase IV-B Detection Scaling
Base enemy detection range (`720px`) scales by `1 - concealment * 0.58`:
- **Healthy / Restored Vegetation (`0.65`)** → `449px`
- **Recovering Vegetation (`0.40`)** → `553px`
- **Disturbed / Flattened / Desiccated (`0.12`)** → `670px`

## Verification
All 15 checks in [verifyVolumeVIPhase4.ts](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/game/verifyVolumeVIPhase4.ts) pass (`8` grouped assertions covering Stone/Timber cover, LOS breaches, vegetation recovery, enemy cover repositioning, `30/60/120 FPS`/turn equivalence, `solidWorldProps()`, detection range scaling, and projectile interception).
