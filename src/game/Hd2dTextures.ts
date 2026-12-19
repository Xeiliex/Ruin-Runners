import * as THREE from 'three';
import {
  ALL_HERO_FRAMES,
  getBellSpriteCanvas,
  getEnemySpriteCanvas,
  getHeroSpriteCanvas,
  getNpcSpriteCanvas,
  type HeroFrameKey,
} from './PixelArtSprites';
import type { ArtificialBellId, CampNpcKind, EnemyKind, HeroId, StageTheme } from './types';

// ==================== HIGH-RES PROCEDURAL PBR ENVIRONMENT TEXTURES ====================
export interface ThemeTextureSet {
  cobbleMap: THREE.CanvasTexture;
  cobbleBump: THREE.CanvasTexture;
  cobbleRoughness: THREE.CanvasTexture;
  masonryMap: THREE.CanvasTexture;
  masonryBump: THREE.CanvasTexture;
  groundMap: THREE.CanvasTexture;
  runeMap: THREE.CanvasTexture;
  baseRingMap: THREE.CanvasTexture;
}

export interface BuildingTextureSet {
  plasterMap: THREE.CanvasTexture;
  plasterBump: THREE.CanvasTexture;
  brickMap: THREE.CanvasTexture;
  brickBump: THREE.CanvasTexture;
  woodPlankMap: THREE.CanvasTexture;
  woodPlankBump: THREE.CanvasTexture;
  roofShingleMap: THREE.CanvasTexture;
  roofShingleBump: THREE.CanvasTexture;
  stoneWallMap: THREE.CanvasTexture;
  stoneWallBump: THREE.CanvasTexture;
}

function hash01(seed: number): number {
  const s = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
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
    theme === 'camp'
      ? {
          stone: '#736858',
          stoneHi: '#948671',
          stoneDark: '#574e42',
          moss: '#4c8038',
          mossHi: '#6ca84e',
          mortar: '#261f18',
          grass: '#3d7330',
          rune: '#fbbf24',
        }
      : theme === 'tollhouse'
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

  // 1. 512x512 3-Lane Architectural Courtyard Flagstone Albedo + Bump + Roughness
  // V-axis spans the full courtyard depth (top = Rear Colonnade, middle = Brass-Trimmed Center Causeway, bottom = Sunlit Front Parapet)
  const [cCol, ctxCol] = makeCanvas(512, 512);
  const [cBump, ctxBump] = makeCanvas(512, 512);
  const [cRough, ctxRough] = makeCanvas(512, 512);

  ctxCol.fillStyle = pal.mortar;
  ctxCol.fillRect(0, 0, 512, 512);
  ctxBump.fillStyle = '#1b1b1b';
  ctxBump.fillRect(0, 0, 512, 512);
  // Dark mortar crevices hold damp sheen vs rough stone & velvety moss
  ctxRough.fillStyle = '#d8d8d8';
  ctxRough.fillRect(0, 0, 512, 512);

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
        // Moss stays velvet-matte even in rain
        ctxRough.fillStyle = '#f2f2f2';
        ctxRough.fillRect(x - 3, y + h - 10, 28, 13);
      }

      // Bump height + varied worn stone roughness (center causeway slabs slightly smoother from foot traffic)
      ctxBump.fillStyle = '#cacaca';
      ctxBump.fillRect(x, y, w, h);
      ctxBump.fillStyle = '#f0f0f0';
      ctxBump.fillRect(x + 5, y + 5, w - 10, h - 10);

      const slabRough = isCenterLane
        ? variant === 0
          ? '#7c7c7c'
          : '#909090'
        : variant === 1
          ? '#8a8a8a'
          : '#a8a8a8';
      ctxRough.fillStyle = slabRough;
      ctxRough.fillRect(x + 3, y + 3, w - 6, h - 6);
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
    // Polished inlaid brass catches specular torch & sun highlights!
    ctxRough.fillStyle = '#383838';
    ctxRough.fillRect(0, borderY - 3, 512, 6);
  }

  const cobbleMap = configurePbrMap(new THREE.CanvasTexture(cCol), true, 16, 1, maxAnisotropy);
  const cobbleBump = configurePbrMap(new THREE.CanvasTexture(cBump), false, 16, 1, maxAnisotropy);
  const cobbleRoughness = configurePbrMap(new THREE.CanvasTexture(cRough), false, 16, 1, maxAnisotropy);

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

  // 3. Organic Lush Meadow / Forest Floor (deterministic hash avoids periodic striping stripes)
  const [gCol, gCtx] = makeCanvas(256, 256);
  gCtx.fillStyle = pal.grass;
  gCtx.fillRect(0, 0, 256, 256);
  // Soft organic moss & soil patches wrapped cleanly across tile seams
  for (let i = 0; i < 95; i++) {
    const px = hash01(i * 3.17) * 256;
    const py = hash01(i * 5.91 + 11) * 256;
    const rad = 10 + hash01(i * 7.13 + 3) * 18;
    gCtx.fillStyle = i % 2 === 0 ? 'rgba(18, 34, 14, 0.14)' : 'rgba(165, 224, 108, 0.1)';
    for (const ox of [-256, 0, 256]) {
      for (const oy of [-256, 0, 256]) {
        gCtx.beginPath();
        gCtx.arc(px + ox, py + oy, rad, 0, Math.PI * 2);
        gCtx.fill();
      }
    }
  }
  // Natural blade flecks & clover highlights
  for (let i = 0; i < 420; i++) {
    const gx = Math.floor(hash01(i * 1.73 + 29) * 254);
    const gy = Math.floor(hash01(i * 2.41 + 57) * 254);
    gCtx.fillStyle =
      i % 5 === 0
        ? pal.mossHi
        : i % 3 === 0
          ? pal.moss
          : i % 2 === 0
            ? 'rgba(175, 232, 114, 0.14)'
            : 'rgba(14, 26, 10, 0.18)';
    gCtx.fillRect(gx, gy, 3 + (i % 3), 2 + (i % 2));
  }
  const groundMap = configurePbrMap(new THREE.CanvasTexture(gCol), true, 18, 12, maxAnisotropy);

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

  return {
    cobbleMap,
    cobbleBump,
    cobbleRoughness,
    masonryMap,
    masonryBump,
    groundMap,
    runeMap,
    baseRingMap,
  };
}

/**
 * Hand-crafted procedural PBR material sets for Wayside Salvage Camp cottages & shops:
 * Tudor plaster + oak framing, kiln-fired brick, weathered timber planks, overlapping shingles, and dressed ashlar stone.
 */
export function createBuildingTextureSet(maxAnisotropy: number): BuildingTextureSet {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));

  // 1. Tudor Wattle-and-Daub Plaster with Dark Oak Half-Timber Framing (256x256)
  const [pCol, pCtx] = makeCanvas(256, 256);
  const [pBump, pBCtx] = makeCanvas(256, 256);
  pCtx.fillStyle = '#c9baa0';
  pCtx.fillRect(0, 0, 256, 256);
  pBCtx.fillStyle = '#848484';
  pBCtx.fillRect(0, 0, 256, 256);

  // Subtle stucco mottling wrapped cleanly across seams
  for (let i = 0; i < 160; i++) {
    const px = hash01(i * 2.13 + 7) * 256;
    const py = hash01(i * 4.71 + 19) * 256;
    const r = 8 + hash01(i * 6.37) * 18;
    const dark = i % 2 === 0;
    pCtx.fillStyle = dark ? 'rgba(130, 112, 86, 0.14)' : 'rgba(246, 236, 216, 0.16)';
    pBCtx.fillStyle = dark ? 'rgba(92, 92, 92, 0.25)' : 'rgba(176, 176, 176, 0.22)';
    for (const ox of [-256, 0, 256]) {
      for (const oy of [-256, 0, 256]) {
        pCtx.beginPath();
        pCtx.arc(px + ox, py + oy, r, 0, Math.PI * 2);
        pCtx.fill();
        pBCtx.beginPath();
        pBCtx.arc(px + ox, py + oy, r, 0, Math.PI * 2);
        pBCtx.fill();
      }
    }
  }
  // Fine mineral lime speckles
  for (let i = 0; i < 550; i++) {
    const sx = Math.floor(hash01(i * 1.43 + 101) * 254);
    const sy = Math.floor(hash01(i * 3.11 + 211) * 254);
    pCtx.fillStyle = i % 3 === 0 ? 'rgba(90, 74, 54, 0.18)' : 'rgba(252, 244, 228, 0.2)';
    pCtx.fillRect(sx, sy, 2 + (i % 3), 2);
  }
  // Dark oak half-timber border & mid-rail beams
  const drawOakBeam = (x: number, y: number, w: number, h: number) => {
    pCtx.fillStyle = '#472f1e';
    pCtx.fillRect(x, y, w, h);
    pCtx.fillStyle = 'rgba(255, 224, 180, 0.12)';
    pCtx.fillRect(x, y, w, Math.min(3, h));
    pCtx.fillStyle = 'rgba(20, 12, 6, 0.35)';
    pCtx.fillRect(x, y + h - Math.min(3, h), w, Math.min(3, h));
    pBCtx.fillStyle = '#e0e0e0';
    pBCtx.fillRect(x, y, w, h);
  };
  drawOakBeam(0, 0, 256, 16);
  drawOakBeam(0, 120, 256, 14);
  drawOakBeam(0, 242, 256, 14);
  drawOakBeam(0, 0, 14, 256);
  drawOakBeam(121, 0, 14, 256);
  drawOakBeam(242, 0, 14, 256);

  // Diagonal Tudor corner braces
  pCtx.save();
  pCtx.strokeStyle = '#472f1e';
  pCtx.lineWidth = 10;
  pBCtx.save();
  pBCtx.strokeStyle = '#dcdcdc';
  pBCtx.lineWidth = 10;
  for (const [x1, y1, x2, y2] of [
    [12, 118, 66, 14],
    [244, 118, 190, 14],
  ]) {
    pCtx.beginPath();
    pCtx.moveTo(x1, y1);
    pCtx.lineTo(x2, y2);
    pCtx.stroke();
    pBCtx.beginPath();
    pBCtx.moveTo(x1, y1);
    pBCtx.lineTo(x2, y2);
    pBCtx.stroke();
  }
  pCtx.restore();
  pBCtx.restore();

  const plasterMap = configurePbrMap(new THREE.CanvasTexture(pCol), true, 1, 1, aniso);
  const plasterBump = configurePbrMap(new THREE.CanvasTexture(pBump), false, 1, 1, aniso);

  // 2. Kiln-Fired Terracotta & Soot Brick Masonry (256x256)
  const [bCol, bCtx] = makeCanvas(256, 256);
  const [bBump, bBCtx] = makeCanvas(256, 256);
  bCtx.fillStyle = '#3b2820';
  bCtx.fillRect(0, 0, 256, 256);
  bBCtx.fillStyle = '#242424';
  bBCtx.fillRect(0, 0, 256, 256);

  const brickPalette = ['#7d3724', '#8f432b', '#6b2e1e', '#994e32', '#733422'];
  const rows = 8;
  const cols = 4;
  const bh = 256 / rows;
  const bw = 256 / cols;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (bw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const seed = r * 31 + c * 17 + 5;
      const x = c * bw + offset + 2;
      const y = r * bh + 2;
      const w = bw - 4;
      const h = bh - 4;
      const shade = brickPalette[Math.floor(hash01(seed) * brickPalette.length)];
      bCtx.fillStyle = shade;
      bCtx.fillRect(x, y, w, h);
      bCtx.fillStyle = 'rgba(255, 224, 190, 0.14)';
      bCtx.fillRect(x, y, w, 3);
      bCtx.fillStyle = 'rgba(20, 8, 4, 0.28)';
      bCtx.fillRect(x, y + h - 3, w, 3);
      // Subtle kiln scorch speckling
      for (let s = 0; s < 5; s++) {
        const sx = x + hash01(seed + s * 3.7) * (w - 4);
        const sy = y + hash01(seed + s * 7.1) * (h - 4);
        bCtx.fillStyle = s % 2 === 0 ? 'rgba(32, 16, 10, 0.24)' : 'rgba(235, 168, 120, 0.12)';
        bCtx.fillRect(sx, sy, 4, 2);
      }
      bBCtx.fillStyle = '#cfcfcf';
      bBCtx.fillRect(x, y, w, h);
      bBCtx.fillStyle = '#ededed';
      bBCtx.fillRect(x + 2, y + 2, w - 4, h - 5);
    }
  }
  const brickMap = configurePbrMap(new THREE.CanvasTexture(bCol), true, 1.5, 1.5, aniso);
  const brickBump = configurePbrMap(new THREE.CanvasTexture(bBump), false, 1.5, 1.5, aniso);

  // 3. Weathered Oak Plank Timber (256x256 — used for floors, wainscot, beams & shutters)
  const [wCol, wCtx] = makeCanvas(256, 256);
  const [wBump, wBCtx] = makeCanvas(256, 256);
  wCtx.fillStyle = '#4c3220';
  wCtx.fillRect(0, 0, 256, 256);
  wBCtx.fillStyle = '#282828';
  wBCtx.fillRect(0, 0, 256, 256);

  const plankTones = ['#94663f', '#845935', '#9e6f46', '#7b5130'];
  const plankRows = 6;
  const ph = 256 / plankRows;
  for (let p = 0; p < plankRows; p++) {
    const py = p * ph;
    const tone = plankTones[Math.floor(hash01(p * 19 + 3) * plankTones.length)];
    wCtx.fillStyle = tone;
    wCtx.fillRect(0, py + 2, 256, ph - 3);
    wCtx.fillStyle = 'rgba(255, 224, 184, 0.1)';
    wCtx.fillRect(0, py + 2, 256, 3);
    wBCtx.fillStyle = '#c8c8c8';
    wBCtx.fillRect(0, py + 2, 256, ph - 3);

    // Fine longitudinal wood grain lines
    for (let g = 0; g < 18; g++) {
      const gy = py + 5 + hash01(p * 41 + g * 5.3) * (ph - 10);
      const gx = hash01(p * 23 + g * 9.7) * 200;
      const gw = 35 + hash01(p * 13 + g * 3.1) * 90;
      wCtx.fillStyle = g % 2 === 0 ? 'rgba(42, 22, 10, 0.2)' : 'rgba(225, 178, 130, 0.12)';
      wCtx.fillRect(gx % 256, gy, gw, 2);
      wCtx.fillRect((gx % 256) - 256, gy, gw, 2);
    }

    // Staggered plank butt joints & forged nail heads
    const jointX = Math.floor(hash01(p * 29 + 11) * 190 + 30);
    wCtx.fillStyle = '#2d1c10';
    wCtx.fillRect(jointX, py + 2, 3, ph - 3);
    wBCtx.fillStyle = '#303030';
    wBCtx.fillRect(jointX, py + 2, 3, ph - 3);
    for (const nx of [jointX - 8, jointX + 8]) {
      wCtx.fillStyle = '#241914';
      wCtx.fillRect(nx, py + 8, 3, 3);
      wCtx.fillRect(nx, py + ph - 10, 3, 3);
    }
  }
  const woodPlankMap = configurePbrMap(new THREE.CanvasTexture(wCol), true, 1.5, 1.5, aniso);
  const woodPlankBump = configurePbrMap(new THREE.CanvasTexture(wBump), false, 1.5, 1.5, aniso);

  // 4. Overlapping Scalloped Roof Shingles (256x256 — neutral value so slate/cedar tints read cleanly)
  const [rCol, rCtx] = makeCanvas(256, 256);
  const [rBump, rBCtx] = makeCanvas(256, 256);
  rCtx.fillStyle = '#5a5a5a';
  rCtx.fillRect(0, 0, 256, 256);
  rBCtx.fillStyle = '#3a3a3a';
  rBCtx.fillRect(0, 0, 256, 256);

  const shingleRows = 8;
  const shingleCols = 8;
  const sh = 256 / shingleRows;
  const sw = 256 / shingleCols;
  for (let row = 0; row < shingleRows; row++) {
    const xShift = (row % 2) * (sw * 0.5);
    const yTop = row * sh;
    for (let col = -1; col <= shingleCols; col++) {
      const seed = row * 47 + col * 19 + 8;
      const sx = col * sw + xShift + 1;
      const val = Math.floor(136 + (hash01(seed) - 0.5) * 34);
      rCtx.fillStyle = `rgb(${val}, ${val}, ${val})`;
      rCtx.beginPath();
      rCtx.moveTo(sx, yTop);
      rCtx.lineTo(sx + sw - 2, yTop);
      rCtx.lineTo(sx + sw - 2, yTop + sh - 5);
      rCtx.quadraticCurveTo(sx + (sw - 2) * 0.5, yTop + sh + 3, sx, yTop + sh - 5);
      rCtx.closePath();
      rCtx.fill();

      // Overlap shadow lip & highlight edge
      rCtx.strokeStyle = 'rgba(12, 12, 14, 0.48)';
      rCtx.lineWidth = 2.5;
      rCtx.stroke();
      rCtx.fillStyle = 'rgba(255, 255, 255, 0.12)';
      rCtx.fillRect(sx + 3, yTop + 2, sw - 8, 2);

      // Matching bump height gradient from top (tucked under) to bottom lip (raised)
      const bg = rBCtx.createLinearGradient(0, yTop, 0, yTop + sh);
      bg.addColorStop(0, '#787878');
      bg.addColorStop(0.82, '#ebebeb');
      bg.addColorStop(1, '#262626');
      rBCtx.fillStyle = bg;
      rBCtx.fillRect(sx, yTop, sw - 2, sh);
    }
  }
  const roofShingleMap = configurePbrMap(new THREE.CanvasTexture(rCol), true, 2, 1.4, aniso);
  const roofShingleBump = configurePbrMap(new THREE.CanvasTexture(rBump), false, 2, 1.4, aniso);

  // 5. Dressed Warm Ashlar Building Stonework (256x256 — for Bram's Salvage Smithy & Chimneys)
  const [sCol, sCtx] = makeCanvas(256, 256);
  const [sBump, sBCtx] = makeCanvas(256, 256);
  sCtx.fillStyle = '#3b332b';
  sCtx.fillRect(0, 0, 256, 256);
  sBCtx.fillStyle = '#202020';
  sBCtx.fillRect(0, 0, 256, 256);

  const ashlarPalette = ['#8c7f6d', '#9e907b', '#7a6f5f', '#a69882', '#827665'];
  const sRows = 6;
  const sCols = 4;
  const sH = 256 / sRows;
  const sW = 256 / sCols;
  for (let r = 0; r < sRows; r++) {
    const off = (r % 2) * (sW * 0.5);
    for (let c = -1; c <= sCols; c++) {
      const seed = r * 53 + c * 23 + 17;
      const x = c * sW + off + 2;
      const y = r * sH + 2;
      const w = sW - 4;
      const h = sH - 4;
      sCtx.fillStyle = ashlarPalette[Math.floor(hash01(seed) * ashlarPalette.length)];
      sCtx.fillRect(x, y, w, h);
      sCtx.fillStyle = 'rgba(255, 248, 230, 0.16)';
      sCtx.fillRect(x, y, w, 3);
      sCtx.fillStyle = 'rgba(24, 18, 12, 0.25)';
      sCtx.fillRect(x, y + h - 3, w, 3);
      sBCtx.fillStyle = '#d4d4d4';
      sBCtx.fillRect(x, y, w, h);
      sBCtx.fillStyle = '#f0f0f0';
      sBCtx.fillRect(x + 3, y + 3, w - 6, h - 6);
    }
  }
  const stoneWallMap = configurePbrMap(new THREE.CanvasTexture(sCol), true, 1.4, 1.4, aniso);
  const stoneWallBump = configurePbrMap(new THREE.CanvasTexture(sBump), false, 1.4, 1.4, aniso);

  return {
    plasterMap,
    plasterBump,
    brickMap,
    brickBump,
    woodPlankMap,
    woodPlankBump,
    roofShingleMap,
    roofShingleBump,
    stoneWallMap,
    stoneWallBump,
  };
}

// ==================== CRISP HD-2D PIXEL SPRITE TEXTURE CACHE ====================
const SPRITE_BAKE_REV = 'v6_hd2d_combos_bosses';
const heroTexCache = new Map<string, THREE.CanvasTexture>();
const enemyTexCache = new Map<string, THREE.CanvasTexture>();
const bellTexCache = new Map<string, THREE.CanvasTexture>();
const npcTexCache = new Map<string, THREE.CanvasTexture>();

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
  const key = `${SPRITE_BAKE_REV}_hair6_${hero}_${frame}_${auraColor}`;
  let tex = heroTexCache.get(key);
  if (!tex) {
    tex = makeCrispSpriteTexture(getHeroSpriteCanvas(hero, frame, auraColor));
    heroTexCache.set(key, tex);
  }
  return tex;
}

/**
 * Incrementally bakes & caches all hero sprite animation frames across animation frames
 * behind the LoadingScreen so first swings, jumps, dashes & hair physics never hitch.
 */
export function prewarmHeroSpriteTextures(
  entries: Array<{ hero: HeroId; auraColor: string }>,
  onProgress?: (ratio: number, statusText: string) => void
): Promise<void> {
  const queue: Array<{ hero: HeroId; frame: HeroFrameKey; auraColor: string }> = [];
  for (const entry of entries) {
    for (const frame of ALL_HERO_FRAMES) {
      const key = `${SPRITE_BAKE_REV}_hair6_${entry.hero}_${frame}_${entry.auraColor}`;
      if (!heroTexCache.has(key)) {
        queue.push({ hero: entry.hero, frame, auraColor: entry.auraColor });
      }
    }
  }

  if (queue.length === 0) {
    onProgress?.(1, 'Ready');
    return Promise.resolve();
  }

  return new Promise((resolve) => {
    let idx = 0;
    const total = queue.length;
    const chunk = () => {
      // Bake up to 4 hi-bit frames per rAF (~6-10ms) so the loading seal stays silky 60fps
      const end = Math.min(total, idx + 4);
      for (; idx < end; idx++) {
        const item = queue[idx];
        getHeroSpriteTexture(item.hero, item.frame, item.auraColor);
      }
      const ratio = idx / total;
      onProgress?.(
        ratio,
        ratio < 0.45
          ? 'Weaving character animations...'
          : ratio < 0.85
            ? 'Compiling HD-2D shaders...'
            : 'Tuning bronze harmonics...'
      );
      if (idx < total) {
        requestAnimationFrame(chunk);
      } else {
        resolve();
      }
    };
    requestAnimationFrame(chunk);
  });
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

export function getNpcSpriteTexture(kind: CampNpcKind, frameIdx: number): THREE.CanvasTexture {
  const f = frameIdx % 2;
  const key = `${SPRITE_BAKE_REV}_npc_${kind}_${f}`;
  let tex = npcTexCache.get(key);
  if (!tex) {
    tex = makeCrispSpriteTexture(getNpcSpriteCanvas(kind, f));
    npcTexCache.set(key, tex);
  }
  return tex;
}

/**
 * Generates a horizontally seamless 512x128 drifting valley/ruin fog ribbon texture
 * that tiles smoothly along U for multi-layer depth parallax.
 */
export function createFogRibbonTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 128);
  ctx.clearRect(0, 0, 512, 128);

  // Overlapping soft horizontal cloud puffs wrapped across x = 0 and x = 512 for seamless tiling
  const puffs = [
    { x: 64, y: 74, rx: 110, ry: 42, a: 0.42 },
    { x: 185, y: 60, rx: 130, ry: 48, a: 0.36 },
    { x: 320, y: 78, rx: 120, ry: 44, a: 0.44 },
    { x: 440, y: 64, rx: 115, ry: 46, a: 0.38 },
  ];
  for (const pf of puffs) {
    for (const wrapX of [pf.x, pf.x - 512, pf.x + 512]) {
      ctx.save();
      ctx.translate(wrapX, pf.y);
      ctx.scale(1, pf.ry / pf.rx);
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, pf.rx);
      g.addColorStop(0, `rgba(255, 255, 255, ${pf.a})`);
      g.addColorStop(0.55, `rgba(255, 255, 255, ${pf.a * 0.45})`);
      g.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, pf.rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Soft vertical edge feathering so top and bottom edges never show seams
  ctx.globalCompositeOperation = 'destination-in';
  const vMask = ctx.createLinearGradient(0, 0, 0, 128);
  vMask.addColorStop(0, 'rgba(255, 255, 255, 0)');
  vMask.addColorStop(0.28, 'rgba(255, 255, 255, 1)');
  vMask.addColorStop(0.75, 'rgba(255, 255, 255, 0.85)');
  vMask.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = vMask;
  ctx.fillRect(0, 0, 512, 128);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
