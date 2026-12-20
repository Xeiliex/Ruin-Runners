# Accessibility Standards (Brasswright Interface)

- **Non-color-only indicators:** Every state badge pairs explicit uppercase text (`READY`, `SHORT`, `FULL`, `ARMED`), distinct border weight/hue, and engraved SVG silhouettes (`MaterialGlyph`, `ReagentGlyph`, `PreparationGlyph`, `ResonanceBellGlyph`).
- **Contrast:** Primary ink `#ebe3d0` on charcoal-slate `#14171c` provides >13:1 contrast ratio; secondary ink `#b8af9c` provides >7.8:1.
- **Responsive layout:** Panel width clamps to `max-w-[94vw]` (`372px` desktop) to avoid clipping at `1280×720` through `2560×1440` and Retina DPR `2×`.
- **Keyboard focus:** Visible 1px `#c4a15e` brass focus rings on every interactive button.
- **Restrained motion:** No pulsing glow spam on normal HUD panels; minimal opacity/border transitions only.
