# Project Foundry — Damage Asset Requests (Volume VI Phase II-B)

Specification for future local Blender exports to coexist with Ruin Runners' voxel environment and `MaterialRegistry`. **Do not modify Project Foundry during this phase.**

## Common Export Conventions
- **Format:** glTF Binary (`.glb`), right-handed `Y`-up, `1 unit = 1 meter`.
- **Origin:** Bottom-center ground contact (`y = 0.000 m`).
- **Materials:** Mapped to canonical `MaterialRegistry` keys (`Timber`, `Stone`, `Iron`, `Bronze`, `Vegetation`, `Crystal`).

## Requested Modular Damage Kits

| Asset ID | Category | Dimensions (W×H×D m) | Tri Budget | Variations | Notes |
|---|---|---:|---:|---:|---|
| `timber_barricade_dmg` | Architecture | `1.2 × 1.35 × 0.45` | `350 – 850` | 4 (`minor`, `moderate`, `severe`, `destroyed`) | Grain-aligned splits, broken cross-supports, jagged remains leaving walkable gap |
| `waystone_masonry_dmg` | Architecture | `0.9 × 1.7 × 0.9` | `450 – 1,100` | 4 (`minor`, `moderate`, `severe`, `destroyed`) | Chipped corners, mortar loss, exposed inner blocks, settled rubble base |
| `debris_splinter_cluster` | Props | `0.5 × 0.14 × 0.4` | `120 – 260` | 3 | Reusable settled wood splinters for instancing |
| `debris_stone_rubble` | Props | `0.6 × 0.22 × 0.5` | `150 – 320` | 3 | Angular masonry chips & mortar fragments |
| `crystal_prism_fractured` | Artifacts | `0.55 × 1.1 × 0.55` | `240 – 480` | 2 (`chipped`, `fractured`) | Matte internal seam facets; zero baked emissive glow |
| `metal_conduit_worn` | Props | `0.45 × 1.48 × 0.45` | `220 – 420` | 2 (`dented`, `tarnished`) | Subtle edge dents & patina matching `Iron` / `Bronze` |
| `bramble_disturbed` | Vegetation | `0.8 × 0.65 × 0.8` | `200 – 440` | 2 (`crushed`, `desiccated`) | Bent stems & dry ochre foliage matching alpine cypress |
