import * as THREE from 'three';
import { getMaterialDef } from './MaterialRegistry';
import { buildVoxelMesh } from './VoxelMesher';
import {
  applyWeatherMoistureToVoxelMaterials,
  createVoxelBucketMaterials,
  VOXEL_BUCKET_KEYS,
  type VoxelBucketMaterials,
} from './VoxelPalette';
import {
  VoxelMaterialId,
  voxelIndex,
  type VoxelAsset,
} from './VoxelTypes';

export interface DestructibleStats {
  destructibleCount: number;
  activeDebris: number;
  settledDebris: number;
  maxDebrisCap: number;
  totalCarvedVoxels: number;
  remeshCount: number;
  lastRemeshMs: number;
  sparkBurstCount: number;
  debrisDisturbedCount: number;
}

interface DebrisSlot {
  active: boolean;
  settled: boolean;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  sx: number;
  sy: number;
  sz: number;
  groundY: number;
  age: number;
}

interface DustPuffSlot {
  active: boolean;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  baseScale: number;
}

interface SparkSlot {
  active: boolean;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  groundY: number;
}

export interface DestructibleInstance {
  id: string;
  propId?: number;
  asset: VoxelAsset;
  group: THREE.Group;
  meshes: THREE.Mesh[];
  castShadow: boolean;
  receiveShadow: boolean;
  dirty: boolean;
  destroyed: boolean;
  initialSolidVoxels: number;
  carvedVoxels: number;
  groundY: number;
  /** World-space bounding radius for fast impact proximity tests. */
  hitRadius: number;
  hitCenterOffsetY: number;
  lastHitTime: number;
}

export function cloneVoxelAsset(src: VoxelAsset, instanceId: string): VoxelAsset {
  return {
    meta: { ...src.meta, id: instanceId, pivot: [...src.meta.pivot] as [number, number, number] },
    sx: src.sx,
    sy: src.sy,
    sz: src.sz,
    paletteIndices: new Uint8Array(src.paletteIndices),
    materials: new Uint8Array(src.materials),
    palette: src.palette,
    revision: 1,
  };
}

/**
 * Phase D — Localized Voxel Destruction & Bounded Instanced Debris Pool.
 *
 * Engineering guardrails (PROJECT VOLUMETRIC.md Section 12):
 * 1. Localized mutable clones: only the struck prop/pillar volume is mutated and re-meshed.
 * 2. Strict remesh budget: at most `MAX_REMESHES_PER_FRAME = 1` local volume remesh per frame.
 * 3. Bounded debris cap: `MAX_DEBRIS_VOXELS = 160` rendered in ONE single `THREE.InstancedMesh`
 *    (1 draw call total), using ring-buffer recycling with zero per-hit allocations.
 * 4. Settled debris stays grounded on the courtyard stones (inspired by `voxels.svg`).
 */
export class VoxelDestructionSystem {
  public static readonly MAX_DEBRIS_VOXELS = 160;
  public static readonly MAX_DUST_PUFFS = 32;
  public static readonly MAX_METAL_SPARKS = 64;
  public static readonly MAX_SCORCH_MARKS = 16;
  public static readonly MAX_REMESHES_PER_FRAME = 1;

  public readonly root: THREE.Group;
  private readonly materials: VoxelBucketMaterials;
  private readonly instances = new Map<string, DestructibleInstance>();
  private readonly byPropId = new Map<number, DestructibleInstance>();

  // Single-draw-call GPU InstancedMesh for all flying & settled voxel debris (stone chunks, timber splinters, metal chips)
  private readonly debrisGeo: THREE.BoxGeometry;
  private readonly debrisMat: THREE.MeshStandardMaterial;
  private readonly debrisInst: THREE.InstancedMesh;
  private readonly debrisSlots: DebrisSlot[] = [];
  private nextDebrisIdx = 0;
  private debrisDirty = false;

  // Art Pass II (Section 9): Pooled impact dust puffs (1 draw call) & persistent ground scorch marks (1 draw call)
  private readonly dustGeo: THREE.DodecahedronGeometry;
  private readonly dustMat: THREE.MeshStandardMaterial;
  private readonly dustInst: THREE.InstancedMesh;
  private readonly dustSlots: DustPuffSlot[] = [];
  private nextDustIdx = 0;

  private readonly scorchGeo: THREE.CircleGeometry;
  private readonly scorchMat: THREE.MeshBasicMaterial;
  private readonly scorchInst: THREE.InstancedMesh;
  private nextScorchIdx = 0;

  // Pass III (Section 3): Pooled metallic impact sparks (1 draw call, bright incandescent iron/bronze sparks)
  private readonly sparkGeo: THREE.BoxGeometry;
  private readonly sparkMat: THREE.MeshBasicMaterial;
  private readonly sparkInst: THREE.InstancedMesh;
  private readonly sparkSlots: SparkSlot[] = [];
  private nextSparkIdx = 0;
  private sparkBurstCount = 0;
  private debrisDisturbedCount = 0;

  private readonly tmpMat = new THREE.Matrix4();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpEuler = new THREE.Euler();
  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpScale = new THREE.Vector3();
  private readonly tmpLocal = new THREE.Vector3();
  private readonly tmpWorld = new THREE.Vector3();
  private readonly tmpColor = new THREE.Color();
  private readonly tmpInvMat = new THREE.Matrix4();

  private totalCarvedVoxels = 0;
  private remeshCount = 0;
  private lastRemeshMs = 0;

  constructor(castShadow = true) {
    this.root = new THREE.Group();
    this.root.name = 'VoxelDestructionRoot';
    this.materials = createVoxelBucketMaterials();

    this.debrisGeo = new THREE.BoxGeometry(1, 1, 1);
    this.debrisMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.84,
      metalness: 0.14,
      envMapIntensity: 0.65,
    });
    this.debrisInst = new THREE.InstancedMesh(
      this.debrisGeo,
      this.debrisMat,
      VoxelDestructionSystem.MAX_DEBRIS_VOXELS
    );
    this.debrisInst.name = 'VoxelDebrisInstancedPool';
    this.debrisInst.castShadow = castShadow;
    this.debrisInst.receiveShadow = true;
    this.debrisInst.frustumCulled = false;

    this.tmpMat.makeScale(0, 0, 0);
    for (let i = 0; i < VoxelDestructionSystem.MAX_DEBRIS_VOXELS; i++) {
      this.debrisInst.setMatrixAt(i, this.tmpMat);
      this.debrisInst.setColorAt(i, this.tmpColor.setHex(0x88847a));
      this.debrisSlots.push({
        active: false,
        settled: false,
        px: 0,
        py: -10,
        pz: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        vrx: 0,
        vry: 0,
        vrz: 0,
        sx: 0.1,
        sy: 0.1,
        sz: 0.1,
        groundY: 0,
        age: 0,
      });
    }
    this.debrisInst.instanceMatrix.needsUpdate = true;
    if (this.debrisInst.instanceColor) this.debrisInst.instanceColor.needsUpdate = true;
    this.root.add(this.debrisInst);

    // Pooled Impact Dust Puffs (1 draw call)
    this.dustGeo = new THREE.DodecahedronGeometry(0.5, 0);
    this.dustMat = new THREE.MeshStandardMaterial({
      color: 0xc8bfa8,
      roughness: 1.0,
      metalness: 0.0,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.dustInst = new THREE.InstancedMesh(
      this.dustGeo,
      this.dustMat,
      VoxelDestructionSystem.MAX_DUST_PUFFS
    );
    this.dustInst.frustumCulled = false;
    for (let i = 0; i < VoxelDestructionSystem.MAX_DUST_PUFFS; i++) {
      this.dustInst.setMatrixAt(i, this.tmpMat);
      this.dustSlots.push({
        active: false,
        px: 0,
        py: -10,
        pz: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        maxAge: 0.65,
        baseScale: 0.3,
      });
    }
    this.dustInst.instanceMatrix.needsUpdate = true;
    this.root.add(this.dustInst);

    // Pooled Persistent Ground Scorch Decals (1 draw call, ring-buffered)
    this.scorchGeo = new THREE.CircleGeometry(1.0, 14);
    this.scorchGeo.rotateX(-Math.PI / 2);
    this.scorchMat = new THREE.MeshBasicMaterial({
      color: 0x161210,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    });
    this.scorchInst = new THREE.InstancedMesh(
      this.scorchGeo,
      this.scorchMat,
      VoxelDestructionSystem.MAX_SCORCH_MARKS
    );
    this.scorchInst.frustumCulled = false;
    for (let i = 0; i < VoxelDestructionSystem.MAX_SCORCH_MARKS; i++) {
      this.scorchInst.setMatrixAt(i, this.tmpMat);
    }
    this.scorchInst.instanceMatrix.needsUpdate = true;
    this.root.add(this.scorchInst);

    // Pooled Metallic Impact Sparks (1 draw call)
    this.sparkGeo = new THREE.BoxGeometry(0.14, 0.035, 0.035);
    this.sparkMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });
    this.sparkInst = new THREE.InstancedMesh(
      this.sparkGeo,
      this.sparkMat,
      VoxelDestructionSystem.MAX_METAL_SPARKS
    );
    this.sparkInst.frustumCulled = false;
    for (let i = 0; i < VoxelDestructionSystem.MAX_METAL_SPARKS; i++) {
      this.sparkInst.setMatrixAt(i, this.tmpMat);
      this.sparkSlots.push({
        active: false,
        px: 0,
        py: -10,
        pz: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        maxAge: 0.35,
        groundY: 0,
      });
    }
    this.sparkInst.instanceMatrix.needsUpdate = true;
    this.root.add(this.sparkInst);
  }

  /** Registers a localized destructible voxel prop or architectural piece. */
  public addDestructible(opts: {
    id: string;
    template: VoxelAsset;
    position: [number, number, number];
    rotationY?: number;
    scale?: number;
    propId?: number;
    castShadow?: boolean;
    receiveShadow?: boolean;
    groundY?: number;
  }): DestructibleInstance {
    const existing = this.instances.get(opts.id);
    if (existing) return existing;

    const cloned = cloneVoxelAsset(opts.template, opts.id);
    const group = new THREE.Group();
    group.name = `Destructible_${opts.id}`;
    group.position.set(opts.position[0], opts.position[1], opts.position[2]);
    group.rotation.y = opts.rotationY ?? 0;
    const s = opts.scale ?? 1;
    group.scale.setScalar(s);

    let initialSolidVoxels = 0;
    for (let i = 0; i < cloned.paletteIndices.length; i++) {
      if (cloned.paletteIndices[i] !== 0) initialSolidVoxels++;
    }

    const vs = cloned.meta.voxelSize * s;
    const hitRadius = Math.max(cloned.sx, cloned.sz) * vs * 0.65;
    const hitCenterOffsetY = cloned.sy * vs * 0.45;

    const inst: DestructibleInstance = {
      id: opts.id,
      propId: opts.propId,
      asset: cloned,
      group,
      meshes: [],
      castShadow: opts.castShadow ?? true,
      receiveShadow: opts.receiveShadow ?? true,
      dirty: false,
      destroyed: false,
      initialSolidVoxels,
      carvedVoxels: 0,
      groundY: opts.groundY ?? opts.position[1],
      hitRadius,
      hitCenterOffsetY,
      lastHitTime: -10,
    };

    // Initial mesh build (uses shared geometry cache for unmodified template!)
    this.rebuildInstanceMeshes(inst, true, opts.template);
    this.root.add(group);
    this.instances.set(opts.id, inst);
    if (opts.propId !== undefined) this.byPropId.set(opts.propId, inst);
    return inst;
  }

  public getByPropId(propId: number): DestructibleInstance | undefined {
    return this.byPropId.get(propId);
  }

  /**
   * Carves a localized impact crater out of a specific destructible volume and spawns
   * bounded physical voxel shards at the exact carved coordinates.
   */
  public applyImpact(
    inst: DestructibleInstance,
    worldImpactPos: THREE.Vector3,
    radiusWorld: number,
    impulseDir: { x: number; y: number; z: number },
    maxDebrisBurst = 16,
    nowSec = 0
  ): number {
    if (inst.destroyed) return 0;
    inst.lastHitTime = nowSec;
    inst.group.updateMatrixWorld(true);
    this.tmpInvMat.copy(inst.group.matrixWorld).invert();
    this.tmpLocal.copy(worldImpactPos).applyMatrix4(this.tmpInvMat);

    const asset = inst.asset;
    const vs = asset.meta.voxelSize;
    const [px, py, pz] = asset.meta.pivot;
    const scale = inst.group.scale.x || 1;
    const rVox = Math.max(1.25, radiusWorld / (vs * scale));
    const r2 = rVox * rVox;

    const cx = this.tmpLocal.x / vs + px;
    const cy = this.tmpLocal.y / vs + py;
    const cz = this.tmpLocal.z / vs + pz;

    const x0 = Math.max(0, Math.floor(cx - rVox));
    const x1 = Math.min(asset.sx - 1, Math.ceil(cx + rVox));
    const y0 = Math.max(1, Math.floor(cy - rVox)); // Keep grounded base row 0 anchored unless shattered!
    const y1 = Math.min(asset.sy - 1, Math.ceil(cy + rVox));
    const z0 = Math.max(0, Math.floor(cz - rVox));
    const z1 = Math.min(asset.sz - 1, Math.ceil(cz + rVox));

    let carved = 0;
    let spawned = 0;
    let hitMetal = false;
    let hitStone = false;

    for (let y = y0; y <= y1; y++) {
      for (let z = z0; z <= z1; z++) {
        for (let x = x0; x <= x1; x++) {
          const dx = x - cx;
          const dy = y - cy;
          const dz = z - cz;
          const d2 = dx * dx + dy * dy + dz * dz;
          // Organic jagged fracture edge
          const jitter = ((x * 37 + y * 17 + z * 29) & 7) / 14;
          if (d2 > r2 * (0.72 + jitter)) continue;

          const idx = voxelIndex(x, y, z, asset.sx, asset.sz);
          const pIdx = asset.paletteIndices[idx];
          if (pIdx === 0) continue;
          const matId = asset.materials[idx] as VoxelMaterialId;
          const matDef = getMaterialDef(matId);
          if (matDef.impactReaction === 'metalSparks') hitMetal = true;
          if (matDef.impactReaction === 'stoneDust') hitStone = true;

          asset.paletteIndices[idx] = 0;
          asset.materials[idx] = VoxelMaterialId.Empty;
          carved++;

          if (spawned < maxDebrisBurst) {
            const hex = asset.palette[pIdx]?.color ?? 0x80796d;
            this.tmpWorld
              .set((x + 0.5 - px) * vs, (y + 0.5 - py) * vs, (z + 0.5 - pz) * vs)
              .applyMatrix4(inst.group.matrixWorld);
            const shardScale = vs * scale * (0.95 + ((x + y * 3 + z) % 3) * 0.25);
            this.spawnDebrisVoxel(this.tmpWorld, hex, shardScale, matId, impulseDir, inst.groundY);
            spawned++;
          }
        }
      }
    }

    if (carved > 0) {
      asset.revision += 1;
      inst.carvedVoxels += carved;
      this.totalCarvedVoxels += carved;
      inst.dirty = true;
      // Material-dependent reactions driven directly by MaterialRegistry!
      if (hitStone || !hitMetal) {
        for (let d = 0; d < 3; d++) {
          this.spawnDustPuff(worldImpactPos, 0.34 + d * 0.14);
        }
      }
      if (hitMetal) {
        this.spawnMetalSparks(worldImpactPos, impulseDir, 10, inst.groundY);
      }
    }
    return carved;
  }

  /**
   * Shatters all remaining voxels of a prop (e.g., when a crate breaks completely) into
   * a bounded burst of tumbling 3D voxel shards.
   */
  public shatterAll(
    inst: DestructibleInstance,
    impulseDir: { x: number; y: number; z: number },
    maxDebrisBurst = 24
  ): number {
    if (inst.destroyed) return 0;
    inst.destroyed = true;
    inst.dirty = false;
    inst.group.visible = false;
    inst.group.updateMatrixWorld(true);

    const asset = inst.asset;
    const vs = asset.meta.voxelSize;
    const [px, py, pz] = asset.meta.pivot;
    const scale = inst.group.scale.x || 1;

    let remaining = 0;
    const solidCoords: Array<[number, number, number, number, VoxelMaterialId]> = [];
    for (let y = 0; y < asset.sy; y++) {
      for (let z = 0; z < asset.sz; z++) {
        for (let x = 0; x < asset.sx; x++) {
          const idx = voxelIndex(x, y, z, asset.sx, asset.sz);
          const pIdx = asset.paletteIndices[idx];
          if (pIdx !== 0) {
            remaining++;
            solidCoords.push([x, y, z, pIdx, asset.materials[idx] as VoxelMaterialId]);
            asset.paletteIndices[idx] = 0;
            asset.materials[idx] = VoxelMaterialId.Empty;
          }
        }
      }
    }

    if (remaining > 0) {
      inst.carvedVoxels += remaining;
      this.totalCarvedVoxels += remaining;
      const stride = Math.max(1, Math.floor(solidCoords.length / Math.max(1, maxDebrisBurst)));
      let spawned = 0;
      for (let i = 0; i < solidCoords.length && spawned < maxDebrisBurst; i += stride) {
        const [x, y, z, pIdx, matId] = solidCoords[i];
        const hex = asset.palette[pIdx]?.color ?? 0x69482e;
        this.tmpWorld
          .set((x + 0.5 - px) * vs, (y + 0.5 - py) * vs, (z + 0.5 - pz) * vs)
          .applyMatrix4(inst.group.matrixWorld);
        const shardScale = vs * scale * (1.1 + (spawned % 3) * 0.25);
        this.spawnDebrisVoxel(this.tmpWorld, hex, shardScale, matId, impulseDir, inst.groundY);
        spawned++;
      }
      for (let d = 0; d < 4; d++) {
        this.spawnDustPuff(inst.group.position, 0.48 + d * 0.12);
      }
      // Iron crate bands / bronze fittings spark brightly when shattered!
      this.spawnMetalSparks(inst.group.position, impulseDir, 8, inst.groundY);
    }
    return remaining;
  }

  /**
   * Tests a combat strike/AoE sphere in 3D world space against all non-prop environmental
   * destructible structures (e.g., cracked limestone cover pillars) with a hit cooldown.
   */
  public applyAreaImpact(
    worldImpactPos: THREE.Vector3,
    strikeRadius: number,
    impulseDir: { x: number; y: number; z: number },
    nowSec: number,
    cooldownSec = 0.24
  ): number {
    let totalCarved = 0;
    for (const inst of this.instances.values()) {
      if (inst.destroyed || inst.propId !== undefined) continue;
      if (nowSec - inst.lastHitTime < cooldownSec) continue;

      const dx = worldImpactPos.x - inst.group.position.x;
      const dy = worldImpactPos.y - (inst.group.position.y + inst.hitCenterOffsetY);
      const dz = worldImpactPos.z - inst.group.position.z;
      const dist = Math.hypot(dx, dy * 0.6, dz);
      if (dist <= strikeRadius + inst.hitRadius) {
        totalCarved += this.applyImpact(
          inst,
          worldImpactPos,
          Math.min(0.62, strikeRadius * 0.52),
          impulseDir,
          14,
          nowSec
        );
      }
    }
    return totalCarved;
  }

  /**
   * Per-frame update:
   * - Executes at most `MAX_REMESHES_PER_FRAME` budgeted local volume remeshes.
   * - Simulates bouncing/settling voxel debris inside the bounded InstancedMesh pool.
   */
  /** Pass III: Emits bright incandescent sparks when strikes hit Iron/Bronze/Verdigris surfaces. */
  public spawnMetalSparks(
    worldPos: THREE.Vector3,
    impulse: { x: number; y: number; z: number },
    count = 10,
    groundY = 0
  ) {
    this.sparkBurstCount++;
    for (let i = 0; i < count; i++) {
      const idx = this.nextSparkIdx;
      this.nextSparkIdx = (this.nextSparkIdx + 1) % VoxelDestructionSystem.MAX_METAL_SPARKS;
      const sp = this.sparkSlots[idx];
      sp.active = true;
      sp.px = worldPos.x + (Math.random() - 0.5) * 0.35;
      sp.py = Math.max(groundY + 0.15, worldPos.y + (Math.random() - 0.3) * 0.45);
      sp.pz = worldPos.z + (Math.random() - 0.5) * 0.35;
      sp.vx = impulse.x * 1.35 + (Math.random() - 0.5) * 6.5;
      sp.vy = Math.max(1.8, impulse.y * 0.9 + 2.2 + Math.random() * 4.2);
      sp.vz = impulse.z * 1.35 + (Math.random() - 0.5) * 6.5;
      sp.age = 0;
      sp.maxAge = 0.24 + Math.random() * 0.26;
      sp.groundY = groundY;
    }
  }

  /**
   * Pass III (Section 3): Movement disturbing loose settled debris!
   * Running, dashing, or landing near settled voxel chunks kicks them outward across the flagstones.
   */
  public disturbDebrisNear(
    worldPos: THREE.Vector3,
    radius: number,
    moveDir: { x: number; z: number },
    strength = 2.6
  ): number {
    const r2 = radius * radius;
    let kicked = 0;
    for (let i = 0; i < this.debrisSlots.length; i++) {
      const s = this.debrisSlots[i];
      if (!s.active || !s.settled) continue;
      const dx = s.px - worldPos.x;
      const dz = s.pz - worldPos.z;
      const d2 = dx * dx + dz * dz;
      if (d2 <= r2 && d2 > 1e-4) {
        const d = Math.sqrt(d2);
        const falloff = 1 - d / radius;
        s.settled = false;
        s.vx = (dx / d) * strength * falloff + moveDir.x * 1.2;
        s.vy = 1.45 + falloff * 1.9 + Math.random() * 0.7;
        s.vz = (dz / d) * strength * falloff + moveDir.z * 1.2;
        s.vrx = (Math.random() - 0.5) * 10;
        s.vry = (Math.random() - 0.5) * 10;
        s.vrz = (Math.random() - 0.5) * 10;
        kicked++;
      }
    }
    this.debrisDisturbedCount += kicked;
    return kicked;
  }

  public setWeatherMoisture(moisture01: number) {
    applyWeatherMoistureToVoxelMaterials(this.materials, moisture01);
  }

  /** Stamps a bounded persistent scorch decal onto the courtyard flagstones (AoE / fire / bell impact). */
  public addScorchMark(worldPos: THREE.Vector3, radius = 0.85, groundY = 0) {
    const idx = this.nextScorchIdx;
    this.nextScorchIdx = (this.nextScorchIdx + 1) % VoxelDestructionSystem.MAX_SCORCH_MARKS;
    this.tmpPos.set(worldPos.x, groundY + 0.022, worldPos.z);
    this.tmpQuat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * Math.PI * 2);
    this.tmpScale.set(radius, 1, radius * (0.78 + Math.random() * 0.35));
    this.tmpMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
    this.scorchInst.setMatrixAt(idx, this.tmpMat);
    this.scorchInst.instanceMatrix.needsUpdate = true;
  }

  private spawnDustPuff(worldPos: THREE.Vector3, baseScale = 0.38) {
    const idx = this.nextDustIdx;
    this.nextDustIdx = (this.nextDustIdx + 1) % VoxelDestructionSystem.MAX_DUST_PUFFS;
    const d = this.dustSlots[idx];
    d.active = true;
    d.px = worldPos.x + (Math.random() - 0.5) * 0.5;
    d.py = Math.max(0.18, worldPos.y + (Math.random() - 0.2) * 0.45);
    d.pz = worldPos.z + (Math.random() - 0.5) * 0.5;
    d.vx = (Math.random() - 0.5) * 1.1;
    d.vy = 0.65 + Math.random() * 0.85;
    d.vz = (Math.random() - 0.5) * 1.1;
    d.age = 0;
    d.maxAge = 0.55 + Math.random() * 0.35;
    d.baseScale = baseScale;
  }

  public update(dt: number) {
    // 1. Budgeted local remesh (<= 1 volume per frame to guarantee zero frame spikes)
    let remeshed = 0;
    for (const inst of this.instances.values()) {
      if (!inst.dirty || inst.destroyed) continue;
      if (remeshed >= VoxelDestructionSystem.MAX_REMESHES_PER_FRAME) break;
      this.rebuildInstanceMeshes(inst, false);
      inst.dirty = false;
      remeshed++;
    }

    // 2. Step bounded debris rigid-body arcs
    const safeDt = Math.min(0.04, Math.max(0.001, dt));
    let anyMoved = this.debrisDirty;
    this.debrisDirty = false;

    for (let i = 0; i < this.debrisSlots.length; i++) {
      const s = this.debrisSlots[i];
      if (!s.active) continue;
      s.age += safeDt;

      if (!s.settled) {
        s.vy -= 14.8 * safeDt;
        s.px += s.vx * safeDt;
        s.py += s.vy * safeDt;
        s.pz += s.vz * safeDt;
        s.rx += s.vrx * safeDt;
        s.ry += s.vry * safeDt;
        s.rz += s.vrz * safeDt;

        const floorY = s.groundY + s.sy * 0.48;
        if (s.py <= floorY) {
          s.py = floorY;
          if (Math.abs(s.vy) > 1.15) {
            s.vy = -s.vy * 0.36;
            s.vx *= 0.68;
            s.vz *= 0.68;
            s.vrx *= 0.62;
            s.vry *= 0.62;
            s.vrz *= 0.62;
          } else {
            s.vx = 0;
            s.vy = 0;
            s.vz = 0;
            s.vrx = 0;
            s.vry = 0;
            s.vrz = 0;
            s.rx = Math.round(s.rx / (Math.PI * 0.5)) * (Math.PI * 0.5);
            s.rz = Math.round(s.rz / (Math.PI * 0.5)) * (Math.PI * 0.5);
            s.settled = true;
          }
        }

        this.tmpEuler.set(s.rx, s.ry, s.rz);
        this.tmpQuat.setFromEuler(this.tmpEuler);
        this.tmpPos.set(s.px, s.py, s.pz);
        this.tmpScale.set(s.sx, s.sy, s.sz);
        this.tmpMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
        this.debrisInst.setMatrixAt(i, this.tmpMat);
        anyMoved = true;
      }
    }

    if (anyMoved) {
      this.debrisInst.instanceMatrix.needsUpdate = true;
    }

    // 3. Step pooled impact dust puffs
    let anyDust = false;
    for (let i = 0; i < this.dustSlots.length; i++) {
      const d = this.dustSlots[i];
      if (!d.active) continue;
      anyDust = true;
      d.age += safeDt;
      if (d.age >= d.maxAge) {
        d.active = false;
        this.tmpMat.makeScale(0, 0, 0);
        this.dustInst.setMatrixAt(i, this.tmpMat);
        continue;
      }
      const p = d.age / d.maxAge;
      d.px += d.vx * safeDt;
      d.py += d.vy * safeDt;
      d.pz += d.vz * safeDt;
      d.vy *= 0.94;
      const sc = d.baseScale * (0.5 + p * 1.45) * (1 - p * 0.65);
      this.tmpPos.set(d.px, d.py, d.pz);
      this.tmpQuat.identity();
      this.tmpScale.setScalar(Math.max(0.001, sc));
      this.tmpMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.dustInst.setMatrixAt(i, this.tmpMat);
    }
    if (anyDust) {
      this.dustInst.instanceMatrix.needsUpdate = true;
    }

    // 4. Step pooled metallic impact sparks
    let anySparks = false;
    for (let i = 0; i < this.sparkSlots.length; i++) {
      const sp = this.sparkSlots[i];
      if (!sp.active) continue;
      anySparks = true;
      sp.age += safeDt;
      if (sp.age >= sp.maxAge) {
        sp.active = false;
        this.tmpMat.makeScale(0, 0, 0);
        this.sparkInst.setMatrixAt(i, this.tmpMat);
        continue;
      }
      sp.vy -= 16.5 * safeDt;
      sp.px += sp.vx * safeDt;
      sp.py += sp.vy * safeDt;
      sp.pz += sp.vz * safeDt;
      if (sp.py < sp.groundY + 0.04) {
        sp.py = sp.groundY + 0.04;
        sp.vy = Math.abs(sp.vy) * 0.45;
        sp.vx *= 0.72;
        sp.vz *= 0.72;
      }
      const fade = 1 - sp.age / sp.maxAge;
      this.tmpPos.set(sp.px, sp.py, sp.pz);
      this.tmpEuler.set(0, Math.atan2(-sp.vz, sp.vx), Math.atan2(sp.vy, Math.hypot(sp.vx, sp.vz) + 0.01));
      this.tmpQuat.setFromEuler(this.tmpEuler);
      this.tmpScale.set(0.6 + fade * 1.1, 0.7 + fade * 0.5, 0.7 + fade * 0.5);
      this.tmpMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.sparkInst.setMatrixAt(i, this.tmpMat);
    }
    if (anySparks) {
      this.sparkInst.instanceMatrix.needsUpdate = true;
    }
  }

  public setVisible(visible: boolean) {
    this.root.visible = visible;
  }

  /** Toggles only environmental destructible structures (leaving gameplay props like crates visible). */
  public setEnvironmentalVisible(visible: boolean) {
    for (const inst of this.instances.values()) {
      if (inst.propId === undefined) {
        inst.group.visible = visible && !inst.destroyed;
      }
    }
  }

  public getStats(): DestructibleStats {
    let activeDebris = 0;
    let settledDebris = 0;
    for (const s of this.debrisSlots) {
      if (!s.active) continue;
      if (s.settled) settledDebris++;
      else activeDebris++;
    }
    return {
      destructibleCount: this.instances.size,
      activeDebris,
      settledDebris,
      maxDebrisCap: VoxelDestructionSystem.MAX_DEBRIS_VOXELS,
      totalCarvedVoxels: this.totalCarvedVoxels,
      remeshCount: this.remeshCount,
      lastRemeshMs: this.lastRemeshMs,
      sparkBurstCount: this.sparkBurstCount,
      debrisDisturbedCount: this.debrisDisturbedCount,
    };
  }

  private spawnDebrisVoxel(
    worldPos: THREE.Vector3,
    hexColor: number,
    scale: number,
    matId: VoxelMaterialId,
    impulse: { x: number; y: number; z: number },
    groundY: number
  ) {
    const idx = this.nextDebrisIdx;
    this.nextDebrisIdx = (this.nextDebrisIdx + 1) % VoxelDestructionSystem.MAX_DEBRIS_VOXELS;
    const slot = this.debrisSlots[idx];

    // Material-dependent debris silhouette driven directly by MaterialRegistry
    const reaction = getMaterialDef(matId).impactReaction;
    const isTimber = reaction === 'timberSplinters';
    const isMetal = reaction === 'metalSparks';
    const sx = isTimber ? scale * 1.95 : isMetal ? scale * 0.85 : scale * 1.15;
    const sy = isTimber ? scale * 0.42 : isMetal ? scale * 0.48 : scale * 0.92;
    const sz = isTimber ? scale * 0.58 : isMetal ? scale * 0.78 : scale * 1.05;

    const spreadX = (Math.random() - 0.5) * 3.4;
    const spreadZ = (Math.random() - 0.5) * 3.2;
    slot.active = true;
    slot.settled = false;
    slot.px = worldPos.x;
    slot.py = Math.max(groundY + sy * 0.5, worldPos.y);
    slot.pz = worldPos.z;
    slot.vx = impulse.x + spreadX;
    slot.vy = Math.max(2.2, impulse.y + 2.4 + Math.random() * 2.8);
    slot.vz = impulse.z + spreadZ;
    slot.rx = Math.random() * Math.PI;
    slot.ry = Math.random() * Math.PI;
    slot.rz = Math.random() * Math.PI;
    slot.vrx = (Math.random() - 0.5) * (isTimber ? 15 : 11);
    slot.vry = (Math.random() - 0.5) * (isTimber ? 14 : 11);
    slot.vrz = (Math.random() - 0.5) * 11;
    slot.sx = sx;
    slot.sy = sy;
    slot.sz = sz;
    slot.groundY = groundY;
    slot.age = 0;

    this.tmpColor.setHex(hexColor);
    this.debrisInst.setColorAt(idx, this.tmpColor);
    if (this.debrisInst.instanceColor) this.debrisInst.instanceColor.needsUpdate = true;

    this.tmpEuler.set(slot.rx, slot.ry, slot.rz);
    this.tmpQuat.setFromEuler(this.tmpEuler);
    this.tmpPos.set(slot.px, slot.py, slot.pz);
    this.tmpScale.set(slot.sx, slot.sy, slot.sz);
    this.tmpMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
    this.debrisInst.setMatrixAt(idx, this.tmpMat);
    this.debrisDirty = true;
  }

  private rebuildInstanceMeshes(
    inst: DestructibleInstance,
    useSharedTemplateCache: boolean,
    template?: VoxelAsset
  ) {
    // Dispose any previously owned local geometries (never dispose shared cached template geos!)
    for (const m of inst.meshes) {
      inst.group.remove(m);
      if (m.userData.ownedGeometry) {
        m.geometry.dispose();
      }
    }
    inst.meshes.length = 0;

    const bundle = useSharedTemplateCache && template
      ? buildVoxelMesh(template, true)
      : buildVoxelMesh(inst.asset, false);

    if (!useSharedTemplateCache) {
      this.remeshCount++;
      this.lastRemeshMs = bundle.stats.meshBuildMs;
    }

    for (const bucket of VOXEL_BUCKET_KEYS) {
      const geo = bundle.geometriesByBucket[bucket];
      if (!geo) continue;
      const mesh = new THREE.Mesh(geo, this.materials[bucket]);
      mesh.castShadow = inst.castShadow;
      mesh.receiveShadow = inst.receiveShadow;
      mesh.userData.ownedGeometry = !useSharedTemplateCache;
      inst.group.add(mesh);
      inst.meshes.push(mesh);
    }
  }

  public dispose() {
    for (const inst of this.instances.values()) {
      for (const m of inst.meshes) {
        inst.group.remove(m);
        if (m.userData.ownedGeometry) m.geometry.dispose();
      }
      this.root.remove(inst.group);
    }
    this.instances.clear();
    this.byPropId.clear();

    this.root.remove(this.debrisInst, this.dustInst, this.scorchInst, this.sparkInst);
    this.debrisInst.dispose();
    this.debrisGeo.dispose();
    this.debrisMat.dispose();
    this.dustInst.dispose();
    this.dustGeo.dispose();
    this.dustMat.dispose();
    this.scorchInst.dispose();
    this.scorchGeo.dispose();
    this.scorchMat.dispose();
    this.sparkInst.dispose();
    this.sparkGeo.dispose();
    this.sparkMat.dispose();
    for (const mat of Object.values(this.materials)) {
      mat.dispose();
    }
  }
}
