import * as THREE from 'three';
import {
  getBellSpriteCanvas,
  getEnemySpriteCanvas,
  getHeroSpriteCanvas,
  type HeroFrameKey,
} from './PixelArtSprites';
import type { ArtificialBellId, EnemyKind, HeroId, StageTheme } from './types';

// ==================== HIGH-RES PROCEDURAL PBR ENVIRONMENT TEXTURES ====================
export interface ThemeTextureSet {
  cobbleMap: THREE.CanvasTexture;
  cobbleBump: THREE.CanvasTexture;
  masonryMap: THREE.CanvasTexture;
  masonryBump: THREE.CanvasTexture;
  groundMap: THREE.CanvasTexture;
  runeMap: THREE.CanvasTexture;
  baseRingMap: THREE.CanvasTexture;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function configurePbrMap(
  tex: THREE.CanvasTexture,
  isColor: boolean,
  repeatX: number,
  repeatY: number,
  anisotropy: number
): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = Math.max(1, anisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function createThemeTextureSet(
  theme: StageTheme,
  maxAnisotropy: number
): ThemeTextureSet {
  const pal =
    theme === 'tollhouse'
      ? {
          stone: '#6b6255',
          stoneHi: '#8c806c',
          stoneDark: '#524a40',
          moss: '#4a7c38',
          mossHi: '#68a34b',
          mortar: '#261f19',
          grass: '#3b6e2f',
          rune: '#fbbf24',
        }
      : theme === 'granary'
        ? {
            stone: '#614d3d',
            stoneHi: '#806650',
            stoneDark: '#47382c',
            moss: '#4d5c32',
            mossHi: '#687a44',
            mortar: '#1f1610',
            grass: '#382a1e',
            rune: '#fb923c',
          }
        : theme === 'watchtower'
          ? {
              stone: '#575e70',
              stoneHi: '#788299',
              stoneDark: '#414757',
              moss: '#3c5e42',
              mossHi: '#53805b',
              mortar: '#1b1e28',
              grass: '#2d4736',
              rune: '#93c5fd',
            }
          : theme === 'abbey'
            ? {
                stone: '#445c5e',
                stoneHi: '#628283',
                stoneDark: '#304446',
                moss: '#276b56',
                mossHi: '#3d9478',
                mortar: '#142123',
                grass: '#1e4a3d',
                rune: '#5eead4',
              }
            : theme === 'kiln'
              ? {
                  stone: '#4c3832',
                  stoneHi: '#6e5044',
                  stoneDark: '#362622',
                  moss: '#85351a',
                  mossHi: '#b84b23',
                  mortar: '#170d0a',
                  grass: '#2b1812',
                  rune: '#f97316',
                }
              : {
                  stone: '#4a4f59',
                  stoneHi: '#697280',
                  stoneDark: '#353942',
                  moss: '#345c31',
                  mossHi: '#4a8046',
                  mortar: '#161a20',
                  grass: '#223d28',
                  rune: '#fbbf24',
                };

  // 1. 512x512 3-Lane Architectural Courtyard Flagstone Albedo + Bump
  // V-axis spans the full courtyard depth (top = Rear Colonnade, middle = Brass-Trimmed Center Causeway, bottom = Sunlit Front Parapet)
  const [cCol, ctxCol] = makeCanvas(512, 512);
  const [cBump, ctxBump] = makeCanvas(512, 512);

  ctxCol.fillStyle = pal.mortar;
  ctxCol.fillRect(0, 0, 512, 512);
  ctxBump.fillStyle = '#1b1b1b';
  ctxBump.fillRect(0, 0, 512, 512);

  const rows = 9;
  const cols = 5;
  const rw = 512 / cols;
  const rh = 512 / rows;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (rw * 0.5);
    // Rows 0..2 = Rear Colonnade (cooler shaded mossy stone), Rows 3..5 = Center Royal Causeway (lighter carved sandstone), Rows 6..8 = Sunlit Front Parapet
    const isRearLane = r <= 2;
    const isCenterLane = r >= 3 && r <= 5;
    for (let c = -1; c <= cols; c++) {
      const x = Math.round(c * rw + offset + 4);
      const y = Math.round(r * rh + 4);
      const w = Math.round(rw - 8);
      const h = Math.round(rh - 8);
      const variant = (r * 7 + c * 13) & 3;

      ctxCol.fillStyle = isCenterLane
        ? variant === 1
          ? pal.stone
          : pal.stoneHi
        : isRearLane
          ? variant === 0
            ? pal.stone
            : pal.stoneDark
          : variant === 0
            ? pal.stoneHi
            : variant === 1
              ? pal.stoneDark
              : pal.stone;
      ctxCol.fillRect(x, y, w, h);

      // Subtle atmospheric lane shading baked into stone slabs
      if (isRearLane) {
        ctxCol.fillStyle = 'rgba(14, 20, 34, 0.16)';
        ctxCol.fillRect(x, y, w, h);
      } else if (isCenterLane) {
        ctxCol.fillStyle = 'rgba(255, 236, 190, 0.10)';
        ctxCol.fillRect(x, y, w, h);
      } else {
        ctxCol.fillStyle = 'rgba(255, 220, 165, 0.06)';
        ctxCol.fillRect(x, y, w, h);
      }

      // Stone chiseled top-left bevel & bottom-right shadow
      ctxCol.fillStyle = isCenterLane ? 'rgba(255, 248, 228, 0.24)' : 'rgba(255, 246, 226, 0.18)';
      ctxCol.fillRect(x, y, w, 5);
      ctxCol.fillRect(x, y, 5, h);
      ctxCol.fillStyle = 'rgba(12, 8, 6, 0.28)';
      ctxCol.fillRect(x, y + h - 5, w, 5);
      ctxCol.fillRect(x + w - 4, y, 4, h);

      // Hairline fracture cracks on weathered slabs
      if ((r + c * 3) % 3 === 0) {
        ctxCol.strokeStyle = 'rgba(18, 13, 10, 0.38)';
        ctxCol.lineWidth = 2;
        ctxCol.beginPath();
        ctxCol.moveTo(x + w * 0.28, y + 2);
        ctxCol.lineTo(x + w * 0.44, y + h * 0.48);
        ctxCol.lineTo(x + w * 0.36, y + h - 4);
        ctxCol.stroke();
      }

      // Organic pitted surface grain
      for (let s = 0; s < 24; s++) {
        const sx = x + ((s * 37 + r * 19 + c * 13) % Math.max(6, w - 6));
        const sy = y + ((s * 23 + r * 29 + c * 7) % Math.max(6, h - 6));
        ctxCol.fillStyle = s % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.15)';
        ctxCol.fillRect(sx, sy, 5, 4);
      }

      // Eiyuden / Secret-of-Mana lush moss & clover creeping between flagstones
      if ((r + c) % 2 === 0) {
        ctxCol.fillStyle = pal.moss;
        ctxCol.fillRect(x - 3, y + h - 10, 28, 13);
        ctxCol.fillRect(x + 10, y + h - 15, 16, 7);
        ctxCol.fillStyle = pal.mossHi;
        ctxCol.fillRect(x + 2, y + h - 9, 14, 6);
      }

      // Bump height
      ctxBump.fillStyle = '#cacaca';
      ctxBump.fillRect(x, y, w, h);
      ctxBump.fillStyle = '#f0f0f0';
      ctxBump.fillRect(x + 5, y + 5, w - 10, h - 10);
    }
  }

  // Inlaid Brasswright Causeway Border Strips separating Rear / Center / Front Depth Lanes!
  for (const borderY of [Math.round(rh * 3), Math.round(rh * 6)]) {
    ctxCol.fillStyle = '#241b14';
    ctxCol.fillRect(0, borderY - 6, 512, 12);
    ctxCol.fillStyle = '#9c7328';
    ctxCol.fillRect(0, borderY - 3, 512, 6);
    ctxCol.fillStyle = 'rgba(254, 240, 138, 0.35)';
    for (let bx = 8; bx < 512; bx += 32) {
      ctxCol.fillRect(bx, borderY - 2, 16, 2);
    }
    ctxBump.fillStyle = '#ffffff';
    ctxBump.fillRect(0, borderY - 3, 512, 6);
  }

  const cobbleMap = configurePbrMap(new THREE.CanvasTexture(cCol), true, 16, 1, maxAnisotropy);
  const cobbleBump = configurePbrMap(new THREE.CanvasTexture(cBump), false, 16, 1, maxAnisotropy);

  // 2. 512x512 Carved Ashlar Ruin Masonry Albedo + Bump
  const [mCol, mCtx] = makeCanvas(512, 512);
  const [mBump, mBCtx] = makeCanvas(512, 512);
  mCtx.fillStyle = pal.mortar;
  mCtx.fillRect(0, 0, 512, 512);
  mBCtx.fillStyle = '#1b1b1b';
  mBCtx.fillRect(0, 0, 512, 512);

  for (let r = 0; r < 8; r++) {
    const bh = 512 / 8;
    const shift = (r % 2) * 52;
    for (let c = -1; c < 6; c++) {
      const bx = c * 104 + shift + 3;
      const by = r * bh + 3;
      mCtx.fillStyle =
        (r + c) % 3 === 0 ? pal.stoneHi : (r + c) % 3 === 1 ? pal.stone : pal.stoneDark;
      mCtx.fillRect(bx, by, 98, bh - 6);
      mCtx.fillStyle = 'rgba(255,244,220,0.14)';
      mCtx.fillRect(bx, by, 98, 4);
      mBCtx.fillStyle = '#dedede';
      mBCtx.fillRect(bx, by, 98, bh - 6);
    }
  }
  // Top hanging moss band
  for (let x = 0; x < 512; x += 14) {
    const mh = 16 + ((x * 11) % 28);
    mCtx.fillStyle = pal.moss;
    mCtx.fillRect(x, 0, 14, mh);
    mCtx.fillStyle = pal.mossHi;
    mCtx.fillRect(x + 2, 0, 8, Math.round(mh * 0.55));
  }

  const masonryMap = configurePbrMap(new THREE.CanvasTexture(mCol), true, 2, 2, maxAnisotropy);
  const masonryBump = configurePbrMap(new THREE.CanvasTexture(mBump), false, 2, 2, maxAnisotropy);

  // 3. Lush Surrounding Meadow / Forest Floor
  const [gCol, gCtx] = makeCanvas(256, 256);
  gCtx.fillStyle = pal.grass;
  gCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 520; i++) {
    const gx = (i * 53) % 256;
    const gy = (i * 97) % 256;
    gCtx.fillStyle =
      i % 4 === 0
        ? pal.mossHi
        : i % 3 === 0
          ? pal.moss
          : i % 3 === 1
            ? 'rgba(180,235,120,0.18)'
            : 'rgba(15,28,12,0.24)';
    gCtx.fillRect(gx, gy, 5, 5);
  }
  const groundMap = configurePbrMap(new THREE.CanvasTexture(gCol), true, 24, 14, maxAnisotropy);

  // 4. Brasswright Harmonic Courtyard Rune Circle (Emissive Texture)
  const [rCan, rCtx] = makeCanvas(256, 256);
  rCtx.clearRect(0, 0, 256, 256);
  rCtx.strokeStyle = pal.rune;
  rCtx.lineWidth = 6;
  rCtx.beginPath();
  rCtx.arc(128, 128, 108, 0, Math.PI * 2);
  rCtx.stroke();
  rCtx.lineWidth = 3;
  rCtx.beginPath();
  rCtx.arc(128, 128, 84, 0, Math.PI * 2);
  rCtx.stroke();
  rCtx.beginPath();
  rCtx.arc(128, 128, 46, 0, Math.PI * 2);
  rCtx.stroke();
  // Five-point Brasswright harmonic cage spokes ("FIVE TO HOLD TWO")
  for (let k = 0; k < 10; k++) {
    const ang = (k / 10) * Math.PI * 2;
    rCtx.beginPath();
    rCtx.moveTo(128 + Math.cos(ang) * 46, 128 + Math.sin(ang) * 46);
    rCtx.lineTo(128 + Math.cos(ang) * 106, 128 + Math.sin(ang) * 106);
    rCtx.stroke();
  }
  const runeMap = new THREE.CanvasTexture(rCan);
  runeMap.colorSpace = THREE.SRGBColorSpace;
  runeMap.needsUpdate = true;

  // 5. Crisp 0.8m Tactical Ground Base Ring Texture (for Hero & Enemy Z-Plane Depth Readability!)
  const [bCan, bCtx] = makeCanvas(256, 256);
  bCtx.clearRect(0, 0, 256, 256);
  // Soft inner grounding gradient
  const bgGrad = bCtx.createRadialGradient(128, 128, 18, 128, 128, 112);
  bgGrad.addColorStop(0, 'rgba(255, 255, 255, 0.04)');
  bgGrad.addColorStop(0.72, 'rgba(255, 255, 255, 0.12)');
  bgGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  bCtx.fillStyle = bgGrad;
  bCtx.beginPath();
  bCtx.arc(128, 128, 112, 0, Math.PI * 2);
  bCtx.fill();

  // Crisp outer ring
  bCtx.strokeStyle = '#ffffff';
  bCtx.lineWidth = 7;
  bCtx.beginPath();
  bCtx.arc(128, 128, 104, 0, Math.PI * 2);
  bCtx.stroke();

  // Segmented inner compass arc
  bCtx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
  bCtx.lineWidth = 3;
  for (let s = 0; s < 4; s++) {
    const a0 = s * (Math.PI * 0.5) + 0.18;
    const a1 = (s + 1) * (Math.PI * 0.5) - 0.18;
    bCtx.beginPath();
    bCtx.arc(128, 128, 86, a0, a1);
    bCtx.stroke();
  }

  // 4 cardinal Z/X alignment ticks (top/bottom ticks align strictly along Z-depth, left/right along X-lane!)
  bCtx.fillStyle = '#ffffff';
  bCtx.fillRect(124, 6, 8, 22); // rear Z tick
  bCtx.fillRect(124, 228, 8, 22); // front Z tick
  bCtx.fillRect(6, 124, 22, 8); // left X tick
  bCtx.fillRect(228, 124, 22, 8); // right X tick

  const baseRingMap = new THREE.CanvasTexture(bCan);
  baseRingMap.colorSpace = THREE.SRGBColorSpace;
  baseRingMap.needsUpdate = true;

  return { cobbleMap, cobbleBump, masonryMap, masonryBump, groundMap, runeMap, baseRingMap };
}

// ==================== CRISP HD-2D PIXEL SPRITE TEXTURE CACHE ====================
const SPRITE_BAKE_REV = 'v5_hd2d_3q_depth';
const heroTexCache = new Map<string, THREE.CanvasTexture>();
const enemyTexCache = new Map<string, THREE.CanvasTexture>();
const bellTexCache = new Map<string, THREE.CanvasTexture>();

function makeCrispSpriteTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function getHeroSpriteTexture(
  hero: HeroId,
  frame: HeroFrameKey,
  auraColor: string
): THREE.CanvasTexture {
  const key = `${SPRITE_BAKE_REV}_${hero}_${frame}_${auraColor}`;
  let tex = heroTexCache.get(key);
  if (!tex) {
    tex = makeCrispSpriteTexture(getHeroSpriteCanvas(hero, frame, auraColor));
    heroTexCache.set(key, tex);
  }
  return tex;
}

export function getEnemySpriteTexture(
  kind: EnemyKind,
  frameIdx: number,
  windup: boolean,
  shielded = false
): THREE.CanvasTexture {
  const f = frameIdx % 4;
  const key = `${SPRITE_BAKE_REV}_${kind}_${f}_${windup ? 1 : 0}_${shielded ? 1 : 0}`;
  let tex = enemyTexCache.get(key);
  if (!tex) {
    tex = makeCrispSpriteTexture(getEnemySpriteCanvas(kind, f, windup, shielded));
    enemyTexCache.set(key, tex);
  }
  return tex;
}

export function getBellSpriteTexture(
  bellId: ArtificialBellId,
  cracked = false
): THREE.CanvasTexture {
  const key = `${bellId}_${cracked ? 1 : 0}`;
  let tex = bellTexCache.get(key);
  if (!tex) {
    tex = makeCrispSpriteTexture(getBellSpriteCanvas(bellId, cracked));
    bellTexCache.set(key, tex);
  }
  return tex;
}
