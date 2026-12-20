# Campaign Stage Matrix — All 12 Authored Stages

Extracted directly from `STAGES` in [data.ts](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/game/data.ts) at checkpoint `b9a99e8`.

| # | Stage ID | Name | Biome / Theme | Region | Rec. Lvl | Length | Boss | Enemy Pool | Unlock / Role |
|---:|---|---|---|---|---:|---:|---|---|---|
| 1 | `mossbound-tollhouse` | Mossbound Tollhouse | `tollhouse` | Silvervein River Bend | 1 | 4800 | Cutthroat Vey | `brigand`, `fenLeech`, `wisp`, `crossbowman` | Start (`Alina` solo); vertical slice + 6 materials |
| 2 | `sunken-granary` | Sunken Granary Vaults | `granary` | Old Bellmarch Outskirts | 3 | 5100 | Mire-Hound Garm | `ghoul`, `fenLeech`, `brigand`, `collegiumAcolyte` | Clear #1; unlocks `Sareth` |
| 3 | `ironback-watchtower` | Ironback Watchtower | `watchtower` | Redgap Ridge | 5 | 5350 | Sergeant Harsk | `deserter`, `crossbowman`, `shieldbearer`, `wisp` | Clear #2 |
| 4 | `drowned-abbey` | Drowned Abbey of St. Orin | `abbey` | Misty Peat Fens | 7 | 5600 | Abbey Warden Vael | `husk`, `wraith`, `bellCultist`, `wisp` | Clear #3; unlocks `Garren` |
| 5 | `ashen-kiln` | Ashen Kiln Catacombs | `kiln` | Borderland Foothills | 9 | 5850 | Kiln-Keeper Brakk | `automaton`, `collegiumAcolyte`, `bellCultist`, `shieldbearer` | Clear #4 |
| 6 | `oakhaven-cellars` | Oakhaven Countinghouse Cellars | `granary` | West River Inquisitor Vaults | 11 | 6000 | Auditor-Inquisitor Mael | `collegiumAcolyte`, `shieldbearer`, `crossbowman`, `wraith`, `automaton` | Clear #5; unlocks `Vespera` |
| 7 | `vaelor-highlands` | Highland Watch of House Vaelor | `watchtower` | Caelum Border Terraces | 13 | 6150 | Envoy-Captain Dorel | `shieldbearer`, `deserter`, `crossbowman`, `bellCultist` | Clear #6 |
| 8 | `salt-causeway` | Submerged Salt-Tribe Causeway | `abbey` | Northern Drowned Marches | 15 | 6300 | Fen-Reaver Skald | `husk`, `wraith`, `fenLeech`, `bellCultist`, `shieldbearer` | Clear #7 |
| 9 | `scar-outer-rim` | Outer Rim of The Scar | `kiln` | Vitrified Ashen Crater | 18 | 6450 | Foundry-Colossus Orin | `automaton`, `collegiumAcolyte`, `bellCultist`, `shieldbearer`, `deserter` | Clear #8 |
| 10 | `bellmarch-archives` | Bellmarch Deep Archive Shafts | `granary` | Beneath the Silvervein Tower | 20 | 6550 | Archive Sentinel Vex-Echo | `wraith`, `automaton`, `bellCultist`, `collegiumAcolyte`, `shieldbearer` | Clear #9 |
| 11 | `iron-choir-bastion` | Iron Choir Staging Bastion | `watchtower` | Redgap High Fortress | 22 | 6650 | Prelate-Marshal Cael | `shieldbearer`, `bellCultist`, `crossbowman`, `deserter`, `wraith` | Clear #10 |
| 12 | `alderbrook-ridge` | Approach to Alderbrook Ridge | `caveApproach` | Outside the Hillside Cave | 25 | 6800 | Hollow Ridge-Stalker | `deserter`, `wraith`, `bellCultist`, `crossbowman`, `ghoul`, `shieldbearer` | **Finale (`isFinalApproach: true`)**; cave threshold → *Tactics Bell* handoff |

All 12 stages pass exact ID order, strictly increasing `recommendedLevel` (`1 → 25`), non-empty `bossName` + `enemyPool`, and singular `isFinalApproach: true` flag checks in [verifyVolumeVIIPhase4C.ts](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/game/verifyVolumeVIIPhase4C.ts).
