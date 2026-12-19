import * as THREE from 'three';

/**
 * StagePathCurve — Arc-Length Parameterized Curvilinear Stage Spine.
 *
 * Allows 2.5D stages to bend, wrap, S-curve, or change heading smoothly in 3D space
 * while keeping gameplay simulation (`simX`, `simY`, `simZ`), hitboxes, AI, and
 * screen-relative controls 100% deterministic and bug-free.
 *
 * Coordinate convention:
 * - `s`   : arc length along the stage path (world meters = simX * WORLD_SCALE)
 * - `y`   : vertical height above courtyard floor
 * - `lat` : lateral depth across the courtyard (`simZ * WORLD_SCALE`; `-` rear wall, `+` camera side)
 * - `yaw` : tangent heading angle in XZ plane (0 = straight +X; positive curves away/left in XZ)
 * - Right vector points toward the camera (+lat): `(sin(yaw), 0, cos(yaw))`
 * - Forward tangent points along travel (+s): `(cos(yaw), 0, -sin(yaw))`
 */

export interface PathSample {
  /** World-space point on the path centerline at arc-length `s`. */
  x: number;
  z: number;
  /** Unit forward tangent along increasing `s`. */
  tx: number;
  tz: number;
  /** Unit lateral vector pointing toward camera (+simZ). */
  rx: number;
  rz: number;
  /** Heading angle in radians (`atan2(-tz, tx)`). */
  yaw: number;
}

export interface StageBendControl {
  /** Normalized progress along stage length (0..1). */
  t: number;
  /** Target heading angle in degrees (0 = straight east/+X, +35 = curves northeast, -30 = southeast). */
  headingDeg: number;
}

export class StagePathCurve {
  public readonly isStraight: boolean;
  public readonly totalLength: number;
  private readonly step: number;
  private readonly sMin: number;
  private readonly count: number;
  private readonly xs: Float32Array;
  private readonly zs: Float32Array;
  private readonly yaws: Float32Array;

  constructor(totalLength: number, bends?: StageBendControl[], pad = 36) {
    this.totalLength = Math.max(1, totalLength);
    this.sMin = -pad;
    this.step = 0.5; // 0.5m arc-length LUT resolution for smooth O(1) sampling

    const activeBends = (bends ?? []).filter((b) => Math.abs(b.headingDeg) > 0.01);
    this.isStraight = activeBends.length === 0;

    if (this.isStraight) {
      this.count = 0;
      this.xs = new Float32Array(0);
      this.zs = new Float32Array(0);
      this.yaws = new Float32Array(0);
      return;
    }

    const sMax = totalLength + pad;
    this.count = Math.ceil((sMax - this.sMin) / this.step) + 1;
    this.xs = new Float32Array(this.count);
    this.zs = new Float32Array(this.count);
    this.yaws = new Float32Array(this.count);

    // Sort control knots & ensure endpoints exist
    const knots = [...(bends ?? [])].sort((a, b) => a.t - b.t);
    const evalYaw = (s: number): number => {
      const t = Math.max(0, Math.min(1, s / this.totalLength));
      if (knots.length === 0) return 0;
      if (t <= knots[0].t) return (knots[0].headingDeg * Math.PI) / 180;
      const last = knots[knots.length - 1];
      if (t >= last.t) return (last.headingDeg * Math.PI) / 180;

      for (let i = 0; i < knots.length - 1; i++) {
        const a = knots[i];
        const b = knots[i + 1];
        if (t >= a.t && t <= b.t) {
          const span = Math.max(1e-5, b.t - a.t);
          const u = (t - a.t) / span;
          // Quintic smootherstep for C2-continuous camera turns (zero jerk!)
          const smooth = u * u * u * (u * (u * 6 - 15) + 10);
          const deg = a.headingDeg + (b.headingDeg - a.headingDeg) * smooth;
          return (deg * Math.PI) / 180;
        }
      }
      return 0;
    };

    // Integrate exact arc-length centerline using midpoint RK2 from s = 0 outward
    const zeroIdx = Math.max(0, Math.min(this.count - 1, Math.round((0 - this.sMin) / this.step)));
    this.xs[zeroIdx] = 0;
    this.zs[zeroIdx] = 0;
    this.yaws[zeroIdx] = evalYaw(0);

    // Forward integration (s > 0)
    for (let i = zeroIdx + 1; i < this.count; i++) {
      const sPrev = this.sMin + (i - 1) * this.step;
      const sMid = sPrev + this.step * 0.5;
      const sCurr = this.sMin + i * this.step;
      const yawMid = evalYaw(sMid);
      this.xs[i] = this.xs[i - 1] + Math.cos(yawMid) * this.step;
      this.zs[i] = this.zs[i - 1] - Math.sin(yawMid) * this.step;
      this.yaws[i] = evalYaw(sCurr);
    }

    // Backward integration (s < 0)
    for (let i = zeroIdx - 1; i >= 0; i--) {
      const sNext = this.sMin + (i + 1) * this.step;
      const sMid = sNext - this.step * 0.5;
      const sCurr = this.sMin + i * this.step;
      const yawMid = evalYaw(sMid);
      this.xs[i] = this.xs[i + 1] - Math.cos(yawMid) * this.step;
      this.zs[i] = this.zs[i + 1] + Math.sin(yawMid) * this.step;
      this.yaws[i] = evalYaw(sCurr);
    }
  }

  /** Fast O(1) interpolated path frame sample at arc length `s`. */
  public sample(s: number, out?: PathSample): PathSample {
    const res: PathSample = out ?? { x: 0, z: 0, tx: 1, tz: 0, rx: 0, rz: 1, yaw: 0 };
    if (this.isStraight) {
      res.x = s;
      res.z = 0;
      res.tx = 1;
      res.tz = 0;
      res.rx = 0;
      res.rz = 1;
      res.yaw = 0;
      return res;
    }

    const fIdx = (s - this.sMin) / this.step;
    if (fIdx <= 0) {
      const yaw = this.yaws[0];
      const ds = s - this.sMin;
      const tx = Math.cos(yaw);
      const tz = -Math.sin(yaw);
      res.x = this.xs[0] + tx * ds;
      res.z = this.zs[0] + tz * ds;
      res.tx = tx;
      res.tz = tz;
      res.rx = Math.sin(yaw);
      res.rz = Math.cos(yaw);
      res.yaw = yaw;
      return res;
    }
    const maxIdx = this.count - 1;
    if (fIdx >= maxIdx) {
      const yaw = this.yaws[maxIdx];
      const ds = s - (this.sMin + maxIdx * this.step);
      const tx = Math.cos(yaw);
      const tz = -Math.sin(yaw);
      res.x = this.xs[maxIdx] + tx * ds;
      res.z = this.zs[maxIdx] + tz * ds;
      res.tx = tx;
      res.tz = tz;
      res.rx = Math.sin(yaw);
      res.rz = Math.cos(yaw);
      res.yaw = yaw;
      return res;
    }

    const i0 = Math.floor(fIdx);
    const i1 = i0 + 1;
    const frac = fIdx - i0;
    const yaw = this.yaws[i0] + (this.yaws[i1] - this.yaws[i0]) * frac;
    res.x = this.xs[i0] + (this.xs[i1] - this.xs[i0]) * frac;
    res.z = this.zs[i0] + (this.zs[i1] - this.zs[i0]) * frac;
    res.tx = Math.cos(yaw);
    res.tz = -Math.sin(yaw);
    res.rx = Math.sin(yaw);
    res.rz = Math.cos(yaw);
    res.yaw = yaw;
    return res;
  }

  /** Maps path-local `(s, y, lat)` into 3D world space. */
  public mapPoint(s: number, y: number, lat: number, out = new THREE.Vector3()): THREE.Vector3 {
    if (this.isStraight) {
      return out.set(s, y, lat);
    }
    const frame = this.sample(s);
    return out.set(frame.x + frame.rx * lat, y, frame.z + frame.rz * lat);
  }

  /**
   * Projects a 3D world XZ point back into path-local `(s, lat)` near an optional `hintS`
   * (used for pixel-accurate curved-stage mouse raycast aiming & AOE floor placement).
   */
  public worldToLocal(wx: number, wz: number, hintS?: number): { s: number; lat: number } {
    if (this.isStraight) {
      return { s: wx, lat: wz };
    }

    // Coarse search in a generous window around hintS (or full LUT if no hint)
    let lo = 0;
    let hi = this.count - 1;
    if (hintS !== undefined) {
      const centerIdx = Math.round((hintS - this.sMin) / this.step);
      lo = Math.max(0, centerIdx - 70);
      hi = Math.min(this.count - 1, centerIdx + 70);
    }

    let bestIdx = lo;
    let bestD2 = Infinity;
    for (let i = lo; i <= hi; i++) {
      const dx = wx - this.xs[i];
      const dz = wz - this.zs[i];
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestIdx = i;
      }
    }

    // Refine analytically along the local tangent at bestIdx (2 Newton-style steps)
    let s = this.sMin + bestIdx * this.step;
    const tmp: PathSample = { x: 0, z: 0, tx: 1, tz: 0, rx: 0, rz: 1, yaw: 0 };
    for (let iter = 0; iter < 2; iter++) {
      this.sample(s, tmp);
      const dx = wx - tmp.x;
      const dz = wz - tmp.z;
      const ds = dx * tmp.tx + dz * tmp.tz;
      s += ds;
    }
    this.sample(s, tmp);
    const dx = wx - tmp.x;
    const dz = wz - tmp.z;
    const lat = dx * tmp.rx + dz * tmp.rz;
    return { s, lat };
  }

  /**
   * Generates a clean curved ribbon `BufferGeometry` (flat plane or extruded box cross-section)
   * following the stage path from `sStart` to `sEnd`, preserving seamless tiled UVs!
   */
  public buildCurvedStripGeometry(opts: {
    sStart: number;
    sEnd: number;
    latMin: number;
    latMax: number;
    yTop: number;
    yBottom?: number;
    segmentLen?: number;
    uvRepeatS?: number;
    uvRepeatLat?: number;
  }): THREE.BufferGeometry {
    const segLen = opts.segmentLen ?? 1.5;
    const totalS = Math.max(segLen, opts.sEnd - opts.sStart);
    const steps = Math.max(2, Math.ceil(totalS / segLen));
    const uvS = opts.uvRepeatS ?? 1 / Math.max(1, totalS);
    const uvL = opts.uvRepeatLat ?? 1;

    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const frame: PathSample = { x: 0, z: 0, tx: 1, tz: 0, rx: 0, rz: 1, yaw: 0 };

    // Top surface (+Y normal)
    for (let i = 0; i <= steps; i++) {
      const s = opts.sStart + (totalS * i) / steps;
      this.sample(s, frame);
      const u = (s - opts.sStart) * uvS;

      positions.push(
        frame.x + frame.rx * opts.latMin,
        opts.yTop,
        frame.z + frame.rz * opts.latMin
      );
      normals.push(0, 1, 0);
      uvs.push(u, 0);

      positions.push(
        frame.x + frame.rx * opts.latMax,
        opts.yTop,
        frame.z + frame.rz * opts.latMax
      );
      normals.push(0, 1, 0);
      uvs.push(u, uvL);
    }

    for (let i = 0; i < steps; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }

    // Optional front skirt (+latMax) and rear skirt (latMin) for extruded 3D curbs/walkways
    if (opts.yBottom !== undefined && opts.yBottom < opts.yTop) {
      const yB = opts.yBottom;
      const addSkirt = (lat: number, flip: boolean) => {
        const base = positions.length / 3;
        for (let i = 0; i <= steps; i++) {
          const s = opts.sStart + (totalS * i) / steps;
          this.sample(s, frame);
          const nx = flip ? -frame.rx : frame.rx;
          const nz = flip ? -frame.rz : frame.rz;
          const u = (s - opts.sStart) * uvS;
          const px = frame.x + frame.rx * lat;
          const pz = frame.z + frame.rz * lat;

          positions.push(px, opts.yTop, pz);
          normals.push(nx, 0, nz);
          uvs.push(u, 1);

          positions.push(px, yB, pz);
          normals.push(nx, 0, nz);
          uvs.push(u, 0);
        }
        for (let i = 0; i < steps; i++) {
          const a = base + i * 2;
          const b = a + 1;
          const c = a + 2;
          const d = a + 3;
          if (flip) {
            indices.push(a, c, b, b, c, d);
          } else {
            indices.push(a, b, c, b, d, c);
          }
        }
      };
      addSkirt(opts.latMax, false);
      addSkirt(opts.latMin, true);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeBoundingSphere();
    return geo;
  }
}

/**
 * Curated architectural bend profiles per outdoor ruin theme.
 * Mossbound Tollhouse features a dramatic winding mountain ruin road:
 * - Opening courtyard (0..18%): grounded eastbound entry
 * - Watch-corner bend (18..48%): curves +32° around a collapsed bastion corner
 * - Mossy viaduct counter-sweep (48..76%): swings -26° across the overgrown causeway
 * - Gatehouse approach (76..100%): turns +24° into the recessed canyon gatehouse exit
 */
export function getStageBendControls(theme: string, isIndoor: boolean): StageBendControl[] | undefined {
  if (isIndoor || theme === 'camp') return undefined;
  if (theme === 'tollhouse') {
    return [
      { t: 0.0, headingDeg: 0 },
      { t: 0.16, headingDeg: 0 },
      { t: 0.42, headingDeg: 28 },
      { t: 0.70, headingDeg: -22 },
      { t: 0.90, headingDeg: 20 },
      { t: 1.0, headingDeg: 20 },
    ];
  }
  // Controlled Volume III/IV rollout: Twilight Watchtower cliffside rampart curve
  if (theme === 'watchtower') {
    return [
      { t: 0.0, headingDeg: 0 },
      { t: 0.18, headingDeg: 0 },
      { t: 0.45, headingDeg: -24 },
      { t: 0.74, headingDeg: 26 },
      { t: 0.92, headingDeg: -16 },
      { t: 1.0, headingDeg: -16 },
    ];
  }
  return undefined;
}
