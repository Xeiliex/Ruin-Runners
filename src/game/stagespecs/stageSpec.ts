import { kitById, type KitPiece } from '../stagekit/kitRegistry';
import tollhouse from './mossbound-tollhouse.json';
import scar from './scar-outer-rim.json';
import watchtower from './ironback-watchtower.json';
import granary from './sunken-granary.json';
import abbey from './drowned-abbey.json';
import kiln from './ashen-kiln.json';
import oakhaven from './oakhaven-cellars.json';

export interface SpecPiece { instanceId: string; pieceId: string; s: number; lat: number; y?: number; rotY: number; scale: number; mutable?: { family: string; persistent: boolean } }
export interface StageSpec {
  specVersion: 1; stageId: string; theme: string;
  bends: { t: number; headingDeg: number }[];
  pieces: SpecPiece[];
  rects: { x: number; y: number; w: number }[];
  zones: { triggerX: number; banner: string }[];
  landmark?: { assetId: string; worldXFraction: number; worldZ: number; scale: number };
}
const SPECS: Record<string, StageSpec> = {
  'mossbound-tollhouse': tollhouse as StageSpec,
  'scar-outer-rim': scar as StageSpec,
  'ironback-watchtower': watchtower as StageSpec,
  'sunken-granary': granary as StageSpec,
  'drowned-abbey': abbey as StageSpec,
  'ashen-kiln': kiln as StageSpec,
  'oakhaven-cellars': oakhaven as StageSpec,
};
export const DRAFT_KEY = (id: string) => `ruin_runners_editor_draft_${id}_v1`;

/** Spec for a stage, or undefined => hardcoded fallback (byte-identical). */
export function getStageSpec(stageId: string): StageSpec | undefined {
  try {
    const draft = localStorage.getItem(DRAFT_KEY(stageId));
    if (draft && new URLSearchParams(location.search).get('editorDraft') === '1') {
      const parsed = JSON.parse(draft) as StageSpec;
      if (parsed.stageId === stageId) return parsed;
    }
  } catch { /* storage unavailable */ }
  return SPECS[stageId];
}
/**
 * Resolves a kit rect's authoritative sim-px Y given an optional `piece.y` override.
 * - Single-rect pieces: `piece.y ?? rectY` (absolute override, unchanged).
 * - Multi-rect pieces (e.g. `stone-stair-flight`): shifts all treads by
 *   `piece.y - kit.rects[0].y` so tread stepping is preserved while anchoring
 *   the first tread at `piece.y`. Shared by collision rects and kitRenderer.
 */
export function resolveSpecRectY(piece: SpecPiece, kit: KitPiece, rectY: number): number {
  if (piece.y === undefined) return rectY;
  if (kit.rects.length <= 1) return piece.y;
  return rectY + (piece.y - kit.rects[0].y);
}
/** Gameplay rects derived from kit pieces + free rects. */
export function specPlatforms(spec: StageSpec, worldLength: number) {
  const out: { x: number; y: number; w: number }[] = [];
  for (const p of spec.pieces) {
    const kit = kitById(p.pieceId); if (!kit) continue;
    const baseX = Math.round(p.s * worldLength);
    for (const r of kit.rects) out.push({ x: Math.round(baseX + r.dx * p.scale), y: resolveSpecRectY(p, kit, r.y), w: Math.round(r.w * p.scale) });
  }
  return [...out, ...spec.rects].sort((a, b) => a.x - b.x);
}
/**
 * Authored zone banner for an encounter slot, falling back to the engine's
 * generic label when a spec is absent or a draft zone is blank. Trigger
 * positions and wave composition stay engine-owned; only the place name is
 * authored, so wiring this in cannot move an encounter.
 */
export function specZoneBanner(spec: StageSpec | undefined, index: number, fallback: string): string {
  const banner = spec?.zones[index]?.banner?.trim();
  return banner ? banner : fallback;
}

export interface Validation { errors: string[]; warnings: string[]; drawCalls: number; reachable: number; totalRects: number }
export function validateSpec(spec: StageSpec, worldLength: number): Validation {
  const errors: string[] = [], warnings: string[] = [];
  const ids = new Set<string>();
  for (const p of spec.pieces) {
    if (ids.has(p.instanceId)) errors.push(`duplicate instanceId ${p.instanceId}`);
    ids.add(p.instanceId);
    if (!kitById(p.pieceId)) errors.push(`unknown piece ${p.pieceId}`);
    const kit = kitById(p.pieceId);
    if (kit && kit.rects.length === 0 && Math.abs(p.lat) < 2.7 && kit.solids.length === 0)
      warnings.push(`${p.instanceId}: dressing in combat lane without contract`);
    if (spec.landmark && Math.abs(p.s - spec.landmark.worldXFraction) * worldLength < 364)
      warnings.push(`${p.instanceId}: within 7m vista gap of landmark`);
  }
  const zoneBanners = new Set<string>();
  let previousTrigger = -Infinity;
  for (const [index, zone] of spec.zones.entries()) {
    const banner = zone.banner?.trim();
    if (!banner) errors.push(`zone ${index}: banner is empty`);
    else if (zoneBanners.has(banner)) errors.push(`zone ${index}: duplicate banner ${banner}`);
    else zoneBanners.add(banner);
    if (!Number.isFinite(zone.triggerX) || zone.triggerX < 0 || zone.triggerX > 1)
      errors.push(`zone ${index}: triggerX must be between 0 and 1`);
    else if (zone.triggerX <= previousTrigger)
      errors.push(`zone ${index}: triggerX must increase along the stage`);
    previousTrigger = zone.triggerX;
  }
  const rects = specPlatforms(spec, worldLength);
  // Reachability: ground (y=584, full length) + rects; edge if rise <=320 (double jump) and gap ok.
  const nodes = [{ x: 0, y: 584, w: worldLength }, ...rects];
  const seen = new Set([0]); const queue = [0];
  while (queue.length) {
    const i = queue.pop()!; const a = nodes[i];
    nodes.forEach((b, j) => {
      if (seen.has(j)) return;
      const rise = a.y - b.y; const gap = Math.max(0, b.x - (a.x + a.w), a.x - (b.x + b.w));
      if (rise <= 320 && gap <= (rise > 170 ? 260 : 340)) { seen.add(j); queue.push(j); }
    });
  }
  const unreachable = rects.length - (seen.size - 1);
  if (unreachable > 0) errors.push(`${unreachable} rect(s) unreachable by jump`);
  const dc = spec.pieces.reduce((n, p) => n + (kitById(p.pieceId)?.dc ?? 0), 0) + 300;
  if (dc > 450) errors.push(`draw-call estimate ${dc} > 450`);
  else if (dc > 350) warnings.push(`draw-call estimate ${dc} > 350 target`);
  return { errors, warnings, drawCalls: dc, reachable: seen.size - 1, totalRects: rects.length };
}
