import { ARTIFICIAL_BELLS, RARITY_COLORS } from './data';
import type {
  Afterimage,
  ArtificialBellId,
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

// ==================== HIGH-DENSITY 32-BIT / HD-2D PIXEL BUFFER ====================
class PixelBuffer {
  public w: number;
  public h: number;
  private grid: (string | null)[];

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.grid = new Array(w * h).fill(null);
  }

  public px(x: number, y: number, color: string | null) {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= this.w || iy < 0 || iy >= this.h) return;
    this.grid[iy * this.w + ix] = color;
  }

  public get(x: number, y: number): string | null {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= this.w || iy < 0 || iy >= this.h) return null;
    return this.grid[iy * this.w + ix];
  }

  public rect(x: number, y: number, w: number, h: number, color: string) {
    const x0 = Math.round(x);
    const y0 = Math.round(y);
    const iw = Math.round(w);
    const ih = Math.round(h);
    for (let dy = 0; dy < ih; dy++) {
      for (let dx = 0; dx < iw; dx++) {
        this.px(x0 + dx, y0 + dy, color);
      }
    }
  }

  public ditherRect(
    x: number,
    y: number,
    w: number,
    h: number,
    colorA: string,
    colorB: string
  ) {
    const x0 = Math.round(x);
    const y0 = Math.round(y);
    const iw = Math.round(w);
    const ih = Math.round(h);
    for (let dy = 0; dy < ih; dy++) {
      for (let dx = 0; dx < iw; dx++) {
        this.px(x0 + dx, y0 + dy, (dx + dy) % 2 === 0 ? colorA : colorB);
      }
    }
  }

  public oval(cx: number, cy: number, rx: number, ry: number, color: string) {
    const x0 = Math.floor(cx - rx);
    const x1 = Math.ceil(cx + rx);
    const y0 = Math.floor(cy - ry);
    const y1 = Math.ceil(cy + ry);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const nx = (x - cx) / Math.max(0.5, rx);
        const ny = (y - cy) / Math.max(0.5, ry);
        if (nx * nx + ny * ny <= 1.0) {
          this.px(x, y, color);
        }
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
    const minX = Math.floor(Math.min(x1, x2, x3));
    const maxX = Math.ceil(Math.max(x1, x2, x3));
    const minY = Math.floor(Math.min(y1, y2, y3));
    const maxY = Math.ceil(Math.max(y1, y2, y3));
    const edge = (ax: number, ay: number, bx: number, by: number, px: number, py: number) =>
      (px - ax) * (by - ay) - (py - ay) * (bx - ax);

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const w0 = edge(x2, y2, x3, y3, x, y);
        const w1 = edge(x3, y3, x1, y1, x, y);
        const w2 = edge(x1, y1, x2, y2, x, y);
        if ((w0 >= 0 && w1 >= 0 && w2 >= 0) || (w0 <= 0 && w1 <= 0 && w2 <= 0)) {
          this.px(x, y, color);
        }
      }
    }
  }

  public line(x0: number, y0: number, x1: number, y1: number, color: string, thick = 1) {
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
        this.px(ix0, iy0, color);
      } else {
        this.rect(ix0 - half, iy0 - half, thick, thick, color);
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

  // Crisp Eiyuden / Octopath HD-2D dark ink contour outline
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
  | 'fall'
  | 'dash'
  | 'attack1'
  | 'attack2'
  | 'attack3'
  | 'launcher'
  | 'plunge'
  | 'skill'
  | 'bellCast'
  | 'hurt';

export const HERO_SPRITE_W = 76;
export const HERO_SPRITE_H = 68;

const heroSpriteCache = new Map<string, HTMLCanvasElement>();
const enemySpriteCache = new Map<string, HTMLCanvasElement>();
const bellSpriteCache = new Map<string, HTMLCanvasElement>();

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

  // Palette per bell alloy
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

  // Top hanging crown loop & yoke
  pb.oval(16, 6, 4, 3, bronzeDark);
  pb.oval(16, 6, 2, 1.5, '#140f0c');
  pb.rect(13, 8, 6, 3, bronzeMid);
  pb.rect(14, 8, 2, 2, bronzeHi);

  // Upper bell shoulder & resonant dome
  pb.oval(16, 14, 7, 5, bronzeDark);
  pb.oval(15, 14, 5.5, 4, bronzeMid);
  pb.oval(13, 13, 2.5, 2.5, bronzeHi);

  // Flared acoustic skirt
  pb.tri(9, 14, 23, 14, 26, 24, bronzeDark);
  pb.tri(9, 14, 6, 24, 26, 24, bronzeDark);
  pb.tri(10, 14, 21, 14, 23, 23, bronzeMid);
  pb.tri(10, 14, 8, 23, 23, 23, bronzeMid);

  // Specular vertical highlight band on left curvature
  pb.line(12, 11, 10, 22, bronzeHi, 2);
  pb.line(12, 12, 10, 21, gleam, 1);

  // Inscribed Brasswright / Collegium harmonic band
  pb.rect(8, 20, 16, 2, bronzeDark);
  for (let gx = 9; gx <= 22; gx += 3) {
    pb.px(gx, 20, gleam);
  }

  // Heavy flared lip & clapper tongue
  pb.rect(6, 23, 20, 3, bronzeMid);
  pb.rect(7, 23, 14, 1, bronzeHi);
  pb.oval(16, 27, 2.5, 2.5, gleam);
  pb.px(15, 26, '#ffffff');

  // Mortal-alloy flaw lines (bright resonant fracture spiderweb when ringing/cracked!)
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

// Helper to draw a gleaming multi-tone blade with hilt & aura edge
function drawDetailedSword(
  pb: PixelBuffer,
  hx: number,
  hy: number,
  tx: number,
  ty: number,
  bladeHi: string,
  bladeMid: string,
  aura: string,
  broad = false
) {
  // Blade core & fuller
  pb.line(hx, hy, tx, ty, bladeMid, broad ? 4 : 3);
  pb.line(hx, hy - 1, tx, ty - 1, bladeHi, broad ? 2 : 1);
  pb.line(
    Math.round((hx + tx) * 0.45),
    Math.round((hy + ty) * 0.45),
    tx,
    ty,
    aura,
    1
  );
  pb.px(tx, ty, '#ffffff');

  // Crossguard & brass pommel
  const dx = tx - hx;
  const dy = ty - hy;
  const len = Math.max(1, Math.hypot(dx, dy));
  const px = -dy / len;
  const py = dx / len;
  const gw = broad ? 4.5 : 3.5;
  pb.line(hx - px * gw, hy - py * gw, hx + px * gw, hy + py * gw, '#d9a441', 2);
  pb.px(hx - (dx / len) * 2, hy - (dy / len) * 2, '#f59e0b');
}

// ==================== 76x68 EIYUDEN-GRADE MULTI-FRAME HERO SPRITE BAKER ====================
export function getHeroSpriteCanvas(
  hero: HeroId,
  frame: HeroFrameKey,
  auraColor = '#d9a441'
): HTMLCanvasElement {
  const key = `${hero}_${frame}_${auraColor}`;
  const cached = heroSpriteCache.get(key);
  if (cached) return cached;

  const pb = new PixelBuffer(HERO_SPRITE_W, HERO_SPRITE_H);
  const cx = 30; // Character horizontal spine
  const baseY = 64; // Ground contact row

  // Smooth 4-frame idle & 6-frame run kinematics
  let bob = 0;
  let lean = 0;
  let legL = 0;
  let legR = 0;
  let liftL = 0;
  let liftR = 0;
  let capeWave = 0;

  if (frame === 'idle1') {
    bob = 1;
    capeWave = -1;
  } else if (frame === 'idle2') {
    bob = 1;
    capeWave = -2;
  } else if (frame === 'idle3') {
    bob = 0;
    capeWave = -1;
  } else if (frame.startsWith('run')) {
    const rIdx = Number(frame.slice(3)) || 0;
    // 6-frame fluid run stride
    const strideTable = [
      { l: -7, r: 7, ll: 2, lr: 0, b: -1, c: -4 },
      { l: -4, r: 4, ll: 0, lr: 1, b: 1, c: -5 },
      { l: 2, r: -2, ll: 0, lr: 4, b: -2, c: -3 },
      { l: 7, r: -7, ll: 0, lr: 2, b: -1, c: -4 },
      { l: 4, r: -4, ll: 1, lr: 0, b: 1, c: -5 },
      { l: -2, r: 2, ll: 4, lr: 0, b: -2, c: -3 },
    ][rIdx % 6];
    legL = strideTable.l;
    legR = strideTable.r;
    liftL = strideTable.ll;
    liftR = strideTable.lr;
    bob = strideTable.b;
    capeWave = strideTable.c;
    lean = 2;
  } else if (frame === 'jump' || frame === 'launcher') {
    bob = -4;
    legL = -4;
    legR = 4;
    liftL = 4;
    liftR = 2;
    capeWave = -3;
    lean = 1;
  } else if (frame === 'fall' || frame === 'plunge') {
    bob = -2;
    legL = -3;
    legR = 5;
    liftL = 2;
    liftR = 3;
    capeWave = -5;
    lean = frame === 'plunge' ? 3 : 0;
  } else if (frame === 'dash') {
    bob = 2;
    lean = 5;
    legL = -8;
    legR = 6;
    liftL = 2;
    capeWave = -8;
  } else if (
    frame === 'attack1' ||
    frame === 'attack2' ||
    frame === 'attack3' ||
    frame === 'skill'
  ) {
    bob = frame === 'attack3' || frame === 'skill' ? 2 : 1;
    lean = frame === 'attack3' || frame === 'skill' ? 4 : 2;
    legL = -6;
    legR = 7;
    capeWave = -5;
  } else if (frame === 'bellCast') {
    bob = -1;
    lean = 0;
    legL = -3;
    legR = 3;
    capeWave = -3;
  } else if (frame === 'hurt') {
    bob = 1;
    lean = -4;
    legL = -2;
    legR = 4;
    liftR = 2;
    capeWave = 2;
  }

  const hipY = baseY - 19 + bob;
  const torsoY = hipY - 15;
  const headY = torsoY - 14;

  if (hero === 'alina') {
    // ==================== ALINA (76x68 High-Detail Ruin-Salvager) ====================
    const cloakDeep = '#1d2636';
    const cloakDark = '#2b384e';
    const cloakMid = '#415573';
    const cloakHi = '#6780a3';
    const hairDark = '#6e2310';
    const hairMid = '#b84621';
    const hairHi = '#e8753e';
    const hairSpec = '#fca872';
    const skin = '#f5cbb0';
    const skinMid = '#dfa887';
    const skinSh = '#bd8364';
    const leatherDark = '#452c1b';
    const leatherMid = '#69452c';
    const leatherHi = '#8f6243';
    const linen = '#ebe1cf';
    const linenSh = '#c7baa3';

    // 1. Billowing Slate-Indigo Travel Cloak (multi-shaded triangular folds)
    pb.tri(
      cx - 5 + lean,
      torsoY + 1,
      cx - 16 + capeWave,
      hipY + 9,
      cx - 3 + capeWave * 0.5,
      hipY + 12,
      cloakDeep
    );
    pb.tri(
      cx - 4 + lean,
      torsoY + 2,
      cx - 13 + capeWave,
      hipY + 8,
      cx - 4 + capeWave * 0.4,
      hipY + 10,
      cloakDark
    );
    pb.line(cx - 5 + lean, torsoY + 3, cx - 12 + capeWave, hipY + 7, cloakMid, 2);
    pb.line(cx - 14 + capeWave, hipY + 8, cx - 4 + capeWave * 0.5, hipY + 11, cloakHi, 1);

    // 2. Back & Front Legs + Buckled Calf-High Ruin Boots
    const lKneeX = cx - 3 + Math.round(legL * 0.5);
    const lFootX = cx - 4 + legL;
    const lFootY = baseY - liftL;
    pb.line(cx - 3 + lean, hipY, lKneeX, hipY + 9, '#382e27', 4);
    pb.line(lKneeX, hipY + 9, lFootX, lFootY - 4, leatherDark, 4);
    pb.rect(lFootX - 2, lFootY - 5, 7, 5, '#2e1d13');
    pb.rect(lFootX - 1, lFootY - 3, 7, 3, leatherMid);

    const rKneeX = cx + 3 + Math.round(legR * 0.55);
    const rFootX = cx + 3 + legR;
    const rFootY = baseY - liftR;
    pb.line(cx + 2 + lean, hipY, rKneeX, hipY + 9, '#4f4035', 4);
    pb.line(rKneeX, hipY + 9, rFootX, rFootY - 4, leatherMid, 4);
    pb.px(rKneeX + 1, hipY + 8, leatherHi); // knee guard highlight
    pb.rect(rFootX - 2, rFootY - 5, 8, 5, leatherDark);
    pb.rect(rFootX, rFootY - 4, 6, 3, leatherHi);
    pb.px(rFootX + 1, rFootY - 5, '#d9a441'); // boot buckle

    // 3. Pleated Cream Linen Skirt Hem & Utility Salvage Belt
    pb.rect(cx - 7 + lean, hipY - 3, 15, 8, linenSh);
    pb.rect(cx - 6 + lean, hipY - 3, 13, 7, linen);
    pb.line(cx - 2 + lean, hipY - 2, cx - 3 + lean, hipY + 3, linenSh, 1);
    pb.line(cx + 3 + lean, hipY - 2, cx + 4 + lean, hipY + 3, linenSh, 1);
    // Belt + brass buckle + hip satchel
    pb.rect(cx - 7 + lean, hipY - 4, 15, 3, leatherDark);
    pb.rect(cx - 6 + lean, hipY - 4, 13, 2, leatherMid);
    pb.rect(cx + 1 + lean, hipY - 4, 3, 3, '#d9a441');
    pb.px(cx + 2 + lean, hipY - 4, '#fef08a');
    pb.rect(cx - 7 + lean, hipY - 2, 4, 4, leatherMid); // hip pouch

    // 4. Torso: Cream Linen Bloused Sleeves + Laced Leather Brigandine Corset + Slate Mantle
    pb.rect(cx - 7 + lean, torsoY + 1, 15, 12, leatherDark);
    pb.rect(cx - 6 + lean, torsoY + 2, 13, 10, leatherMid);
    pb.ditherRect(cx - 5 + lean, torsoY + 3, 10, 7, leatherMid, leatherHi);
    // Cream linen chest & lacing
    pb.rect(cx - 2 + lean, torsoY + 1, 5, 9, linen);
    pb.line(cx + lean, torsoY + 3, cx + lean, torsoY + 9, leatherDark, 1);
    // Weathered slate-blue shoulder capelet & bronze clasp
    pb.oval(cx + lean, torsoY + 1, 8.5, 3, cloakDark);
    pb.oval(cx + lean, torsoY, 7.5, 2.2, cloakMid);
    pb.line(cx - 5 + lean, torsoY - 1, cx + 5 + lean, torsoY - 1, cloakHi, 1);
    pb.rect(cx + 2 + lean, torsoY + 1, 2, 2, '#fbbf24');

    // 5. Expressive Portrait-Accurate Head & Copper-Red Braid
    pb.oval(cx + 1 + lean, headY + 6, 6, 6.5, skin);
    pb.rect(cx - 3 + lean, headY + 9, 8, 3, skinMid);
    pb.line(cx - 3 + lean, headY + 11, cx + 3 + lean, headY + 11, skinSh, 1);
    // Detailed anime/JRPG eyes (emerald-hazel iris, pupil, white catchlight)
    pb.rect(cx + 2 + lean, headY + 5, 3, 3, '#1a120e');
    pb.rect(cx + 3 + lean, headY + 6, 2, 2, '#4d8c75');
    pb.px(cx + 2 + lean, headY + 5, '#ffffff');
    pb.line(cx + 1 + lean, headY + 4, cx + 4 + lean, headY + 4, hairDark, 1); // brow
    pb.px(cx + 3 + lean, headY + 8, '#e3967d'); // freckled blush
    pb.px(cx + 1 + lean, headY + 8, '#c9866b');

    // Parted copper-red hair crown, bangs & iconic thick shoulder braid!
    pb.oval(cx + lean, headY + 1, 7.5, 3.5, hairMid);
    pb.line(cx - 4 + lean, headY - 1, cx + 4 + lean, headY - 1, hairHi, 2);
    pb.px(cx + lean, headY - 1, hairSpec);
    pb.tri(cx - 7 + lean, headY + 1, cx - 2 + lean, headY + 1, cx - 6 + lean, headY + 11, hairDark);
    pb.line(cx - 5 + lean, headY + 2, cx - 5 + lean, headY + 10, hairMid, 2);
    pb.line(cx + 4 + lean, headY + 1, cx + 6 + lean, headY + 6, hairMid, 2);
    // Woven copper braid links swaying with movement
    const brSway = Math.round(capeWave * 0.4);
    for (let b = 0; b < 5; b++) {
      const bx = cx - 6 + lean + Math.round(b * 0.3 * brSway * 0.4);
      const by = headY + 10 + b * 3;
      pb.rect(bx, by, 3, 3, b % 2 === 0 ? hairMid : hairDark);
      pb.px(bx + 1, by, hairHi);
    }
    pb.px(cx - 6 + lean + brSway, headY + 25, '#fbbf24'); // brass braid tie

    // 6. Offhand Flint-Spark & Mainhand Road-Steel Longsword / Bell Pose
    if (frame === 'bellCast') {
      // Holding glowing Artificial Bell high overhead!
      pb.line(cx + 3 + lean, torsoY + 3, cx + 9, torsoY - 9, linen, 3);
      pb.oval(cx + 10, torsoY - 13, 5, 5, '#fbbf24');
      pb.oval(cx + 10, torsoY - 13, 3, 3, '#ffffff');
    } else if (frame === 'attack1') {
      // Sweeping horizontal vanguard slash
      pb.line(cx + 4 + lean, torsoY + 4, cx + 15, torsoY + 4, linen, 3);
      pb.rect(cx + 13, torsoY + 3, 4, 3, leatherMid);
      drawDetailedSword(pb, cx + 17, torsoY + 4, cx + 43, torsoY + 2, '#f8fafc', '#cbd5e1', auraColor);
    } else if (frame === 'attack2') {
      // Reverse rising cross-cleave
      pb.line(cx + 3 + lean, torsoY + 5, cx + 14, torsoY - 1, linen, 3);
      drawDetailedSword(pb, cx + 15, torsoY - 2, cx + 41, torsoY - 15, '#ffffff', '#cbd5e1', auraColor);
    } else if (frame === 'attack3' || frame === 'skill') {
      // Blazing Cinder-Lunge thrust & wide cleave!
      pb.oval(cx - 2 + lean, torsoY + 6, 3, 3, '#f97316');
      pb.px(cx - 2 + lean, torsoY + 6, '#fef08a');
      pb.line(cx + 4 + lean, torsoY + 3, cx + 17, torsoY + 3, linen, 3);
      drawDetailedSword(pb, cx + 18, torsoY + 3, cx + 45, torsoY + 5, '#fef08a', '#f97316', '#ffffff', true);
    } else if (frame === 'launcher') {
      // High vertical sky-splitting uppercut
      pb.line(cx + 3 + lean, torsoY + 2, cx + 11, torsoY - 8, linen, 3);
      drawDetailedSword(pb, cx + 12, torsoY - 9, cx + 24, torsoY - 31, '#ffffff', '#e2e8f0', auraColor);
    } else if (frame === 'plunge') {
      // Diving downward ground-piercer
      pb.line(cx + 4 + lean, torsoY + 3, cx + 13, torsoY + 10, linen, 3);
      drawDetailedSword(pb, cx + 14, torsoY + 11, cx + 32, torsoY + 31, '#ffffff', auraColor, '#fef08a');
    } else {
      // Ready stance: offhand flint-ember spark + angled road-steel longsword
      const emberFlicker = frame === 'idle1' || frame === 'idle3' ? -1 : 0;
      pb.oval(cx - 4 + lean, torsoY + 8 + emberFlicker, 2.2, 2.2, '#ea580c');
      pb.px(cx - 4 + lean, torsoY + 8 + emberFlicker, '#fef08a');

      pb.line(cx + 4 + lean, torsoY + 3, cx + 11 + lean, torsoY + 7, linen, 3);
      pb.rect(cx + 10 + lean, torsoY + 6, 3, 3, leatherMid);
      drawDetailedSword(
        pb,
        cx + 13 + lean,
        torsoY + 7,
        cx + 31 + lean,
        torsoY - 10,
        '#f8fafc',
        '#94a3b8',
        auraColor
      );
    }
  } else if (hero === 'sareth') {
    // ==================== SARETH (76x68 High-Detail Redgap Ranger) ====================
    const cloakDeep = '#1a2417';
    const cloakDark = '#293824';
    const cloakMid = '#415739';
    const cloakHi = '#638057';
    const leatherDark = '#3d2717';
    const leatherMid = '#664328';
    const leatherHi = '#8f613d';
    const skin = '#dea985';
    const skinSh = '#b5805e';
    const beard = '#422e21';

    // 1. Fletched Arrow Quiver slung over back shoulder
    pb.line(cx - 9 + lean, torsoY - 3, cx - 2 + lean, torsoY + 10, leatherMid, 4);
    pb.line(cx - 12 + lean, torsoY - 6, cx - 9 + lean, torsoY - 3, '#e2d7c3', 2);
    pb.line(cx - 9 + lean, torsoY - 7, cx - 7 + lean, torsoY - 3, '#4ade80', 2);

    // 2. Trailing Forest-Olive Ranger Cloak
    pb.tri(
      cx - 5 + lean,
      torsoY + 2,
      cx - 17 + capeWave,
      hipY + 9,
      cx - 4 + capeWave * 0.5,
      hipY + 11,
      cloakDeep
    );
    pb.tri(
      cx - 4 + lean,
      torsoY + 3,
      cx - 13 + capeWave,
      hipY + 8,
      cx - 5 + capeWave * 0.4,
      hipY + 10,
      cloakDark
    );
    pb.line(cx - 5 + lean, torsoY + 3, cx - 12 + capeWave, hipY + 8, cloakMid, 2);

    // 3. Agile Tracker Legs & Wrapped Leather Greaves
    const lFootX = cx - 4 + legL;
    const lFootY = baseY - liftL;
    pb.line(cx - 3 + lean, hipY, lFootX, lFootY - 4, '#2e2720', 4);
    pb.rect(lFootX - 2, lFootY - 5, 7, 5, leatherDark);

    const rFootX = cx + 3 + legR;
    const rFootY = baseY - liftR;
    pb.line(cx + 2 + lean, hipY, rFootX, rFootY - 4, '#42382e', 4);
    pb.rect(rFootX - 2, rFootY - 5, 8, 5, leatherMid);
    pb.line(rFootX - 1, rFootY - 7, rFootX + 2, rFootY - 7, leatherHi, 1);

    // 4. Olive Ranger Jerkin, Bandolier & Belt
    pb.rect(cx - 7 + lean, torsoY + 1, 15, 16, cloakDark);
    pb.ditherRect(cx - 5 + lean, torsoY + 2, 11, 12, cloakMid, cloakDark);
    // Diagonal leather chest bandolier + brass buckle
    pb.line(cx - 6 + lean, torsoY + 1, cx + 6 + lean, torsoY + 12, leatherHi, 3);
    pb.rect(cx + lean, torsoY + 6, 3, 3, '#fbbf24');
    pb.rect(cx - 7 + lean, hipY - 3, 15, 3, leatherMid);

    // 5. Shadowed Hooded Head & Rugged Bearded Jaw
    pb.oval(cx + 1 + lean, headY + 6, 5.5, 6, skin);
    pb.rect(cx - 1 + lean, headY + 8, 7, 4, beard);
    pb.px(cx + 3 + lean, headY + 9, skinSh);
    pb.rect(cx + 2 + lean, headY + 5, 3, 2, '#140f0b');
    pb.px(cx + 3 + lean, headY + 5, '#86efac'); // keen scout glint

    // Deep pointed olive ranger hood
    pb.oval(cx - 1 + lean, headY + 1, 8, 3.5, cloakMid);
    pb.line(cx - 5 + lean, headY - 1, cx + 4 + lean, headY - 1, cloakHi, 2);
    pb.tri(cx - 9 + lean, headY + 2, cx - 2 + lean, headY, cx - 5 + lean, headY + 11, cloakDark);
    pb.line(cx - 5 + lean, headY + 2, cx - 4 + lean, headY + 10, cloakMid, 2);

    // 6. Composite Ironback Recurve Bow & Glowing Fletched Arrow
    if (frame === 'bellCast') {
      pb.line(cx + 3 + lean, torsoY + 3, cx + 9, torsoY - 9, cloakMid, 3);
      pb.oval(cx + 10, torsoY - 13, 5, 5, '#4ade80');
      pb.oval(cx + 10, torsoY - 13, 3, 3, '#ffffff');
    } else {
      const shooting =
        frame === 'attack1' ||
        frame === 'attack2' ||
        frame === 'attack3' ||
        frame === 'launcher' ||
        frame === 'plunge' ||
        frame === 'skill';
      const pitchY = frame === 'launcher' ? -7 : frame === 'plunge' ? 7 : 0;
      const bx = (shooting ? cx + 16 : cx + 12) + lean;
      const by = torsoY + 4 + pitchY;

      // Extended bow arm
      pb.line(cx + 4 + lean, torsoY + 4, bx, by, cloakMid, 3);
      pb.rect(bx - 2, by - 1, 4, 3, leatherHi); // bracer

      // Recurve bow upper & lower limbs with horn tips
      pb.line(bx - 3, by - 13, bx + 3, by - 5, leatherHi, 2);
      pb.line(bx + 3, by - 5, bx + 3, by + 5, leatherMid, 2);
      pb.line(bx + 3, by + 5, bx - 3, by + 13, leatherHi, 2);
      pb.px(bx - 4, by - 14, '#e2e8f0');
      pb.px(bx - 4, by + 14, '#e2e8f0');

      const pull = shooting ? -9 : -1;
      pb.line(bx - 3, by - 13, bx + pull, by, '#cbd5e1', 1);
      pb.line(bx + pull, by, bx - 3, by + 13, '#cbd5e1', 1);

      if (shooting) {
        const tipX = bx + 16;
        const tipY = by + Math.round(pitchY * 0.5);
        pb.line(bx + pull, by, tipX, tipY, '#f8fafc', 2);
        pb.tri(tipX, tipY - 3, tipX, tipY + 3, tipX + 6, tipY, auraColor);
        pb.px(tipX + 4, tipY, '#ffffff');
      }
    }
  } else if (hero === 'garren') {
    // ==================== SER GARREN (76x68 Heavy Vaelor Plate Knight) ====================
    const steelSpec = '#f8fafc';
    const steelHi = '#cbd5e1';
    const steelMid = '#8596ab';
    const steelDark = '#475569';
    const steelDeep = '#283240';
    const crimson = '#881818';
    const crimsonHi = '#c92a2a';
    const gold = '#d9a441';
    const skin = '#e6b697';
    const beardHi = '#e2e8f0';
    const beardMid = '#94a3b8';

    // 1. Tattered Crimson Caelum Waist Tabard & Rear Cape
    pb.tri(
      cx - 6 + lean,
      torsoY + 2,
      cx - 15 + capeWave,
      hipY + 10,
      cx - 4 + capeWave * 0.4,
      hipY + 12,
      '#5c1010'
    );

    // 2. Heavy Articulated Steel Greaves & Sabatons
    const lFootX = cx - 5 + legL;
    const lFootY = baseY - liftL;
    pb.line(cx - 4 + lean, hipY, lFootX, lFootY - 4, steelDark, 5);
    pb.rect(lFootX - 3, lFootY - 5, 9, 5, steelDeep);
    pb.rect(lFootX - 1, lFootY - 4, 7, 3, steelMid);

    const rFootX = cx + 4 + legR;
    const rFootY = baseY - liftR;
    pb.line(cx + 3 + lean, hipY, rFootX, rFootY - 4, steelMid, 5);
    pb.px(cx + 4 + Math.round(legR * 0.5), hipY + 7, steelSpec); // knee poleyn gleam
    pb.rect(rFootX - 2, rFootY - 5, 9, 5, steelDark);
    pb.rect(rFootX, rFootY - 4, 7, 3, steelHi);

    // Front Crimson Surcoat Skirt with gold trim
    pb.rect(cx - 8 + lean, hipY - 3, 17, 10, crimson);
    pb.rect(cx - 5 + lean, hipY - 2, 11, 8, crimsonHi);
    pb.line(cx - 7 + lean, hipY + 6, cx + 7 + lean, hipY + 6, gold, 1);

    // 3. Broad Fluted Steel Breastplate & Layered Pauldrons
    pb.rect(cx - 9 + lean, torsoY - 1, 19, 14, steelDark);
    pb.rect(cx - 8 + lean, torsoY, 16, 11, steelMid);
    pb.ditherRect(cx - 6 + lean, torsoY + 1, 12, 8, steelHi, steelMid);
    pb.line(cx - 5 + lean, torsoY + 1, cx + 3 + lean, torsoY + 1, steelSpec, 1);
    // Filed-off House Vaelor crest scar across chestplate!
    pb.line(cx - 2 + lean, torsoY + 3, cx + 4 + lean, torsoY + 7, steelDeep, 2);
    // Heavy tiered steel pauldrons with brass rivets
    pb.oval(cx - 9 + lean, torsoY + 2, 4.5, 4, steelMid);
    pb.oval(cx - 9 + lean, torsoY + 1, 3.5, 2.5, steelHi);
    pb.oval(cx + 8 + lean, torsoY + 2, 4.5, 4, steelHi);
    pb.px(cx + 8 + lean, torsoY + 1, gold);

    // 4. Stern Veteran Head, Swept Silver Hair & Full Trimmed Beard
    pb.oval(cx + 1 + lean, headY + 6, 6, 6.5, skin);
    pb.rect(cx + 2 + lean, headY + 4, 3, 2, '#17120e');
    pb.line(cx + 1 + lean, headY + 3, cx + 5 + lean, headY + 3, beardHi, 1);
    // Swept silver hair
    pb.oval(cx - 1 + lean, headY, 7, 3, beardHi);
    pb.rect(cx - 7 + lean, headY + 1, 4, 7, beardMid);
    // Full silver-grey knightly beard & mustache
    pb.oval(cx + 2 + lean, headY + 10, 5.5, 4, beardHi);
    pb.rect(cx - 1 + lean, headY + 11, 7, 3, beardMid);

    // 5. Oak & Steel Vaelor Kite Shield
    const shieldForward = frame === 'skill' || frame === 'dash';
    const shX = shieldForward ? cx + 12 + lean : cx - 12 + lean;
    const shY = torsoY + 1;
    pb.rect(shX, shY, 10, 14, steelHi);
    pb.rect(shX + 2, shY + 2, 6, 10, '#6e3f21');
    pb.tri(shX, shY + 14, shX + 10, shY + 14, shX + 5, shY + 19, steelMid);
    pb.px(shX + 5, shY + 7, gold);

    // 6. Heavy Vaelor Broadsword
    if (frame === 'bellCast') {
      pb.line(cx + 4 + lean, torsoY + 3, cx + 10, torsoY - 9, steelHi, 4);
      pb.oval(cx + 11, torsoY - 13, 5, 5, '#93c5fd');
      pb.oval(cx + 11, torsoY - 13, 3, 3, '#ffffff');
    } else if (frame === 'attack1' || frame === 'skill') {
      pb.line(cx + 6 + lean, torsoY + 4, cx + 17, torsoY + 4, steelHi, 4);
      drawDetailedSword(pb, cx + 18, torsoY + 4, cx + 45, torsoY + 2, steelSpec, steelHi, auraColor, true);
    } else if (frame === 'attack2') {
      pb.line(cx + 5 + lean, torsoY + 2, cx + 15, torsoY - 4, steelHi, 4);
      drawDetailedSword(pb, cx + 16, torsoY - 4, cx + 43, torsoY - 16, steelSpec, steelHi, auraColor, true);
    } else if (frame === 'attack3' || frame === 'plunge') {
      pb.line(cx + 6 + lean, torsoY + 4, cx + 16, torsoY + 9, steelHi, 4);
      drawDetailedSword(pb, cx + 17, torsoY + 9, cx + 44, torsoY + 21, '#ffffff', auraColor, '#fef08a', true);
    } else if (frame === 'launcher') {
      pb.line(cx + 5 + lean, torsoY + 2, cx + 12, torsoY - 8, steelHi, 4);
      drawDetailedSword(pb, cx + 13, torsoY - 9, cx + 26, torsoY - 32, '#ffffff', steelHi, auraColor, true);
    } else {
      pb.line(cx + 6 + lean, torsoY + 4, cx + 13 + lean, torsoY + 7, steelMid, 4);
      drawDetailedSword(
        pb,
        cx + 14 + lean,
        torsoY + 7,
        cx + 31 + lean,
        torsoY - 13,
        steelSpec,
        steelMid,
        auraColor,
        true
      );
    }
  } else {
    // ==================== VESPERA (76x68 Collegium Runaway Fire-Binder) ====================
    const hairDeep = '#100d17';
    const hairDark = '#1d1729';
    const hairMid = '#352a4a';
    const hairHi = '#574675';
    const coatDeep = '#210d20';
    const coatDark = '#3d193a';
    const coatMid = '#632b5e';
    const coatHi = '#8c4285';
    const gold = '#e5a93c';
    const skin = '#fae4d7';
    const skinSh = '#d9b5a3';

    // 1. Cascading Jet-Black Hair & Split Plum-Violet Coat-Tails
    pb.tri(
      cx - 5 + lean,
      headY + 3,
      cx - 17 + capeWave,
      hipY + 5,
      cx - 5 + capeWave * 0.5,
      hipY + 6,
      hairDeep
    );
    pb.line(cx - 6 + lean, headY + 5, cx - 13 + capeWave, hipY + 3, hairMid, 3);

    pb.tri(
      cx - 5 + lean,
      hipY - 2,
      cx - 16 + capeWave,
      baseY - 4,
      cx - 3 + capeWave * 0.4,
      baseY - 3,
      coatDeep
    );
    pb.line(cx - 5 + lean, hipY, cx - 12 + capeWave, baseY - 6, coatMid, 2);

    // 2. High Heeled Sorcerer Boots & Dark Hose
    const lFootX = cx - 4 + legL;
    const lFootY = baseY - liftL;
    pb.line(cx - 2 + lean, hipY, lFootX, lFootY - 4, '#241826', 3);
    pb.rect(lFootX - 2, lFootY - 5, 7, 5, '#1a101c');

    const rFootX = cx + 3 + legR;
    const rFootY = baseY - liftR;
    pb.line(cx + 2 + lean, hipY, rFootX, rFootY - 4, '#362338', 3);
    pb.rect(rFootX - 2, rFootY - 5, 7, 5, '#29192b');
    pb.px(rFootX + 1, rFootY - 5, gold);

    // 3. Fitted Plum-Violet High-Collared Coat & Inquisitor-Cuff Wrists
    pb.rect(cx - 7 + lean, hipY - 3, 14, 10, coatDark);
    pb.rect(cx - 5 + lean, hipY - 2, 10, 8, coatMid);
    pb.rect(cx - 6 + lean, torsoY + 1, 13, 12, coatMid);
    pb.ditherRect(cx - 4 + lean, torsoY + 2, 9, 9, coatHi, coatMid);
    // Gold filigree waist sash & high flared witch collar
    pb.rect(cx - 6 + lean, hipY - 3, 13, 2, '#3d2516');
    pb.rect(cx + 1 + lean, hipY - 3, 3, 2, gold);
    pb.tri(cx - 8 + lean, torsoY - 2, cx - 3 + lean, torsoY + 2, cx - 6 + lean, torsoY + 3, coatDeep);
    pb.tri(cx + 8 + lean, torsoY - 2, cx + 3 + lean, torsoY + 2, cx + 6 + lean, torsoY + 3, coatDark);

    // 4. Pale Ivory Face, Sharp Smirk & Sweeping Raven Bangs
    pb.oval(cx + 1 + lean, headY + 6, 5.5, 6, skin);
    pb.line(cx - 2 + lean, headY + 11, cx + 3 + lean, headY + 11, skinSh, 1);
    pb.rect(cx + 2 + lean, headY + 5, 3, 2, '#1a101c');
    pb.px(cx + 3 + lean, headY + 5, '#f97316'); // blazing ember-gold iris!
    pb.px(cx + 2 + lean, headY + 4, '#ffffff');
    pb.line(cx + 2 + lean, headY + 9, cx + 4 + lean, headY + 9, '#be123c', 1); // crimson smirk

    pb.oval(cx + lean, headY + 1, 7.5, 3.5, hairDark);
    pb.line(cx - 4 + lean, headY - 1, cx + 3 + lean, headY - 1, hairHi, 2);
    pb.tri(cx - 7 + lean, headY + 1, cx - 1 + lean, headY + 1, cx - 5 + lean, headY + 12, hairDark);
    pb.line(cx + 4 + lean, headY + 1, cx + 6 + lean, headY + 8, hairMid, 2);

    // 5. Ritual Seax Dagger & Dancing Pyromancy Hellfire!
    if (frame === 'bellCast') {
      pb.line(cx + 3 + lean, torsoY + 3, cx + 9, torsoY - 9, coatHi, 3);
      pb.oval(cx + 10, torsoY - 13, 5, 5, '#c084fc');
      pb.oval(cx + 10, torsoY - 13, 3, 3, '#ffffff');
    } else {
      const casting =
        frame === 'attack1' ||
        frame === 'attack2' ||
        frame === 'attack3' ||
        frame === 'launcher' ||
        frame === 'plunge' ||
        frame === 'skill';
      const flX = casting ? cx + 22 : cx + 13 + lean;
      const flY =
        frame === 'launcher'
          ? torsoY - 10
          : frame === 'plunge'
            ? torsoY + 12
            : torsoY + 3 + (frame === 'idle1' || frame === 'idle3' ? -2 : 0);

      pb.line(cx + 4 + lean, torsoY + 4, flX - 4, flY + 2, coatMid, 3);
      pb.px(flX - 4, flY + 2, '#94a3b8'); // iron manacle cuff

      // Multi-layered roaring pyromancy fireball
      const rOuter = casting ? 7.5 : 4.5;
      pb.oval(flX, flY, rOuter, rOuter + 1.5, '#dc2626');
      pb.oval(flX, flY - 1, rOuter * 0.72, rOuter * 0.85, '#f97316');
      pb.oval(flX, flY - 1, rOuter * 0.45, rOuter * 0.55, '#fbbf24');
      pb.oval(flX, flY - 1, rOuter * 0.25, rOuter * 0.25, '#ffffff');
      // Rising flame tongues
      pb.tri(flX - 3, flY - 3, flX + 3, flY - 3, flX - 1, flY - rOuter - 5, '#f97316');
      pb.px(flX + 2, flY - rOuter - 3, '#fef08a');

      // Offhand curved Ritual Seax dagger
      pb.line(cx - 4 + lean, torsoY + 6, cx - 14 + lean, torsoY + 11, '#cbd5e1', 2);
      pb.line(cx - 6 + lean, torsoY + 7, cx - 15 + lean, torsoY + 12, '#ffffff', 1);
    }
  }

  pb.applyOutline('#120d0a');
  const canvas = pb.toCanvas();
  heroSpriteCache.set(key, canvas);
  return canvas;
}

// ==================== 64x64 ENEMY & 92x86 BOSS MULTI-FRAME SPRITE BAKER ====================
export function getEnemySpriteCanvas(
  kind: EnemyKind,
  frameIdx: number,
  windup: boolean,
  shielded = false
): HTMLCanvasElement {
  const f = frameIdx % 4;
  const key = `${kind}_${f}_${windup ? 1 : 0}_${shielded ? 1 : 0}`;
  const cached = enemySpriteCache.get(key);
  if (cached) return cached;

  const isBig = kind.startsWith('boss');
  const w = isBig ? 92 : 64;
  const h = isBig ? 86 : 64;
  const pb = new PixelBuffer(w, h);
  const cx = Math.floor(w / 2);
  const by = h - 3;

  // Smooth 4-frame stride & breathing kinematics
  const stride = [
    { s: -5, b: 0 },
    { s: -2, b: -1 },
    { s: 5, b: 0 },
    { s: 2, b: 1 },
  ][f];
  const step = stride.s;
  const bob = stride.b;

  if (kind === 'brigand' || kind === 'deserter') {
    const isValen = kind === 'deserter';
    const armorDark = isValen ? '#541212' : '#3b2d22';
    const armorMid = isValen ? '#8c1d1d' : '#5e4937';
    const armorHi = isValen ? '#b83232' : '#82664e';
    const helm = isValen ? '#64748b' : '#47392e';
    const helmHi = isValen ? '#cbd5e1' : '#6e5847';

    // tattered cape
    pb.tri(cx - 4, by - 33 + bob, cx - 17, by - 11, cx - 5, by - 10, '#261c16');
    // Boots & legs
    pb.line(cx - 4, by - 16, cx - 5 + step, by - 2, '#292019', 4);
    pb.line(cx + 4, by - 16, cx + 4 - step, by - 2, '#3d3026', 4);
    pb.rect(cx - 7 + step, by - 4, 7, 4, '#1f1712');
    pb.rect(cx + 2 - step, by - 4, 7, 4, '#2e221b');

    // Brigandine torso
    pb.rect(cx - 8, by - 33 + bob, 17, 18, armorDark);
    pb.ditherRect(cx - 6, by - 31 + bob, 13, 14, armorMid, armorHi);
    pb.rect(cx - 8, by - 18 + bob, 17, 3, '#382618');
    pb.px(cx + 2, by - 18 + bob, '#fbbf24');

    // Head & kettle helm
    pb.oval(cx + 1, by - 39 + bob, 5.5, 5.5, '#d6a381');
    pb.rect(cx + 3, by - 40 + bob, 3, 2, windup ? '#ef4444' : '#facc15');
    pb.oval(cx, by - 44 + bob, 8, 3.5, helm);
    pb.line(cx - 5, by - 46 + bob, cx + 5, by - 46 + bob, helmHi, 2);

    // Cleaver / Halberd Spear
    if (windup) {
      pb.line(cx + 4, by - 28 + bob, cx - 5, by - 50, '#cbd5e1', 3);
      pb.tri(cx - 8, by - 50, cx - 1, by - 50, cx - 6, by - 59, '#ffffff');
    } else {
      pb.line(cx + 5, by - 26 + bob, cx + 26, by - 23 + bob, '#94a3b8', 3);
      pb.tri(cx + 21, by - 27 + bob, cx + 21, by - 19 + bob, cx + 30, by - 23 + bob, '#f8fafc');
    }
  } else if (kind === 'crossbowman') {
    // VALEN ARBALEST: Half-cape, visored sallet helm, heavy steel-prod crossbow
    pb.tri(cx - 5, by - 32 + bob, cx - 18, by - 12, cx - 6, by - 11, '#4a1212');
    pb.line(cx - 4, by - 15, cx - 5 + Math.round(step * 0.6), by - 2, '#292320', 4);
    pb.line(cx + 4, by - 15, cx + 5 - Math.round(step * 0.6), by - 2, '#3b322d', 4);

    pb.rect(cx - 8, by - 32 + bob, 16, 17, '#475569');
    pb.ditherRect(cx - 6, by - 30 + bob, 12, 13, '#64748b', '#7f1d1d');
    pb.oval(cx, by - 40 + bob, 6.5, 6, '#64748b');
    pb.rect(cx - 2, by - 41 + bob, 8, 3, '#1e293b'); // visor slit
    pb.px(cx + 4, by - 40 + bob, windup ? '#fef08a' : '#f87171');

    // Heavy Arbalest Crossbow stock & glowing bolt
    const aimY = by - 28 + bob;
    pb.rect(cx + 3, aimY - 2, 20, 4, '#6e4226');
    pb.line(cx + 19, aimY - 10, cx + 22, aimY + 10, '#cbd5e1', 2);
    pb.line(cx + 10, aimY - 1, cx + 28, aimY - 1, windup ? '#fef08a' : '#e2e8f0', 2);
    if (windup) {
      pb.oval(cx + 28, aimY - 1, 2.5, 2.5, '#ef4444');
    }
  } else if (kind === 'shieldbearer') {
    // IRONBACK BULWARK: Heavy vanguard soldier carrying a massive riveted pavilion tower shield
    pb.line(cx - 5, by - 16, cx - 5 + Math.round(step * 0.5), by - 2, '#334155', 5);
    pb.line(cx + 4, by - 16, cx + 4 - Math.round(step * 0.5), by - 2, '#475569', 5);
    pb.rect(cx - 10, by - 36 + bob, 20, 20, '#334155');
    pb.ditherRect(cx - 8, by - 34 + bob, 15, 16, '#64748b', '#94a3b8');
    pb.oval(cx, by - 43 + bob, 7, 6.5, '#475569');
    pb.rect(cx + 1, by - 44 + bob, 6, 3, '#0f172a');
    pb.px(cx + 4, by - 43 + bob, '#fbbf24');

    // Spear/Mace behind or thrusting
    if (windup) {
      pb.line(cx - 2, by - 30 + bob, cx - 10, by - 52, '#e2e8f0', 3);
      pb.oval(cx - 10, by - 53, 4, 4, '#fbbf24');
    } else {
      pb.line(cx + 4, by - 26 + bob, cx + 27, by - 26 + bob, '#cbd5e1', 3);
    }

    // Massive Tower Shield on front (if unbroken!)
    if (shielded) {
      const sx = cx + 7;
      pb.rect(sx, by - 39 + bob, 12, 34, '#1e293b');
      pb.rect(sx + 2, by - 37 + bob, 8, 30, '#94a3b8');
      pb.ditherRect(sx + 3, by - 35 + bob, 6, 26, '#cbd5e1', '#64748b');
      pb.rect(sx + 4, by - 25 + bob, 4, 8, '#d9a441'); // brass boss
      pb.line(sx + 9, by - 37 + bob, sx + 9, by - 7 + bob, '#f8fafc', 1);
    }
  } else if (kind === 'collegiumAcolyte') {
    // ROGUE COLLEGIUM PYROMANCER: Hooded crimson-ash scholar floating/stepping with burning grimoire & sigil
    const robeDark = '#2e1224';
    const robeMid = '#5c1f42';
    const robeHi = '#8a2e5c';
    pb.tri(cx, by - 38 + bob, cx - 14, by - 2, cx + 12, by - 2, robeDark);
    pb.tri(cx, by - 36 + bob, cx - 10, by - 3, cx + 9, by - 3, robeMid);
    pb.line(cx - 2, by - 34 + bob, cx - 4, by - 4, '#d9a441', 1); // gold stole

    // Pointed Collegium Cowl & glowing mask eyes
    pb.tri(cx - 8, by - 36 + bob, cx + 7, by - 36 + bob, cx - 3, by - 52 + bob, robeHi);
    pb.oval(cx + 1, by - 40 + bob, 5, 5, '#170d14');
    pb.px(cx + 3, by - 40 + bob, '#fbbf24');
    pb.px(cx + 1, by - 40 + bob, '#f97316');

    // Orbiting pyromancy flame sigil
    const orbY = by - 32 + (f % 2 === 0 ? -3 : 1);
    pb.oval(cx + 16, orbY, windup ? 6 : 4, windup ? 6 : 4, '#ea580c');
    pb.oval(cx + 16, orbY, windup ? 3.5 : 2, windup ? 3.5 : 2, '#fef08a');
  } else if (kind === 'bellCultist') {
    // IRON CHOIR BELL-RINGER: Tattered ash vestments, iron face-cage, swinging a resonant cracked bronze chime!
    pb.tri(cx, by - 38 + bob, cx - 13, by - 2, cx + 12, by - 2, '#1f242d');
    pb.tri(cx, by - 35 + bob, cx - 9, by - 3, cx + 9, by - 3, '#333c4a');
    pb.line(cx + 1, by - 35 + bob, cx + 3, by - 4, '#991b1b', 2);

    // Iron Choir tall mitre-helm
    pb.rect(cx - 5, by - 49 + bob, 10, 12, '#475569');
    pb.line(cx - 3, by - 47 + bob, cx - 3, by - 39 + bob, '#0f172a', 1);
    pb.line(cx + 1, by - 47 + bob, cx + 1, by - 39 + bob, '#0f172a', 1);
    pb.px(cx + 3, by - 43 + bob, '#38bdf8');

    // Swinging Counterfeit Choir Hand-Bell on chain!
    const bx = windup ? cx + 19 : cx + 15;
    const bellY = windup ? by - 42 : by - 26 + bob;
    pb.line(cx + 5, by - 30 + bob, bx, bellY - 6, '#94a3b8', 2);
    pb.tri(bx - 5, bellY + 4, bx + 5, bellY + 4, bx, bellY - 6, '#d9a441');
    pb.rect(bx - 6, bellY + 3, 12, 2, '#fef08a');
    if (windup) {
      pb.oval(bx, bellY, 8, 8, 'rgba(56, 189, 248, 0.35)');
      pb.px(bx, bellY + 5, '#ffffff');
    }
  } else if (kind === 'fenLeech') {
    // SALT-FEN SKITTERER: Low, fast multi-legged marsh predator with glowing teal bioluminescent dorsal spines
    const crouch = f % 2 === 0 ? 0 : -2;
    for (let leg = -2; leg <= 2; leg++) {
      const lx = cx + leg * 6;
      pb.line(lx, by - 12 + crouch, lx + (leg % 2 === 0 ? step : -step), by - 1, '#1e2923', 2);
    }
    pb.oval(cx, by - 14 + crouch, 16, 8, '#1b382c');
    pb.oval(cx + 1, by - 15 + crouch, 13, 6, '#2b5946');
    // Glowing dorsal spines
    for (let sp = -8; sp <= 6; sp += 5) {
      pb.tri(cx + sp - 2, by - 20 + crouch, cx + sp + 2, by - 20 + crouch, cx + sp - 1, by - 27 + crouch, '#2dd4bf');
    }
    // Mandibles & eyes
    pb.px(cx + 12, by - 16 + crouch, '#fef08a');
    pb.px(cx + 10, by - 14 + crouch, '#ef4444');
    pb.line(cx + 14, by - 13 + crouch, cx + 22, by - 11 + crouch, '#f8fafc', 2);
  } else if (kind === 'wisp' || kind === 'wraith') {
    // FEN WISP / HOLLOW SHADE (64x64 spectral entity)
    const isShade = kind === 'wraith';
    const floatY = Math.round(Math.sin((f / 4) * Math.PI * 2) * 4) - 8;
    const outer = isShade ? '#311042' : '#0f766e';
    const mid = isShade ? '#6b21a8' : '#14b8a6';
    const core = isShade ? '#e9d5ff' : '#99f6e4';

    // Trailing spectral ribbons
    pb.tri(cx - 9, by - 22 + floatY, cx + 8, by - 22 + floatY, cx - 6 + step, by - 3 + floatY, outer);
    pb.tri(cx - 3, by - 22 + floatY, cx + 9, by - 22 + floatY, cx + 4 - step, by - 5 + floatY, mid);
    pb.oval(cx, by - 30 + floatY, isShade ? 11 : 9, isShade ? 13 : 11, outer);
    pb.oval(cx + 1, by - 30 + floatY, isShade ? 8 : 6.5, isShade ? 10 : 8, mid);
    pb.oval(cx + 2, by - 31 + floatY, 4, 5, core);

    // Piercing eyes
    pb.rect(cx + 3, by - 32 + floatY, 3, 2, windup ? '#ef4444' : '#fef08a');
    if (isShade) {
      // Spectral claws
      pb.line(cx + 8, by - 26 + floatY, cx + 20, by - 22 + floatY, core, 2);
      pb.line(cx + 8, by - 22 + floatY, cx + 19, by - 17 + floatY, mid, 2);
    }
  } else if (kind === 'ghoul') {
    // CELLAR GHOUL: Hunched feral stalker with elongated claws & glowing eyes
    pb.line(cx - 5, by - 14, cx - 6 + step, by - 2, '#363d2e', 4);
    pb.line(cx + 5, by - 14, cx + 6 - step, by - 2, '#4a5440', 4);
    pb.oval(cx, by - 24 + bob, 11, 9, '#444f3b');
    pb.ditherRect(cx - 7, by - 28 + bob, 14, 9, '#5a694e', '#444f3b');
    // Spine ridges
    pb.tri(cx - 6, by - 32 + bob, cx - 2, by - 32 + bob, cx - 5, by - 38 + bob, '#cbd5e1');
    pb.tri(cx - 1, by - 33 + bob, cx + 3, by - 33 + bob, cx, by - 39 + bob, '#cbd5e1');
    // Feral head slung forward
    pb.oval(cx + 10, by - 29 + bob, 6.5, 5.5, '#68785a');
    pb.rect(cx + 12, by - 31 + bob, 3, 2, '#ef4444');
    // Long bone-white claws
    const clawY = windup ? by - 40 : by - 18 + bob;
    pb.line(cx + 7, by - 24 + bob, cx + 21, clawY, '#5a694e', 3);
    pb.line(cx + 21, clawY, cx + 28, clawY + 3, '#f8fafc', 2);
    pb.line(cx + 20, clawY + 3, cx + 27, clawY + 6, '#e2e8f0', 1);
  } else if (kind === 'husk' || kind === 'automaton') {
    // ABBEY HUSK / BRONZE KILN AUTOMATON (64x64 heavy construct)
    const isAuto = kind === 'automaton';
    const plateDark = isAuto ? '#5c3b16' : '#283545';
    const plateMid = isAuto ? '#966428' : '#475569';
    const plateHi = isAuto ? '#cfa055' : '#94a3b8';
    const core = isAuto ? '#f97316' : '#2dd4bf';

    pb.line(cx - 6, by - 17, cx - 6 + step, by - 2, plateDark, 5);
    pb.line(cx + 6, by - 17, cx + 6 - step, by - 2, plateMid, 5);
    pb.rect(cx - 12, by - 39 + bob, 24, 22, plateDark);
    pb.ditherRect(cx - 10, by - 37 + bob, 20, 18, plateMid, plateHi);
    // Glowing acoustic furnace core in chest!
    pb.oval(cx + 1, by - 28 + bob, 4.5, 4.5, core);
    pb.oval(cx + 1, by - 28 + bob, 2, 2, '#ffffff');
    // Pauldrons & riveted helm
    pb.oval(cx - 12, by - 36 + bob, 5, 5, plateHi);
    pb.oval(cx + 12, by - 36 + bob, 5, 5, plateHi);
    pb.rect(cx - 6, by - 49 + bob, 13, 10, plateMid);
    pb.rect(cx - 2, by - 45 + bob, 8, 2, core);

    // Heavy Construct Halberd / Bronze Hammer
    if (windup) {
      pb.line(cx + 10, by - 33 + bob, cx - 2, by - 56, '#e2e8f0', 3);
      pb.rect(cx - 8, by - 60, 11, 7, plateHi);
    } else {
      pb.line(cx + 10, by - 29 + bob, cx + 28, by - 26 + bob, '#e2e8f0', 3);
      pb.rect(cx + 24, by - 32 + bob, 6, 12, plateHi);
    }
  } else if (kind === 'bossHound') {
    // ==================== 92x86 BOSS: MIRE-HOUND GARM ====================
    pb.line(cx - 19, by - 20, cx - 20 + step * 2, by - 2, '#2b1e18', 6);
    pb.line(cx - 9, by - 20, cx - 9 - step * 2, by - 2, '#3d2b22', 6);
    pb.line(cx + 12, by - 20, cx + 13 - step * 2, by - 2, '#3d2b22', 6);
    pb.line(cx + 21, by - 20, cx + 22 + step * 2, by - 2, '#523a2e', 6);

    // Muscular armored beast torso & iron spine plates
    pb.oval(cx - 2, by - 31 + bob, 26, 15, '#3b2a22');
    pb.ditherRect(cx - 20, by - 40 + bob, 36, 16, '#523b30', '#3b2a22');
    for (let sp = -18; sp <= 12; sp += 7) {
      pb.tri(cx + sp, by - 44 + bob, cx + sp + 6, by - 44 + bob, cx + sp + 2, by - 55 + bob, '#94a3b8');
    }
    // Snarling wolf head, glowing crimson eye & ivory fangs
    pb.oval(cx + 24, by - 40 + bob, 13, 11, '#543d31');
    pb.oval(cx + 32, by - 37 + bob, 9, 6, '#3b2a22');
    pb.rect(cx + 27, by - 44 + bob, 4, 3, '#ef4444');
    pb.px(cx + 28, by - 44 + bob, '#fef08a');
    for (let fx = 28; fx <= 38; fx += 3) {
      pb.tri(cx + fx, by - 33 + bob, cx + fx + 2, by - 33 + bob, cx + fx + 1, by - 28 + bob, '#ffffff');
    }
  } else if (kind === 'bossInquisitor') {
    // ==================== 92x86 NEW BOSS: INQUISITOR MORVAIN (IRON CHOIR) ====================
    // Sweeping crimson-lined black inquisitor mantle
    pb.tri(cx - 6, by - 60 + bob, cx - 34, by - 4, cx + 10, by - 4, '#1c121c');
    pb.tri(cx - 4, by - 56 + bob, cx - 26, by - 6, cx + 6, by - 6, '#5c1120');

    // Greaves
    pb.line(cx - 8, by - 24, cx - 9 + step * 1.5, by - 3, '#1e293b', 6);
    pb.line(cx + 8, by - 24, cx + 9 - step * 1.5, by - 3, '#334155', 6);

    // Fluted Black-Iron Choir Cuirass & Golden Acoustic Ribbing
    pb.rect(cx - 15, by - 58 + bob, 30, 34, '#1e2430');
    pb.ditherRect(cx - 12, by - 55 + bob, 24, 28, '#334155', '#1e293b');
    for (let ry = 32; ry <= 52; ry += 5) {
      pb.line(cx - 9, by - ry + bob, cx + 9, by - ry + bob, '#d9a441', 1);
    }
    pb.oval(cx + 1, by - 44 + bob, 5, 5, '#c084fc');
    pb.px(cx + 1, by - 44 + bob, '#ffffff');

    // Towering Crowned Choir Visor Helm
    pb.rect(cx - 8, by - 73 + bob, 17, 15, '#334155');
    pb.tri(cx - 8, by - 73 + bob, cx + 9, by - 73 + bob, cx, by - 83 + bob, '#d9a441');
    pb.rect(cx - 3, by - 67 + bob, 11, 3, '#090d16');
    pb.px(cx + 4, by - 66 + bob, '#e879f9');

    // Massive Spiked Counterfeit Bell-Censer Staff!
    if (windup) {
      pb.line(cx + 8, by - 46 + bob, cx - 4, by - 78, '#cbd5e1', 4);
      pb.oval(cx - 5, by - 79, 9, 9, '#d9a441');
      pb.oval(cx - 5, by - 79, 5, 5, '#f0abfc');
    } else {
      pb.line(cx + 10, by - 42 + bob, cx + 38, by - 38 + bob, '#cbd5e1', 4);
      pb.tri(cx + 31, by - 28 + bob, cx + 43, by - 28 + bob, cx + 37, by - 43 + bob, '#d9a441');
      pb.oval(cx + 37, by - 27 + bob, 4, 4, '#e879f9');
    }
  } else {
    // ==================== 92x86 LARGE HUMANOID / CONSTRUCT / STALKER BOSSES ====================
    const armorDark =
      kind === 'bossBrute'
        ? '#593714'
        : kind === 'bossStalker'
          ? '#171524'
          : kind === 'bossWarden'
            ? '#1d3638'
            : '#4a1818';
    const armorMid =
      kind === 'bossBrute'
        ? '#966125'
        : kind === 'bossStalker'
          ? '#2e2947'
          : kind === 'bossWarden'
            ? '#335c5e'
            : '#7c2828';
    const armorHi =
      kind === 'bossBrute'
        ? '#d49546'
        : kind === 'bossStalker'
          ? '#524878'
          : kind === 'bossWarden'
            ? '#5c9494'
            : '#ad4242';
    const trim =
      kind === 'bossStalker'
        ? '#f97316'
        : kind === 'bossWarden'
          ? '#2dd4bf'
          : '#fbbf24';

    // Sweeping warlord cloak
    pb.tri(cx - 8, by - 58 + bob, cx - 32, by - 6, cx - 6, by - 5, '#2b0d0d');
    // Heavy legs
    pb.line(cx - 9, by - 24, cx - 10 + step * 1.6, by - 3, '#221f26', 7);
    pb.line(cx + 8, by - 24, cx + 9 - step * 1.6, by - 3, '#35313b', 7);
    pb.rect(cx - 14 + step * 1.6, by - 5, 11, 5, armorDark);
    pb.rect(cx + 5 - step * 1.6, by - 5, 11, 5, armorMid);

    // Towering Cuirass & Spiked Pauldrons
    pb.rect(cx - 17, by - 58 + bob, 34, 34, armorDark);
    pb.ditherRect(cx - 14, by - 55 + bob, 28, 28, armorMid, armorHi);
    pb.oval(cx + 1, by - 43 + bob, 6, 6, trim);
    pb.oval(cx + 1, by - 43 + bob, 3, 3, '#ffffff');
    pb.oval(cx - 18, by - 54 + bob, 8, 7, armorHi);
    pb.oval(cx + 18, by - 54 + bob, 8, 7, armorHi);

    // Horned Warlord Helm
    pb.rect(cx - 9, by - 72 + bob, 19, 15, '#475569');
    pb.line(cx - 9, by - 70 + bob, cx - 20, by - 81 + bob, trim, 3);
    pb.line(cx + 10, by - 70 + bob, cx + 21, by - 81 + bob, trim, 3);
    pb.rect(cx + 2, by - 66 + bob, 6, 3, '#fef08a');

    // Colossal Boss Greataxe / Greatsword
    if (windup) {
      pb.line(cx + 12, by - 48 + bob, cx - 6, by - 79, '#e2e8f0', 4);
      pb.tri(cx - 18, by - 74, cx + 2, by - 74, cx - 8, by - 84, trim);
    } else {
      pb.line(cx + 12, by - 42 + bob, cx + 41, by - 38 + bob, '#e2e8f0', 4);
      pb.tri(cx + 30, by - 50 + bob, cx + 30, by - 26 + bob, cx + 44, by - 38 + bob, '#f8fafc');
      pb.line(cx + 31, by - 48 + bob, cx + 43, by - 38 + bob, trim, 2);
    }
  }

  pb.applyOutline('#120d0a');
  const canvas = pb.toCanvas();
  enemySpriteCache.set(key, canvas);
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
  if (p.action === 'hurt') return 'hurt';
  if (p.action === 'bellCast') return 'bellCast';
  if (p.action === 'skill' || p.action === 'linkEntry') return 'skill';
  if (p.action === 'launcher') return 'launcher';
  if (p.action === 'plunge') return 'plunge';
  if (p.action === 'attack1' || p.action === 'airAttack') return 'attack1';
  if (p.action === 'attack2') return 'attack2';
  if (p.action === 'attack3') return 'attack3';
  if (p.action === 'dash') return 'dash';
  if (!p.grounded) return p.vy < 0 ? 'jump' : 'fall';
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
    -30 * SPRITE_SCALE,
    -64 * SPRITE_SCALE,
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
  ctx.globalCompositeOperation = 'lighter';
  const glowR = p.action === 'skill' || p.action === 'linkEntry' || p.action === 'bellCast' ? 78 : 46;
  const g = ctx.createRadialGradient(px, py - 48, 4, px, py - 48, glowR);
  const alpha = p.action === 'skill' || p.action === 'linkEntry' ? '44' : '1f';
  g.addColorStop(0, `${auraColor}${alpha}`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(px, py - 48, glowR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(px, py);
  if (p.invulnTimer > 0 && p.action !== 'dash' && Math.floor(worldTime * 20) % 2 === 0) {
    ctx.globalAlpha = 0.5;
  }
  ctx.scale(p.facing, 1);
  ctx.drawImage(
    spr,
    -30 * SPRITE_SCALE,
    -64 * SPRITE_SCALE,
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
  const scale = e.isBoss ? 2.1 : 1.85;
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
    // Taper smoothly from razor-thin tail (t=0) to thick glowing blade head (t=1)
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

  // Slight dynamic sweep expansion over lifetime
  const sweepStart = arc.startAngle + progress * 0.35;
  const sweepEnd = arc.endAngle + progress * 0.12;
  const glowCol = arc.glowColor || arc.color;

  const drawSingleRibbon = (rotOffset = 0) => {
    ctx.save();
    if (rotOffset !== 0) ctx.rotate(rotOffset);

    // 1. Wide outer atmospheric weapon aura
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

    // 2. Saturated chromatic elemental / steel body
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

    // 3. Secondary inner echo trail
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

    // 4. Razor-sharp white-hot specular blade edge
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

    // 5. Leading-edge starburst gleam at tip of swing
    const tipX = Math.cos(sweepEnd) * arc.radiusX * 0.96;
    const tipY = Math.sin(sweepEnd) * arc.radiusY * 0.96;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(tipX, tipY, Math.max(2, 5 * ratio), 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  };

  if (arc.style === 'cross') {
    // Twin intersecting Link-Arts X-Slash!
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
