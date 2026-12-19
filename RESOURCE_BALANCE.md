# Volume V Phase III — Experimental Resource Balance Table

All numeric values below are **experimental dev tuning** (isolated from permanent campaign saves).

## Starting Supply & Caps

| Resource | Starting Amount | Max Capacity | Acquisition |
|---|---:|---:|---|
| Borrowed Resonance | `3` | Run pool | Experimental encounter allowance (Crystal holds up to `2` separately) |
| `heartwood_resin` | `0` | `6` | Salvage pickups (`1×` per pickup) |
| `cinder_ash` | `0` | `6` | Salvage pickups (`1×` per pickup) |
| `copper_filings` | `0` | `6` | Salvage pickups (`1×` per pickup) |
| Preparations (each) | `0` | `3` | Atomic craft from 2 reagents |

## Authoritative Process Costs (`MaterialRegistry.ts`)

| Material | Process | Cost | Duration | Bounded Limit / Modifier |
|---|---|---:|---:|---|
| Timber (`4`) | `embrittle` | `1` Borrowed Resonance | Permanent until broken | Dry `2×` (`4 → 2 hits`), Wet `1.5×` (`4 → 3 hits`) |
| Stone (`1`) | `fracture` | `1` Borrowed Resonance | Permanent until broken | Requires `structuralDamage >= 0.35` or `moisture >= 0.60` (`2×`) |
| Iron (`5`) | `conduct` | `1` Borrowed Resonance | `6.0 s` | Rejects at `0` cost if no valid recipient; single-hop `260 px` |
| Bronze (`6`) | `amplify` | `1` Borrowed Resonance | `8.0 s` | Bounded `1.25×` non-recursive modifier; expires cleanly |
| Vegetation (`11`) | `desiccate` | `1` Borrowed Resonance | `10.0 s` | `-0.50` moisture, `1.5×` vulnerability; recovers on expiry |
| Crystal (`13`) | `store` / `discharge` | `1` Borrowed Resonance | `20.0 s` | Capacity `2`; exact conservation on discharge (0 duplication) |

## Encounter Route Budgets (Mossbound Tollhouse — Starting `3` Resonance)

| Route | Actions Used | Spent | Remaining |
|---|---|---:|---:|
| **Route A — Conventional Combat** | Standard weapon strikes only | `0` | `3` |
| **Route B — Environmental Manipulation** | Timber `embrittle` (`1`) + damaged Stone `fracture` (`1`) | `2` | `1` |
| **Route C — Resonance-Assisted Combat** | Iron `conduct` (`1`) → Timber + optional Crystal `store` (`1`) | `2` | `1` (or `2` after discharge) |

All three routes remain playable with no softlocks and no mandatory crafting.
