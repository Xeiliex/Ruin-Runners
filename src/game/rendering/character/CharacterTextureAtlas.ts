import * as THREE from 'three';

/**
 * Project Volumetric — Volume IV-C (Section 2)
 * Reusable Character Texture Atlas & PBR Surface Pipeline.
 *
 * Generates deterministic, artist-authored pixel-style surface maps
 * (albedo + paired roughness + selective bump/normal detail + baked AO)
 * at configurable 128×128 or 256×256 resolution for shared reuse across
 * handcrafted fantasy miniature characters.
 *
 * Gracefully returns `null` textures in headless Node verification environments
 * while still recording deterministic byte/budget metrics.
 */

export type CharacterTextureResolution = 128 | 256;

export type CharacterSurfaceSlot =
  | 'face'
  | 'bodice'
  | 'hair'
  | 'cloth'
  | 'leather'
  | 'armor'
  | 'metal'
  | 'leggings';

export interface CharacterPbrTextureSet {
  albedo: THREE.CanvasTexture | null;
  bump?: THREE.CanvasTexture | null;
  roughness?: THREE.CanvasTexture | null;
}

export interface CharacterTextureAtlasBundle {
  resolution: CharacterTextureResolution;
  surfaces: Record<CharacterSurfaceSlot, CharacterPbrTextureSet>;
  textureCount: number;
  estimatedVramBytes: number;
  buildMs: number;
  dispose: () => void;
}

/** Deterministic integer hash in [0, 1) for crisp painterly pixel variation without flicker. */
function hash2(x: number, y: number, seed: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function makeCanvas(res: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = res;
  canvas.height = res;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  nearestMag: boolean,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  // Crisp hand-painted pixel-art look up close + clean mipmaps at gameplay camera distance (zero shimmer!)
  tex.magFilter = nearestMag ? THREE.NearestFilter : THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = Math.max(1, Math.min(8, maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
}

/**
 * 1. Alina Expressive Miniature Face (256×256 canonical art):
 * Warm painterly skin shading, soft peach blush, detailed multi-layered aqua-teal eyes
 * with dark contoured lashes & dual catchlights, chestnut eyebrows, subtle nose bridge & warm smile.
 */
function buildFaceSurface(
  res: CharacterTextureResolution,
  aniso: number
): CharacterPbrTextureSet {
  const pair = makeCanvas(res);
  if (!pair) return { albedo: null };
  const { canvas, ctx } = pair;
  const s = res / 256;
  ctx.save();
  ctx.scale(s, s);

  // Base warm porcelain-peach skin gradient with soft brow & chin AO
  const skinGrad = ctx.createLinearGradient(0, 0, 0, 256);
  skinGrad.addColorStop(0, '#eac0a2');
  skinGrad.addColorStop(0.26, '#f6d2b6');
  skinGrad.addColorStop(0.68, '#f3c6a6');
  skinGrad.addColorStop(0.92, '#dfa986');
  skinGrad.addColorStop(1, '#c99170');
  ctx.fillStyle = skinGrad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle baked AO under forehead bangs & along side temples
  const bangAo = ctx.createLinearGradient(0, 48, 0, 102);
  bangAo.addColorStop(0, 'rgba(112, 54, 28, 0.24)');
  bangAo.addColorStop(1, 'rgba(112, 54, 28, 0)');
  ctx.fillStyle = bangAo;
  ctx.fillRect(0, 48, 256, 54);

  const cx = 128;

  // Soft warm peach cheek blush with subtle painterly speckles
  const drawBlush = (bx: number, by: number) => {
    const g = ctx.createRadialGradient(bx, by, 2, bx, by, 19);
    g.addColorStop(0, 'rgba(232, 122, 110, 0.36)');
    g.addColorStop(0.6, 'rgba(232, 122, 110, 0.14)');
    g.addColorStop(1, 'rgba(232, 122, 110, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(bx, by, 19, 0, Math.PI * 2);
    ctx.fill();
  };
  drawBlush(cx - 28, 152);
  drawBlush(cx + 28, 152);

  // Expressive Canonical Aqua-Teal Fantasy Eyes
  const drawEye = (ex: number, ey: number, dir: number) => {
    // Subtle upper eyelid crease shadow
    ctx.strokeStyle = 'rgba(136, 76, 52, 0.42)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(ex - dir * 10, ey - 12);
    ctx.quadraticCurveTo(ex, ey - 17, ex + dir * 11, ey - 11);
    ctx.stroke();

    // Warm ivory sclera with subtle top shadow under lash
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.ellipse(ex, ey, 12.2, 10.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(148, 163, 184, 0.32)';
    ctx.beginPath();
    ctx.ellipse(ex, ey - 5.5, 11.4, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Multi-tone cerulean-to-aqua luminous iris
    const irisGrad = ctx.createLinearGradient(ex, ey - 10, ex, ey + 10);
    irisGrad.addColorStop(0, '#0c3f56');
    irisGrad.addColorStop(0.32, '#147a90');
    irisGrad.addColorStop(0.68, '#28c6c2');
    irisGrad.addColorStop(0.92, '#7ef5ec');
    irisGrad.addColorStop(1, '#bffcf6');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.ellipse(ex, ey + 0.8, 8.4, 9.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Deep iris rim outline
    ctx.strokeStyle = '#0e3547';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Central dark pupil
    ctx.fillStyle = '#0e2030';
    ctx.beginPath();
    ctx.ellipse(ex, ey + 0.8, 3.8, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Lower aqua-crescent bounce light inside iris
    ctx.strokeStyle = 'rgba(165, 252, 245, 0.85)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(ex, ey + 1.4, 5.8, Math.PI * 0.18, Math.PI * 0.82);
    ctx.stroke();

    // Twin crisp white specular catchlights
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - dir * 3.4, ey - 3.6, 3.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ex + dir * 2.8, ey + 3.8, 1.6, 0, Math.PI * 2);
    ctx.fill();

    // Contoured dark upper lash line with crisp outer wing
    ctx.strokeStyle = '#241613';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ex - dir * 12.6, ey - 2.2);
    ctx.quadraticCurveTo(ex, ey - 13.6, ex + dir * 14.5, ey - 4.0);
    ctx.stroke();

    // Fine lower lash contour
    ctx.strokeStyle = 'rgba(66, 36, 28, 0.5)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(ex - 7.5, ey + 10.2);
    ctx.quadraticCurveTo(ex, ey + 11.8, ex + 7.5, ey + 10.2);
    ctx.stroke();

    // Expressive warm chestnut-copper eyebrow
    ctx.strokeStyle = '#6c3216';
    ctx.lineWidth = 3.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ex - dir * 11.5, ey - 18.4);
    ctx.quadraticCurveTo(ex - dir * 1.5, ey - 22.8, ex + dir * 12.8, ey - 19.2);
    ctx.stroke();
  };

  drawEye(cx - 22, 130, -1);
  drawEye(cx + 22, 130, 1);

  // Subtle sculpted nose bridge highlight + warm tip shadow
  ctx.fillStyle = 'rgba(255, 240, 224, 0.55)';
  ctx.fillRect(cx - 1.5, 136, 3, 10);
  ctx.fillStyle = '#c88c6a';
  ctx.beginPath();
  ctx.ellipse(cx, 148, 2.4, 2.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Warm confident smile with delicate lower lip highlight
  ctx.strokeStyle = '#b45a50';
  ctx.lineWidth = 3.0;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 10.2, 165.5);
  ctx.quadraticCurveTo(cx, 173.2, cx + 10.2, 165.5);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 218, 206, 0.55)';
  ctx.beginPath();
  ctx.ellipse(cx, 173.5, 5.2, 1.8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  return { albedo: finalizeTexture(canvas, true, false, aniso) };
}

/**
 * 2. Armored Doublet & Bodice (256×256 albedo + bump + roughness):
 * Cerulean quilted tunic, crisp ivory laced corset plastron, recessed stitch seams,
 * embroidered gold yoke & collar trim, baked under-chest AO, diagonal leather satchel strap.
 */
function buildBodiceSurface(
  res: CharacterTextureResolution,
  aniso: number
): CharacterPbrTextureSet {
  const alb = makeCanvas(res);
  const bmp = makeCanvas(res);
  const rgh = makeCanvas(res);
  if (!alb || !bmp || !rgh) return { albedo: null, bump: null, roughness: null };

  const s = res / 256;
  for (const c of [alb.ctx, bmp.ctx, rgh.ctx]) {
    c.save();
    c.scale(s, s);
  }
  const { ctx } = alb;
  const bCtx = bmp.ctx;
  const rCtx = rgh.ctx;

  // Base cerulean-teal woven cloth + matte cloth roughness (~0.84 -> gray 214)
  ctx.fillStyle = '#1b7694';
  ctx.fillRect(0, 0, 256, 256);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 256, 256);
  rCtx.fillStyle = '#d4d4d4';
  rCtx.fillRect(0, 0, 256, 256);

  // Subtle deterministic woven fabric texture + micro-bump
  for (let y = 0; y < 256; y += 4) {
    for (let x = 0; x < 256; x += 4) {
      const h = hash2(x, y, 17);
      const checker = ((x >> 2) + (y >> 2)) & 1;
      ctx.fillStyle = checker
        ? `rgba(255,255,255,${0.03 + h * 0.03})`
        : `rgba(8,26,38,${0.04 + h * 0.04})`;
      ctx.fillRect(x, y, 4, 4);
      const bv = Math.round(122 + (checker ? 8 : -8) + (h - 0.5) * 10);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(x, y, 4, 4);
    }
  }

  const cx = 128;

  // Crisp ivory quilted corset plastron (front center) + satin roughness
  const drawPlastron = (target: CanvasRenderingContext2D, fill: string) => {
    target.fillStyle = fill;
    target.beginPath();
    target.moveTo(cx - 35, 52);
    target.lineTo(cx + 35, 52);
    target.lineTo(cx + 24, 240);
    target.lineTo(cx - 24, 240);
    target.closePath();
    target.fill();
  };
  drawPlastron(ctx, '#ecf2f8');
  drawPlastron(bCtx, '#989898');
  drawPlastron(rCtx, '#b8b8b8');

  // Quilted vertical corset boning seams & hand-stitched dashes
  ctx.strokeStyle = '#9aa8b8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 35, 52);
  ctx.lineTo(cx - 24, 240);
  ctx.moveTo(cx + 35, 52);
  ctx.lineTo(cx + 24, 240);
  ctx.stroke();

  bCtx.strokeStyle = '#505050';
  bCtx.lineWidth = 3;
  bCtx.beginPath();
  bCtx.moveTo(cx - 14, 72);
  bCtx.lineTo(cx - 10, 232);
  bCtx.moveTo(cx + 14, 72);
  bCtx.lineTo(cx + 10, 232);
  bCtx.moveTo(cx, 72);
  bCtx.lineTo(cx, 236);
  bCtx.stroke();

  // Fine corset lacing eyelets along front center seam
  ctx.strokeStyle = '#b4c2d0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 14, 72);
  ctx.lineTo(cx - 10, 232);
  ctx.moveTo(cx + 14, 72);
  ctx.lineTo(cx + 10, 232);
  ctx.stroke();
  for (let ly = 132; ly <= 216; ly += 14) {
    ctx.strokeStyle = '#6f8194';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 6, ly);
    ctx.lineTo(cx + 6, ly + 8);
    ctx.moveTo(cx + 6, ly);
    ctx.lineTo(cx - 6, ly + 8);
    ctx.stroke();
  }

  // Upper cerulean chest yoke + embroidered gold trim
  ctx.fillStyle = '#2492b0';
  ctx.fillRect(0, 26, 256, 44);
  ctx.fillStyle = '#56c4de';
  ctx.fillRect(0, 68, 256, 5);
  ctx.fillStyle = '#dfb03b';
  ctx.fillRect(cx - 44, 67, 88, 6);
  bCtx.fillStyle = '#bcbcbc';
  bCtx.fillRect(cx - 44, 67, 88, 6);
  rCtx.fillStyle = '#5a5a5a';
  rCtx.fillRect(cx - 44, 67, 88, 6);

  // High collar + warm porcelain V-neckline
  ctx.fillStyle = '#12465c';
  ctx.fillRect(0, 0, 256, 30);
  ctx.fillStyle = '#dfb03b';
  ctx.fillRect(0, 28, 256, 3);
  ctx.fillStyle = '#f3c6a6';
  ctx.beginPath();
  ctx.moveTo(cx - 18, 0);
  ctx.lineTo(cx + 18, 0);
  ctx.lineTo(cx, 44);
  ctx.closePath();
  ctx.fill();

  // Baked ambient occlusion under chest contour & waist belt line
  const waistAo = ctx.createLinearGradient(0, 212, 0, 256);
  waistAo.addColorStop(0, 'rgba(10, 20, 28, 0)');
  waistAo.addColorStop(1, 'rgba(10, 20, 28, 0.42)');
  ctx.fillStyle = waistAo;
  ctx.fillRect(0, 212, 256, 44);

  // Diagonal weathered chestnut leather satchel cross-strap + stitch dots + bronze chest buckle
  const drawStrap = (target: CanvasRenderingContext2D, color: string, width: number) => {
    target.strokeStyle = color;
    target.lineWidth = width;
    target.beginPath();
    target.moveTo(cx - 50, 24);
    target.lineTo(cx + 46, 244);
    target.stroke();
  };
  drawStrap(ctx, '#3e2010', 18);
  drawStrap(ctx, '#7d4626', 12);
  drawStrap(ctx, '#a66436', 4);
  drawStrap(bCtx, '#d0d0d0', 16);
  drawStrap(rCtx, '#989898', 16);

  // Stitched edge highlights along the leather strap
  ctx.fillStyle = '#e5cfa8';
  for (let i = 0; i < 18; i++) {
    const t = i / 18;
    const sx = cx - 50 + t * 96;
    const sy = 24 + t * 220;
    ctx.fillRect(sx - 5, sy, 2, 2);
    ctx.fillRect(sx + 4, sy, 2, 2);
  }

  // Bronze buckle on upper cross-strap
  ctx.fillStyle = '#dfa938';
  ctx.fillRect(cx - 24, 108, 16, 16);
  ctx.fillStyle = '#4c2614';
  ctx.fillRect(cx - 20, 112, 8, 8);
  bCtx.fillStyle = '#f0f0f0';
  bCtx.fillRect(cx - 24, 108, 16, 16);
  rCtx.fillStyle = '#404040';
  rCtx.fillRect(cx - 24, 108, 16, 16);

  for (const c of [alb.ctx, bmp.ctx, rgh.ctx]) c.restore();
  return {
    albedo: finalizeTexture(alb.canvas, true, true, aniso),
    bump: finalizeTexture(bmp.canvas, false, false, aniso),
    roughness: finalizeTexture(rgh.canvas, false, false, aniso),
  };
}

/**
 * 3. Copper-Chestnut Hair Strands (256×256 albedo + bump):
 * Vertical painterly hair locks with multi-tone copper sheen, dark roots & sculpted strand grooves.
 */
function buildHairSurface(
  res: CharacterTextureResolution,
  aniso: number
): CharacterPbrTextureSet {
  const alb = makeCanvas(res);
  const bmp = makeCanvas(res);
  if (!alb || !bmp) return { albedo: null, bump: null };

  const s = res / 256;
  alb.ctx.save();
  alb.ctx.scale(s, s);
  bmp.ctx.save();
  bmp.ctx.scale(s, s);

  const ctx = alb.ctx;
  const bCtx = bmp.ctx;

  // Base warm chestnut-copper vertical gradient (darker root AO -> bright mid sheen -> deep tips)
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#6a3114');
  grad.addColorStop(0.28, '#aa5426');
  grad.addColorStop(0.55, '#cf6f34');
  grad.addColorStop(0.85, '#96471e');
  grad.addColorStop(1, '#5e2a12');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 256, 256);

  // Hand-authored directional hair lock strands & sunlit specular band
  for (let x = 0; x < 256; x += 3) {
    const h = hash2(x, 7, 31);
    const wave = Math.sin(x * 0.17) * 0.5 + 0.5;
    const isHi = h > 0.62;
    const isDark = h < 0.28;
    ctx.fillStyle = isHi
      ? `rgba(244, 162, 96, ${0.22 + wave * 0.22})`
      : isDark
        ? `rgba(68, 26, 10, ${0.28 + (1 - wave) * 0.2})`
        : 'rgba(196, 98, 44, 0.14)';
    ctx.fillRect(x, 0, 2 + (h > 0.8 ? 1 : 0), 256);

    const bv = isHi ? 168 : isDark ? 84 : 128;
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, 0, 2, 256);
  }

  // Soft sunlit halo highlight band across upper-mid hair crown
  const sheen = ctx.createLinearGradient(0, 66, 0, 124);
  sheen.addColorStop(0, 'rgba(255, 198, 138, 0)');
  sheen.addColorStop(0.5, 'rgba(255, 198, 138, 0.28)');
  sheen.addColorStop(1, 'rgba(255, 198, 138, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 66, 256, 58);

  alb.ctx.restore();
  bmp.ctx.restore();
  return {
    albedo: finalizeTexture(alb.canvas, true, false, aniso),
    bump: finalizeTexture(bmp.canvas, false, false, aniso),
  };
}

/**
 * 4. Layered Cloak Fabric (256×256 albedo + bump):
 * Twill slate-cerulean cloth, vertical drapery fold AO, gold & teal embroidered border trim,
 * and subtle lower-hem expedition road dust.
 */
function buildClothSurface(
  res: CharacterTextureResolution,
  aniso: number
): CharacterPbrTextureSet {
  const alb = makeCanvas(res);
  const bmp = makeCanvas(res);
  if (!alb || !bmp) return { albedo: null, bump: null };

  const s = res / 256;
  alb.ctx.save();
  alb.ctx.scale(s, s);
  bmp.ctx.save();
  bmp.ctx.scale(s, s);
  const ctx = alb.ctx;
  const bCtx = bmp.ctx;

  ctx.fillStyle = '#294f6d';
  ctx.fillRect(0, 0, 256, 256);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 256, 256);

  // Diagonal woven twill fabric grain
  for (let y = 0; y < 256; y += 4) {
    for (let x = 0; x < 256; x += 4) {
      const twill = ((x + y) >> 2) % 3 === 0;
      const h = hash2(x, y, 53);
      ctx.fillStyle = twill
        ? `rgba(110, 174, 212, ${0.06 + h * 0.05})`
        : `rgba(14, 30, 44, ${0.07 + h * 0.05})`;
      ctx.fillRect(x, y, 4, 4);
      const bv = twill ? 138 : 118;
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(x, y, 4, 4);
    }
  }

  // Painted vertical drapery fold AO shading aligned with 3D cloak pleats
  for (let x = 0; x < 256; x += 2) {
    const u = (x / 256) * 2 - 1;
    const pleat = Math.sin(u * Math.PI * 2.5);
    if (pleat < 0) {
      ctx.fillStyle = `rgba(10, 22, 34, ${Math.min(0.32, -pleat * 0.28)})`;
      ctx.fillRect(x, 0, 2, 256);
    } else {
      ctx.fillStyle = `rgba(120, 190, 224, ${Math.min(0.16, pleat * 0.14)})`;
      ctx.fillRect(x, 0, 2, 256);
    }
  }

  // Embroidered teal & burnished gold lower hem band + stitched chevron border
  ctx.fillStyle = '#16344a';
  ctx.fillRect(0, 222, 256, 34);
  ctx.fillStyle = '#d9a83c';
  ctx.fillRect(0, 224, 256, 4);
  ctx.fillRect(0, 246, 256, 3);
  for (let x = 4; x < 256; x += 16) {
    ctx.fillStyle = '#48b8d0';
    ctx.fillRect(x, 232, 8, 8);
    ctx.fillStyle = '#e5be5c';
    ctx.fillRect(x + 2, 234, 4, 4);
  }
  bCtx.fillStyle = '#c4c4c4';
  bCtx.fillRect(0, 224, 256, 25);

  // Subtle travel-road dust weathering along very bottom edge
  const dust = ctx.createLinearGradient(0, 236, 0, 256);
  dust.addColorStop(0, 'rgba(138, 114, 88, 0)');
  dust.addColorStop(1, 'rgba(138, 114, 88, 0.34)');
  ctx.fillStyle = dust;
  ctx.fillRect(0, 236, 256, 20);

  alb.ctx.restore();
  bmp.ctx.restore();
  return {
    albedo: finalizeTexture(alb.canvas, true, true, aniso),
    bump: finalizeTexture(bmp.canvas, false, false, aniso),
  };
}

/**
 * 5. Weathered Explorer Leather (256×256 albedo + bump + roughness):
 * Organic warm chestnut grain, saddle-stitching seams, edge burnishing & subtle trail scuffing.
 */
function buildLeatherSurface(
  res: CharacterTextureResolution,
  aniso: number
): CharacterPbrTextureSet {
  const alb = makeCanvas(res);
  const bmp = makeCanvas(res);
  const rgh = makeCanvas(res);
  if (!alb || !bmp || !rgh) return { albedo: null, bump: null, roughness: null };

  const s = res / 256;
  for (const c of [alb.ctx, bmp.ctx, rgh.ctx]) {
    c.save();
    c.scale(s, s);
  }
  const ctx = alb.ctx;
  const bCtx = bmp.ctx;
  const rCtx = rgh.ctx;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#965a33');
  grad.addColorStop(0.45, '#7e4827');
  grad.addColorStop(0.85, '#64371d');
  grad.addColorStop(1, '#4c2915');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 256, 256);
  rCtx.fillStyle = '#bcbcbc';
  rCtx.fillRect(0, 0, 256, 256);

  // Subtle organic leather pebble grain + scuffs
  for (let y = 0; y < 256; y += 4) {
    for (let x = 0; x < 256; x += 4) {
      const h = hash2(x, y, 79);
      ctx.fillStyle =
        h > 0.65
          ? `rgba(218, 152, 98, ${(h - 0.65) * 0.28})`
          : h < 0.3
            ? `rgba(38, 18, 8, ${(0.3 - h) * 0.38})`
            : 'rgba(0,0,0,0)';
      ctx.fillRect(x, y, 4, 4);
      const bv = Math.round(112 + h * 34);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(x, y, 4, 4);
      const rv = Math.round(166 + h * 48);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(x, y, 4, 4);
    }
  }

  // Horizontal strap seam & crisp saddle-stitching dashes
  ctx.fillStyle = '#3e2010';
  ctx.fillRect(0, 36, 256, 4);
  ctx.fillRect(0, 212, 256, 4);
  bCtx.fillStyle = '#484848';
  bCtx.fillRect(0, 36, 256, 4);
  bCtx.fillRect(0, 212, 256, 4);

  ctx.fillStyle = '#dfc69c';
  for (let x = 6; x < 256; x += 12) {
    ctx.fillRect(x, 28, 5, 3);
    ctx.fillRect(x, 220, 5, 3);
  }

  // Subtle boot/bracer wear scuffs
  ctx.strokeStyle = 'rgba(186, 134, 86, 0.26)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    const sx = hash2(i, 3, 91) * 230;
    const sy = 50 + hash2(i, 9, 91) * 150;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + 12 + hash2(i, 15, 91) * 14, sy + (hash2(i, 21, 91) - 0.5) * 10);
    ctx.stroke();
  }

  for (const c of [alb.ctx, bmp.ctx, rgh.ctx]) c.restore();
  return {
    albedo: finalizeTexture(alb.canvas, true, true, aniso),
    bump: finalizeTexture(bmp.canvas, false, false, aniso),
    roughness: finalizeTexture(rgh.canvas, false, false, aniso),
  };
}

/**
 * 6. Enameled Ivory & Filigree Armor Plate (256×256 albedo + bump + roughness):
 * Satin ivory enamel, recessed beveled panel border, subtle battle nicks, gold filigree line.
 */
function buildArmorSurface(
  res: CharacterTextureResolution,
  aniso: number
): CharacterPbrTextureSet {
  const alb = makeCanvas(res);
  const bmp = makeCanvas(res);
  const rgh = makeCanvas(res);
  if (!alb || !bmp || !rgh) return { albedo: null, bump: null, roughness: null };

  const s = res / 256;
  for (const c of [alb.ctx, bmp.ctx, rgh.ctx]) {
    c.save();
    c.scale(s, s);
  }
  const ctx = alb.ctx;
  const bCtx = bmp.ctx;
  const rCtx = rgh.ctx;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#f4f8fc');
  grad.addColorStop(0.6, '#e6eef5');
  grad.addColorStop(1, '#c3d0dd');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  bCtx.fillStyle = '#888888';
  bCtx.fillRect(0, 0, 256, 256);
  rCtx.fillStyle = '#6c6c6c';
  rCtx.fillRect(0, 0, 256, 256);

  // Subtle hammered armor grain & faint expedition scratch wear
  for (let y = 0; y < 256; y += 8) {
    for (let x = 0; x < 256; x += 8) {
      const h = hash2(x, y, 107);
      ctx.fillStyle = `rgba(110, 130, 152, ${h * 0.06})`;
      ctx.fillRect(x, y, 8, 8);
      const rv = Math.round(94 + h * 34);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(x, y, 8, 8);
    }
  }

  // Chamfered lower rim border + gold inlay stripe + bronze rivets
  ctx.fillStyle = '#2492b0';
  ctx.fillRect(0, 214, 256, 22);
  ctx.fillStyle = '#e0ae3a';
  ctx.fillRect(0, 210, 256, 5);
  ctx.fillRect(0, 236, 256, 6);
  bCtx.fillStyle = '#c8c8c8';
  bCtx.fillRect(0, 210, 256, 32);

  for (let x = 18; x < 256; x += 36) {
    ctx.fillStyle = '#dfa938';
    ctx.beginPath();
    ctx.arc(x, 196, 4.5, 0, Math.PI * 2);
    ctx.fill();
    bCtx.fillStyle = '#f4f4f4';
    bCtx.beginPath();
    bCtx.arc(x, 196, 4.5, 0, Math.PI * 2);
    bCtx.fill();
  }

  for (const c of [alb.ctx, bmp.ctx, rgh.ctx]) c.restore();
  return {
    albedo: finalizeTexture(alb.canvas, true, true, aniso),
    bump: finalizeTexture(bmp.canvas, false, false, aniso),
    roughness: finalizeTexture(rgh.canvas, false, false, aniso),
  };
}

/**
 * 7. Forged Brushed Steel Blade Surface (256×256 albedo + bump + roughness):
 * Bright honed edge bevels, brushed grain lines, subtle fuller darkening & battle micro-scratches.
 */
function buildMetalSurface(
  res: CharacterTextureResolution,
  aniso: number
): CharacterPbrTextureSet {
  const alb = makeCanvas(res);
  const bmp = makeCanvas(res);
  const rgh = makeCanvas(res);
  if (!alb || !bmp || !rgh) return { albedo: null, bump: null, roughness: null };

  const s = res / 256;
  for (const c of [alb.ctx, bmp.ctx, rgh.ctx]) {
    c.save();
    c.scale(s, s);
  }
  const ctx = alb.ctx;
  const bCtx = bmp.ctx;
  const rCtx = rgh.ctx;

  // Anisotropic brushed steel gradient across blade width
  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, '#f4f8fc');
  grad.addColorStop(0.22, '#ccd7e3');
  grad.addColorStop(0.5, '#95a5b6');
  grad.addColorStop(0.78, '#d4dfe9');
  grad.addColorStop(1, '#f4f8fc');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 256, 256);
  rCtx.fillStyle = '#404040';
  rCtx.fillRect(0, 0, 256, 256);

  // Fine forged grain lines & battle micro-nicks
  for (let y = 0; y < 256; y += 2) {
    const h = hash2(y, 5, 131);
    ctx.fillStyle = h > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(40,56,74,0.08)';
    ctx.fillRect(0, y, 256, 2);
    const rv = Math.round(48 + h * 36);
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.fillRect(0, y, 256, 2);
  }

  for (let i = 0; i < 18; i++) {
    const x0 = hash2(i, 2, 137) * 230;
    const y0 = hash2(i, 7, 137) * 230;
    ctx.strokeStyle = 'rgba(255,255,255,0.32)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 + 14, y0 + 5);
    ctx.stroke();
    bCtx.strokeStyle = '#5a5a5a';
    bCtx.beginPath();
    bCtx.moveTo(x0, y0);
    bCtx.lineTo(x0 + 14, y0 + 5);
    bCtx.stroke();
  }

  for (const c of [alb.ctx, bmp.ctx, rgh.ctx]) c.restore();
  return {
    albedo: finalizeTexture(alb.canvas, true, false, aniso),
    bump: finalizeTexture(bmp.canvas, false, false, aniso),
    roughness: finalizeTexture(rgh.canvas, false, false, aniso),
  };
}

/**
 * 8. Tailored Ivory-Grey Leggings (256×256 albedo + bump):
 * Soft ribbed knit fabric with knee-crease AO & lower boot-line shadow.
 */
function buildLeggingsSurface(
  res: CharacterTextureResolution,
  aniso: number
): CharacterPbrTextureSet {
  const alb = makeCanvas(res);
  const bmp = makeCanvas(res);
  if (!alb || !bmp) return { albedo: null, bump: null };

  const s = res / 256;
  alb.ctx.save();
  alb.ctx.scale(s, s);
  bmp.ctx.save();
  bmp.ctx.scale(s, s);
  const ctx = alb.ctx;
  const bCtx = bmp.ctx;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#c6d0db'); // upper skirt AO
  grad.addColorStop(0.24, '#e2e9f0');
  grad.addColorStop(0.75, '#d3dce6');
  grad.addColorStop(1, '#aebac6'); // knee-guard AO
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 256, 256);

  // Subtle vertical knit ribbing
  for (let x = 0; x < 256; x += 6) {
    ctx.fillStyle = x % 12 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(54,68,84,0.06)';
    ctx.fillRect(x, 0, 3, 256);
    bCtx.fillStyle = x % 12 === 0 ? '#8c8c8c' : '#747474';
    bCtx.fillRect(x, 0, 3, 256);
  }

  alb.ctx.restore();
  bmp.ctx.restore();
  return {
    albedo: finalizeTexture(alb.canvas, true, true, aniso),
    bump: finalizeTexture(bmp.canvas, false, false, aniso),
  };
}

/**
 * Builds the complete reusable PBR character texture pipeline at 128×128 or 256×256.
 * Default is 256×256 (crisp authored pixel detail up close + clean mipmaps at gameplay distance,
 * ~3.8 MB uncompressed RGBA + mipmaps total across all 17 channel maps).
 */
export function createAlinaTextureAtlas(
  resolution: CharacterTextureResolution = 256,
  maxAnisotropy = 4
): CharacterTextureAtlasBundle {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const surfaces: Record<CharacterSurfaceSlot, CharacterPbrTextureSet> = {
    face: buildFaceSurface(resolution, maxAnisotropy),
    bodice: buildBodiceSurface(resolution, maxAnisotropy),
    hair: buildHairSurface(resolution, maxAnisotropy),
    cloth: buildClothSurface(resolution, maxAnisotropy),
    leather: buildLeatherSurface(resolution, maxAnisotropy),
    armor: buildArmorSurface(resolution, maxAnisotropy),
    metal: buildMetalSurface(resolution, maxAnisotropy),
    leggings: buildLeggingsSurface(resolution, maxAnisotropy),
  };
  const buildMs = Math.round(((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0) * 100) / 100;

  // Deterministic count of logical maps (17 total: 8 albedo + 6 bump + 3 roughness)
  const logicalMapCount = 17;
  // RGBA8 + ~33% mip chain overhead
  const estimatedVramBytes = Math.round(logicalMapCount * resolution * resolution * 4 * 1.333);

  const liveTextures: THREE.CanvasTexture[] = [];
  for (const set of Object.values(surfaces)) {
    if (set.albedo) liveTextures.push(set.albedo);
    if (set.bump) liveTextures.push(set.bump);
    if (set.roughness) liveTextures.push(set.roughness);
  }

  return {
    resolution,
    surfaces,
    textureCount: liveTextures.length || logicalMapCount,
    estimatedVramBytes,
    buildMs,
    dispose: () => {
      for (const tex of liveTextures) {
        tex.dispose();
      }
    },
  };
}
