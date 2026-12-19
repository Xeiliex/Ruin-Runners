import * as THREE from 'three';
import type { HeroFrameKey } from '../PixelArtSprites';

/**
 * Project Volumetric Pass III (Section 7) — Approach B: Reference-Matched 128×116 Hi-Detail Alina Sprite.
 *
 * Authored directly from the Alina character reference artwork:
 * - Warm chestnut-copper hair with teal-and-dark arching headband & twin front-draping copper braids
 * - Bright aqua-teal eyes, crisp brows & warm determined expression
 * - Cerulean-teal & ivory-white armored bodice with golden chest emblem
 * - Faceted ivory-white & gold-trimmed shoulder pauldrons
 * - Chestnut-brown utility belt, square gold buckle, hip pouches & heavy forearm bracers
 * - Pale ivory-grey leggings, faceted cerulean-teal knee guards & sturdy brown boots
 * - Wide beveled silver broadsword with ornate winged steel crossguard & bronze pommel
 */

export type AlinaComparisonMode = 'classic' | 'hdSprite' | 'voxel';

const hdTextureCache = new Map<string, THREE.CanvasTexture>();

export function getAlinaHighDetailTexture(
  frame: HeroFrameKey,
  auraColor: string
): THREE.CanvasTexture {
  const key = `ref_v2_${frame}_${auraColor}`;
  const existing = hdTextureCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 116;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  drawAlinaReferenceSprite(ctx, frame, auraColor);

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  hdTextureCache.set(key, tex);
  return tex;
}

function drawLine(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  w: number,
  color: string
) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

function drawAlinaReferenceSprite(
  ctx: CanvasRenderingContext2D,
  frame: HeroFrameKey,
  auraColor: string
) {
  ctx.clearRect(0, 0, 128, 116);

  const isRun = frame.startsWith('run');
  const isIdle = frame.startsWith('idle');
  const isAtk =
    frame.startsWith('attack') ||
    frame.startsWith('heavy') ||
    frame.startsWith('counter') ||
    frame.startsWith('launch') ||
    frame.startsWith('air') ||
    frame.startsWith('plunge') ||
    frame.startsWith('dashAtk') ||
    frame.startsWith('skill');
  const isDash = frame === 'dash' || frame === 'dashGlide';
  const isJump = frame === 'jump' || frame === 'fall' || frame === 'jumpApex';
  const isHurt = frame.startsWith('hurt');

  const frameNum = parseInt(frame.replace(/\D/g, '') || '0', 10);
  const runPhase = isRun ? (frameNum / 8) * Math.PI * 2 : 0;
  const idlePhase = isIdle ? (frameNum / 4) * Math.PI * 2 : 0;

  const bobY = isRun
    ? -Math.abs(Math.sin(runPhase)) * 4.5
    : isIdle
      ? Math.sin(idlePhase) * 1.4
      : isJump
        ? -6
        : isHurt
          ? 2
          : 0;
  const leanX = isDash ? 9 : isRun ? 4 : isAtk ? 6 : isHurt ? -5 : 0;
  const cx = 54 + leanX;
  const footY = 111; // Exact ground-contact alignment matching 3D sole y = 0.000m!
  const hipY = 78 + bobY;
  const chestY = 51 + bobY;
  const headY = 25 + bobY;

  // Subtle ground anchor shadow
  ctx.fillStyle = 'rgba(18, 14, 12, 0.24)';
  ctx.beginPath();
  ctx.ellipse(54, footY + 2, 16, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // 1. Flowing Back Chestnut-Copper Hair Locks
  const hairSweep = isDash ? -16 : isRun ? -10 - Math.sin(runPhase) * 3.5 : isAtk ? -11 : -4 - Math.sin(idlePhase) * 1.5;
  ctx.fillStyle = '#6b3216';
  ctx.beginPath();
  ctx.moveTo(cx - 12, headY + 12);
  ctx.quadraticCurveTo(cx - 16 + hairSweep, headY + 26, cx - 12 + hairSweep, chestY + 14);
  ctx.lineTo(cx + 8, chestY + 8);
  ctx.lineTo(cx + 9, headY + 14);
  ctx.closePath();
  ctx.fill();

  // 2. Legs: Pale Ivory-Grey Leggings, Thigh Strap, Faceted Cerulean-Teal Knee Guards & Brown Leather Boots!
  const stride = isRun ? Math.sin(runPhase) * 13 : isDash ? 11 : isJump ? 8 : 3.5;
  const drawLeg = (hipOffX: number, footOffX: number, liftY: number, isBack: boolean) => {
    const hx = cx + hipOffX;
    const fx = cx + footOffX;
    const fy = footY - liftY;
    const kx = (hx + fx) * 0.5 + 2.5;
    const ky = (hipY + fy) * 0.5;

    // Pale ivory-grey leggings
    drawLine(ctx, hx, hipY, kx, ky, 7.5, isBack ? '#adb7c2' : '#d8e0e8');
    // Dark leather thigh strap
    ctx.fillStyle = '#4d2b18';
    ctx.fillRect(Math.round((hx + kx) * 0.5 - 4), Math.round((hipY + ky) * 0.5 - 2), 8, 2.5);
    // Faceted Cerulean-Teal Knee Guard!
    ctx.fillStyle = isBack ? '#165e76' : '#2492b0';
    ctx.fillRect(Math.round(kx - 4), Math.round(ky - 4), 8, 7);
    ctx.fillStyle = '#58c5de';
    ctx.fillRect(Math.round(kx - 2), Math.round(ky - 3), 5, 3);
    // Sturdy Chestnut-Brown Leather Boot
    drawLine(ctx, kx, ky + 3, fx, fy - 4, 7.5, isBack ? '#5c341d' : '#854d2b');
    ctx.fillStyle = isBack ? '#6e4024' : '#b2703d';
    ctx.fillRect(Math.round(kx - 4), Math.round(ky + 2), 8, 4);
    ctx.fillStyle = isBack ? '#422414' : '#663a1f';
    ctx.fillRect(Math.round(fx - 4), Math.round(fy - 5), 11, 5);
    ctx.fillStyle = '#1b1512';
    ctx.fillRect(Math.round(fx - 4), Math.round(fy - 1), 12, 2);
  };
  drawLeg(-4, -stride - 3, isRun ? Math.max(0, -Math.cos(runPhase) * 6) : 0, true);
  drawLeg(4, stride + 3, isRun ? Math.max(0, Math.cos(runPhase) * 6) : isJump ? 6 : 0, false);

  // 3. Cerulean-Teal & Ivory-White Armored Tunic, Gold Chest Emblem, Utility Belt & Hip Pouches!
  // Teal shorts base
  ctx.fillStyle = '#165e76';
  ctx.fillRect(Math.round(cx - 10), Math.round(hipY - 4), 20, 9);
  ctx.fillStyle = '#2492b0';
  ctx.fillRect(Math.round(cx - 8), Math.round(hipY - 3), 16, 6);

  // Tapered midriff (ivory-white center + teal flanks)
  ctx.fillStyle = '#1d7691';
  ctx.fillRect(Math.round(cx - 8), Math.round(chestY + 12), 16, 13);
  ctx.fillStyle = '#e6ecf2';
  ctx.fillRect(Math.round(cx - 4), Math.round(chestY + 12), 9, 13);

  // Upper armored cerulean-teal bodice + white crossband + GOLD chest emblem
  ctx.fillStyle = '#165e76';
  ctx.fillRect(Math.round(cx - 10), Math.round(chestY), 21, 14);
  ctx.fillStyle = '#2695b3';
  ctx.fillRect(Math.round(cx - 9), Math.round(chestY + 1), 19, 11);
  ctx.fillStyle = '#eef3f8';
  ctx.fillRect(Math.round(cx - 7), Math.round(chestY + 6), 15, 4);
  ctx.fillRect(Math.round(cx - 2), Math.round(chestY + 2), 6, 11);
  // Iconic Golden Chest Emblem!
  ctx.fillStyle = '#eab308';
  ctx.fillRect(Math.round(cx - 1), Math.round(chestY + 3), 5, 5);
  ctx.fillStyle = '#fde047';
  ctx.fillRect(Math.round(cx), Math.round(chestY + 4), 3, 2);

  // Warm Chestnut-Brown Leather Utility Belt + Square Gold Buckle + Layered Hip Pouches!
  ctx.fillStyle = '#4b2a17';
  ctx.fillRect(Math.round(cx - 11), Math.round(hipY - 6), 22, 5);
  ctx.fillStyle = '#7a4728';
  ctx.fillRect(Math.round(cx - 10), Math.round(hipY - 5), 20, 3);
  // Square Gold Buckle
  ctx.fillStyle = '#d99b38';
  ctx.fillRect(Math.round(cx - 2), Math.round(hipY - 6), 6, 5);
  ctx.fillStyle = '#4b2a17';
  ctx.fillRect(Math.round(cx), Math.round(hipY - 5), 2, 3);
  // Hanging hip pouches (left brown + white flap, right brown leather)
  ctx.fillStyle = '#6b3d22';
  ctx.fillRect(Math.round(cx - 13), Math.round(hipY - 2), 7, 12);
  ctx.fillStyle = '#e5ebf0';
  ctx.fillRect(Math.round(cx - 12), Math.round(hipY), 5, 4);
  ctx.fillStyle = '#7a4728';
  ctx.fillRect(Math.round(cx + 7), Math.round(hipY - 2), 7, 11);
  ctx.fillStyle = '#b2703d';
  ctx.fillRect(Math.round(cx + 8), Math.round(hipY), 4, 4);

  // 4. Faceted Ivory-White Shoulder Pauldron (back shoulder) & Off-Arm Heavy Bracer
  ctx.fillStyle = '#2492b0';
  ctx.fillRect(Math.round(cx - 15), Math.round(chestY + 4), 7, 6);
  ctx.fillStyle = '#e8edf2';
  ctx.fillRect(Math.round(cx - 15), Math.round(chestY - 1), 8, 7);
  ctx.fillStyle = '#e6b43c';
  ctx.fillRect(Math.round(cx - 14), Math.round(chestY + 1), 2, 4);

  // 5. Expressive Head: Aqua-Teal Eyes, Chestnut-Copper Hair, Teal Headband & Twin Front Braids!
  ctx.fillStyle = '#d9a786';
  ctx.fillRect(Math.round(cx - 3), Math.round(headY + 21), 7, 6);
  // Head oval
  ctx.fillStyle = '#dca988';
  ctx.beginPath();
  ctx.ellipse(cx + 1, headY + 11, 12.5, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f6cfb4';
  ctx.beginPath();
  ctx.ellipse(cx + 2.5, headY + 10.5, 10.5, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  // Iconic Bright Aqua-Teal Eyes + dark lashes & brows!
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(Math.round(cx + 3), Math.round(headY + 9), 6, 4);
  ctx.fillStyle = '#2bc4ba';
  ctx.fillRect(Math.round(cx + 5), Math.round(headY + 9), 3.5, 4);
  ctx.fillStyle = '#7ef5ec';
  ctx.fillRect(Math.round(cx + 5.5), Math.round(headY + 10.5), 2, 2);
  ctx.fillStyle = '#1e222b';
  ctx.fillRect(Math.round(cx + 2), Math.round(headY + 8), 7, 1.5); // crisp lash
  ctx.fillStyle = '#5c311b';
  ctx.fillRect(Math.round(cx + 2), Math.round(headY + 5.5), 7, 2); // expressive brow
  // Warm smile & nose highlight
  ctx.fillStyle = '#fae1cc';
  ctx.fillRect(Math.round(cx + 10), Math.round(headY + 12), 2, 2);
  ctx.fillStyle = '#df948c';
  ctx.fillRect(Math.round(cx + 5), Math.round(headY + 16), 5, 2);

  // Chestnut-Copper Hair Crown & Swept Side Framing
  ctx.fillStyle = '#753819';
  ctx.beginPath();
  ctx.arc(cx, headY + 8, 14, Math.PI * 0.85, Math.PI * 2.12);
  ctx.fill();
  ctx.fillStyle = '#b45d2c';
  ctx.beginPath();
  ctx.arc(cx + 1, headY + 7, 12.5, Math.PI * 0.9, Math.PI * 2.08);
  ctx.fill();
  // Sunlit copper hair sheen
  ctx.fillStyle = '#e58e52';
  ctx.fillRect(Math.round(cx - 5), Math.round(headY - 2), 11, 3);
  // Iconic Cerulean-Teal & Dark Arching Headband!
  ctx.strokeStyle = '#1b2938';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, headY + 7, 13.5, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();
  ctx.strokeStyle = '#2492b0';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(cx, headY + 7, 13.5, Math.PI * 1.16, Math.PI * 1.84);
  ctx.stroke();

  // Front-draping copper hair lock & iconic twin shoulder braids!
  const bSway = isDash ? -7 : isRun ? -4 - Math.sin(runPhase) * 2.5 : -1 - Math.sin(idlePhase) * 1;
  drawLine(ctx, cx - 8, headY + 12, cx - 7 + bSway, chestY + 8, 4.5, '#9d4d23');
  drawLine(ctx, cx - 7, headY + 13, cx - 6 + bSway, chestY + 8, 2.5, '#dc7e42');
  drawLine(ctx, cx + 6, headY + 13, cx + 7 + bSway * 0.6, chestY + 7, 3.8, '#a65326');
  drawLine(ctx, cx + 6.5, headY + 14, cx + 7.5 + bSway * 0.6, chestY + 7, 2, '#e38b4f');

  // 6. Front Faceted White Shoulder Pauldron, Heavy Leather Bracer & Ornate Winged Steel Broadsword!
  const shX = cx + 4;
  const shY = chestY + 5;
  ctx.fillStyle = '#2492b0';
  ctx.fillRect(Math.round(shX - 2), Math.round(shY + 2), 9, 6);
  ctx.fillStyle = '#eef3f8';
  ctx.fillRect(Math.round(shX - 3), Math.round(shY - 4), 10, 8);
  ctx.fillStyle = '#c2ccd6';
  ctx.fillRect(Math.round(shX + 4), Math.round(shY - 3), 3, 6);
  ctx.fillStyle = '#e6b43c';
  ctx.fillRect(Math.round(shX - 1), Math.round(shY - 2), 2, 5);

  let handX = shX + 12;
  let handY = shY + 14;
  let bladeAngle = -0.55;
  if (isAtk) {
    const heavy = frame.startsWith('heavy') || frame.startsWith('plunge');
    handX = shX + (heavy ? 18 : 15);
    handY = shY + (frame.includes('1') ? -2 : 9);
    bladeAngle = frame.includes('1') ? -0.95 : heavy ? 0.35 : 0.1;
  } else if (isDash) {
    handX = shX - 10;
    handY = shY + 12;
    bladeAngle = 2.6;
  } else if (isRun) {
    handX = shX + 10 - Math.sin(runPhase) * 6;
    handY = shY + 14;
    bladeAngle = -0.58 + Math.sin(runPhase) * 0.22;
  }

  // Bare upper arm + Heavy Warm Leather Bracer with Ivory Cuff
  drawLine(ctx, shX + 1, shY + 4, (shX + handX) * 0.5, (shY + handY) * 0.5, 5.5, '#f4ccb0');
  drawLine(ctx, (shX + handX) * 0.5, (shY + handY) * 0.5, handX, handY, 7.5, '#7a4728');
  drawLine(ctx, (shX + handX) * 0.5 + 1, (shY + handY) * 0.5, handX, handY, 4, '#b2703d');
  ctx.fillStyle = '#f4ccb0';
  ctx.beginPath();
  ctx.arc(handX, handY, 3.6, 0, Math.PI * 2);
  ctx.fill();

  // Signature Wide Faceted Silver Broadsword with Ornate Winged Steel Crossguard!
  ctx.save();
  ctx.translate(handX, handY);
  ctx.rotate(bladeAngle);
  // Dark wrapped leather grip & bronze pommel
  ctx.fillStyle = '#4a2a19';
  ctx.fillRect(-9, -2.5, 10, 5);
  ctx.fillStyle = '#d49538';
  ctx.fillRect(-11.5, -3, 3, 6);
  // Sculpted Geometric Winged Silver-Steel Crossguard
  ctx.fillStyle = '#5e6b78';
  ctx.beginPath();
  ctx.moveTo(1, -8);
  ctx.lineTo(5, -6);
  ctx.lineTo(10, -7);
  ctx.lineTo(8, 0);
  ctx.lineTo(10, 7);
  ctx.lineTo(5, 6);
  ctx.lineTo(1, 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c4d0dc';
  ctx.fillRect(2, -6, 3, 12);
  // Wide Beveled Faceted Steel Broadsword Blade
  ctx.fillStyle = '#8b99ab';
  ctx.beginPath();
  ctx.moveTo(6, -4.5);
  ctx.lineTo(39, -3.5);
  ctx.lineTo(47, 0);
  ctx.lineTo(39, 3.8);
  ctx.lineTo(6, 4.5);
  ctx.closePath();
  ctx.fill();
  // Bright upper faceted bevel & crisp center spine
  ctx.fillStyle = '#eef4fa';
  ctx.beginPath();
  ctx.moveTo(6, -4.5);
  ctx.lineTo(39, -3.5);
  ctx.lineTo(47, 0);
  ctx.lineTo(6, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#64748b';
  ctx.fillRect(7, -0.4, 34, 0.9);
  if (isAtk) {
    ctx.strokeStyle = auraColor;
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(6, -4.5);
    ctx.lineTo(46, 0);
    ctx.stroke();
  }
  ctx.restore();
}
