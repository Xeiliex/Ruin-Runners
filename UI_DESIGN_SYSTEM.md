# Tactics Bell — Brasswright UI Design System

## Visual Identity
Rooted in Aressian craftsmanship: aged brass pinwork, darkened iron framing, weathered charcoal slate, muted teal-steel active accents, and warm ivory typography.

| Token | Hex | Usage |
|---|---|---|
| Slate Base | `#14171c` | Primary panel surface |
| Header Slate | `#1a1e24` | Artifact title strips & raised rows |
| Deep Recess | `#111418` | Reagent satchel & resource wells |
| Darkened Iron | `#3a3327` | Structural dividers & inactive borders |
| Aged Brass | `#7c6334` / `#a8874a` / `#c4a15e` | Frame rules, focus rings, corner pins |
| Steel-Blue / Teal | `#5a96a3` / `#6caab8` | Armed states & Borrowed Resonance |
| Warm Ivory | `#ebe3d0` / `#b8af9c` | Primary / secondary readable ink |

## Non-Color-Only Accessibility
Every status badge pairs distinct text + border treatment + silhouette glyph (`READY`, `SHORT`, `FULL`, `ARMED`). Custom SVG icons live in [BrasswrightIcons.tsx](file:///Users/wintercoker/Desktop/Ruin-Runners-main/src/components/brasswright/BrasswrightIcons.tsx).

## Screen Coverage Status (Production Consolidation Phase I)
| Surface | Status | Notes |
|---|---|---|
| `CombatHud` & Material Inspection | **Brasswright live** | Concise RPG prose + tactical badges |
| `BrasswrightAlchemyDrawer` | **Brasswright live** | Full `GamepadUiController` parity |
| `BrasswrightTacticalPause` | **Brasswright live** | 3-order queue, party pills, `End Turn (E)` |
| `BrasswrightTurnTimeline` | **Brasswright live** | Compact initiative order strip |
| `LoreTabletModal` / `PauseModal` | **Brasswright live** | Consistent slate/brass framing |
| `TitleScreen` / `TownHub` / `PartyGearPanel` | **Partial / P1 polish** | `TownHub` ruin counter fixed (`STAGES.length` = 12); full visual rollout deferred to avoid churn during campaign freeze |
