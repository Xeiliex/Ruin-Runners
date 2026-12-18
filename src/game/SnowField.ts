import * as THREE from 'three';
import { COURTYARD_Z_MAX, COURTYARD_Z_MIN } from './PhysicsWorld';

/**
 * Dynamic 2.5D courtyard snow accumulation & interactive carving field.
 * Supports footsteps, dash trenches, jump craters, weapon sweeps, and fire melting
 * backed by a throttled CanvasTexture upload (~22 Hz) so frame timing stays smooth.
 */
export class SnowField {
  public readonly gridW = 512;
  public readonly gridH = 64;
  private readonly worldLength: number;
  private readonly zMin = COURTYARD_Z_MIN - 20;
  private readonly zMax = COURTYARD_Z_MAX + 20;

  private depth: Float32Array;
  private meltLock: Float32Array;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private imageData: ImageData;
  private texture: THREE.CanvasTexture;

  private dirty = false;
  private uploadTimer = 0;

  constructor(worldLength: number) {
    this.worldLength = Math.max(1000, worldLength);
    const total = this.gridW * this.gridH;
    this.depth = new Float32Array(total);
    this.meltLock = new Float32Array(total);

    this.canvas = document.createElement('canvas');
    this.canvas.width = this.gridW;
    this.canvas.height = this.gridH;
    this.ctx = this.canvas.getContext('2d')!;
    this.imageData = this.ctx.createImageData(this.gridW, this.gridH);

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.colorSpace = THREE.SRGBColorSpace;
  }

  public getTexture(): THREE.CanvasTexture {
    return this.texture;
  }

  public reset(initialDepth = 0.48) {
    this.meltLock.fill(0);
    for (let y = 0; y < this.gridH; y++) {
      const v = y / (this.gridH - 1);
      // Deeper snow drifts piled near front & rear courtyard curbs
      const curbDrift = Math.pow(Math.abs(v - 0.5) * 2, 1.8) * 0.22;
      for (let x = 0; x < this.gridW; x++) {
        const idx = y * this.gridW + x;
        const ripple =
          Math.sin(x * 0.14 + y * 0.35) * 0.08 + Math.cos(x * 0.05 - y * 0.22) * 0.06;
        this.depth[idx] = Math.max(0.24, Math.min(0.85, initialDepth + curbDrift + ripple));
      }
    }
    this.dirty = true;
    this.flushToCanvas();
  }

  public clear() {
    this.depth.fill(0);
    this.meltLock.fill(0);
    this.dirty = false;
    this.flushToCanvas();
  }

  public update(dt: number, active: boolean) {
    if (!active) return;

    const total = this.depth.length;
    let changed = false;
    for (let i = 0; i < total; i++) {
      if (this.meltLock[i] > 0) {
        this.meltLock[i] = Math.max(0, this.meltLock[i] - dt);
        continue;
      }
      if (this.depth[i] < 1.0) {
        this.depth[i] = Math.min(1.0, this.depth[i] + 0.022 * dt);
        changed = true;
      }
    }
    if (changed) this.dirty = true;

    this.uploadTimer += dt;
    if (this.dirty && this.uploadTimer >= 0.045) {
      this.uploadTimer = 0;
      this.dirty = false;
      this.flushToCanvas();
    }
  }

  public carve(
    simX: number,
    simZ: number,
    radiusSim: number,
    strength = 0.65,
    pushRim = true,
    meltSec = 0
  ) {
    const u = simX / this.worldLength;
    const v = (simZ - this.zMin) / (this.zMax - this.zMin);
    if (u < -0.05 || u > 1.05 || v < -0.1 || v > 1.1) return;

    const cx = u * this.gridW;
    const cy = v * this.gridH;
    const rx = Math.max(1.2, (radiusSim / this.worldLength) * this.gridW);
    const ry = Math.max(1.2, (radiusSim / (this.zMax - this.zMin)) * this.gridH);
    const outerRx = rx * (pushRim ? 1.35 : 1.0);
    const outerRy = ry * (pushRim ? 1.35 : 1.0);

    const x0 = Math.max(0, Math.floor(cx - outerRx));
    const x1 = Math.min(this.gridW - 1, Math.ceil(cx + outerRx));
    const y0 = Math.max(0, Math.floor(cy - outerRy));
    const y1 = Math.min(this.gridH - 1, Math.ceil(cy + outerRy));

    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = (x - cx) / rx;
        const dy = (y - cy) / ry;
        const dist = Math.hypot(dx, dy);
        const idx = y * this.gridW + x;

        if (dist <= 1.0) {
          const falloff = 1.0 - dist * dist;
          this.depth[idx] = Math.max(0, this.depth[idx] - strength * falloff);
          if (meltSec > 0) {
            this.meltLock[idx] = Math.max(this.meltLock[idx], meltSec * falloff);
          }
          this.dirty = true;
        } else if (pushRim && meltSec <= 0 && dist <= 1.35) {
          const rimFactor = 1.0 - Math.abs(dist - 1.175) / 0.175;
          if (rimFactor > 0) {
            this.depth[idx] = Math.min(1.0, this.depth[idx] + strength * 0.24 * rimFactor);
            this.dirty = true;
          }
        }
      }
    }
  }

  private flushToCanvas() {
    const data = this.imageData.data;
    const w = this.gridW;
    const h = this.gridH;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = y * w + x;
        const d = this.depth[idx];
        const p = idx * 4;

        if (d <= 0.06) {
          data[p] = 215;
          data[p + 1] = 231;
          data[p + 2] = 248;
          data[p + 3] = 0;
          continue;
        }

        // Smoothstep alpha between 0.06 and 0.28 so melted/stepped edges feather naturally into dark wet stone
        const t = Math.max(0, Math.min(1, (d - 0.06) / 0.22));
        const smooth = t * t * (3 - 2 * t);

        // Cool-blue recessed footprint wall shading where surrounding neighbors are deeper
        const nUp = y > 0 ? this.depth[idx - w] : d;
        const nLeft = x > 0 ? this.depth[idx - 1] : d;
        const rimShadow = Math.max(0, (nUp - d) * 0.7 + (nLeft - d) * 0.5);

        let r = 215 + (d > 0.62 ? 23 : 0); // #d7e7f8 -> #eef6ff sunlit ridge peaks
        let g = 231 + (d > 0.62 ? 15 : 0);
        let b = 248 + (d > 0.62 ? 7 : 0);

        if (rimShadow > 0.08) {
          const blend = Math.min(1, rimShadow * 2.1);
          r = r * (1 - blend) + 157 * blend; // #9db8d4 cool-blue footprint edge shadow
          g = g * (1 - blend) + 184 * blend;
          b = b * (1 - blend) + 212 * blend;
        }

        data[p] = Math.round(r);
        data[p + 1] = Math.round(g);
        data[p + 2] = Math.round(b);
        data[p + 3] = Math.round(smooth * 242);
      }
    }

    this.ctx.putImageData(this.imageData, 0, 0);
    this.texture.needsUpdate = true;
  }

  public dispose() {
    this.texture.dispose();
  }
}
