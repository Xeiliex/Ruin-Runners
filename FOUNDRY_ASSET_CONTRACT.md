# Project Foundry Asset Integration Contract

*Project Foundry (`/Users/wintercoker/Desktop/Project-Foundry`) remains an independent local workspace. Gameplay never depends on optional authored `.glb` assets — procedural fallbacks in [DamageArtwork.ts](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/game/rendering/DamageArtwork.ts) stay active until approved exports are delivered.*

## 1. Export & Coordinate Specification
- **Format:** Binary glTF (`.glb`), Draco optional (`public/assets/foundry/<category>/<id>.glb`).
- **Coordinate System & Units:** Right-handed **Y-up**, `1 unit = 1 meter`, front facing `+Z`.
- **Pivot / Origin:** Ground-contact center (`y = 0.0`) so assets seat cleanly on courtyard floor without global Y offsets.
- **Materials:** Standard PBR (`roughness: 0.82–0.94`, `metalness: 0.0–0.12` non-metals, `flatShading` compatible).
- **Textures:** `256×256` or `512×512` PNG/WebP (`sRGB` albedo, linear roughness/normal); nearest/mipmap filtering for crisp diorama cohesion.
- **Budgets (grounded in `PERFORMANCE_BASELINE.md` M1 120 Hz capture):**
  - Static destructible variant: `<= 1,200 tris`, `1` shared material slot.
  - Debris cluster variant: `<= 400 tris`, `1` shared material slot.

## 2. Collision, Severity & Fallback Rules
- **Authoritative Collision:** Owned strictly by `PhysicsWorld.ts` (`solidWorldProps`) and `TacticalEnvironment.ts` — **never** derived from `.glb` bounding boxes.
- **Deterministic Selection:** `selectDamageVariantId(materialId, severity, scarSeed)` selects identically across `30/60/120 FPS`, restarts, and save reloads.
- **Missing Asset Recovery:** Any unloaded/missing `.glb` automatically renders the corresponding procedural mesh from `SharedDamageArtworkPool` with zero runtime error or gameplay impact.

## 3. First 14 Environmental Destruction Variants Manifest
| # | Variant ID | Asset Family | Material ID | Severity |
|---:|---|---|---:|---|
| 1 | `timber_barricade_dmg_minor` | `timber_barricade_dmg` | `4` (Timber) | `minor` |
| 2 | `timber_barricade_dmg_moderate` | `timber_barricade_dmg` | `4` (Timber) | `moderate` |
| 3 | `timber_barricade_dmg_severe` | `timber_barricade_dmg` | `4` (Timber) | `severe` |
| 4 | `timber_barricade_dmg_destroyed` | `timber_barricade_dmg` | `4` (Timber) | `destroyed` |
| 5 | `waystone_masonry_dmg_minor` | `waystone_masonry_dmg` | `1` (Stone) | `minor` |
| 6 | `waystone_masonry_dmg_moderate` | `waystone_masonry_dmg` | `1` (Stone) | `moderate` |
| 7 | `waystone_masonry_dmg_severe` | `waystone_masonry_dmg` | `1` (Stone) | `severe` |
| 8 | `waystone_masonry_dmg_destroyed` | `waystone_masonry_dmg` | `1` (Stone) | `destroyed` |
| 9 | `debris_splinter_01` | `debris_splinter_cluster` | `4` (Timber) | `destroyed` |
| 10 | `debris_splinter_02` | `debris_splinter_cluster` | `4` (Timber) | `destroyed` |
| 11 | `debris_splinter_03` | `debris_splinter_cluster` | `4` (Timber) | `destroyed` |
| 12 | `debris_rubble_01` | `debris_stone_rubble` | `1` (Stone) | `destroyed` |
| 13 | `debris_rubble_02` | `debris_stone_rubble` | `1` (Stone) | `destroyed` |
| 14 | `debris_rubble_03` | `debris_stone_rubble` | `1` (Stone) | `destroyed` |
