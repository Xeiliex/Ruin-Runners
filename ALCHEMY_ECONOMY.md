# Volume V Phase III — Experimental Alchemical Economy

Authoritative module: [AlchemyEconomy.ts](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/game/AlchemyEconomy.ts)  
**Isolation guarantee:** All Phase III economy data is strictly isolated from permanent campaign saves (`src/game/save.ts`) until formally approved.

## Resource Categories

| Category | Identifiers | Cap | Role |
|---|---|---:|---|
| **Material Reagents** | `heartwood_resin`, `cinder_ash`, `copper_filings` | `6` / stack | Recovered once per world pickup (`claimedPickupIds`) |
| **Alchemical Preparations** | `fracturing_charge`, `conductive_oil`, `stabilizing_salve` | `3` / stack | Deterministic, atomic crafting modifying compatible reactions |
| **Borrowed Resonance** | Finite pool in `ResonanceSimulation` | `3` start (run) | Expended per authoritative `MaterialInteractionRule.baseResourceCost` |

> **Lore Continuity:** Distinct from ancient Bells and non-renewable modern field bells. Crystal storage retains strictly what was deposited (capacity `2`) and cannot mint new charges.

## Experimental Preparations

| Preparation | Ingredients | Effect |
|---|---|---|
| **Fracturing Preparation** (`fracturing_charge`) | `1× heartwood_resin` + `1× cinder_ash` | `+0.5×` structural weakening on next Embrittle/Fracture |
| **Conductive Preparation** (`conductive_oil`) | `1× copper_filings` + `1× heartwood_resin` | Extends Iron conduction range `260 → 340 px` |
| **Stabilizing Preparation** (`stabilizing_salve`) | `1× cinder_ash` + `1× copper_filings` | Extends temporary active material duration `+4.0 s` |

## Safety & Anti-Duplication Guarantees

- Every salvage pickup is claimed strictly once (`rejected_duplicate` on replay).
- Every crafting command is idempotent (`appliedCraftIds`).
- Cancellation spends `0` ingredients and mutates no inventory.
- Capacity caps reject overflow cleanly (`rejected_capacity_full`).
- Missing ingredients abort atomically (`rejected_missing_ingredients`).
