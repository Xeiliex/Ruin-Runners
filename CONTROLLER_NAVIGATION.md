# Controller & Keyboard Navigation (Brasswright Interface)

## Brasswright Alchemy Ledger (`BrasswrightAlchemyDrawer.tsx`)
| Input | Action |
|---|---|
| `ArrowUp` / `ArrowDown` / D-Pad | Select previous/next preparation recipe (`data-gamepad-ui`) |
| `Enter` / `Space` / `A` | Activates the **focused control only** (`Prepare`, `Arm`/`Disarm`, `Cancel`, `Close`); key repeat ignored |
| `X` / `data-gamepad-secondary` | Arm or disarm selected preparation |
| `Escape` / `B` / `data-gamepad-back` | Close ledger cleanly without spending resources |
| Mouse click | Select recipe, `Prepare`, `Arm`/`Disarm`, or `Cancel` (`0` cost) |

## In-World Interaction
- `[F / A]`: Inspect / transmute material target, recover reagent pickup, or ring Toll-Bell.
- Crystal discharge: `[F / A]` when charged at capacity (`2/2`) or when Borrowed Resonance pool is `0`.
- Focus states use high-contrast aged-brass rings (`#c4a15e`) and steel-teal accents (`#5a96a3`).
