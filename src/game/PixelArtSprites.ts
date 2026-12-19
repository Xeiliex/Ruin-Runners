import { ARTIFICIAL_BELLS, RARITY_COLORS } from './data';
import type {
  Afterimage,
  ArtificialBellId,
  CampNpcKind,
  EnemyEntity,
  EnemyKind,
  FloatingNumber,
  GroundLootDrop,
  HeroId,
  Particle,
  PlayerEntity,
  ProjectileEntity,
  SalvageOrb,
  SlashArc,
  WorldProp,
} from './types';

// ==================== ARTICULATED SHADED HD-2D PIXEL BUFFER ====================
class PixelBuffer {
  public w: number;
  public h: number;
  public unitScale: number;
  private grid: (string | null)[];

  constructor(w: number, h: number, unitScale = 1) {
    this.w = w;
    this.h = h;
    this.unitScale = unitScale;
    this.grid = new Array(w * h).fill(null);
  }

  public hiPx(x: number, y: number, color: string | null) {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= this.w || iy < 0 || iy >= this.h) return;
    this.grid[iy * this.w + ix] = color;
  }

  public hiRect(x: number, y: number, w: number, h: number, color: string) {
    const x0 = Math.round(x);
    const y0 = Math.round(y);
    const iw = Math.round(w);
    const ih = Math.round(h);
    for (let dy = 0; dy < ih; dy++) {
      for (let dx = 0; dx < iw; dx++) {
        this.hiPx(x0 + dx, y0 + dy, color);
      }
    }
  }

  public hiLine(x0: number, y0: number, x1: number, y1: number, color: string, thick = 1) {
    let ix0 = Math.round(x0);
    let iy0 = Math.round(y0);
    const ix1 = Math.round(x1);
    const iy1 = Math.round(y1);
    const dx = Math.abs(ix1 - ix0);
    const dy = Math.abs(iy1 - iy0);
    const sx = ix0 < ix1 ? 1 : -1;
    const sy = iy0 < iy1 ? 1 : -1;
    let err = dx - dy;
    const half = Math.floor(thick / 2);

    while (true) {
      if (thick <= 1) {
        this.hiPx(ix0, iy0, color);
      } else {
        this.hiRect(ix0 - half, iy0 - half, thick, thick, color);
      }
      if (ix0 === ix1 && iy0 === iy1) break;
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        ix0 += sx;
      }
      if (e2 < dx) {
        err += dx;
        iy0 += sy;
      }
    }
  }

  public px(x: number, y: number, color: string | null) {
    const s = this.unitScale;
    if (s <= 1) {
      this.hiPx(x, y, color);
      return;
    }
    const bx = Math.round(x * s);
    const by = Math.round(y * s);
    for (let dy = 0; dy < s; dy++) {
      for (let dx = 0; dx < s; dx++) {
        this.hiPx(bx + dx, by + dy, color);
      }
    }
  }

  public get(x: number, y: number): string | null {
    const ix = Math.round(x * this.unitScale);
    const iy = Math.round(y * this.unitScale);
    if (ix < 0 || ix >= this.w || iy < 0 || iy >= this.h) return null;
    return this.grid[iy * this.w + ix];
  }

  public rect(x: number, y: number, w: number, h: number, color: string) {
    const s = this.unitScale;
    this.hiRect(x * s, y * s, w * s, h * s, color);
  }

  public oval(cx: number, cy: number, rx: number, ry: number, color: string) {
    const s = this.unitScale;
    const scx = cx * s;
    const scy = cy * s;
    const srx = Math.max(0.5, rx * s);
    const sry = Math.max(0.5, ry * s);
    const x0 = Math.floor(scx - srx);
    const x1 = Math.ceil(scx + srx);
    const y0 = Math.floor(scy - sry);
    const y1 = Math.ceil(scy + sry);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const nx = (x - scx) / srx;
        const ny = (y - scy) / sry;
        if (nx * nx + ny * ny <= 1.0) {
          this.hiPx(x, y, color);
        }
      }
    }
  }

  // Lit 3-tone ellipsoid with crisp 2x resolution contours & hi-bit ordered dither bands
  public shadedOval(
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    darkCol: string,
    midCol: string,
    hiCol: string
  ) {
    const s = this.unitScale;
    const scx = cx * s;
    const scy = cy * s;
    const srx = Math.max(0.5, rx * s);
    const sry = Math.max(0.5, ry * s);
    const x0 = Math.floor(scx - srx);
    const x1 = Math.ceil(scx + srx);
    const y0 = Math.floor(scy - sry);
    const y1 = Math.ceil(scy + sry);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const nx = (x - scx) / srx;
        const ny = (y - scy) / sry;
        if (nx * nx + ny * ny <= 1.0) {
          const light = nx * 0.42 - ny * 0.68;
          const dither = s >= 2 && (x + y) % 2 === 0 ? 0.065 : -0.045;
          const col = light + dither > 0.24 ? hiCol : light + dither < -0.22 ? darkCol : midCol;
          this.hiPx(x, y, col);
        }
      }
    }
  }

  // Articulated 3-tone capsule limb/torso segment rendered natively at full raster resolution
  public capsule(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    r: number,
    darkCol: string,
    midCol: string,
    hiCol?: string
  ) {
    const s = this.unitScale;
    const sx0 = x0 * s;
    const sy0 = y0 * s;
    const sx1 = x1 * s;
    const sy1 = y1 * s;
    const sr = r * s;
    const minX = Math.floor(Math.min(sx0, sx1) - sr - 1);
    const maxX = Math.ceil(Math.max(sx0, sx1) + sr + 1);
    const minY = Math.floor(Math.min(sy0, sy1) - sr - 1);
    const maxY = Math.ceil(Math.max(sy0, sy1) + sr + 1);
    const dx = sx1 - sx0;
    const dy = sy1 - sy0;
    const lenSq = dx * dx + dy * dy;
    const hi = hiCol || midCol;

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        let t = 0;
        if (lenSq > 0.001) {
          t = Math.max(0, Math.min(1, ((x - sx0) * dx + (y - sy0) * dy) / lenSq));
        }
        const px = sx0 + t * dx;
        const py = sy0 + t * dy;
        const ox = x - px;
        const oy = y - py;
        const dist = Math.hypot(ox, oy);
        if (dist <= sr) {
          const light = (ox * 0.45 - oy * 0.65) / Math.max(0.8, sr);
          const dither = s >= 2 && (x + y) % 2 === 0 ? 0.06 : -0.04;
          const col = light + dither > 0.25 ? hi : light + dither < -0.2 ? darkCol : midCol;
          this.hiPx(x, y, col);
        }
      }
    }
  }

  // Tapered quadrilateral / trapezoid (great for sculpted torsos, skirts, cloaks, tabards, greaves!)
  public taperedQuad(
    topX: number,
    topY: number,
    topHalfW: number,
    botX: number,
    botY: number,
    botHalfW: number,
    darkCol: string,
    midCol: string,
    hiCol?: string
  ) {
    const s = this.unitScale;
    const stX = topX * s;
    const stY = topY * s;
    const stW = topHalfW * s;
    const sbX = botX * s;
    const sbY = botY * s;
    const sbW = botHalfW * s;
    const yStart = Math.round(Math.min(stY, sbY));
    const yEnd = Math.round(Math.max(stY, sbY));
    const span = Math.max(1, yEnd - yStart);
    const hi = hiCol || midCol;
    for (let y = yStart; y <= yEnd; y++) {
      const t = (y - stY) / (sbY - stY || 1);
      const cx = stX + (sbX - stX) * t;
      const hw = stW + (sbW - stW) * t;
      const x0 = Math.round(cx - hw);
      const x1 = Math.round(cx + hw);
      for (let x = x0; x <= x1; x++) {
        const nx = (x - cx) / Math.max(1, hw);
        const ny = (y - yStart) / span;
        const light = nx * 0.48 - ny * 0.25;
        const dither = s >= 2 && (x + y) % 2 === 0 ? 0.065 : -0.045;
        const col = light + dither > 0.24 ? hi : light + dither < -0.25 ? darkCol : midCol;
        this.hiPx(x, y, col);
      }
    }
  }

  public tri(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    x3: number,
    y3: number,
    color: string
  ) {
    const s = this.unitScale;
    const ax = x1 * s;
    const ay = y1 * s;
    const bx = x2 * s;
    const by = y2 * s;
    const cx = x3 * s;
    const cy = y3 * s;
    const minX = Math.floor(Math.min(ax, bx, cx));
    const maxX = Math.ceil(Math.max(ax, bx, cx));
    const minY = Math.floor(Math.min(ay, by, cy));
    const maxY = Math.ceil(Math.max(ay, by, cy));
    const edge = (px0: number, py0: number, px1: number, py1: number, px: number, py: number) =>
      (px - px0) * (py1 - py0) - (py - py0) * (px1 - px0);

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const w0 = edge(bx, by, cx, cy, x, y);
        const w1 = edge(cx, cy, ax, ay, x, y);
        const w2 = edge(ax, ay, bx, by, x, y);
        if ((w0 >= 0 && w1 >= 0 && w2 >= 0) || (w0 <= 0 && w1 <= 0 && w2 <= 0)) {
          this.hiPx(x, y, color);
        }
      }
    }
  }

  public line(x0: number, y0: number, x1: number, y1: number, color: string, thick = 1) {
    const s = this.unitScale;
    const effThick = s >= 2 ? (thick <= 1 ? 1 : Math.round(thick * s * 0.75)) : thick;
    this.hiLine(x0 * s, y0 * s, x1 * s, y1 * s, color, effThick);
  }

  // Composite a sub-part with automatic 1px INTERNAL sel-out dark crease ONLY where overlapping existing pixels!
  public drawLayer(drawFn: (sub: PixelBuffer) => void, selOutColor = '#18110d') {
    const sub = new PixelBuffer(this.w, this.h, this.unitScale);
    drawFn(sub);
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    // 1. Stamp internal 1px sel-out border strictly onto already-occupied background pixels
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const idx = y * this.w + x;
        if (sub.grid[idx] !== null || this.grid[idx] === null) continue;
        for (const [dx, dy] of dirs) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx >= 0 && nx < this.w && ny >= 0 && ny < this.h) {
            if (sub.grid[ny * this.w + nx] !== null) {
              this.grid[idx] = selOutColor;
              break;
            }
          }
        }
      }
    }
    // 2. Composite sub-part pixels on top
    for (let i = 0; i < this.grid.length; i++) {
      if (sub.grid[i] !== null) {
        this.grid[i] = sub.grid[i];
      }
    }
  }

  // Crisp 1px dark-ink HD-2D contour outline
  public applyOutline(outlineColor = '#120d0a') {
    const copy = this.grid.slice();
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (copy[y * this.w + x] !== null) continue;
        for (const [dx, dy] of dirs) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx >= 0 && nx < this.w && ny >= 0 && ny < this.h) {
            if (copy[ny * this.w + nx] !== null) {
              this.grid[y * this.w + x] = outlineColor;
              break;
            }
          }
        }
      }
    }
  }

  public toCanvas(): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = this.w;
    canvas.height = this.h;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const c = this.grid[y * this.w + x];
        if (c) {
          ctx.fillStyle = c;
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    return canvas;
  }
}

export type HeroFrameKey =
  | 'idle0'
  | 'idle1'
  | 'idle2'
  | 'idle3'
  | 'run0'
  | 'run1'
  | 'run2'
  | 'run3'
  | 'run4'
  | 'run5'
  | 'jump'
  | 'jumpApex'
  | 'fall'
  | 'fallFast'
  | 'dash'
  | 'dashGlide'
  | 'attack1Wind'
  | 'attack1'
  | 'attack1Rec'
  | 'attack2Wind'
  | 'attack2'
  | 'attack3Wind'
  | 'attack3'
  | 'attack3Rec'
  | 'heavyWind'
  | 'heavyHit'
  | 'launcher'
  | 'plunge'
  | 'skillWind'
  | 'skill'
  | 'aoeCastWind'
  | 'aoeCast'
  | 'ultCastWind'
  | 'ultCast'
  | 'bellCastWind'
  | 'bellCast'
  | 'hurt'
  | 'victory0'
  | 'victory1';

export const ALL_HERO_FRAMES: readonly HeroFrameKey[] = [
  'idle0',
  'idle1',
  'idle2',
  'idle3',
  'run0',
  'run1',
  'run2',
  'run3',
  'run4',
  'run5',
  'jump',
  'jumpApex',
  'fall',
  'fallFast',
  'dash',
  'dashGlide',
  'attack1Wind',
  'attack1',
  'attack1Rec',
  'attack2Wind',
  'attack2',
  'attack3Wind',
  'attack3',
  'attack3Rec',
  'heavyWind',
  'heavyHit',
  'launcher',
  'plunge',
  'skillWind',
  'skill',
  'aoeCastWind',
  'aoeCast',
  'ultCastWind',
  'ultCast',
  'bellCastWind',
  'bellCast',
  'hurt',
  'victory0',
  'victory1',
];

export const HERO_SPRITE_W = 192;
export const HERO_SPRITE_H = 176;

const heroSpriteCache = new Map<string, HTMLCanvasElement>();
const enemySpriteCache = new Map<string, HTMLCanvasElement>();
const bellSpriteCache = new Map<string, HTMLCanvasElement>();
const npcSpriteCache = new Map<string, HTMLCanvasElement>();

// ==================== 32x32 ARTIFICIAL BELL PIXEL ICON BAKER ====================
export function getBellSpriteCanvas(
  bellId: ArtificialBellId,
  cracked = false
): HTMLCanvasElement {
  const key = `${bellId}_${cracked ? 1 : 0}`;
  const cached = bellSpriteCache.get(key);
  if (cached) return cached;

  const def = ARTIFICIAL_BELLS[bellId];
  const pb = new PixelBuffer(32, 32);

  const bronzeDark =
    bellId === 'stillchime'
      ? '#1e4e68'
      : bellId === 'sunderToller'
        ? '#6b2a14'
        : bellId === 'tideknell'
          ? '#1a4d4a'
          : bellId === 'hollowChime'
            ? '#3b1f54'
            : '#5c4014';
  const bronzeMid =
    bellId === 'stillchime'
      ? '#388cb5'
      : bellId === 'sunderToller'
        ? '#b84a1c'
        : bellId === 'tideknell'
          ? '#2c8c82'
          : bellId === 'hollowChime'
            ? '#6d3b9c'
            : '#a87622';
  const bronzeHi = def.accentColor;
  const gleam = def.glowColor;

  pb.oval(16, 6, 4, 3, bronzeDark);
  pb.oval(16, 6, 2, 1.5, '#140f0c');
  pb.rect(13, 8, 6, 3, bronzeMid);
  pb.rect(14, 8, 2, 2, bronzeHi);

  pb.shadedOval(16, 14, 7, 5, bronzeDark, bronzeMid, bronzeHi);
  pb.taperedQuad(16, 14, 6.5, 16, 24, 10, bronzeDark, bronzeMid, bronzeHi);

  pb.line(12, 11, 10, 22, gleam, 1);
  pb.rect(8, 20, 16, 2, bronzeDark);
  for (let gx = 9; gx <= 22; gx += 3) {
    pb.px(gx, 20, gleam);
  }

  pb.rect(6, 23, 20, 3, bronzeMid);
  pb.rect(7, 23, 13, 1, bronzeHi);
  pb.oval(16, 27, 2.5, 2.5, gleam);
  pb.px(15, 26, '#ffffff');

  const crackCol = cracked ? '#ffffff' : gleam;
  pb.line(17, 12, 19, 17, crackCol, 1);
  pb.line(19, 17, 16, 21, crackCol, 1);
  pb.line(19, 17, 22, 22, bronzeDark, 1);
  if (cracked) {
    pb.line(13, 15, 16, 19, '#ffffff', 1);
    pb.line(16, 19, 13, 24, gleam, 1);
  }

  pb.applyOutline('#120d0a');
  const canvas = pb.toCanvas();
  bellSpriteCache.set(key, canvas);
  return canvas;
}

// Precision centerline sword renderer (zero floating lines, true perpendicular bevel & crossguard, no bloom blowout!)
function drawArticulatedSword(
  pb: PixelBuffer,
  gripX: number,
  gripY: number,
  tipX: number,
  tipY: number,
  bladeMid: string,
  bladeHi: string,
  aura: string,
  broad = false,
  curvedSeax = false
) {
  const dx = tipX - gripX;
  const dy = tipY - gripY;
  const len = Math.max(1, Math.hypot(dx, dy));
  const ux = dx / len;
  const uy = dy / len;
  const px = -uy;
  const py = ux;

  const hiltX = gripX + ux * 3.2;
  const hiltY = gripY + uy * 3.2;

  // Leather-wrapped grip & brass pommel behind gloved fingers
  pb.line(gripX - ux * 3.2, gripY - uy * 3.2, hiltX, hiltY, '#4a2e1b', 2);
  pb.oval(gripX - ux * 3.8, gripY - uy * 3.8, 1.5, 1.5, '#d99b26');

  // Tapered steel blade body strictly along [hilt -> tip]
  const steps = Math.ceil(len * pb.unitScale * 1.35);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const curve = curvedSeax ? Math.sin(t * Math.PI) * 1.8 : 0;
    const bx = hiltX + (tipX - hiltX) * t + px * curve;
    const by = hiltY + (tipY - hiltY) * t + py * curve;
    const halfW = (broad ? 2.1 : 1.45) * (1 - t * 0.58);
    if (pb.unitScale >= 2) {
      const s = pb.unitScale;
      const sbx = bx * s;
      const sby = by * s;
      const shw = halfW * s;
      pb.hiPx(sbx, sby, t < 0.72 && broad ? '#536275' : bladeMid);
      pb.hiPx(sbx + px * shw * 0.55, sby + py * shw * 0.55, '#475569');
      pb.hiPx(sbx + px * shw * 0.9, sby + py * shw * 0.9, '#2b3440');
      pb.hiPx(sbx - px * shw * 0.5, sby - py * shw * 0.5, bladeMid);
      pb.hiPx(sbx - px * shw * 0.92, sby - py * shw * 0.92, bladeHi);
      if (t > 0.45 && t < 0.92 && i % 3 === 0) {
        pb.hiPx(sbx - px * (shw + 0.5), sby - py * (shw + 0.5), aura);
      }
    } else {
      pb.px(bx, by, bladeMid);
      pb.px(bx + px * halfW * 0.75, by + py * halfW * 0.75, '#475569');
      pb.px(bx - px * halfW * 0.72, by - py * halfW * 0.72, bladeHi);
      if (t > 0.48 && t < 0.92 && i % 2 === 0) {
        pb.px(bx - px * (halfW + 0.25), by - py * (halfW + 0.25), aura);
      }
    }
  }
  pb.px(tipX, tipY, '#e2e8f0');

  // Sculpted brass crossguard perpendicular to blade at hilt
  const gw = broad ? 4.6 : curvedSeax ? 2.8 : 3.6;
  pb.capsule(
    hiltX - px * gw,
    hiltY - py * gw,
    hiltX + px * gw,
    hiltY + py * gw,
    1.05,
    '#6e4715',
    '#c78d28',
    '#eab308'
  );
  if (pb.unitScale >= 2) {
    const s = pb.unitScale;
    pb.hiRect(Math.round((hiltX - px * gw) * s) - 1, Math.round((hiltY - py * gw) * s) - 1, 2, 2, '#f59e0b');
    pb.hiRect(Math.round((hiltX + px * gw) * s) - 1, Math.round((hiltY + py * gw) * s) - 1, 2, 2, '#f59e0b');
  }
}

// Sleek tapered HD-2D 2-bone leg with folded knee cuff & sculpted 3/4 boot
function drawArticulatedLeg(
  pb: PixelBuffer,
  hipX: number,
  hipY: number,
  footX: number,
  footY: number,
  thighR: number,
  pantDark: string,
  pantMid: string,
  pantHi: string,
  bootDark: string,
  bootMid: string,
  bootHi: string,
  cuffColor?: string
) {
  const kneeX = Math.round((hipX + footX) * 0.5 + 1.4);
  const kneeY = Math.round((hipY + (footY - 3)) * 0.5);
  pb.capsule(hipX, hipY, kneeX, kneeY, thighR, pantDark, pantMid, pantHi);
  const ankleX = Math.round(footX);
  const ankleY = Math.round(footY - 3);
  pb.capsule(kneeX, kneeY + 1, ankleX, ankleY, Math.max(1.4, thighR * 0.76), bootDark, bootMid, bootHi);
  if (pb.unitScale >= 2) {
    const s = pb.unitScale;
    const skx = kneeX * s;
    const sky = kneeY * s;
    const sfx = Math.round(footX * s);
    const sfy = Math.round(footY * s);
    // Native-resolution knee fold highlight + leather boot cuff
    pb.hiLine(skx - 3, sky - 1, skx + 3, sky - 1, pantHi, 1);
    if (cuffColor) {
      pb.hiLine(skx - 4, sky + 2, skx + 4, sky + 2, cuffColor, 2);
      pb.hiLine(skx - 4, sky + 4, skx + 4, sky + 4, bootDark, 1);
    }
    // Ankle strap & sole-separated tapered boot
    pb.hiLine(sfx - 3, sfy - 6, sfx + 3, sfy - 6, '#1c120b', 1);
    pb.hiPx(sfx + 2, sfy - 6, '#d99b26');
    pb.hiRect(sfx - 4, sfy - 4, 9, 3, bootMid);
    pb.hiRect(sfx - 2, sfy - 4, 6, 1, bootHi);
    pb.hiRect(sfx - 4, sfy - 1, 13, 2, '#16100b');
    pb.hiRect(sfx + 4, sfy - 3, 4, 2, bootDark);
    pb.hiPx(sfx + 8, sfy - 2, bootMid);
  } else {
    if (cuffColor) {
      pb.line(kneeX - 2, kneeY + 1, kneeX + 2, kneeY + 1, cuffColor, 1);
    }
    const fx = Math.round(footX);
    const fy = Math.round(footY);
    pb.rect(fx - 2, fy - 2, 5, 2, bootMid);
    pb.rect(fx - 2, fy - 1, 7, 2, bootDark);
    pb.rect(fx - 1, fy - 2, 4, 1, bootHi);
    pb.px(fx + 3, fy - 1, bootMid);
    pb.px(fx + 4, fy, bootDark);
  }
}

// Hand-tuned 3/4 JRPG Two-Eye Head & Face Renderer (scales up to expressive hi-bit 20x22 face!)
function draw3QuarterFace(
  pb: PixelBuffer,
  hx: number,
  hy: number,
  skinDark: string,
  skinMid: string,
  skinHi: string,
  irisColor: string,
  browColor: string,
  lipColor?: string
) {
  const x = Math.round(hx);
  const y = Math.round(hy);
  pb.shadedOval(x + 1, y + 5, 4.8, 5.4, skinDark, skinMid, skinHi);

  if (pb.unitScale >= 2) {
    const sx = x * 2;
    const sy = y * 2;
    // Detailed 3/4 jawline chin contour, near ear shell & lobe highlight
    pb.hiRect(sx + 4, sy + 20, 4, 1, skinMid);
    pb.hiRect(sx + 5, sy + 21, 3, 1, skinDark);
    pb.hiRect(sx - 7, sy + 11, 2, 3, skinMid);
    pb.hiPx(sx - 6, sy + 13, skinDark);

    // Subtle rosy cheek warmth
    pb.hiPx(sx - 1, sy + 14, skinMid);
    pb.hiPx(sx + 10, sy + 14, skinMid);

    // Expressive Near Eye (2px upper lash, sclera, 2x3 iris + dark pupil + specular catchlight)
    pb.hiLine(sx - 1, sy + 9, sx + 3, sy + 9, '#140d0a', 1);
    pb.hiRect(sx - 1, sy + 10, 4, 2, '#ddd6c7');
    pb.hiRect(sx + 1, sy + 10, 2, 3, irisColor);
    pb.hiPx(sx + 1, sy + 11, '#140d0a');
    pb.hiPx(sx, sy + 10, '#f3ede2');

    // Expressive Far 3/4 Eye (cleanly separated across lit nose-bridge!)
    pb.hiLine(sx + 9, sy + 9, sx + 12, sy + 9, '#140d0a', 1);
    pb.hiRect(sx + 9, sy + 10, 3, 2, '#ddd6c7');
    pb.hiRect(sx + 10, sy + 10, 2, 3, irisColor);
    pb.hiPx(sx + 10, sy + 11, '#140d0a');
    pb.hiPx(sx + 9, sy + 10, '#f3ede2');

    // Arched expressive brows cleanly separated above upper lashlines
    pb.hiLine(sx - 2, sy + 6, sx + 3, sy + 6, browColor, 1);
    pb.hiLine(sx + 8, sy + 6, sx + 13, sy + 6, browColor, 1);

    // Nose ridge highlight, nostril shade & 2-pixel sculpted mouth
    pb.hiPx(sx + 6, sy + 12, skinHi);
    pb.hiPx(sx + 7, sy + 14, skinHi);
    pb.hiPx(sx + 6, sy + 15, skinMid);
    const mouthCol = lipColor || skinDark;
    pb.hiLine(sx + 4, sy + 18, sx + 6, sy + 18, mouthCol, 1);
    pb.hiPx(sx + 5, sy + 19, skinDark);
    return;
  }

  // Fallback 1x crisp coordinates
  pb.px(x + 2, y + 10, skinMid);
  pb.px(x + 3, y + 10, skinDark);
  pb.px(x - 3, y + 6, skinMid);

  pb.px(x, y + 5, '#17100c');
  pb.px(x + 1, y + 5, '#17100c');
  pb.px(x, y + 6, '#241812');
  pb.px(x + 1, y + 6, irisColor);
  pb.px(x, y + 5, '#dfd6c7');
  pb.px(x + 5, y + 5, '#17100c');
  pb.px(x + 5, y + 6, irisColor);

  pb.line(x - 1, y + 3, x + 2, y + 3, browColor, 1);
  pb.line(x + 4, y + 3, x + 6, y + 3, browColor, 1);

  pb.px(x + 3, y + 6, skinHi);
  pb.px(x + 2, y + 9, lipColor || skinDark);
}

// Articulated multi-segment flowing ponytail / hair strand / ranger scarf helper
function drawFlowingStrand(
  pb: PixelBuffer,
  rootX: number,
  rootY: number,
  segments: number,
  segLen: number,
  baseRadius: number,
  sweepX: number,
  liftY: number,
  waveAmp: number,
  wavePhase: number,
  darkCol: string,
  midCol: string,
  hiCol: string,
  braided = false,
  tieColor?: string
) {
  let prevX = rootX;
  let prevY = rootY;

  if (tieColor) {
    pb.shadedOval(rootX, rootY, baseRadius * 0.92, baseRadius * 0.82, '#784912', tieColor, '#fef08a');
  }

  for (let i = 1; i <= segments; i++) {
    const t = i / segments;
    const ease = t * t;
    const wave = Math.sin(wavePhase + i * 0.95) * waveAmp * t;
    // Gravity pulls downward unless liftY/sweepX stretches the strand in motion or wind
    const gravityDrop = segLen * i * Math.max(0.12, 1 - Math.abs(sweepX) * 0.042 - Math.max(0, liftY) * 0.065);
    const nx = rootX + sweepX * ease * 1.15 - i * 0.75 + wave * 0.35;
    const ny = rootY + gravityDrop - liftY * ease * 1.25 + wave;
    const r = Math.max(0.85, baseRadius * (1 - t * 0.62));

    if (braided) {
      pb.shadedOval(nx, ny, r * 1.18, r * 1.05, darkCol, midCol, hiCol);
      if (pb.unitScale >= 2 && i < segments) {
        pb.hiPx(Math.round(nx * 2), Math.round(ny * 2) - 1, hiCol);
      }
    } else {
      pb.capsule(prevX, prevY, nx, ny, r, darkCol, midCol, hiCol);
    }

    prevX = nx;
    prevY = ny;
  }

  // Wispy tapered tail tip
  const tipX = prevX + (sweepX < -2 ? -2.4 : -1.0);
  const tipY = prevY + (liftY > 4 ? -1.8 : 2.0);
  pb.line(prevX, prevY, tipX, tipY, midCol, 1);
  if (pb.unitScale >= 2) {
    pb.hiPx(Math.round(tipX * 2), Math.round(tipY * 2), hiCol);
  }
}

// ==================== 192x176 (4x PIXEL COUNT) HI-BIT HERO SPRITE BAKER ====================
export function getHeroSpriteCanvas(
  hero: HeroId,
  frame: HeroFrameKey,
  auraColor = '#d9a441'
): HTMLCanvasElement {
  const key = `v6_hair_anim_${hero}_${frame}_${auraColor}`;
  const cached = heroSpriteCache.get(key);
  if (cached) return cached;

  const pb = new PixelBuffer(HERO_SPRITE_W, HERO_SPRITE_H, 2);
  const cx = 42; // Centered 3/4 spine inside 96px frame
  const baseY = 79; // Ground contact row for front boot (back boot sits at baseY - 2 for 3/4 depth!)

  let bob = 0;
  let lean = 0;
  let legL = -4;
  let legR = 5;
  let liftL = 0;
  let liftR = 0;
  let capeWave = 0;
  // Dynamic hair / ponytail / scarf physics per animation frame
  let hairSweep = -2.2;
  let hairLift = 0.0;
  let hairWave = 0.9;
  let hairPhase = 0.0;

  if (frame === 'idle0') {
    bob = 0;
    capeWave = 0;
    hairSweep = -2.2;
    hairLift = 0.2;
    hairWave = 1.0;
    hairPhase = 0.0;
  } else if (frame === 'idle1') {
    bob = 1;
    capeWave = -1.5;
    hairSweep = -3.4;
    hairLift = 0.9;
    hairWave = 1.25;
    hairPhase = 1.55;
  } else if (frame === 'idle2') {
    bob = 1;
    capeWave = -2.6;
    hairSweep = -4.2;
    hairLift = 1.5;
    hairWave = 1.35;
    hairPhase = 3.1;
  } else if (frame === 'idle3') {
    bob = 0;
    capeWave = -1.2;
    hairSweep = -2.8;
    hairLift = 0.6;
    hairWave = 1.1;
    hairPhase = 4.65;
  } else if (frame.startsWith('run')) {
    const rIdx = Number(frame.slice(3)) || 0;
    const strideTable = [
      { l: -10, r: 10, ll: 3, lr: 0, b: -1, c: -6, hs: -12.5, hl: 4.5, ph: 0.0 },
      { l: -5, r: 6, ll: 0, lr: 1, b: 1, c: -7.5, hs: -14.0, hl: 2.2, ph: 1.05 },
      { l: 2, r: -3, ll: 0, lr: 6, b: -2, c: -5.5, hs: -11.5, hl: 6.2, ph: 2.1 },
      { l: 10, r: -10, ll: 0, lr: 3, b: -1, c: -6.5, hs: -13.0, hl: 4.8, ph: 3.15 },
      { l: 5, r: -6, ll: 1, lr: 0, b: 1, c: -7.5, hs: -14.2, hl: 2.4, ph: 4.2 },
      { l: -2, r: 3, ll: 6, lr: 0, b: -2, c: -5.5, hs: -11.8, hl: 6.4, ph: 5.25 },
    ][rIdx % 6];
    legL = strideTable.l;
    legR = strideTable.r;
    liftL = strideTable.ll;
    liftR = strideTable.lr;
    bob = strideTable.b;
    capeWave = strideTable.c;
    lean = 3;
    hairSweep = strideTable.hs;
    hairLift = strideTable.hl;
    hairWave = 1.9;
    hairPhase = strideTable.ph;
  } else if (frame === 'jump' || frame === 'launcher') {
    bob = -5;
    legL = -6;
    legR = 6;
    liftL = 6;
    liftR = 3;
    capeWave = -5;
    lean = 2;
    hairSweep = -7.5;
    hairLift = -1.5;
    hairWave = 1.4;
    hairPhase = 0.8;
  } else if (frame === 'jumpApex') {
    bob = -6;
    legL = -4;
    legR = 5;
    liftL = 5;
    liftR = 4;
    capeWave = -6;
    lean = 1;
    hairSweep = -9.5;
    hairLift = 5.5;
    hairWave = 2.0;
    hairPhase = 2.2;
  } else if (frame === 'fall' || frame === 'plunge') {
    bob = -2;
    legL = -5;
    legR = 7;
    liftL = 3;
    liftR = 5;
    capeWave = -8;
    lean = frame === 'plunge' ? 4 : 1;
    hairSweep = -8.0;
    hairLift = 11.0;
    hairWave = 2.2;
    hairPhase = 3.2;
  } else if (frame === 'fallFast') {
    bob = -3;
    legL = -4;
    legR = 8;
    liftL = 4;
    liftR = 6;
    capeWave = -10;
    lean = 2;
    hairSweep = -6.5;
    hairLift = 15.5;
    hairWave = 2.6;
    hairPhase = 4.6;
  } else if (frame === 'dash' || frame === 'dashGlide') {
    bob = frame === 'dashGlide' ? 3 : 2;
    lean = frame === 'dashGlide' ? 7 : 6;
    legL = frame === 'dashGlide' ? -12 : -11;
    legR = frame === 'dashGlide' ? 10 : 9;
    liftL = frame === 'dashGlide' ? 5 : 4;
    capeWave = frame === 'dashGlide' ? -13 : -11;
    hairSweep = frame === 'dashGlide' ? -18.5 : -16.5;
    hairLift = frame === 'dashGlide' ? 7.6 : 6.2;
    hairWave = 2.2;
    hairPhase = frame === 'dashGlide' ? 2.4 : 0.4;
  } else if (
    frame === 'attack1Wind' ||
    frame === 'attack2Wind' ||
    frame === 'attack3Wind' ||
    frame === 'heavyWind' ||
    frame === 'skillWind'
  ) {
    bob = frame === 'heavyWind' ? 2 : 1;
    lean = frame === 'heavyWind' || frame === 'attack3Wind' ? -3 : -2;
    legL = -6;
    legR = 7;
    capeWave = 2;
    hairSweep = 4.5; // Whipped forward/coiled during backswing anticipation!
    hairLift = 3.2;
    hairWave = 1.6;
    hairPhase = 1.2;
  } else if (
    frame === 'attack1' ||
    frame === 'attack2' ||
    frame === 'attack3' ||
    frame === 'heavyHit' ||
    frame === 'skill' ||
    frame === 'aoeCast'
  ) {
    bob = frame === 'attack3' || frame === 'heavyHit' || frame === 'skill' || frame === 'aoeCast' ? 2 : 1;
    lean = frame === 'attack3' || frame === 'heavyHit' || frame === 'skill' ? 5 : 3;
    legL = -8;
    legR = 9;
    capeWave = -8.5;
    hairSweep = -15.5;
    hairLift = 6.2;
    hairWave = 2.3;
    hairPhase = 2.8;
  } else if (frame === 'attack1Rec' || frame === 'attack3Rec') {
    bob = 1;
    lean = 4;
    legL = -7;
    legR = 8;
    capeWave = -6;
    hairSweep = -11.0;
    hairLift = 2.8;
    hairWave = 1.8;
    hairPhase = 4.5;
  } else if (
    frame === 'ultCastWind' ||
    frame === 'aoeCastWind' ||
    frame === 'bellCastWind' ||
    frame === 'ultCast' ||
    frame === 'bellCast'
  ) {
    const isWind = frame === 'ultCastWind' || frame === 'aoeCastWind' || frame === 'bellCastWind';
    bob = isWind ? -1 : -3;
    lean = isWind ? -1 : 0;
    legL = -6;
    legR = 6;
    capeWave = isWind ? -4 : -9;
    hairSweep = isWind ? -5.0 : -10.5;
    hairLift = isWind ? 6.0 : 12.5; // Arcane / bronze shockwave updraft lifts hair!
    hairWave = 2.6;
    hairPhase = isWind ? 1.1 : 3.9;
  } else if (frame === 'victory0' || frame === 'victory1') {
    bob = frame === 'victory1' ? -1 : 0;
    lean = 0;
    legL = -5;
    legR = 6;
    capeWave = frame === 'victory1' ? -4.5 : -2.5;
    hairSweep = frame === 'victory1' ? -6.5 : -4.2;
    hairLift = frame === 'victory1' ? 2.5 : 1.2;
    hairWave = 1.5;
    hairPhase = frame === 'victory1' ? 2.6 : 0.6;
  } else if (frame === 'hurt') {
    bob = 1;
    lean = -4;
    legL = -3;
    legR = 6;
    liftR = 2;
    capeWave = 3;
    hairSweep = 6.2;
    hairLift = 5.4;
    hairWave = 2.0;
    hairPhase = 5.0;
  }

  const hipY = baseY - 23 + bob;
  const torsoY = hipY - 16;
  const headY = torsoY - 14;

  if (hero === 'alina') {
    // ==================== ALINA (Reference-Sheet 3/4 Copper-Braid Ruin-Salvager) ====================
    const cloakDeep = '#172030';
    const cloakDark = '#24334a';
    const cloakMid = '#394f70';
    const cloakHi = '#55739c';
    const hairDark = '#591c0c';
    const hairMid = '#9e3919';
    const hairHi = '#d46533';
    const skin = '#e8bca0';
    const skinMid = '#cf9c7c';
    const skinSh = '#a87458';
    const jacketDark = '#3d2616';
    const jacketMid = '#6b452a';
    const jacketHi = '#946542';
    const gloveDark = '#26170d';
    const gloveMid = '#422918';
    const tunicDark = '#8c7e67';
    const tunicMid = '#b0a187';
    const tunicHi = '#cfc1a7';

    // Layer 1: Flowing Slate-Navy Travel Cloak + Long Animated Crimson-Copper Braided Ponytail behind body!
    pb.drawLayer((s) => {
      s.taperedQuad(
        cx - 3 + lean,
        torsoY + 2,
        4.5,
        cx - 12 + capeWave,
        hipY + 15,
        9.5,
        cloakDeep,
        cloakDark,
        cloakMid
      );
      s.line(cx - 19 + capeWave, hipY + 14, cx - 4 + Math.round(capeWave * 0.5), hipY + 15, cloakHi, 1);
      // Long braided crimson-copper back ponytail streaming dynamically with velocity, jumps, dashes & breeze!
      drawFlowingStrand(
        s,
        cx - 4 + lean,
        headY + 5,
        7,
        2.5,
        2.3,
        hairSweep,
        hairLift,
        hairWave,
        hairPhase,
        hairDark,
        hairMid,
        hairHi,
        true,
        '#eab308'
      );
    }, '#111722');

    // Layer 2: Far Left Arm (counter-balances behind hip during forward sword slashes!)
    const forwardSlash =
      frame === 'attack1' ||
      frame === 'attack1Rec' ||
      frame === 'attack2' ||
      frame === 'attack3' ||
      frame === 'attack3Rec' ||
      frame === 'heavyHit' ||
      frame === 'skill' ||
      frame === 'plunge';
    const windupPose =
      frame === 'attack1Wind' ||
      frame === 'attack2Wind' ||
      frame === 'attack3Wind' ||
      frame === 'heavyWind' ||
      frame === 'skillWind';
    const offPalmX = forwardSlash
      ? cx - 10 + lean
      : frame === 'aoeCast' || frame === 'ultCast'
        ? cx + 17 + lean
        : cx + 14 + lean;
    const offPalmY = forwardSlash
      ? torsoY + 10
      : frame === 'ultCast'
        ? torsoY - 7
        : torsoY + 11;
    pb.drawLayer((s) => {
      const shX = (forwardSlash ? cx - 4 : cx + 5) + lean;
      const shY = torsoY + 4;
      const elbX = Math.round((shX + offPalmX) * 0.5);
      const elbY = Math.round((shY + offPalmY) * 0.5 + 1);
      s.capsule(shX, shY, elbX, elbY, 2.0, jacketDark, jacketMid, jacketHi);
      s.capsule(elbX, elbY, offPalmX - (forwardSlash ? -1 : 1), offPalmY, 1.8, gloveDark, gloveMid, jacketMid);
      s.oval(offPalmX, offPalmY, 1.6, 1.4, skinMid);
    }, '#1c120b');

    // Crisp detached ember sparks floating above offhand palm (matching cut sheet emission map)
    if (!forwardSlash) {
      const flick = frame === 'idle1' || frame === 'idle3' ? -1 : 0;
      pb.oval(offPalmX + 2, offPalmY - 3 + flick, 2.1, 2.3, 'rgba(249,115,22,0.45)');
      pb.oval(offPalmX + 2, offPalmY - 3 + flick, 1.5, 1.8, '#dc2626');
      pb.px(offPalmX + 2, offPalmY - 3 + flick, '#f59e0b');
      pb.px(offPalmX + 2, offPalmY - 4 + flick, '#fde047');
      pb.px(offPalmX + 4, offPalmY - 5 - flick, '#fb923c');
      pb.hiPx((offPalmX + 2) * 2, (offPalmY - 4 + flick) * 2, '#fef9c3');
      pb.hiPx((offPalmX + 1) * 2, (offPalmY - 2 + flick) * 2, '#fdba74');
    }

    // Layer 3: Far Right-Turned 3/4 Back Leg (grounded 2px higher for natural 3/4 depth!)
    pb.drawLayer((s) => {
      drawArticulatedLeg(
        s,
        cx + 2 + lean,
        hipY + 1,
        cx + 4 + legR,
        baseY - 2 - liftR,
        2.4,
        '#241e1a',
        '#362d27',
        '#4a3e36',
        '#24160e',
        jacketDark,
        jacketMid,
        '#8c623e'
      );
    }, '#17100b');

    // Layer 4: Near Front Leg & Tapered Ruin-Runner Boot
    pb.drawLayer((s) => {
      drawArticulatedLeg(
        s,
        cx - 3 + lean,
        hipY + 1,
        cx - 5 + legL,
        baseY - liftL,
        2.5,
        '#2e2621',
        '#453931',
        '#5c4c42',
        gloveDark,
        jacketMid,
        jacketHi,
        '#c78d28'
      );
    }, '#17100b');

    // Layer 5: Warm-Parchment Split Under-Tunic Skirt + Hip Pouches + Golden Dormant Bell!
    pb.drawLayer((s) => {
      s.taperedQuad(cx + lean, hipY - 3, 5.8, cx + lean, hipY + 5, 7.6, tunicDark, tunicMid, tunicHi);
      // Center 3/4 split revealing dark breeches underneath
      s.taperedQuad(cx + 2 + lean, hipY, 1.0, cx + 3 + lean, hipY + 5, 1.8, '#1f1916', '#2b231e', '#2b231e');
      // Dormant Golden Bell hanging from hip strap + tunic embroidery & corset stitch detail
      const bx = cx - 3 + lean;
      const by = hipY + 1;
      s.px(bx, by - 1, '#784912');
      s.tri(bx - 3, by + 4, bx + 3, by + 4, bx, by, '#b87d19');
      s.line(bx - 2, by + 4, bx + 2, by + 4, '#eab308', 1);
      s.px(bx, by + 1, '#eab308');
      s.px(bx, by + 5, '#fde047');
      s.hiLine(bx * 2 - 4, (by + 3) * 2, bx * 2 + 4, (by + 3) * 2, '#92400e', 1);
      s.hiLine((cx - 4 + lean) * 2, (hipY + 5) * 2, (cx + 5 + lean) * 2, (hipY + 5) * 2, '#c78d28', 1);
    }, '#1a120c');

    // Layer 6: Sculpted Leather Adventurer Jacket, Corset Belt & Slate-Navy Hooded Mantle
    pb.drawLayer((s) => {
      s.taperedQuad(
        cx + lean,
        torsoY + 2,
        6.6,
        cx + lean,
        hipY - 2,
        4.8,
        jacketDark,
        jacketMid,
        jacketHi
      );
      // Warm parchment V-neck shirt insert & dark corset lacing
      s.taperedQuad(cx + 1 + lean, torsoY + 3, 2.4, cx + 1 + lean, hipY - 4, 1.2, tunicDark, tunicMid, tunicHi);
      s.line(cx + 1 + lean, torsoY + 5, cx + 1 + lean, hipY - 4, jacketDark, 1);
      // Leather utility belt & brass buckle
      s.capsule(cx - 5 + lean, hipY - 2, cx + 5 + lean, hipY - 2, 1.5, gloveDark, jacketDark, jacketMid);
      s.rect(cx + 1 + lean, hipY - 3, 2, 2, '#d99b26');
      // Slate-navy hooded scarf/mantle draped around shoulders + brass clasp
      s.shadedOval(cx + lean, torsoY + 2, 7.6, 3.0, cloakDeep, cloakMid, cloakHi);
      s.line(cx - 5 + lean, torsoY + 4, cx + 5 + lean, torsoY + 4, cloakDark, 1);
      s.rect(cx + 1 + lean, torsoY + 2, 2, 2, '#eab308');
    }, '#16131a');

    // Layer 7: 3/4 Expressive Two-Eye Face & Parted Auburn-Copper Hair + Shoulder Braid!
    pb.drawLayer((s) => {
      s.rect(cx - 1 + lean, torsoY - 2, 4, 3, skinSh);
      // Back auburn hair volume
      s.shadedOval(cx - 2 + lean, headY + 6, 5.6, 6.4, hairDark, hairMid, hairHi);
      // 3/4 Two-Eye Face
      draw3QuarterFace(s, cx + lean, headY + 2, skinSh, skinMid, skin, '#3b8c73', hairDark, '#b86b58');
      // Parted auburn hair crown & animated sweeping diagonal 3/4 bangs framing temples
      const bangShift = Math.round(Math.sin(hairPhase) * 0.8 + hairSweep * 0.08);
      s.shadedOval(cx + lean, headY + 2, 5.8, 2.5, hairDark, hairMid, hairHi);
      s.line(cx - 3 + lean, headY + 3, cx + 1 + lean + bangShift, headY + 4, hairMid, 1);
      s.line(cx + 2 + lean, headY + 2, cx + 6 + lean + bangShift, headY + 4, hairHi, 1);
      s.px(cx + 1 + lean, headY + 1, hairDark); // natural hair part crease
      s.capsule(cx - 4 + lean, headY + 3, cx - 4 + lean + Math.round(hairSweep * 0.1), headY + 10, 1.8, hairDark, hairMid, hairHi);
      // Animated front shoulder copper lock swaying in sync with back ponytail!
      drawFlowingStrand(
        s,
        cx - 3 + lean,
        headY + 10,
        4,
        2.3,
        1.55,
        hairSweep * 0.45,
        hairLift * 0.35,
        hairWave * 0.65,
        hairPhase + 0.8,
        hairDark,
        hairMid,
        hairHi,
        true
      );
    }, '#1c110c');

    // Layer 8: Near Right Sword Arm (Buckskin Sleeve + Dark Bracer) & Road-Steel Longsword!
    pb.drawLayer((s) => {
      const shX = cx - 5 + lean;
      const shY = torsoY + 4;
      if (frame === 'bellCastWind' || frame === 'ultCastWind' || frame === 'aoeCastWind') {
        const handX = cx - 4 + lean;
        const handY = torsoY - 4;
        s.capsule(shX, shY, handX, handY, 2.0, jacketDark, jacketMid, jacketHi);
        if (frame === 'bellCastWind') {
          s.shadedOval(handX - 2, handY - 4, 3.8, 3.8, '#92400e', '#d97706', '#fde047');
        } else {
          drawArticulatedSword(s, handX, handY, handX - 10, handY - 21, '#cbd5e1', '#e2e8f0', auraColor, true);
        }
      } else if (frame === 'bellCast' || frame === 'ultCast' || frame === 'victory0' || frame === 'victory1') {
        const handX = cx + 8 + lean;
        const handY = torsoY - 10;
        s.capsule(shX, shY, handX, handY, 2.0, jacketDark, jacketMid, jacketHi);
        if (frame === 'bellCast') {
          s.shadedOval(handX + 1, handY - 5, 4.8, 4.8, '#92400e', '#eab308', '#fef08a');
        } else {
          drawArticulatedSword(s, handX, handY, handX + 7, handY - 23, '#cbd5e1', '#e2e8f0', '#f97316', true);
        }
      } else if (frame === 'aoeCast') {
        const handX = cx + 10 + lean;
        const handY = torsoY + 7;
        s.capsule(shX, shY, handX, handY, 2.0, jacketDark, jacketMid, jacketHi);
        drawArticulatedSword(s, handX, handY, handX + 4, baseY - 2, '#f97316', '#fde047', '#fef08a', true);
      } else if (windupPose) {
        // Coiled anticipation windup: arm & blade pulled back over shoulder before striking!
        const highCoil = frame === 'attack3Wind' || frame === 'heavyWind' || frame === 'skillWind';
        const handX = (highCoil ? cx - 9 : cx - 12) + lean;
        const handY = highCoil ? torsoY - 8 : torsoY + 1;
        s.capsule(shX, shY, handX, handY, 2.0, jacketDark, jacketMid, jacketHi);
        drawArticulatedSword(
          s,
          handX,
          handY,
          handX - (highCoil ? 16 : 22),
          handY - (highCoil ? 18 : 10),
          '#94a3b8',
          '#e2e8f0',
          auraColor,
          highCoil
        );
      } else if (frame === 'attack1') {
        const fShX = cx + 2 + lean;
        const handX = cx + 15 + lean;
        const handY = torsoY + 5;
        s.capsule(fShX, shY, handX - 4, handY + 1, 2.0, jacketDark, jacketMid, jacketHi);
        s.capsule(handX - 4, handY + 1, handX, handY, 1.8, gloveDark, gloveMid, jacketMid);
        drawArticulatedSword(s, handX, handY, handX + 29, handY - 2, '#94a3b8', '#e2e8f0', auraColor);
      } else if (frame === 'attack1Rec' || frame === 'attack3Rec') {
        const fShX = cx + 2 + lean;
        const handX = cx + 13 + lean;
        const handY = torsoY + 11;
        s.capsule(fShX, shY, handX - 3, handY - 1, 2.0, jacketDark, jacketMid, jacketHi);
        s.capsule(handX - 3, handY - 1, handX, handY, 1.8, gloveDark, gloveMid, jacketMid);
        drawArticulatedSword(
          s,
          handX,
          handY,
          handX + 24,
          handY + 14,
          '#94a3b8',
          '#e2e8f0',
          auraColor,
          frame === 'attack3Rec'
        );
      } else if (frame === 'attack2') {
        const fShX = cx + 2 + lean;
        const handX = cx + 13 + lean;
        const handY = torsoY - 1;
        s.capsule(fShX, shY, handX - 3, handY + 1, 2.0, jacketDark, jacketMid, jacketHi);
        s.capsule(handX - 3, handY + 1, handX, handY, 1.8, gloveDark, gloveMid, jacketMid);
        drawArticulatedSword(s, handX, handY, handX + 27, handY - 15, '#94a3b8', '#e2e8f0', auraColor);
      } else if (frame === 'attack3' || frame === 'heavyHit' || frame === 'skill') {
        const fShX = cx + 3 + lean;
        const handX = cx + 16 + lean;
        const handY = frame === 'heavyHit' ? torsoY + 8 : torsoY + 4;
        s.capsule(fShX, shY, handX - 4, handY + 1, 2.1, jacketDark, jacketMid, jacketHi);
        s.capsule(handX - 4, handY + 1, handX, handY, 1.9, gloveDark, gloveMid, jacketMid);
        drawArticulatedSword(
          s,
          handX,
          handY,
          handX + 31,
          frame === 'heavyHit' ? handY + 10 : handY + 2,
          '#f97316',
          '#fde047',
          '#fef08a',
          true
        );
      } else if (frame === 'launcher') {
        const handX = cx + 10 + lean;
        const handY = torsoY - 8;
        s.capsule(shX, shY, handX, handY, 2.0, jacketDark, jacketMid, jacketHi);
        drawArticulatedSword(s, handX, handY, handX + 11, handY - 24, '#94a3b8', '#e2e8f0', auraColor);
      } else if (frame === 'plunge') {
        const handX = cx + 12 + lean;
        const handY = torsoY + 9;
        s.capsule(shX, shY, handX, handY, 2.0, jacketDark, jacketMid, jacketHi);
        drawArticulatedSword(s, handX, handY, handX + 19, handY + 22, auraColor, '#e2e8f0', '#fde047');
      } else {
        // Exact Reference-Sheet Heroic 3/4 Back-Extended Ready Guard (arm clearly separated out from torso!)
        const elbowX = cx - 10 + lean;
        const elbowY = torsoY + 8;
        const handX = cx - 15 + lean;
        const handY = torsoY + 6;
        s.capsule(shX, shY, elbowX, elbowY, 2.1, jacketDark, jacketMid, jacketHi);
        s.capsule(elbowX, elbowY, handX, handY, 1.85, gloveDark, gloveMid, jacketMid);
        s.oval(handX, handY, 1.6, 1.5, gloveMid);
        drawArticulatedSword(s, handX, handY, cx - 34 + lean, torsoY - 14, '#8596ab', '#e2e8f0', auraColor);
      }
    }, '#17110d');
  } else if (hero === 'sareth') {
    // ==================== SARETH (Reference-Sheet 3/4 Hooded Redgap Ranger) ====================
    const cloakDeep = '#171f15';
    const cloakDark = '#263322';
    const cloakMid = '#3f5239';
    const cloakHi = '#5f7856';
    const leatherDark = '#382214';
    const leatherMid = '#5e3b24';
    const leatherHi = '#875939';
    const skin = '#d9a482';
    const skinMid = '#bd8765';
    const skinSh = '#966649';
    const beard = '#3d2c20';

    // Layer 1: Feathered Quiver, Flowing Animated Forest Scarf Tail & Sweeping Ranger Cloak
    pb.drawLayer((s) => {
      s.capsule(cx - 9 + lean, torsoY - 4, cx - 3 + lean, torsoY + 9, 2.3, leatherDark, leatherMid, leatherHi);
      s.line(cx - 12 + lean, torsoY - 8, cx - 9 + lean, torsoY - 4, '#d6cbb8', 2);
      s.line(cx - 9 + lean, torsoY - 9, cx - 8 + lean, torsoY - 4, '#4ade80', 2);
      s.taperedQuad(
        cx - 3 + lean,
        torsoY + 2,
        4.5,
        cx - 12 + capeWave,
        hipY + 15,
        9.5,
        cloakDeep,
        cloakDark,
        cloakMid
      );
      // Animated windswept ranger scarf / hood-tail ribbon streaming dynamically behind Sareth!
      drawFlowingStrand(
        s,
        cx - 4 + lean,
        torsoY + 2,
        6,
        2.3,
        1.8,
        hairSweep * 1.05,
        hairLift * 0.9,
        hairWave,
        hairPhase,
        cloakDeep,
        cloakMid,
        cloakHi
      );
    }, '#111710');

    // Layer 2 & 3: 3/4 Ranger Legs & Tapered Wrapped Boots
    pb.drawLayer((s) => {
      drawArticulatedLeg(
        s,
        cx + 2 + lean,
        hipY + 1,
        cx + 4 + legR,
        baseY - 2 - liftR,
        2.4,
        '#211d18',
        '#332c24',
        '#473d32',
        '#24160d',
        leatherDark,
        leatherMid,
        '#6e472b'
      );
    }, '#14110d');
    pb.drawLayer((s) => {
      drawArticulatedLeg(
        s,
        cx - 3 + lean,
        hipY + 1,
        cx - 5 + legL,
        baseY - liftL,
        2.5,
        '#2b251f',
        '#42392f',
        '#594d40',
        leatherDark,
        leatherMid,
        leatherHi,
        '#c78d28'
      );
    }, '#14110d');

    // Layer 4: Layered Olive Ranger Tunic Skirt & Jerkin with Cross-Chest Quiver Strap
    pb.drawLayer((s) => {
      s.taperedQuad(cx + lean, hipY - 3, 5.8, cx + lean, hipY + 5, 7.6, cloakDeep, cloakDark, cloakMid);
      s.line(cx + 1 + lean, hipY, cx + 2 + lean, hipY + 5, '#171f15', 1);
      s.taperedQuad(cx + lean, torsoY + 2, 6.8, cx + lean, hipY - 2, 5.2, cloakDark, cloakMid, cloakHi);
      s.capsule(cx - 5 + lean, torsoY + 3, cx + 5 + lean, hipY - 3, 1.3, leatherDark, leatherMid, leatherHi);
      s.px(cx + 1 + lean, torsoY + 8, '#d99b26');
      s.capsule(cx - 5 + lean, hipY - 2, cx + 5 + lean, hipY - 2, 1.5, leatherDark, leatherMid, leatherHi);
      s.rect(cx + 1 + lean, hipY - 3, 2, 2, '#d99b26');
      s.shadedOval(cx + lean, torsoY + 2, 7.4, 2.8, cloakDeep, cloakMid, cloakHi);
    }, '#131a12');

    // Layer 5: Sculpted Pointed Ranger Hood & 3/4 Two-Eye Stubbled Face!
    pb.drawLayer((s) => {
      // Outer hood volume
      s.shadedOval(cx + lean, headY + 6, 6.6, 6.8, cloakDeep, cloakDark, cloakMid);
      // Dark hood interior framing face + stitched hem trim
      s.oval(cx + 2 + lean, headY + 7, 4.9, 5.4, '#131a12');
      s.hiLine((cx - 2 + lean) * 2, (headY + 2) * 2, (cx - 2 + lean) * 2, (headY + 11) * 2, cloakHi, 1);
      // 3/4 Two-Eye Face inside cowl
      draw3QuarterFace(s, cx + 1 + lean, headY + 2, skinSh, skinMid, skin, '#65a34e', '#291d14');
      // Short rugged ranger beard/stubble strictly along lower jaw & chin
      s.line(cx - 1 + lean, headY + 10, cx + 2 + lean, headY + 12, beard, 2);
      s.line(cx + 2 + lean, headY + 12, cx + 5 + lean, headY + 11, beard, 2);
      s.hiPx((cx + 1 + lean) * 2, (headY + 11) * 2, '#5e4736');
      // Windswept dark-chestnut ranger hair locks peeking under hood brow!
      const lockSway = Math.round(Math.sin(hairPhase) * 1.1 + hairSweep * 0.12);
      s.line(cx - 1 + lean, headY + 4, cx + 3 + lean + lockSway, headY + 6, '#3d2616', 2);
      s.line(cx + 3 + lean, headY + 4, cx + 6 + lean + lockSway, headY + 6, '#634027', 1);
      // Sweeping pointed hood peak (tail flexes slightly with wind!) & brow brim
      const hoodWag = Math.round(hairSweep * 0.16);
      s.tri(cx - 8 + lean + hoodWag, headY + 4 - Math.round(hairLift * 0.12), cx + 6 + lean, headY + 3, cx - 2 + lean + hoodWag * 0.5, headY - 2, cloakMid);
      s.line(cx - 3 + lean, headY, cx + 6 + lean, headY + 3, cloakHi, 1);
      s.line(cx - 1 + lean, headY + 4, cx + 6 + lean, headY + 4, cloakDark, 1);
    }, '#121710');

    // Layer 6: Extended Bow Arm, Tall Yew Longbow & Articulated Draw Arm!
    pb.drawLayer((s) => {
      if (frame === 'bellCast' || frame === 'bellCastWind') {
        s.capsule(cx + 3 + lean, torsoY + 4, cx + 10, torsoY - 10, 2.0, cloakDark, cloakMid, cloakHi);
        s.shadedOval(
          cx + 11,
          torsoY - 14,
          frame === 'bellCast' ? 4.8 : 3.8,
          frame === 'bellCast' ? 4.8 : 3.8,
          '#15803d',
          '#4ade80',
          '#dcfce7'
        );
        return;
      }
      const drawing =
        frame === 'attack1Wind' ||
        frame === 'attack2Wind' ||
        frame === 'attack3Wind' ||
        frame === 'heavyWind' ||
        frame === 'skillWind' ||
        frame === 'aoeCastWind' ||
        frame === 'ultCastWind';
      const shooting =
        drawing ||
        frame === 'attack1' ||
        frame === 'attack1Rec' ||
        frame === 'attack2' ||
        frame === 'attack3' ||
        frame === 'attack3Rec' ||
        frame === 'heavyHit' ||
        frame === 'launcher' ||
        frame === 'plunge' ||
        frame === 'skill' ||
        frame === 'aoeCast' ||
        frame === 'ultCast';
      const pitchY =
        frame === 'launcher' || frame === 'aoeCast' || frame === 'ultCast'
          ? -8
          : frame === 'plunge'
            ? 8
            : 0;
      const bowX = (shooting ? cx + 19 : cx + 16) + lean;
      const bowY = torsoY + 5 + pitchY;

      // Extended left bow-grip arm well clear of face
      s.capsule(cx + 4 + lean, torsoY + 4, bowX - 3, bowY, 2.0, cloakDark, cloakMid, cloakHi);
      s.capsule(bowX - 3, bowY, bowX, bowY, 1.8, leatherDark, leatherMid, leatherHi);

      // Tall sculpted composite yew/ironback longbow + taut bowstring glint
      s.capsule(bowX - 4, bowY - 15, bowX + 2.5, bowY - 5, 1.25, leatherDark, leatherMid, leatherHi);
      s.capsule(bowX + 2.5, bowY - 5, bowX + 2.5, bowY + 5, 1.35, leatherDark, leatherMid, leatherHi);
      s.capsule(bowX + 2.5, bowY + 5, bowX - 4, bowY + 15, 1.25, leatherDark, leatherMid, leatherHi);
      s.px(bowX - 4, bowY - 15, '#cbd5e1');
      s.px(bowX - 4, bowY + 15, '#cbd5e1');
      s.hiLine((bowX - 4) * 2, (bowY - 14) * 2, (bowX - 4) * 2, (bowY + 14) * 2, 'rgba(226,232,240,0.6)', 1);

      const stringX = shooting ? cx + 3 + lean : bowX - 3;
      const stringY = shooting ? torsoY + 4 + Math.round(pitchY * 0.4) : bowY;
      s.line(bowX - 4, bowY - 15, stringX, stringY, '#94a3b8', 1);
      s.line(stringX, stringY, bowX - 4, bowY + 15, '#94a3b8', 1);

      if (shooting) {
        s.capsule(cx - 4 + lean, torsoY + 4, stringX - 2, stringY, 2.0, cloakDark, cloakMid, cloakHi);
        const tipX = bowX + 13;
        const tipY = bowY + Math.round(pitchY * 0.35);
        s.line(stringX, stringY, tipX, tipY, '#e2e8f0', 2);
        s.tri(tipX, tipY - 2.5, tipX, tipY + 2.5, tipX + 5, tipY, auraColor);
      } else {
        // Near right arm poised back at quiver/arrow nock
        s.capsule(cx - 5 + lean, torsoY + 4, cx - 9 + lean, torsoY + 11, 2.0, cloakDark, cloakMid, cloakHi);
        s.capsule(cx - 9 + lean, torsoY + 11, cx - 4 + lean, torsoY + 12, 1.8, leatherDark, leatherMid, leatherHi);
      }
    }, '#141712');
  } else if (hero === 'garren') {
    // ==================== SER GARREN (Reference-Sheet 3/4 Vaelor Heavy Knight) ====================
    const steelSpec = '#e2e8f0';
    const steelHi = '#b6c4d4';
    const steelMid = '#788a9f';
    const steelDark = '#435163';
    const steelDeep = '#232c38';
    const crimsonDark = '#541010';
    const crimsonMid = '#8c1b1b';
    const crimsonHi = '#b82828';
    const gold = '#c99432';
    const skin = '#e0b090';
    const skinMid = '#c28f70';
    const skinSh = '#9c6c52';
    const beardHi = '#d8e0e8';
    const beardMid = '#8e9eab';
    const beardDark = '#566575';

    // Layer 1: Sweeping Crimson Cape + Windswept Silver Knight Mane Locks behind Collar
    pb.drawLayer((s) => {
      s.taperedQuad(
        cx - 4 + lean,
        torsoY + 2,
        5.0,
        cx - 12 + capeWave,
        hipY + 15,
        9.5,
        '#360909',
        crimsonDark,
        crimsonMid
      );
      s.line(cx - 20 + capeWave, hipY + 14, cx - 4 + Math.round(capeWave * 0.5), hipY + 15, crimsonHi, 1);
      // Animated windswept silver-iron back hair locks streaming from Garren's nape!
      drawFlowingStrand(
        s,
        cx - 4 + lean,
        headY + 5,
        4,
        2.1,
        1.75,
        hairSweep * 0.72,
        hairLift * 0.6,
        hairWave * 0.75,
        hairPhase,
        beardDark,
        beardMid,
        beardHi
      );
    }, '#1f0707');

    // Layer 2 & 3: Heavy Articulated Steel Greaves & Tapered Sabatons in 3/4 Stance
    pb.drawLayer((s) => {
      drawArticulatedLeg(
        s,
        cx + 3 + lean,
        hipY + 1,
        cx + 5 + legR,
        baseY - 2 - liftR,
        2.8,
        steelDeep,
        steelDark,
        steelMid,
        steelDeep,
        steelDark,
        steelMid,
        gold
      );
    }, '#141a22');
    pb.drawLayer((s) => {
      drawArticulatedLeg(
        s,
        cx - 4 + lean,
        hipY + 1,
        cx - 6 + legL,
        baseY - liftL,
        2.9,
        steelDark,
        steelMid,
        steelHi,
        steelDark,
        steelMid,
        steelSpec,
        gold
      );
    }, '#141a22');

    // Layer 4: Tattered Crimson Vaelor Tabard & Fluted Steel Breastplate
    pb.drawLayer((s) => {
      s.taperedQuad(cx + lean, hipY - 3, 6.8, cx + lean, hipY + 7, 8.2, crimsonDark, crimsonMid, crimsonHi);
      s.line(cx - 7 + lean, hipY + 7, cx + 7 + lean, hipY + 7, gold, 1);
      // Steel hip faulds / tassets flanking tabard
      s.taperedQuad(cx - 5 + lean, hipY - 2, 2.2, cx - 6 + lean, hipY + 4, 2.5, steelDeep, steelDark, steelMid);
      s.taperedQuad(cx + 5 + lean, hipY - 2, 2.2, cx + 6 + lean, hipY + 4, 2.5, steelDark, steelMid, steelHi);

      // Broad Fluted Steel Cuirass & Gorget
      s.taperedQuad(cx + lean, torsoY + 1, 8.4, cx + lean, hipY - 2, 6.4, steelDark, steelMid, steelHi);
      s.line(cx - 4 + lean, torsoY + 3, cx + 5 + lean, torsoY + 3, steelSpec, 1);
      // Engraved breastplate fluting & filed-off Vaelor crest scar
      s.line(cx + 1 + lean, torsoY + 4, cx + 1 + lean, hipY - 4, steelDark, 1);
      s.line(cx - 2 + lean, torsoY + 5, cx + 4 + lean, torsoY + 9, steelDeep, 1);
      s.capsule(cx - 6 + lean, hipY - 2, cx + 6 + lean, hipY - 2, 1.5, '#382214', '#5e3b24', gold);
      s.rect(cx + 1 + lean, hipY - 3, 2, 2, gold);
      // Layered Tiered Steel Pauldrons + Brass Armor Rivets & Tabard Border Stitching
      s.shadedOval(cx - 7 + lean, torsoY + 3, 4.0, 3.4, steelDeep, steelMid, steelHi);
      s.shadedOval(cx + 7 + lean, torsoY + 3, 4.0, 3.4, steelDark, steelHi, steelSpec);
      s.hiLine((cx - 9 + lean) * 2, (torsoY + 1) * 2, (cx - 5 + lean) * 2, (torsoY + 2) * 2, steelSpec, 1);
      s.hiLine((cx + 5 + lean) * 2, (torsoY + 1) * 2, (cx + 9 + lean) * 2, (torsoY + 2) * 2, steelSpec, 1);
      s.hiLine((cx - 3 + lean) * 2, (torsoY + 4) * 2, (cx + 3 + lean) * 2, (torsoY + 4) * 2, steelSpec, 1);
      s.hiPx((cx - 8 + lean) * 2, (torsoY + 2) * 2, gold);
      s.hiPx((cx + 8 + lean) * 2, (torsoY + 2) * 2, gold);
      s.hiPx((cx + 1 + lean) * 2, (hipY - 3) * 2 + 1, '#f59e0b');
      // Subtle weathered notch on crimson tabard hem (matching cut sheet)
      s.px(cx - 3 + lean, hipY + 7, '#221814');
      s.px(cx + 4 + lean, hipY + 7, '#221814');
    }, '#141a22');

    // Layer 5: Reference-Sheet Veteran Head (Open Tanned Forehead & Ear, Swept-Back Silver Hair, 2 Stern Eyes & Trimmed Beard!)
    pb.drawLayer((s) => {
      s.rect(cx - 1 + lean, torsoY - 2, 4, 3, steelDeep); // armored gorget collar
      draw3QuarterFace(s, cx + lean, headY + 2, skinSh, skinMid, skin, '#334155', beardDark);
      // Swept-back animated silver hair crown (stops cleanly above tanned ear so it never forms a C-helmet!)
      const crownLift = Math.round(Math.sin(hairPhase) * 0.7 + hairLift * 0.08);
      s.shadedOval(cx + lean, headY + 1.5 - crownLift * 0.3, 5.8, 2.3, beardDark, beardMid, beardHi);
      s.line(cx - 5 + lean + Math.round(hairSweep * 0.14), headY + 2 - crownLift, cx - 1 + lean, headY + 1, beardHi, 1);
      s.capsule(cx - 4 + lean, headY + 2, cx - 4 + lean, headY + 5, 1.4, beardDark, beardMid, beardHi);
      s.px(cx - 4 + lean, headY + 7, skinMid); // exposed tanned ear separating hair from beard!
      s.px(cx - 4 + lean, headY + 8, skinSh);
      s.px(cx + 2 + lean, headY + 2, beardHi); // widow's peak
      // Trimmed silver mustache + sculpted jawline beard strictly on lower chin
      s.line(cx + 1 + lean, headY + 10, cx + 5 + lean, headY + 10, beardMid, 1);
      s.line(cx - 1 + lean, headY + 11, cx + 2 + lean, headY + 13, beardDark, 2);
      s.line(cx + 2 + lean, headY + 13, cx + 5 + lean, headY + 12, beardMid, 2);
      s.px(cx + 3 + lean, headY + 12, beardHi);
    }, '#161b22');

    // Layer 6: Forward Wood-and-Steel Vaelor Heater Shield (on left arm, matching reference sheet!)
    pb.drawLayer((s) => {
      const kx =
        frame === 'attack1' || frame === 'attack2' || frame === 'attack3'
          ? cx - 11 + lean
          : cx + 13 + lean;
      const ky = torsoY + 2;
      s.taperedQuad(kx, ky, 5.8, kx, ky + 11, 5.0, steelDark, steelMid, steelHi);
      s.taperedQuad(kx, ky + 2, 4.0, kx, ky + 10, 3.3, '#472713', '#704020', '#965830');
      s.tri(kx - 5.0, ky + 11, kx + 5.0, ky + 11, kx, ky + 18, steelMid);
      s.tri(kx - 3.2, ky + 11, kx + 3.2, ky + 11, kx, ky + 15, '#704020');
      s.oval(kx, ky + 7, 1.8, 1.8, gold);
    }, '#141920');

    // Layer 7: Near Right Gauntleted Sword Arm & Heavy Vaelor Broadsword!
    pb.drawLayer((s) => {
      const shX = cx - 6 + lean;
      const shY = torsoY + 4;
      const garrenWindup =
        frame === 'attack1Wind' ||
        frame === 'attack2Wind' ||
        frame === 'attack3Wind' ||
        frame === 'heavyWind' ||
        frame === 'skillWind';
      if (frame === 'bellCastWind' || frame === 'ultCastWind' || frame === 'aoeCastWind') {
        const handX = cx - 4 + lean;
        const handY = torsoY - 6;
        s.capsule(shX, shY, handX, handY, 2.3, steelDark, steelMid, steelHi);
        drawArticulatedSword(s, handX, handY, handX - 10, handY - 22, '#93c5fd', '#e2e8f0', '#eab308', true);
      } else if (frame === 'bellCast' || frame === 'ultCast' || frame === 'victory0' || frame === 'victory1') {
        const handX = cx + 6 + lean;
        const handY = torsoY - 10;
        s.capsule(shX, shY, handX, handY, 2.3, steelDark, steelMid, steelHi);
        if (frame === 'bellCast') {
          s.shadedOval(handX + 1, handY - 5, 4.8, 4.8, '#1e40af', '#93c5fd', '#e0f2fe');
        } else {
          drawArticulatedSword(s, handX, handY, handX + 2, handY - 26, '#93c5fd', '#e2e8f0', '#eab308', true);
        }
      } else if (frame === 'aoeCast') {
        const handX = cx + 6 + lean;
        const handY = torsoY + 7;
        s.capsule(shX, shY, handX, handY, 2.3, steelDark, steelMid, steelHi);
        drawArticulatedSword(s, handX, handY, handX + 2, baseY - 2, '#93c5fd', '#e2e8f0', '#eab308', true);
      } else if (garrenWindup) {
        const handX = cx - 8 + lean;
        const handY = torsoY - 7;
        s.capsule(shX, shY, handX, handY, 2.3, steelDark, steelMid, steelHi);
        drawArticulatedSword(s, handX, handY, handX - 18, handY - 18, steelHi, steelSpec, auraColor, true);
      } else if (frame === 'attack1' || frame === 'skill') {
        const fShX = cx + 3 + lean;
        const handX = cx + 15 + lean;
        const handY = torsoY + 5;
        s.capsule(fShX, shY, handX, handY, 2.3, steelDark, steelMid, steelHi);
        drawArticulatedSword(s, handX, handY, handX + 29, handY - 1, steelHi, steelSpec, auraColor, true);
      } else if (frame === 'attack1Rec' || frame === 'attack3Rec') {
        const fShX = cx + 3 + lean;
        const handX = cx + 13 + lean;
        const handY = torsoY + 11;
        s.capsule(fShX, shY, handX, handY, 2.3, steelDark, steelMid, steelHi);
        drawArticulatedSword(s, handX, handY, handX + 24, handY + 16, steelHi, steelSpec, auraColor, true);
      } else if (frame === 'attack2') {
        const fShX = cx + 3 + lean;
        const handX = cx + 13 + lean;
        const handY = torsoY - 1;
        s.capsule(fShX, shY, handX, handY, 2.3, steelDark, steelMid, steelHi);
        drawArticulatedSword(s, handX, handY, handX + 27, handY - 15, steelHi, steelSpec, auraColor, true);
      } else if (frame === 'attack3' || frame === 'heavyHit' || frame === 'plunge') {
        const fShX = cx + 3 + lean;
        const handX = cx + 14 + lean;
        const handY = torsoY + 9;
        s.capsule(fShX, shY, handX, handY, 2.3, steelDark, steelMid, steelHi);
        drawArticulatedSword(s, handX, handY, handX + 28, handY + 15, auraColor, steelSpec, '#fde047', true);
      } else if (frame === 'launcher') {
        const handX = cx + 9 + lean;
        const handY = torsoY - 8;
        s.capsule(shX, shY, handX, handY, 2.3, steelDark, steelMid, steelHi);
        drawArticulatedSword(s, handX, handY, handX + 12, handY - 25, steelHi, steelSpec, auraColor, true);
      } else {
        // Exact Reference-Sheet Low-Ready Knight Broadsword Stance!
        const elbowX = cx - 10 + lean;
        const elbowY = torsoY + 8;
        const handX = cx - 7 + lean;
        const handY = torsoY + 12;
        s.capsule(shX, shY, elbowX, elbowY, 2.3, steelDeep, steelMid, steelHi);
        s.capsule(elbowX, elbowY, handX, handY, 2.1, steelDark, steelHi, steelSpec);
        drawArticulatedSword(s, handX, handY, cx + 12 + lean, hipY + 14, steelMid, steelSpec, auraColor, true);
      }
    }, '#141920');
  } else {
    // ==================== VESPERA (Reference-Sheet 3/4 Raven-Haired Witch & Seax Sorcerer) ====================
    const hairDeep = '#0d0a12';
    const hairDark = '#1b1526';
    const hairMid = '#322747';
    const hairHi = '#564478';
    const coatDeep = '#1b0e1f';
    const coatDark = '#341a38';
    const coatMid = '#562b5c';
    const coatHi = '#7d4385';
    const leatherDark = '#291a15';
    const leatherMid = '#4a3026';
    const gold = '#d99b26';
    const skin = '#eed7c8';
    const skinMid = '#d1b09d';
    const skinSh = '#ad8875';

    // Layer 1: Multi-Strand Animated Billowing Raven-Black Witch Hair & Flared Split Plum Longcoat Tails!
    pb.drawLayer((s) => {
      // Lower flowing raven hair body
      s.taperedQuad(
        cx - 2 + lean,
        headY + 5,
        4.6,
        cx - 11 + capeWave,
        hipY + 4,
        8.0,
        hairDeep,
        hairDark,
        hairMid
      );
      // Upper billowing animated witch hair strands lifting in arcane updraft & movement!
      drawFlowingStrand(
        s,
        cx - 4 + lean,
        headY + 6,
        7,
        2.7,
        2.5,
        hairSweep * 1.15,
        hairLift * 1.15,
        hairWave * 1.25,
        hairPhase,
        hairDeep,
        hairDark,
        hairHi
      );
      drawFlowingStrand(
        s,
        cx - 2 + lean,
        headY + 8,
        6,
        2.6,
        2.0,
        hairSweep * 0.85,
        hairLift * 0.95,
        hairWave * 1.1,
        hairPhase + 1.4,
        hairDeep,
        hairMid,
        hairHi
      );
      s.taperedQuad(
        cx - 2 + lean,
        hipY - 2,
        5.5,
        cx - 10 + capeWave,
        baseY - 4,
        9.5,
        coatDeep,
        coatDark,
        coatMid
      );
    }, '#100a14');

    // Layer 2: Far Left Pyromancy Arm & Compact Multi-Tongued Hellfire Flame!
    const casting =
      frame === 'attack1' ||
      frame === 'attack1Rec' ||
      frame === 'attack2' ||
      frame === 'attack3' ||
      frame === 'attack3Rec' ||
      frame === 'heavyHit' ||
      frame === 'launcher' ||
      frame === 'plunge' ||
      frame === 'skill' ||
      frame === 'skillWind' ||
      frame === 'aoeCast' ||
      frame === 'aoeCastWind' ||
      frame === 'ultCast' ||
      frame === 'ultCastWind';
    const flHandX = casting ? cx + 18 + lean : cx + 13 + lean;
    const flHandY =
      frame === 'launcher' || frame === 'ultCast'
        ? torsoY - 8
        : frame === 'plunge'
          ? torsoY + 12
          : torsoY + 9;
    pb.drawLayer((s) => {
      s.capsule(cx + 4 + lean, torsoY + 4, flHandX - 2, flHandY + 1, 1.9, coatDark, coatMid, coatHi);
      s.px(flHandX - 2, flHandY + 1, '#94a3b8'); // inquisitor iron cuff
      s.oval(flHandX, flHandY + 1, 1.5, 1.3, skinMid);
    }, '#140c18');

    {
      const fFlick = frame === 'idle1' || frame === 'idle3' ? -1 : 0;
      const fSize = casting ? 3.8 : 2.3;
      const fy = flHandY - 2 + fFlick;
      pb.oval(flHandX + 1, fy, fSize, fSize + 0.6, '#b91c1c');
      pb.tri(
        flHandX + 1 - fSize,
        fy,
        flHandX + 1 + fSize,
        fy,
        flHandX + 1,
        fy - fSize * 2.1,
        '#ea580c'
      );
      pb.oval(flHandX + 1, fy, fSize * 0.58, fSize * 0.68, '#eab308');
      pb.px(flHandX + 1, fy, '#fef08a');
      pb.hiPx((flHandX + 1) * 2, (fy - 1) * 2, '#fef9c3');
      pb.hiPx((flHandX - 2) * 2, (flHandY + 1) * 2, '#e2e8f0'); // inquisitor cuff gleam
    }

    // Layer 3 & 4: Sleek Sorcerer Legs & Tapered Heeled Boots in 3/4 Stance
    pb.drawLayer((s) => {
      drawArticulatedLeg(
        s,
        cx + 2 + lean,
        hipY + 1,
        cx + 4 + legR,
        baseY - 2 - liftR,
        2.1,
        '#1b1421',
        '#2b2033',
        '#3f2f4a',
        '#171018',
        leatherDark,
        leatherMid,
        gold
      );
    }, '#110b14');
    pb.drawLayer((s) => {
      drawArticulatedLeg(
        s,
        cx - 3 + lean,
        hipY + 1,
        cx - 5 + legL,
        baseY - liftL,
        2.2,
        '#241a2b',
        '#382945',
        '#4f3b61',
        leatherDark,
        leatherMid,
        '#694638',
        gold
      );
    }, '#110b14');

    // Layer 5: Open Plum-Violet Longcoat Panels, Dark Corset, Hip Tome & Flared Witch Collar!
    pb.drawLayer((s) => {
      s.taperedQuad(cx - 4 + lean, hipY - 2, 2.6, cx - 6 + lean, hipY + 11, 3.5, coatDeep, coatDark, coatMid);
      s.taperedQuad(cx + 4 + lean, hipY - 2, 2.2, cx + 6 + lean, hipY + 9, 2.8, coatDark, coatMid, coatHi);
      // Hip leather tome pouch (from reference sheet!)
      s.rect(cx - 5 + lean, hipY, 4, 5, leatherMid);
      s.px(cx - 4 + lean, hipY + 2, gold);
      // Sculpted hourglass bodice & plum lapels
      s.taperedQuad(cx + lean, torsoY + 2, 6.0, cx + lean, hipY - 2, 4.3, coatDark, coatMid, coatHi);
      s.taperedQuad(cx + 1 + lean, torsoY + 3, 2.3, cx + 1 + lean, hipY - 2, 1.9, '#1c1318', leatherDark, leatherMid);
      s.capsule(cx - 4.5 + lean, hipY - 2, cx + 4.5 + lean, hipY - 2, 1.3, leatherDark, leatherMid, gold);
      s.px(cx + 1 + lean, hipY - 2, gold);
      // Coat filigree brass buttons
      s.hiPx((cx - 1 + lean) * 2, (torsoY + 5) * 2, gold);
      s.hiPx((cx - 1 + lean) * 2, (torsoY + 8) * 2, gold);
      s.hiPx((cx + 3 + lean) * 2, (torsoY + 5) * 2, gold);
      s.hiPx((cx + 3 + lean) * 2, (torsoY + 8) * 2, gold);
      // High flared witch collar with silver piping
      s.tri(cx - 7 + lean, torsoY - 2, cx - 2 + lean, torsoY + 3, cx - 5 + lean, torsoY + 4, coatMid);
      s.tri(cx + 7 + lean, torsoY - 2, cx + 2 + lean, torsoY + 3, cx + 5 + lean, torsoY + 4, coatHi);
      s.hiLine((cx - 7 + lean) * 2, (torsoY - 2) * 2, (cx - 2 + lean) * 2, (torsoY + 3) * 2, '#b97ec4', 1);
      s.hiLine((cx + 7 + lean) * 2, (torsoY - 2) * 2, (cx + 2 + lean) * 2, (torsoY + 3) * 2, '#b97ec4', 1);
    }, '#130b17');

    // Layer 6: 3/4 Pale Porcelain Face, Two Amber-Gold Eyes & Asymmetric Wavy Raven Locks (zero boxy helmet!)
    pb.drawLayer((s) => {
      s.rect(cx - 1 + lean, torsoY - 2, 4, 3, skinSh);
      s.line(cx - 1 + lean, torsoY - 1, cx + 2 + lean, torsoY - 1, '#120d14', 1); // velvet choker
      s.shadedOval(cx - 2 + lean, headY + 6, 5.8, 6.5, hairDeep, hairDark, hairMid);
      draw3QuarterFace(s, cx + lean, headY + 2, skinSh, skinMid, skin, '#e59917', hairDeep, '#701a3c');
      // Voluminous off-center parted raven hair waves (arched & organic, never a flat bar!)
      s.shadedOval(cx - 1 + lean, headY + 2, 5.2, 2.4, hairDeep, hairDark, hairMid);
      s.shadedOval(cx + 3 + lean, headY + 2.5, 3.6, 2.2, hairDark, hairMid, hairHi);
      // Sweeping diagonal raven wave across upper far temple & animated cascading side-tresses!
      const vLock = Math.round(Math.sin(hairPhase) * 1.1 + hairSweep * 0.1);
      s.line(cx + 1 + lean, headY + 2, cx + 6 + lean + vLock, headY + 5, hairDark, 2);
      s.line(cx + 2 + lean, headY + 1, cx + 5 + lean + vLock, headY + 3, hairHi, 1);
      drawFlowingStrand(
        s,
        cx - 4 + lean,
        headY + 4,
        5,
        2.5,
        1.8,
        hairSweep * 0.55,
        hairLift * 0.65,
        hairWave * 0.9,
        hairPhase + 0.9,
        hairDeep,
        hairDark,
        hairHi
      );
    }, '#110c17');

    // Layer 7: Near Right Arm & Curved Silver Ritual Seax Dagger (matching reference turnaround!)
    pb.drawLayer((s) => {
      const shX = cx - 4 + lean;
      const shY = torsoY + 4;
      if (frame === 'bellCast' || frame === 'bellCastWind') {
        s.capsule(shX, shY, cx + 8, torsoY - 10, 1.9, coatDark, coatMid, coatHi);
        s.shadedOval(
          cx + 9,
          torsoY - 14,
          frame === 'bellCast' ? 4.8 : 3.8,
          frame === 'bellCast' ? 4.8 : 3.8,
          '#581c87',
          '#c084fc',
          '#f3e8ff'
        );
      } else if (frame === 'attack1Wind' || frame === 'attack2Wind' || frame === 'attack3Wind' || frame === 'heavyWind') {
        const hx = cx - 9 + lean;
        const hy = torsoY - 2;
        s.capsule(shX, shY, hx, hy, 1.9, coatDark, coatMid, coatHi);
        drawArticulatedSword(s, hx, hy, hx - 12, hy - 10, '#94a3b8', '#e2e8f0', auraColor, false, true);
      } else if (frame === 'attack1' || frame === 'attack3' || frame === 'heavyHit') {
        const hx = cx + 14 + lean;
        const hy = torsoY + 5;
        s.capsule(shX, shY, hx, hy, 1.9, coatDark, coatMid, coatHi);
        drawArticulatedSword(s, hx, hy, hx + 18, hy - 2, '#94a3b8', '#e2e8f0', auraColor, false, true);
      } else {
        const elbX = cx - 8 + lean;
        const elbY = torsoY + 8;
        const hx = cx - 12 + lean;
        const hy = torsoY + 11;
        s.capsule(shX, shY, elbX, elbY, 1.9, coatDark, coatMid, coatHi);
        s.capsule(elbX, elbY, hx, hy, 1.7, coatDeep, coatDark, coatMid);
        s.oval(hx, hy, 1.4, 1.4, skinMid);
        drawArticulatedSword(s, hx, hy, hx - 13, hy + 6, '#8596ab', '#e2e8f0', auraColor, false, true);
      }
    }, '#120b17');
  }

  pb.applyOutline('#120d0a');
  const canvas = pb.toCanvas();
  heroSpriteCache.set(key, canvas);
  return canvas;
}

// ==================== 72x72 ENEMY & 100x92 BOSS ARTICULATED SPRITE BAKER ====================
export function getEnemySpriteCanvas(
  kind: EnemyKind,
  frameIdx: number,
  windup: boolean,
  shielded = false
): HTMLCanvasElement {
  const f = frameIdx % 4;
  const key = `v4_${kind}_${f}_${windup ? 1 : 0}_${shielded ? 1 : 0}`;
  const cached = enemySpriteCache.get(key);
  if (cached) return cached;

  const isBig = kind.startsWith('boss');
  const w = isBig ? 100 : 72;
  const h = isBig ? 92 : 72;
  const pb = new PixelBuffer(w, h);
  const cx = Math.floor(w / 2);
  const by = h - 4;

  const stride = [
    { s: -6, b: 0 },
    { s: -2, b: -1 },
    { s: 6, b: 0 },
    { s: 2, b: 1 },
  ][f];
  const step = stride.s;
  const bob = stride.b;

  if (kind === 'brigand' || kind === 'deserter') {
    const isValen = kind === 'deserter';
    const armorDark = isValen ? '#4f1111' : '#382a1e';
    const armorMid = isValen ? '#8c1d1d' : '#5e4735';
    const armorHi = isValen ? '#bd3333' : '#85664d';
    const helmDark = isValen ? '#334155' : '#2e241c';
    const helmMid = isValen ? '#64748b' : '#4a3a2e';
    const helmHi = isValen ? '#cbd5e1' : '#6e5846';

    pb.drawLayer((s) => {
      s.taperedQuad(cx - 3, by - 36 + bob, 4, cx - 12, by - 12, 7, '#1a130f', '#2b2019', armorDark);
    }, '#120d0a');
    pb.drawLayer((s) => {
      drawArticulatedLeg(s, cx + 3, by - 18, cx + 4 - step, by - 2, 2.3, '#211914', '#33271f', '#47372c', '#1c130e', '#2e2017', '#453124');
    }, '#140e0a');
    pb.drawLayer((s) => {
      drawArticulatedLeg(s, cx - 3, by - 18, cx - 5 + step, by, 2.4, '#2b211a', '#403127', '#574436', '#241811', '#3b291d', '#543c2b', '#8c623e');
    }, '#140e0a');

    pb.drawLayer((s) => {
      s.taperedQuad(cx, by - 35 + bob, 7.2, cx, by - 18 + bob, 5.6, armorDark, armorMid, armorHi);
      s.capsule(cx - 6, by - 19 + bob, cx + 6, by - 19 + bob, 1.5, '#2b1c11', '#523620', '#c99432');
    }, '#140f0c');

    pb.drawLayer((s) => {
      draw3QuarterFace(s, cx, by - 47 + bob, '#8f6349', '#bd8b6c', '#d9a989', windup ? '#ef4444' : '#eab308', '#291c14');
      s.shadedOval(cx, by - 46 + bob, 6.8, 3.0, helmDark, helmMid, helmHi);
      s.line(cx - 5, by - 44 + bob, cx + 6, by - 44 + bob, helmDark, 1);
    }, '#14100d');

    pb.drawLayer((s) => {
      const shX = cx + 2;
      const shY = by - 32 + bob;
      if (windup) {
        s.capsule(shX, shY, cx - 2, by - 46, 2.1, armorDark, armorMid, armorHi);
        drawArticulatedSword(s, cx - 2, by - 46, cx - 7, by - 64, '#94a3b8', '#e2e8f0', '#ef4444', true);
      } else {
        s.capsule(shX, shY, cx + 11, by - 27 + bob, 2.1, armorDark, armorMid, armorHi);
        drawArticulatedSword(s, cx + 11, by - 27 + bob, cx + 30, by - 24 + bob, '#94a3b8', '#e2e8f0', '#eab308', true);
      }
    }, '#14100d');
  } else if (kind === 'crossbowman') {
    pb.drawLayer((s) => {
      s.taperedQuad(cx - 4, by - 35 + bob, 4, cx - 13, by - 13, 6.5, '#330c0c', '#571515', '#7f1d1d');
    }, '#170808');
    pb.drawLayer((s) => {
      drawArticulatedLeg(s, cx + 3, by - 17, cx + 4 - Math.round(step * 0.6), by - 2, 2.2, '#1f242d', '#333b4a', '#475569', '#1c1510', '#33261d', '#4d3a2c');
    }, '#12151c');
    pb.drawLayer((s) => {
      drawArticulatedLeg(s, cx - 3, by - 17, cx - 4 + Math.round(step * 0.6), by, 2.3, '#282f3b', '#3f495c', '#64748b', '#261c15', '#423125', '#5e4736', '#94a3b8');
    }, '#12151c');

    pb.drawLayer((s) => {
      s.taperedQuad(cx, by - 34 + bob, 6.8, cx, by - 17 + bob, 5.4, '#283240', '#475569', '#64748b');
      s.shadedOval(cx + 1, by - 42 + bob, 5.6, 5.6, '#334155', '#64748b', '#b6c4d4');
      s.rect(cx, by - 43 + bob, 6, 2, '#0f172a');
      s.px(cx + 1, by - 43 + bob, windup ? '#fef08a' : '#ef4444');
      s.px(cx + 5, by - 43 + bob, windup ? '#fef08a' : '#ef4444');
    }, '#121720');

    // Articulated arms aiming heavy steel-prod Arbalest Crossbow
    pb.drawLayer((s) => {
      const aimY = by - 30 + bob;
      s.capsule(cx + 2, by - 31 + bob, cx + 12, aimY + 1, 2.0, '#334155', '#475569', '#94a3b8');
      s.capsule(cx + 5, aimY, cx + 23, aimY, 1.8, '#422614', '#6e4226', '#965c37');
      s.capsule(cx + 20, aimY - 9, cx + 23, aimY + 9, 1.2, '#475569', '#94a3b8', '#e2e8f0');
      s.line(cx + 11, aimY - 1, cx + 29, aimY - 1, windup ? '#fef08a' : '#cbd5e1', 2);
      if (windup) {
        s.px(cx + 30, aimY - 1, '#ef4444');
      }
    }, '#14171f');
  } else if (kind === 'shieldbearer') {
    pb.drawLayer((s) => {
      drawArticulatedLeg(s, cx + 4, by - 18, cx + 4 - Math.round(step * 0.5), by - 2, 2.7, '#1e293b', '#334155', '#475569', '#0f172a', '#1e293b', '#475569');
    }, '#0f151f');
    pb.drawLayer((s) => {
      drawArticulatedLeg(s, cx - 4, by - 18, cx - 5 + Math.round(step * 0.5), by, 2.8, '#334155', '#475569', '#64748b', '#1e293b', '#334155', '#64748b', '#c99432');
    }, '#0f151f');

    pb.drawLayer((s) => {
      s.taperedQuad(cx, by - 37 + bob, 8.2, cx, by - 18 + bob, 6.5, '#1e293b', '#475569', '#94a3b8');
      s.shadedOval(cx - 6, by - 34 + bob, 3.6, 3.2, '#1e293b', '#64748b', '#b6c4d4');
      s.shadedOval(cx + 1, by - 44 + bob, 6.0, 5.8, '#334155', '#64748b', '#b6c4d4');
      s.rect(cx + 1, by - 45 + bob, 6, 2, '#0f172a');
      s.px(cx + 2, by - 45 + bob, '#fbbf24');
      s.px(cx + 5, by - 45 + bob, '#fbbf24');
    }, '#0f151f');

    pb.drawLayer((s) => {
      if (windup) {
        s.capsule(cx - 2, by - 32 + bob, cx - 7, by - 47, 2.2, '#334155', '#64748b', '#b6c4d4');
        drawArticulatedSword(s, cx - 7, by - 47, cx - 10, by - 64, '#94a3b8', '#e2e8f0', '#eab308', true);
      } else {
        s.capsule(cx + 3, by - 28 + bob, cx + 14, by - 27 + bob, 2.2, '#334155', '#64748b', '#b6c4d4');
        drawArticulatedSword(s, cx + 14, by - 27 + bob, cx + 31, by - 27 + bob, '#94a3b8', '#e2e8f0', '#eab308', true);
      }
    }, '#111722');

    if (shielded) {
      pb.drawLayer((s) => {
        const sx = cx + 11;
        s.taperedQuad(sx, by - 40 + bob, 5.5, sx, by - 5 + bob, 5.0, '#1e293b', '#64748b', '#b6c4d4');
        s.taperedQuad(sx, by - 37 + bob, 3.6, sx, by - 8 + bob, 3.2, '#4f1111', '#7f1d1d', '#b91c1c');
        s.shadedOval(sx + 1, by - 23 + bob, 2.4, 3.5, '#92611c', '#d9a441', '#fde047');
      }, '#0f151f');
    }
  } else if (kind === 'collegiumAcolyte') {
    // Layered Hooded Collegium Pyromancer with internal sel-out seams & glowing flame orb
    pb.drawLayer((s) => {
      s.taperedQuad(cx, by - 22 + bob, 5.4, cx, by, 10.6, '#210b19', '#451632', '#6e234e');
      s.line(cx - 8, by - 1, cx + 8, by - 1, '#c99432', 1);
    }, '#14060f');
    pb.drawLayer((s) => {
      s.taperedQuad(cx, by - 36 + bob, 6.4, cx, by - 21 + bob, 4.8, '#2e1023', '#5c1f42', '#8a2e5c');
      s.line(cx + 1, by - 35 + bob, cx + 2, by - 2, '#c99432', 1);
      s.capsule(cx - 4, by - 20 + bob, cx + 5, by - 20 + bob, 1.3, '#2b1a12', '#523424', '#c99432');
    }, '#14060f');

    pb.drawLayer((s) => {
      // Pointed witch cowl with deep shadow & twin amber eyes
      s.shadedOval(cx, by - 42 + bob, 5.8, 5.6, '#210b19', '#451632', '#752754');
      s.tri(cx - 6, by - 43 + bob, cx + 5, by - 43 + bob, cx - 4, by - 57 + bob, '#6e234e');
      s.oval(cx + 2, by - 42 + bob, 3.6, 3.6, '#0d060a');
      s.px(cx + 1, by - 42 + bob, windup ? '#ef4444' : '#f59e0b');
      s.px(cx + 4, by - 42 + bob, windup ? '#ef4444' : '#fbbf24');
    }, '#14060f');

    pb.drawLayer((s) => {
      const orbY = by - 34 + (f % 2 === 0 ? -2 : 1);
      s.capsule(cx + 2, by - 33 + bob, cx + 12, orbY + 3, 2.2, '#2e1023', '#5c1f42', '#8a2e5c');
      s.oval(cx + 13, orbY + 3, 1.4, 1.3, '#d9a482');
      const r = windup ? 4.4 : 3.0;
      s.oval(cx + 18, orbY, r, r + 0.8, '#b91c1c');
      s.tri(cx + 18 - r, orbY, cx + 18 + r, orbY, cx + 18, orbY - r * 2.1, '#ea580c');
      s.oval(cx + 18, orbY, r * 0.52, r * 0.52, '#f59e0b');
      s.px(cx + 18, orbY, '#fde047');
    }, '#14060f');
  } else if (kind === 'bellCultist') {
    // IRON CHOIR BELL-RINGER (drawLayer sel-out robes, cage-mitre helm & chained censer bell!)
    pb.drawLayer((s) => {
      s.taperedQuad(cx, by - 22 + bob, 5.6, cx, by, 10.4, '#141820', '#252c38', '#3b4659');
      s.line(cx - 8, by - 1, cx + 8, by - 1, '#475569', 1);
    }, '#0b0e14');
    pb.drawLayer((s) => {
      s.taperedQuad(cx, by - 36 + bob, 6.6, cx, by - 21 + bob, 5.0, '#1b202b', '#30394a', '#475569');
      s.line(cx + 1, by - 35 + bob, cx + 3, by - 2, '#991b1b', 2);
      s.line(cx + 2, by - 35 + bob, cx + 4, by - 2, '#c99432', 1);
    }, '#0b0e14');

    pb.drawLayer((s) => {
      // Tall Iron Choir cage-mitre helm with vertical iron bars & twin cyan glints
      s.taperedQuad(cx, by - 53 + bob, 3.8, cx, by - 38 + bob, 5.4, '#1e293b', '#475569', '#8596ab');
      s.rect(cx - 2, by - 46 + bob, 6, 3, '#090d14');
      s.line(cx - 1, by - 50 + bob, cx - 1, by - 40 + bob, '#334155', 1);
      s.line(cx + 3, by - 50 + bob, cx + 3, by - 40 + bob, '#334155', 1);
      s.px(cx + 1, by - 45 + bob, '#38bdf8');
      s.px(cx + 4, by - 45 + bob, '#38bdf8');
    }, '#0b0e14');

    pb.drawLayer((s) => {
      const bx = windup ? cx + 19 : cx + 15;
      const bellY = windup ? by - 44 : by - 26 + bob;
      s.capsule(cx + 4, by - 33 + bob, bx - 3, bellY - 6, 2.1, '#1b202b', '#30394a', '#475569');
      s.line(bx - 2, bellY - 6, bx, bellY - 4, '#94a3b8', 1);
      s.taperedQuad(bx, bellY - 4, 2.2, bx, bellY + 4, 5.4, '#6e4410', '#c99432', '#eab308');
      s.line(bx - 5, bellY + 3, bx + 5, bellY + 3, '#784d12', 1);
      s.px(bx, bellY + 5, '#e2e8f0');
      if (windup) {
        s.line(bx - 7, bellY - 2, bx - 7, bellY + 3, '#38bdf8', 1);
        s.line(bx + 7, bellY - 2, bx + 7, bellY + 3, '#38bdf8', 1);
        s.px(bx, bellY - 7, '#7dd3fc');
      }
    }, '#0b0e14');
  } else if (kind === 'fenLeech') {
    // Segmented Salt-Fen Chitin Skitterer with articulated legs, dorsal plates & curved ivory pincers
    const crouch = f % 2 === 0 ? 0 : -2;
    pb.drawLayer((s) => {
      for (let leg = -2; leg <= 2; leg++) {
        const lx = cx + leg * 6;
        const fx = lx + (leg % 2 === 0 ? step : -step);
        const kneeX = (lx + fx) * 0.5 + 1.5;
        const kneeY = by - 9 + crouch;
        s.capsule(lx, by - 12 + crouch, kneeX, kneeY, 1.4, '#111c17', '#1f362c', '#315445');
        s.capsule(kneeX, kneeY, fx, by, 1.2, '#0d1411', '#1a2e25', '#2a4a3c');
      }
    }, '#0b1410');
    pb.drawLayer((s) => {
      // Three overlapping dorsal chitin carapace plates
      s.shadedOval(cx - 8, by - 13 + crouch, 9.5, 6.2, '#10241b', '#1e4234', '#2e634e');
      s.shadedOval(cx + 1, by - 14 + crouch, 9.5, 7.0, '#132920', '#234a3a', '#38735b');
      s.shadedOval(cx + 10, by - 14 + crouch, 7.2, 5.8, '#173025', '#295744', '#42856a');
      // Subtle bioluminescent dorsal spines embedded cleanly in ridge
      for (let sp = -7; sp <= 7; sp += 5) {
        s.tri(cx + sp - 2, by - 19 + crouch, cx + sp + 2, by - 19 + crouch, cx + sp - 1, by - 25 + crouch, '#0d9488');
        s.px(cx + sp - 1, by - 24 + crouch, '#2dd4bf');
      }
    }, '#0c1712');
    pb.drawLayer((s) => {
      // Dark head shield, twin ruby eyes & curved ivory mandibles
      s.shadedOval(cx + 14, by - 13 + crouch, 4.5, 4.2, '#0c1410', '#182921', '#264034');
      s.px(cx + 13, by - 15 + crouch, '#ef4444');
      s.px(cx + 16, by - 14 + crouch, '#f59e0b');
      s.capsule(cx + 15, by - 11 + crouch, cx + 22, by - 9 + crouch, 1.3, '#78716c', '#a8a29e', '#d6d3d1');
      s.capsule(cx + 22, by - 9 + crouch, cx + 24, by - 12 + crouch, 1.0, '#a8a29e', '#d6d3d1', '#e7e5e4');
    }, '#0b1410');
  } else if (kind === 'wisp' || kind === 'wraith') {
    // Rich Spectral Cloister Phantom / Hollow Shade (no solid white head blowout!)
    const isShade = kind === 'wraith';
    const floatY = Math.round(Math.sin((f / 4) * Math.PI * 2) * 4) - 8;
    const deep = isShade ? '#1c0829' : '#08332f';
    const outer = isShade ? '#3b1254' : '#0d544f';
    const mid = isShade ? '#6b21a8' : '#0f766e';
    const hi = isShade ? '#a855f7' : '#2dd4bf';
    const eyeCol = windup ? '#ef4444' : isShade ? '#f59e0b' : '#5eead4';

    pb.drawLayer((s) => {
      // Tattered multi-ribbon floating lower cloak tails
      s.tri(cx - 10, by - 25 + floatY, cx + 4, by - 25 + floatY, cx - 8 + step, by - 3 + floatY, deep);
      s.tri(cx - 2, by - 25 + floatY, cx + 10, by - 25 + floatY, cx + 6 - step, by - 5 + floatY, outer);
      s.tri(cx - 5, by - 24 + floatY, cx + 5, by - 24 + floatY, cx + Math.round(step * 0.4), by - 9 + floatY, mid);
    }, deep);

    pb.drawLayer((s) => {
      // Hooded spectral mantle + recessed dark void face with twin piercing eyes
      s.shadedOval(cx, by - 33 + floatY, isShade ? 10 : 8.5, isShade ? 12 : 10, outer, mid, hi);
      s.oval(cx + 2, by - 33 + floatY, 4.2, 4.6, '#09070d');
      s.px(cx + 1, by - 34 + floatY, eyeCol);
      s.px(cx + 4, by - 34 + floatY, eyeCol);
      s.px(cx + 4, by - 33 + floatY, '#d8e0e8');
    }, deep);

    if (isShade) {
      pb.drawLayer((s) => {
        s.capsule(cx + 5, by - 28 + floatY, cx + 19, by - 24 + floatY, 1.5, outer, mid, hi);
        s.line(cx + 19, by - 24 + floatY, cx + 23, by - 22 + floatY, '#cbd5e1', 1);
        s.capsule(cx + 5, by - 23 + floatY, cx + 18, by - 18 + floatY, 1.4, outer, mid, hi);
        s.line(cx + 18, by - 18 + floatY, cx + 22, by - 16 + floatY, '#cbd5e1', 1);
      }, deep);
    }
  } else if (kind === 'ghoul') {
    // Hunched Cellar Ghoul with articulated limbs, crypt rags & embedded bone spine nodules
    pb.drawLayer((s) => {
      drawArticulatedLeg(s, cx + 4, by - 16, cx + 5 - step, by - 2, 2.2, '#252b1f', '#3a4231', '#4f5943', '#1d2118', '#313829', '#464f3b');
    }, '#151912');
    pb.drawLayer((s) => {
      drawArticulatedLeg(s, cx - 5, by - 16, cx - 6 + step, by, 2.3, '#2f3627', '#464f3b', '#5e6b4f', '#252b1f', '#3a4231', '#525e45');
    }, '#151912');
    pb.drawLayer((s) => {
      // Tattered brown loin-rag & hunched muscular spine with shaded bone nodules
      s.taperedQuad(cx - 2, by - 20 + bob, 5.5, cx - 3, by - 12 + bob, 6.2, '#291f18', '#423328', '#5c4738');
      s.capsule(cx - 7, by - 21 + bob, cx + 6, by - 29 + bob, 6.0, '#2d3626', '#48543d', '#647556');
      s.shadedOval(cx - 4, by - 31 + bob, 2.2, 2.5, '#57534e', '#a8a29e', '#d6d3d1');
      s.shadedOval(cx + 1, by - 33 + bob, 2.2, 2.5, '#57534e', '#a8a29e', '#d6d3d1');
    }, '#181c14');
    pb.drawLayer((s) => {
      // Gaunt ghoul head with red eye & jagged jaw
      s.shadedOval(cx + 11, by - 30 + bob, 6.0, 5.2, '#38422f', '#57664a', '#768a65');
      s.rect(cx + 13, by - 32 + bob, 3, 2, '#dc2626');
      s.px(cx + 14, by - 32 + bob, '#fca5a5');
      s.line(cx + 10, by - 27 + bob, cx + 15, by - 27 + bob, '#1c1917', 1);
      s.px(cx + 12, by - 27 + bob, '#d6d3d1');
      s.px(cx + 14, by - 27 + bob, '#d6d3d1');
    }, '#181c14');
    pb.drawLayer((s) => {
      const clawY = windup ? by - 42 : by - 18 + bob;
      s.capsule(cx + 6, by - 27 + bob, cx + 19, clawY, 2.1, '#2d3626', '#48543d', '#647556');
      s.line(cx + 19, clawY, cx + 27, clawY + 3, '#cbd5e1', 2);
      s.line(cx + 18, clawY + 3, cx + 25, clawY + 6, '#94a3b8', 1);
    }, '#181c14');
  } else if (kind === 'husk' || kind === 'automaton') {
    // Heavy Articulated Relic Construct / Bronze Automaton with iron-grated core & beveled hammer
    const isAuto = kind === 'automaton';
    const pDark = isAuto ? '#4a2e10' : '#1e293b';
    const pMid = isAuto ? '#8f5d24' : '#475569';
    const pHi = isAuto ? '#d49548' : '#94a3b8';
    const coreDark = isAuto ? '#9a3412' : '#0f766e';
    const coreHi = isAuto ? '#fb923c' : '#2dd4bf';

    pb.drawLayer((s) => {
      drawArticulatedLeg(s, cx + 5, by - 19, cx + 6 - step, by - 2, 2.8, pDark, pMid, pHi, '#171717', pDark, pMid);
    }, '#120e0b');
    pb.drawLayer((s) => {
      drawArticulatedLeg(s, cx - 5, by - 19, cx - 6 + step, by, 2.9, pDark, pMid, pHi, pDark, pMid, pHi);
    }, '#120e0b');

    pb.drawLayer((s) => {
      // Riveted construct cuirass & recessed iron-grated reactor core
      s.taperedQuad(cx, by - 40 + bob, 10.6, cx, by - 19 + bob, 7.2, pDark, pMid, pHi);
      s.shadedOval(cx + 2, by - 30 + bob, 4.4, 4.4, coreDark, coreHi, '#fef08a');
      s.line(cx, by - 33 + bob, cx, by - 27 + bob, pDark, 1);
      s.line(cx + 4, by - 33 + bob, cx + 4, by - 27 + bob, pDark, 1);
      s.shadedOval(cx - 10, by - 37 + bob, 4.6, 4.0, pDark, pMid, pHi);
      s.shadedOval(cx + 10, by - 37 + bob, 4.6, 4.0, pDark, pMid, pHi);
    }, '#120e0b');

    pb.drawLayer((s) => {
      // Riveted visor turret head
      s.taperedQuad(cx, by - 51 + bob, 5.0, cx, by - 41 + bob, 6.0, pDark, pMid, pHi);
      s.rect(cx - 2, by - 46 + bob, 7, 2, '#0f172a');
      s.line(cx - 1, by - 46 + bob, cx + 4, by - 46 + bob, coreHi, 1);
    }, '#120e0b');

    pb.drawLayer((s) => {
      // Articulated hammer arm + beveled Construct Maul
      if (windup) {
        s.capsule(cx + 9, by - 36 + bob, cx + 2, by - 52, 2.5, pDark, pMid, pHi);
        s.capsule(cx + 2, by - 52, cx - 4, by - 64, 1.4, '#475569', '#8596ab', '#cbd5e1');
        s.taperedQuad(cx - 4, by - 68, 5.8, cx - 4, by - 59, 4.8, pDark, pMid, pHi);
        s.line(cx - 9, by - 67, cx + 1, by - 67, coreHi, 1);
      } else {
        s.capsule(cx + 9, by - 35 + bob, cx + 16, by - 28 + bob, 2.5, pDark, pMid, pHi);
        s.capsule(cx + 14, by - 28 + bob, cx + 29, by - 26 + bob, 1.4, '#475569', '#8596ab', '#cbd5e1');
        s.taperedQuad(cx + 28, by - 34 + bob, 4.2, cx + 28, by - 19 + bob, 4.2, pDark, pMid, pHi);
        s.line(cx + 31, by - 32 + bob, cx + 31, by - 21 + bob, coreHi, 1);
      }
    }, '#120e0b');
  } else if (kind === 'bossHound') {
    // 100x92 ARTICULATED DIRE MIRE-HOUND BOSS (neat anchored fangs inside open jaw + shaded spine plates!)
    pb.drawLayer((s) => {
      s.capsule(cx - 18, by - 22, cx - 21 + step * 1.8, by - 2, 3.2, '#1f1511', '#36251e', '#4d352b');
      s.capsule(cx + 12, by - 22, cx + 13 - step * 1.8, by - 2, 3.4, '#291c16', '#422e25', '#5c4033');
    }, '#140c09');

    pb.drawLayer((s) => {
      // Barbed wolf tail, muscular haunch & shoulder mane with embedded jagged dorsal plates
      s.capsule(cx - 24, by - 34 + bob, cx - 39, by - 45 + bob, 2.3, '#1f1511', '#3b2921', '#593e32');
      s.tri(cx - 40, by - 47 + bob, cx - 36, by - 42 + bob, cx - 44, by - 49 + bob, '#78716c');
      s.shadedOval(cx - 8, by - 31 + bob, 16, 12, '#261b15', '#422f26', '#5e4437');
      s.shadedOval(cx + 10, by - 34 + bob, 17, 14, '#2e2019', '#4d372c', '#6e5040');
      for (let sp = -18; sp <= 10; sp += 7) {
        s.tri(cx + sp, by - 44 + bob, cx + sp + 6, by - 44 + bob, cx + sp + 2, by - 55 + bob, '#6b655e');
        s.line(cx + sp + 2, by - 54 + bob, cx + sp + 5, by - 44 + bob, '#a8a29e', 1);
      }
    }, '#140c09');

    pb.drawLayer((s) => {
      s.capsule(cx - 8, by - 22, cx - 8 - step * 1.8, by, 3.3, '#291c16', '#422e25', '#5c4033');
      s.capsule(cx + 21, by - 22, cx + 23 + step * 1.8, by, 3.6, '#36251e', '#523a2e', '#705040');
    }, '#140c09');

    pb.drawLayer((s) => {
      // Snarling Iron-Clad Wolf Skull & Anchored Jaw with Ivory Fangs Inside Mouth!
      s.shadedOval(cx + 24, by - 42 + bob, 12, 10, '#2e2019', '#523b2f', '#735343');
      // Dark open maw interior
      s.rect(cx + 27, by - 39 + bob, 15, 7, '#14090b');
      // Upper snout & armored nose bridge
      s.capsule(cx + 27, by - 42 + bob, cx + 41, by - 40 + bob, 3.8, '#261b15', '#453127', '#735343');
      // Lower hinged jaw cleanly framing mouth below teeth
      s.capsule(cx + 26, by - 32 + bob, cx + 39, by - 31 + bob, 2.5, '#1f1511', '#3b2921', '#593e32');
      // Two crisp upper fangs + two lower fangs strictly INSIDE the dark maw!
      for (const fx of [31, 37]) {
        s.tri(cx + fx, by - 38 + bob, cx + fx + 3, by - 38 + bob, cx + fx + 1, by - 34 + bob, '#e2d7c3');
        s.tri(cx + fx + 1, by - 33 + bob, cx + fx + 3, by - 33 + bob, cx + fx + 2, by - 36 + bob, '#d6cbb8');
      }
      s.tri(cx + 19, by - 50 + bob, cx + 26, by - 50 + bob, cx + 22, by - 61 + bob, '#453127');
      s.rect(cx + 28, by - 45 + bob, 4, 3, '#dc2626');
      s.px(cx + 29, by - 45 + bob, '#fbbf24');
    }, '#140c09');
  } else if (kind === 'bossInquisitor') {
    // 100x92 ARTICULATED BOSS: INQUISITOR MORVAIN (IRON CHOIR) — Choir Great-Censer Flail!
    pb.drawLayer((s) => {
      s.taperedQuad(cx - 4, by - 60 + bob, 8, cx - 22, by - 3, 18, '#140c14', '#380e1a', '#6e172b');
    }, '#0e070e');
    pb.drawLayer((s) => {
      drawArticulatedLeg(s, cx + 7, by - 26, cx + 9 - step * 1.4, by - 2, 3.4, '#0f172a', '#1e293b', '#475569', '#090d16', '#1e293b', '#475569', '#c99432');
    }, '#0b0e14');
    pb.drawLayer((s) => {
      drawArticulatedLeg(s, cx - 7, by - 26, cx - 9 + step * 1.4, by, 3.5, '#1e293b', '#334155', '#64748b', '#0f172a', '#334155', '#64748b', '#c99432');
    }, '#0b0e14');

    pb.drawLayer((s) => {
      s.taperedQuad(cx, by - 60 + bob, 14, cx, by - 26 + bob, 9.5, '#141a24', '#283242', '#475569');
      for (let ry = 34; ry <= 54; ry += 5) {
        s.line(cx - 8, by - ry + bob, cx + 8, by - ry + bob, '#c99432', 1);
      }
      s.shadedOval(cx + 1, by - 45 + bob, 5, 5, '#4c1d95', '#a855f7', '#e879f9');
      s.shadedOval(cx - 13, by - 56 + bob, 5.5, 4.8, '#141a24', '#334155', '#64748b');
      s.shadedOval(cx + 13, by - 56 + bob, 5.5, 4.8, '#1e293b', '#475569', '#94a3b8');
    }, '#0b0e14');

    pb.drawLayer((s) => {
      s.taperedQuad(cx, by - 76 + bob, 6.2, cx, by - 61 + bob, 7.8, '#1e293b', '#334155', '#64748b');
      s.tri(cx - 7, by - 76 + bob, cx + 7, by - 76 + bob, cx, by - 88 + bob, '#c99432');
      s.rect(cx - 2, by - 69 + bob, 9, 3, '#090d16');
      s.px(cx + 1, by - 68 + bob, '#e879f9');
      s.px(cx + 5, by - 68 + bob, '#e879f9');
    }, '#0b0e14');

    pb.drawLayer((s) => {
      if (windup) {
        s.capsule(cx + 11, by - 54 + bob, cx + 2, by - 74, 3.0, '#1e293b', '#475569', '#8596ab');
        s.capsule(cx + 2, by - 74, cx - 4, by - 86, 1.8, '#475569', '#8596ab', '#cbd5e1');
        s.shadedOval(cx - 5, by - 84, 6.2, 6.2, '#6e4410', '#d9a441', '#e879f9');
      } else {
        s.capsule(cx + 11, by - 54 + bob, cx + 21, by - 42 + bob, 3.0, '#1e293b', '#475569', '#8596ab');
        s.capsule(cx + 18, by - 42 + bob, cx + 40, by - 38 + bob, 1.7, '#475569', '#8596ab', '#cbd5e1');
        // Swinging Great-Censer Choir Bell on short chain!
        s.line(cx + 40, by - 38 + bob, cx + 40, by - 34 + bob, '#cbd5e1', 1);
        s.taperedQuad(cx + 40, by - 34 + bob, 2.5, cx + 40, by - 22 + bob, 6.5, '#6e4410', '#c99432', '#eab308');
        s.line(cx + 34, by - 23 + bob, cx + 46, by - 23 + bob, '#92611c', 1);
        s.oval(cx + 40, by - 20 + bob, 2.5, 2.5, '#c084fc');
      }
    }, '#0b0e14');
  } else {
    // 100x92 BESPOKE WARLORD / WARDEN / BRUTE / STALKER BOSSES (drawLayer sel-out + unique helm & weapon per boss!)
    const isBrute = kind === 'bossBrute';
    const isStalker = kind === 'bossStalker';
    const isWarden = kind === 'bossWarden';

    const armorDark = isBrute
      ? '#4d2e0e'
      : isStalker
        ? '#141221'
        : isWarden
          ? '#162b2e'
          : '#3d1212';
    const armorMid = isBrute
      ? '#8f591f'
      : isStalker
        ? '#2b2645'
        : isWarden
          ? '#2d5759'
          : '#752222';
    const armorHi = isBrute
      ? '#cf8d3c'
      : isStalker
        ? '#4f4678'
        : isWarden
          ? '#569494'
          : '#ab3838';
    const trim = isStalker ? '#f97316' : isWarden ? '#2dd4bf' : '#d9a441';

    // Layer 1: Sweeping Fur-Trimmed / Tattered Boss War-Cloak
    pb.drawLayer((s) => {
      s.taperedQuad(cx - 6, by - 58 + bob, 8, cx - 24, by - 4, 17, '#1c0808', '#381010', '#591919');
      if (kind === 'bossBrigand') {
        s.shadedOval(cx - 4, by - 58 + bob, 14, 3.2, '#4a3525', '#6e5038', '#8c694d');
      }
    }, '#120606');

    // Layer 2 & 3: Heavy Articulated Boss Greaves & Sabatons
    pb.drawLayer((s) => {
      drawArticulatedLeg(s, cx + 7, by - 26, cx + 9 - step * 1.5, by - 2, 3.6, '#1a1821', '#2d2a38', '#474257', armorDark, armorMid, armorHi, trim);
    }, '#110d14');
    pb.drawLayer((s) => {
      drawArticulatedLeg(s, cx - 8, by - 26, cx - 10 + step * 1.5, by, 3.8, '#25222e', '#3b374a', '#57526b', armorDark, armorMid, armorHi, trim);
    }, '#110d14');

    // Layer 4: Unique Chest Cuirass & Layered Pauldrons per Boss
    pb.drawLayer((s) => {
      s.taperedQuad(cx, by - 59 + bob, isBrute ? 16.5 : 15, cx, by - 26 + bob, 10.2, armorDark, armorMid, armorHi);
      if (isBrute) {
        // Volcanic Furnace Grate Chest
        s.rect(cx - 5, by - 50 + bob, 12, 11, '#291208');
        s.oval(cx + 1, by - 44 + bob, 4.5, 4.2, '#ea580c');
        for (let gx = -3; gx <= 5; gx += 4) {
          s.line(cx + gx, by - 50 + bob, cx + gx, by - 39 + bob, '#3b2416', 1);
        }
      } else {
        s.shadedOval(cx + 1, by - 44 + bob, 5.2, 5.2, armorDark, trim, '#e2e8f0');
      }
      // Tiered Pauldrons
      s.shadedOval(cx - 14, by - 55 + bob, isBrute ? 7.2 : 6.0, 5.2, armorDark, armorMid, armorHi);
      s.shadedOval(cx + 14, by - 55 + bob, isBrute ? 7.2 : 6.0, 5.2, armorDark, armorMid, armorHi);
      if (kind === 'bossBrigand' || isBrute) {
        s.tri(cx - 17, by - 59 + bob, cx - 12, by - 59 + bob, cx - 16, by - 66 + bob, '#8596ab');
        s.tri(cx + 12, by - 59 + bob, cx + 17, by - 59 + bob, cx + 16, by - 66 + bob, '#cbd5e1');
      }
    }, '#120d10');

    // Layer 5: Distinct Boss Helm Silhouette!
    pb.drawLayer((s) => {
      if (isStalker) {
        // Sleek Hooded Assassin-Knight Visor & Flowing Scarf
        s.shadedOval(cx, by - 67 + bob, 7.6, 7.2, '#141221', '#2b2645', '#4f4678');
        s.capsule(cx - 6, by - 60 + bob, cx + 6, by - 60 + bob, 2.2, '#3b1518', '#6e2329', '#96323a');
        s.rect(cx, by - 68 + bob, 7, 2, '#09070d');
        s.px(cx + 2, by - 68 + bob, '#f97316');
        s.px(cx + 5, by - 68 + bob, '#fbbf24');
      } else if (isWarden) {
        // Tall Crested Gothic Cloister Sallet Helm + Twin Teal Eyes
        s.taperedQuad(cx, by - 77 + bob, 5.2, cx, by - 60 + bob, 8.2, '#162b2e', '#2d5759', '#569494');
        s.tri(cx - 3, by - 76 + bob, cx + 3, by - 76 + bob, cx - 5, by - 87 + bob, '#2dd4bf');
        s.rect(cx, by - 67 + bob, 7, 2, '#091414');
        s.px(cx + 2, by - 67 + bob, '#5eead4');
        s.px(cx + 5, by - 67 + bob, '#5eead4');
      } else {
        // Greathelm with Curved Bull Horns (Brigand / Brute)
        s.taperedQuad(cx, by - 73 + bob, 6.8, cx, by - 60 + bob, 8.2, '#1e293b', '#475569', '#8596ab');
        // Curved inward bull horns (far stronger silhouette than straight V sticks!)
        s.capsule(cx - 7, by - 71 + bob, cx - 15, by - 76 + bob, 2.0, '#5c3c12', trim, '#d8e0e8');
        s.capsule(cx - 15, by - 76 + bob, cx - 13, by - 85 + bob, 1.5, '#784d12', '#d9a441', '#e2e8f0');
        s.capsule(cx + 7, by - 71 + bob, cx + 16, by - 76 + bob, 2.0, '#5c3c12', trim, '#d8e0e8');
        s.capsule(cx + 16, by - 76 + bob, cx + 14, by - 85 + bob, 1.5, '#784d12', '#d9a441', '#e2e8f0');
        s.rect(cx, by - 67 + bob, 7, 3, '#090d14');
        s.px(cx + 2, by - 66 + bob, '#fbbf24');
        s.px(cx + 5, by - 66 + bob, '#fbbf24');
      }
    }, '#100c14');

    // Layer 6: Unique Bespoke Boss Weapon (Zero Giant White Triangles!)
    pb.drawLayer((s) => {
      const shX = cx + 12;
      const shY = by - 53 + bob;
      if (isStalker) {
        // Twin Curved Obsidian Assassin War-Blades (Offhand reverse-grip + Main-hand sweep!)
        drawArticulatedSword(s, cx - 11, by - 40 + bob, cx - 26, by - 27 + bob, '#475569', '#94a3b8', trim, false, true);
        if (windup) {
          s.capsule(shX, shY, cx + 4, by - 72, 3.0, armorDark, armorMid, armorHi);
          drawArticulatedSword(s, cx + 4, by - 72, cx - 10, by - 88, '#475569', '#cbd5e1', trim, true, true);
        } else {
          s.capsule(shX, shY, cx + 22, by - 41 + bob, 3.0, armorDark, armorMid, armorHi);
          drawArticulatedSword(s, cx + 22, by - 41 + bob, cx + 46, by - 36 + bob, '#475569', '#cbd5e1', trim, true, true);
        }
      } else if (isWarden) {
        // Long Steel Abbey Halberd / Glaive (crescent axe head + thrusting pike!)
        const hx = windup ? cx + 4 : cx + 22;
        const hy = windup ? by - 72 : by - 42 + bob;
        const tipX = windup ? cx - 6 : cx + 47;
        const tipY = windup ? by - 89 : by - 38 + bob;
        s.capsule(shX, shY, hx, hy, 3.0, armorDark, armorMid, armorHi);
        s.capsule(hx - 6, hy + 4, tipX, tipY, 1.5, '#3b2416', '#6b4226', '#94a3b8');
        // Steel axe crescent & pike point
        s.shadedOval(tipX - 5, tipY + 4, 4.5, 6.0, '#334155', '#8596ab', '#cbd5e1');
        s.line(tipX - 2, tipY + 9, tipX, tipY + 1, trim, 1);
      } else if (isBrute) {
        // Massive Bronze Kiln War-Maul (spiked block smasher with volcanic glow slot!)
        const hx = windup ? cx + 3 : cx + 22;
        const hy = windup ? by - 72 : by - 41 + bob;
        const headX = windup ? cx - 7 : cx + 42;
        const headY = windup ? by - 84 : by - 38 + bob;
        s.capsule(shX, shY, hx, hy, 3.2, armorDark, armorMid, armorHi);
        s.capsule(hx - 4, hy + 2, headX, headY, 1.7, '#3b2416', '#5e3b24', '#8596ab');
        s.taperedQuad(headX, headY - 9, 6.5, headX, headY + 9, 6.5, '#4a2e10', '#8f5d24', '#cf8d3c');
        s.line(headX + 3, headY - 7, headX + 3, headY + 7, '#f97316', 2);
      } else {
        // Boss Brigand: Notched Executioner Broad-Cleaver Sword (proper steel bevel, zero white triangle!)
        if (windup) {
          s.capsule(shX, shY, cx + 3, by - 72, 3.2, armorDark, armorMid, armorHi);
          drawArticulatedSword(s, cx + 3, by - 72, cx - 9, by - 89, '#8596ab', '#cbd5e1', '#d9a441', true);
          s.line(cx - 5, by - 84, cx - 9, by - 82, '#334155', 2);
        } else {
          s.capsule(shX, shY, cx + 22, by - 40 + bob, 3.2, armorDark, armorMid, armorHi);
          drawArticulatedSword(s, cx + 22, by - 40 + bob, cx + 47, by - 34 + bob, '#8596ab', '#cbd5e1', '#d9a441', true);
          s.line(cx + 39, by - 38 + bob, cx + 40, by - 34 + bob, '#334155', 2);
        }
      }
    }, '#110d12');
  }

  pb.applyOutline('#120d0a');
  const canvas = pb.toCanvas();
  enemySpriteCache.set(key, canvas);
  return canvas;
}

// ==================== 80x76 ANIMATED 3/4 CAMP NPC SPRITE BAKER ====================
export function getNpcSpriteCanvas(kind: CampNpcKind, frameIdx: number): HTMLCanvasElement {
  const f = frameIdx % 2;
  const key = `v1_npc_${kind}_${f}`;
  const cached = npcSpriteCache.get(key);
  if (cached) return cached;

  const pb = new PixelBuffer(80, 76);
  const cx = 38;
  const baseY = 69;
  const bob = f === 1 ? 1 : 0;
  const hipY = baseY - 21 + bob;
  const torsoY = hipY - 15;
  const headY = torsoY - 13;

  const skinDark = '#a67458';
  const skinMid = '#ca9779';
  const skinHi = '#e3b699';

  if (kind === 'smith') {
    // Bram the Salvage Smith: burly torso, leather apron, rolled sleeves, dark beard, smithing hammer
    pb.drawLayer((s) => {
      drawArticulatedLeg(s, cx + 3, hipY + 1, cx + 6, baseY - 2, 2.7, '#29221d', '#3d332b', '#52453b', '#1c130d', '#3b2618', '#5c3c27', '#8c623e');
    }, '#140f0b');
    pb.drawLayer((s) => {
      drawArticulatedLeg(s, cx - 4, hipY + 1, cx - 6, baseY, 2.8, '#362d26', '#4d4036', '#665649', '#241810', '#4a301e', '#70492e', '#b8832c');
    }, '#140f0b');

    pb.drawLayer((s) => {
      s.taperedQuad(cx, torsoY + 1, 7.6, cx, hipY - 1, 6.2, '#8c7e68', '#b5a78e', '#d1c4aa');
      // Heavy oiled leather smith apron down to knees
      s.taperedQuad(cx, torsoY + 3, 5.2, cx, hipY + 8, 6.8, '#332014', '#573621', '#7d5033');
      s.capsule(cx - 5, hipY - 1, cx + 5, hipY - 1, 1.4, '#24160d', '#452b19', '#c99432');
      s.px(cx + 1, hipY - 1, '#eab308');
    }, '#17100b');

    pb.drawLayer((s) => {
      s.rect(cx - 2, torsoY - 2, 5, 3, skinMid);
      draw3QuarterFace(s, cx, headY + 2, skinDark, skinMid, skinHi, '#3b281c', '#261810');
      s.shadedOval(cx - 1, headY + 1, 5.4, 2.3, '#1f150f', '#38271c', '#573d2c');
      // Full smith beard & mustache
      s.line(cx, headY + 10, cx + 5, headY + 10, '#38271c', 1);
      s.shadedOval(cx + 1, headY + 13, 4.2, 3.2, '#1f150f', '#38271c', '#4f3829');
    }, '#17100b');

    // Muscular smithing hammer arm (bobs with hammer swing between frames!)
    pb.drawLayer((s) => {
      const shX = cx - 6;
      const shY = torsoY + 4;
      const handX = cx + 10;
      const handY = f === 1 ? torsoY + 3 : torsoY + 8;
      s.capsule(shX, shY, handX - 2, handY, 2.3, skinDark, skinMid, skinHi);
      s.capsule(handX, handY + 2, handX + 10, handY - 11, 1.4, '#3b2314', '#6b4126', '#8c5835');
      s.taperedQuad(handX + 10, handY - 15, 3.8, handX + 10, handY - 8, 3.8, '#283240', '#475569', '#94a3b8');
    }, '#14171f');
  } else if (kind === 'brasswright') {
    // Tamsin the Brasswright: indigo-bronze alchemist coat, brass goggles on brow, glowing bell
    pb.drawLayer((s) => {
      drawArticulatedLeg(s, cx + 2, hipY + 1, cx + 4, baseY - 2, 2.3, '#1a2030', '#2b354f', '#3f4d70', '#171110', '#38261a', '#593e2b');
    }, '#111520');
    pb.drawLayer((s) => {
      drawArticulatedLeg(s, cx - 3, hipY + 1, cx - 5, baseY, 2.4, '#232c42', '#374463', '#4e608a', '#241812', '#4a3222', '#6e4b34', '#c99432');
    }, '#111520');

    pb.drawLayer((s) => {
      s.taperedQuad(cx, hipY - 2, 5.5, cx, hipY + 9, 7.6, '#151c2b', '#26344f', '#3b5178');
      s.taperedQuad(cx, torsoY + 1, 6.2, cx, hipY - 1, 4.8, '#1e283d', '#344769', '#4c6794');
      s.capsule(cx - 5, torsoY + 3, cx + 5, hipY - 2, 1.3, '#3d2515', '#6b4227', '#c99432');
      s.capsule(cx - 5, hipY - 1, cx + 5, hipY - 1, 1.4, '#2b1b11', '#523420', '#d9a441');
    }, '#101520');

    pb.drawLayer((s) => {
      s.rect(cx - 1, torsoY - 2, 4, 3, skinMid);
      draw3QuarterFace(s, cx, headY + 2, skinDark, skinMid, skinHi, '#2563eb', '#3b2416', '#9f4e48');
      s.shadedOval(cx - 1, headY + 2, 5.6, 2.4, '#3d2112', '#69391e', '#94542f');
      s.capsule(cx - 4, headY + 3, cx - 4, headY + 10, 1.6, '#3d2112', '#69391e', '#94542f');
      // Brass-rimmed alchemist goggles pushed onto forehead!
      s.line(cx - 3, headY + 2, cx + 5, headY + 2, '#92611c', 2);
      s.oval(cx + 1, headY + 2, 1.5, 1.4, '#38bdf8');
      s.oval(cx + 4, headY + 2, 1.3, 1.2, '#7dd3fc');
    }, '#17100c');

    // Holding glowing bronze Artificial Bell in extended hand
    pb.drawLayer((s) => {
      const bx = cx + 14;
      const byBell = f === 1 ? torsoY + 2 : torsoY + 4;
      s.capsule(cx + 3, torsoY + 4, bx - 3, byBell + 2, 1.9, '#1e283d', '#344769', '#4c6794');
      s.taperedQuad(bx, byBell - 4, 1.8, bx, byBell + 3, 4.2, '#784d12', '#c99432', '#fbbf24');
      s.px(bx, byBell + 4, '#38bdf8');
    }, '#101520');
  } else if (kind === 'cook') {
    // Hobb the Camp Cook: jolly russet vest, clean off-white apron, wooden stew ladle
    pb.drawLayer((s) => {
      drawArticulatedLeg(s, cx + 3, hipY + 1, cx + 5, baseY - 2, 2.6, '#261f1a', '#3d3229', '#524438', '#1c140e', '#38271b', '#543c2a');
    }, '#17110c');
    pb.drawLayer((s) => {
      drawArticulatedLeg(s, cx - 3, hipY + 1, cx - 5, baseY, 2.7, '#332922', '#4a3c32', '#615043', '#261b12', '#473121', '#694932');
    }, '#17110c');

    pb.drawLayer((s) => {
      s.taperedQuad(cx, torsoY + 1, 7.2, cx, hipY - 1, 6.2, '#5c2214', '#8c351e', '#b54a2c');
      // Crisp parchment apron across belly
      s.taperedQuad(cx + 1, torsoY + 3, 4.4, cx + 1, hipY + 8, 5.8, '#8c806c', '#b5a891', '#cfc3ad');
      s.capsule(cx - 5, hipY - 1, cx + 5, hipY - 1, 1.3, '#3b2416', '#5e3b24', '#c99432');
    }, '#1a110c');

    pb.drawLayer((s) => {
      s.rect(cx - 1, torsoY - 2, 4, 3, skinMid);
      draw3QuarterFace(s, cx, headY + 2, skinDark, skinMid, skinHi, '#4d3b2c', '#4a3222', '#a85a4c');
      // Curly salt-pepper hair & cook headscarf band
      s.shadedOval(cx - 1, headY + 1.5, 5.4, 2.3, '#473a32', '#6e5c52', '#9c877b');
      s.line(cx - 4, headY + 3, cx + 5, headY + 3, '#b91c1c', 1);
    }, '#17100c');

    pb.drawLayer((s) => {
      const lx = cx + 13;
      const ly = f === 1 ? torsoY + 3 : torsoY + 6;
      s.capsule(cx + 3, torsoY + 4, lx - 2, ly + 2, 2.0, '#8c806c', '#b5a891', '#cfc3ad');
      s.line(lx - 1, ly + 6, lx + 6, ly - 9, '#7c4624', 2);
      s.shadedOval(lx + 6, ly - 10, 2.8, 2.0, '#4a2914', '#7c4624', '#a86538');
    }, '#17100c');
  } else {
    // Orla the Quartermaster: weathered olive guild coat, crimson sash, Charter Ledger & brass stamp
    pb.drawLayer((s) => {
      drawArticulatedLeg(s, cx + 2, hipY + 1, cx + 4, baseY - 2, 2.4, '#1e211b', '#30362b', '#434d3c', '#1a130e', '#38271b', '#543c2a');
    }, '#121410');
    pb.drawLayer((s) => {
      drawArticulatedLeg(s, cx - 3, hipY + 1, cx - 5, baseY, 2.5, '#292e24', '#3f4738', '#56614d', '#241a12', '#473121', '#694932', '#c99432');
    }, '#121410');

    pb.drawLayer((s) => {
      s.taperedQuad(cx, hipY - 2, 5.6, cx, hipY + 8, 7.2, '#222b1e', '#384732', '#526649');
      s.taperedQuad(cx, torsoY + 1, 6.4, cx, hipY - 1, 5.0, '#2e3b29', '#495c41', '#69825d');
      // Crimson Guild Charter sash across shoulder
      s.capsule(cx - 5, torsoY + 2, cx + 5, hipY - 2, 1.5, '#541010', '#8c1b1b', '#b82828');
      s.capsule(cx - 5, hipY - 1, cx + 5, hipY - 1, 1.4, '#2b1b11', '#523420', '#c99432');
    }, '#121710');

    pb.drawLayer((s) => {
      s.rect(cx - 1, torsoY - 2, 4, 3, skinMid);
      draw3QuarterFace(s, cx, headY + 2, skinDark, skinMid, skinHi, '#3b593f', '#261b12', '#8c4b47');
      // Frontier tricorn-style brimmed scout cap / pinned feather
      s.shadedOval(cx - 1, headY + 1.5, 6.2, 2.3, '#2b1e14', '#4a3524', '#6e5038');
      s.line(cx - 6, headY + 2, cx + 6, headY + 2, '#24180f', 1);
      s.tri(cx - 4, headY + 1, cx - 2, headY + 1, cx - 7, headY - 4, '#b82828');
    }, '#14100c');

    pb.drawLayer((s) => {
      const lx = cx + 11;
      const ly = f === 1 ? torsoY + 5 : torsoY + 7;
      s.capsule(cx + 3, torsoY + 4, lx - 2, ly + 1, 1.9, '#2e3b29', '#495c41', '#69825d');
      // Open Parchment Charter Ledger & gold wax seal
      s.rect(lx - 1, ly - 4, 8, 9, '#9c8e73');
      s.rect(lx, ly - 3, 6, 7, '#cfc2a7');
      s.px(lx + 4, ly + 2, '#b91c1c');
    }, '#121710');
  }

  pb.applyOutline('#120d0a');
  const canvas = pb.toCanvas();
  npcSpriteCache.set(key, canvas);
  return canvas;
}

// ==================== HD-2D / 2.5D CANVAS OVERLAY DRAW CALLS ====================
const SPRITE_SCALE = 2;

export function drawHd2dShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  radiusX: number,
  altitude: number
) {
  const scale = Math.max(0.35, 1 - altitude / 320);
  const rx = Math.max(14, radiusX * scale);
  const ry = Math.max(5, rx * 0.3);
  ctx.save();
  const grad = ctx.createRadialGradient(x, groundY + 2, 2, x, groundY + 2, rx);
  grad.addColorStop(0, 'rgba(8, 5, 4, 0.62)');
  grad.addColorStop(0.7, 'rgba(8, 5, 4, 0.28)');
  grad.addColorStop(1, 'rgba(8, 5, 4, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(x, groundY + 2, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function resolvePlayerFrameKey(p: PlayerEntity): HeroFrameKey {
  const dur = Math.max(0.05, p.actionDuration || 0.25);
  const progress = Math.max(0, Math.min(1, 1 - p.actionTimer / dur));

  if (p.action === 'hurt') return 'hurt';
  if (p.action === 'ultCast') return progress < 0.34 ? 'ultCastWind' : 'ultCast';
  if (p.action === 'aoeCast') return progress < 0.32 ? 'aoeCastWind' : 'aoeCast';
  if (p.action === 'bellCast') return progress < 0.36 ? 'bellCastWind' : 'bellCast';
  if (p.action === 'heavyFinisher') {
    return progress < 0.34 ? 'heavyWind' : progress < 0.78 ? 'heavyHit' : 'attack3Rec';
  }
  if (p.action === 'skill' || p.action === 'linkEntry' || p.action === 'counterStrike') {
    return progress < 0.26 ? 'skillWind' : 'skill';
  }
  if (p.action === 'launcher') return 'launcher';
  if (p.action === 'plunge') return 'plunge';
  if (p.action === 'attack1' || p.action === 'airAttack' || p.action === 'dashAttack') {
    return progress < 0.24 ? 'attack1Wind' : progress < 0.76 ? 'attack1' : 'attack1Rec';
  }
  if (p.action === 'attack2' || p.action === 'heavy1') {
    return progress < 0.26 ? 'attack2Wind' : 'attack2';
  }
  if (p.action === 'attack3' || p.action === 'heavy2') {
    return progress < 0.28 ? 'attack3Wind' : progress < 0.76 ? 'attack3' : 'attack3Rec';
  }
  if (p.action === 'dash') return progress < 0.4 ? 'dash' : 'dashGlide';
  if (!p.grounded) {
    if (p.vy < -180) return 'jump';
    if (p.vy < 140) return 'jumpApex';
    if (p.vy < 460) return 'fall';
    return 'fallFast';
  }
  if (p.action === 'run') {
    const idx = Math.floor(p.animTime * 13) % 6;
    return (['run0', 'run1', 'run2', 'run3', 'run4', 'run5'] as HeroFrameKey[])[idx];
  }
  const idleIdx = Math.floor(p.animTime * 3.6) % 4;
  return (['idle0', 'idle1', 'idle2', 'idle3'] as HeroFrameKey[])[idleIdx];
}

export function drawPixelAfterimage(ctx: CanvasRenderingContext2D, img: Afterimage) {
  const spr = getHeroSpriteCanvas(img.hero, 'dash', img.tint);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = img.alpha * 0.42;
  ctx.translate(Math.round(img.x), Math.round(img.y));
  ctx.scale(img.facing, 1);
  ctx.drawImage(
    spr,
    -32 * SPRITE_SCALE,
    -67 * SPRITE_SCALE,
    spr.width * SPRITE_SCALE,
    spr.height * SPRITE_SCALE
  );
  ctx.restore();
}

export function drawPixelPlayer(
  ctx: CanvasRenderingContext2D,
  p: PlayerEntity,
  auraColor: string,
  worldTime: number
) {
  const frame = resolvePlayerFrameKey(p);
  const spr = getHeroSpriteCanvas(p.hero, frame, auraColor);
  const px = Math.round(p.x);
  const py = Math.round(p.y);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(px, py);
  if (p.invulnTimer > 0 && p.action !== 'dash' && Math.floor(worldTime * 20) % 2 === 0) {
    ctx.globalAlpha = 0.5;
  }
  ctx.scale(p.facing, 1);
  ctx.drawImage(
    spr,
    -32 * SPRITE_SCALE,
    -67 * SPRITE_SCALE,
    spr.width * SPRITE_SCALE,
    spr.height * SPRITE_SCALE
  );
  ctx.restore();
}

export function drawPixelEnemy(
  ctx: CanvasRenderingContext2D,
  e: EnemyEntity,
  worldTime: number
) {
  const frameIdx = Math.floor(e.animTime * 7) % 4;
  const spr = getEnemySpriteCanvas(e.kind, frameIdx, e.state === 'windup', Boolean(e.shielded));
  const scale = e.isBoss ? 2.0 : 1.75;
  const drawW = Math.round(spr.width * scale);
  const drawH = Math.round(spr.height * scale);
  const ex = Math.round(e.x);
  const ey = Math.round(e.y);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(ex, ey);
  ctx.scale(e.facing, 1);
  if (e.hitFlash > 0) {
    ctx.filter = 'brightness(2.3)';
  }
  ctx.drawImage(spr, -Math.floor(drawW / 2), -drawH + 6, drawW, drawH);
  ctx.restore();

  if (e.state === 'windup') {
    const blink = Math.floor(worldTime * 16) % 2 === 0;
    ctx.save();
    ctx.fillStyle = blink ? '#fef08a' : '#ef4444';
    ctx.font = 'bold 20px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('!', ex, ey - drawH - 8);
    ctx.restore();
  }
}

export function drawPixelLootDrop(
  ctx: CanvasRenderingContext2D,
  drop: GroundLootDrop,
  worldTime: number,
  near: boolean
) {
  const style = RARITY_COLORS[drop.item.rarity];
  const bob = Math.sin(worldTime * 4.5 + drop.id) * 4;
  const x = Math.round(drop.x);
  const y = Math.round(drop.y);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const grad = ctx.createLinearGradient(x, y - 96, x, y);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(0.5, `${style.beam}55`);
  grad.addColorStop(1, `${style.beam}bb`);
  ctx.fillStyle = grad;
  ctx.fillRect(x - 10, y - 96, 20, 96);
  ctx.restore();

  if (near || drop.item.rarity === 'Epic' || drop.item.rarity === 'Relic') {
    ctx.save();
    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    const label = drop.item.name;
    const tw = Math.ceil(ctx.measureText(label).width) + 14;
    ctx.fillStyle = 'rgba(16, 12, 9, 0.9)';
    ctx.fillRect(Math.round(x - tw / 2), Math.round(y - 50 + bob), tw, 22);
    ctx.strokeStyle = style.border;
    ctx.lineWidth = 1;
    ctx.strokeRect(Math.round(x - tw / 2), Math.round(y - 50 + bob), tw, 22);
    ctx.fillStyle = style.text;
    ctx.fillText(label, x, Math.round(y - 35 + bob));
    ctx.restore();
  }
}

export function drawPixelProp(ctx: CanvasRenderingContext2D, prop: WorldProp, _worldTime: number) {
  const x = Math.round(prop.x);
  const y = Math.round(prop.y);
  ctx.save();
  ctx.fillStyle = '#d9a441';
  ctx.fillRect(x - 12, y - 24, 24, 24);
  ctx.restore();
}

// ==================== MULTI-LAYERED TAPERED EIYUDEN WEAPON TRAIL RENDERER ====================
function strokeTaperedCrescent(
  ctx: CanvasRenderingContext2D,
  rx: number,
  ry: number,
  a0: number,
  a1: number,
  maxWidth: number,
  color: string,
  segments = 16
) {
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  for (let i = 0; i < segments; i++) {
    const t0 = i / segments;
    const t1 = (i + 1) / segments;
    const profile = Math.sin(Math.pow(t1, 0.72) * Math.PI * 0.92);
    const w = Math.max(1, maxWidth * profile);
    const segA0 = a0 + (a1 - a0) * t0;
    const segA1 = a0 + (a1 - a0) * t1;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, segA0, segA1);
    ctx.stroke();
  }
}

export function drawPixelSlashArc(ctx: CanvasRenderingContext2D, arc: SlashArc) {
  const ratio = Math.max(0, arc.life / arc.maxLife);
  const progress = 1 - ratio;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(arc.x, arc.y);
  ctx.scale(arc.facing, 1);

  if (arc.style === 'launcher') {
    ctx.rotate(-0.48);
  } else if (arc.style === 'plunge') {
    ctx.rotate(0.55);
  }

  const sweepStart = arc.startAngle + progress * 0.35;
  const sweepEnd = arc.endAngle + progress * 0.12;
  const glowCol = arc.glowColor || arc.color;

  const drawSingleRibbon = (rotOffset = 0) => {
    ctx.save();
    if (rotOffset !== 0) ctx.rotate(rotOffset);

    ctx.globalAlpha = ratio * 0.45;
    strokeTaperedCrescent(
      ctx,
      arc.radiusX * 1.06,
      arc.radiusY * 1.06,
      sweepStart,
      sweepEnd,
      arc.thickness * 1.9 * ratio,
      glowCol,
      14
    );

    ctx.globalAlpha = Math.min(1, ratio * 1.15);
    strokeTaperedCrescent(
      ctx,
      arc.radiusX,
      arc.radiusY,
      sweepStart + 0.06,
      sweepEnd,
      arc.thickness * 1.15 * ratio,
      arc.color,
      16
    );

    ctx.globalAlpha = ratio * 0.65;
    strokeTaperedCrescent(
      ctx,
      arc.radiusX * 0.78,
      arc.radiusY * 0.78,
      sweepStart + 0.18,
      sweepEnd - 0.08,
      arc.thickness * 0.5 * ratio,
      arc.color,
      12
    );

    ctx.globalAlpha = Math.min(1, ratio * 1.3);
    strokeTaperedCrescent(
      ctx,
      arc.radiusX * 0.96,
      arc.radiusY * 0.96,
      sweepStart + 0.22,
      sweepEnd,
      Math.max(2, arc.thickness * 0.42 * ratio),
      arc.coreColor,
      14
    );

    const tipX = Math.cos(sweepEnd) * arc.radiusX * 0.96;
    const tipY = Math.sin(sweepEnd) * arc.radiusY * 0.96;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(tipX, tipY, Math.max(2, 5 * ratio), 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  };

  if (arc.style === 'spin') {
    drawSingleRibbon(-progress * 1.4);
    ctx.rotate(Math.PI);
    drawSingleRibbon(-progress * 1.4);
  } else if (arc.style === 'counter') {
    drawSingleRibbon(-0.45);
    drawSingleRibbon(0.45);
    // Crisp Bell-Step Riposte diamond impact flare at arc origin
    ctx.globalAlpha = Math.min(1, ratio * 1.4);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-22 * ratio, 0);
    ctx.lineTo(0, -10 * ratio);
    ctx.lineTo(26 * ratio, 0);
    ctx.lineTo(0, 10 * ratio);
    ctx.closePath();
    ctx.fill();
  } else if (arc.style === 'cross') {
    drawSingleRibbon(-0.35);
    drawSingleRibbon(0.45);
  } else {
    drawSingleRibbon(0);
  }

  ctx.restore();
}

export function drawPixelProjectile(ctx: CanvasRenderingContext2D, p: ProjectileEntity) {
  const x = p.x;
  const y = p.y;
  ctx.save();
  if (p.kind === 'arrow' || p.kind === 'bolt') {
    const angle = Math.atan2(p.vy, p.vx);
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const grad = ctx.createLinearGradient(-38, 0, 14, 0);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    grad.addColorStop(1, `${p.color}cc`);
    ctx.strokeStyle = grad;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-38, 0);
    ctx.lineTo(12, 0);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#e2d7c3';
    ctx.fillRect(-16, -1.5, 28, 3);
    ctx.fillStyle = p.color;
    ctx.fillRect(-18, -4, 6, 2);
    ctx.fillRect(-18, 2, 6, 2);
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(8, -5);
    ctx.lineTo(8, 5);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.globalCompositeOperation = 'lighter';
    const r = Math.max(6, p.radius);
    const g = ctx.createRadialGradient(x, y, 2, x, y, r * 2.4);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.4, p.color);
    g.addColorStop(0.75, `${p.glowColor}aa`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r * 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawHd2dAimReticle(
  ctx: CanvasRenderingContext2D,
  originX: number,
  originY: number,
  targetX: number,
  targetY: number,
  color: string,
  worldTime: number
) {
  const dx = targetX - originX;
  const dy = targetY - originY;
  const dist = Math.max(1, Math.hypot(dx, dy));
  const ux = dx / dist;
  const uy = dy / dist;
  const lineLen = Math.min(dist, 280);

  ctx.save();
  ctx.strokeStyle = `${color}88`;
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 8]);
  ctx.lineDashOffset = -worldTime * 36;
  ctx.beginPath();
  ctx.moveTo(originX + ux * 24, originY + uy * 24);
  ctx.lineTo(originX + ux * lineLen, originY + uy * lineLen);
  ctx.stroke();
  ctx.setLineDash([]);

  const rx = originX + ux * Math.min(dist, 340);
  const ry = originY + uy * Math.min(dist, 340);
  const pulse = 1 + Math.sin(worldTime * 8) * 0.1;
  ctx.translate(rx, ry);
  ctx.scale(pulse, pulse);

  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-18, 0);
  ctx.lineTo(-8, 0);
  ctx.moveTo(8, 0);
  ctx.lineTo(18, 0);
  ctx.moveTo(0, -18);
  ctx.lineTo(0, -8);
  ctx.moveTo(0, 8);
  ctx.lineTo(0, 18);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawPixelOrb(ctx: CanvasRenderingContext2D, orb: SalvageOrb, worldTime: number) {
  const x = orb.x;
  const y = orb.y;
  const color = orb.hue === 'amber' ? '#fbbf24' : orb.hue === 'silver' ? '#93c5fd' : '#fb923c';
  const pulse = 1 + Math.sin(worldTime * 10 + orb.id) * 0.2;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, 1, x, y, 14 * pulse);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.45, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, 14 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawPixelParticle(ctx: CanvasRenderingContext2D, p: Particle) {
  const ratio = Math.max(0, p.life / p.maxLife);
  ctx.save();
  ctx.globalAlpha = p.alpha * ratio;
  if (p.kind === 'ring' || p.kind === 'bellWave') {
    const r = p.size * (2.1 - ratio * 1.1);
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = p.color;
    ctx.lineWidth = (p.kind === 'bellWave' ? 7 : 4) * ratio;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    if (p.kind === 'ember' || p.kind === 'spark') {
      ctx.globalCompositeOperation = 'lighter';
    }
    const s = Math.max(2, p.size);
    ctx.translate(p.x, p.y);
    if (p.rot) ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    ctx.fillRect(Math.round(-s / 2), Math.round(-s / 2), s, s);
  }
  ctx.restore();
}

export function drawPixelFloatingNumber(ctx: CanvasRenderingContext2D, f: FloatingNumber) {
  const ratio = Math.max(0, f.life / f.maxLife);
  ctx.save();
  ctx.globalAlpha = Math.min(1, ratio * 1.6);
  ctx.font = f.isCrit
    ? 'bold 22px "Cinzel", serif'
    : 'bold 16px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(14, 10, 8, 0.92)';
  ctx.strokeText(f.text, f.x, f.y);
  ctx.fillStyle = f.color;
  ctx.fillText(f.text, f.x, f.y);
  ctx.restore();
}
