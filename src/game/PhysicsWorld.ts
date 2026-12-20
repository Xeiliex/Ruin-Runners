import type { PlatformRect, WorldProp } from './types';
import { evaluateCover } from './TacticalEnvironment';
import type { VoxelMaterialId } from './rendering/voxel/VoxelTypes';

export const GROUND_Y = 584;
// Full 2.5D walkable stone courtyard depth in simulation pixels (-145 back archway curb to +145 front curb)
export const COURTYARD_Z_MIN = -142;
export const COURTYARD_Z_MAX = 142;
// Elevated stone balconies sit along the rear/mid ruin wall (-142 .. -18)
export const PLATFORM_Z_MIN = -142;
export const PLATFORM_Z_MAX = 24;

export interface PhysicsBody {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  grounded: boolean;
  radius: number;
  mass: number;
}

export interface SolidBody {
  x: number;
  y: number;
  z: number;
  radius: number;
  height: number;
}

export function solidWorldProps(props: readonly WorldProp[]): SolidBody[] {
  const radii: Partial<Record<WorldProp['kind'], number>> = {
    chest: 34, bellCache: 30, crate: 28, ore: 31, campfire: 26, secretDoor: 40, trainingDummy: 23,
  };
  return props.flatMap(prop => {
    if (prop.kind === 'resonanceTarget') {
      const matId = (prop.materialId ?? 4) as VoxelMaterialId;
      const fracDmg = prop.opened || prop.materialState === 'fractured'
        ? 1
        : Math.max(0, Math.min(1, 1 - prop.hp / Math.max(1, prop.maxHp)));
      const cov = evaluateCover({
        targetId: prop.targetId ?? String(prop.id),
        materialId: matId,
        x: prop.x,
        y: prop.y,
        z: prop.z ?? -32,
        structuralDamage: fracDmg,
        vegetationStage: prop.vegetationStage,
      });
      if (!cov.blocksMovement) return [];
      return [{ x: prop.x, y: prop.y, z: prop.z ?? -32, radius: matId === 1 ? 34 : 30, height: matId === 1 ? 82 : 68 }];
    }
    const radius = radii[prop.kind];
    if (!radius || (prop.opened && ['crate', 'ore', 'bellCache', 'secretDoor'].includes(prop.kind))) return [];
    return [{ x: prop.x, y: prop.y, z: prop.z ?? -32, radius, height: prop.kind === 'secretDoor' ? 108 : 46 }];
  });
}

export function resolveSolidMove(
  body: Pick<PhysicsBody, 'x' | 'y' | 'z' | 'vx' | 'vz'>,
  from: { x: number; z: number },
  radius: number,
  solids: readonly SolidBody[],
) {
  const dx = body.x - from.x;
  const dz = body.z - from.z;
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 8));
  const sameFloor = solids.filter(solid => body.y > solid.y - solid.height && body.y - 64 < solid.y);
  let { x, z } = from;
  for (let i = 0; i < steps; i++) {
    const nextX = x + dx / steps;
    const nextZ = z + dz / steps;
    if (sameFloor.some(solid => {
      const distance = Math.hypot(nextX - solid.x, z - solid.z);
      return distance < radius + solid.radius && distance < Math.hypot(x - solid.x, z - solid.z);
    })) body.vx = 0;
    else x = nextX;
    if (sameFloor.some(solid => {
      const distance = Math.hypot(x - solid.x, nextZ - solid.z);
      return distance < radius + solid.radius && distance < Math.hypot(x - solid.x, z - solid.z);
    })) body.vz = 0;
    else z = nextZ;
  }
  body.x = x;
  body.z = z;
}

export interface CharacterMoveParams {
  wishX: number; // -1 .. 1
  wishZ: number; // -1 .. 1
  maxSpeedX: number;
  maxSpeedZ: number;
  groundAccel: number;
  airAccel: number;
  groundFriction: number;
  airDrag: number;
  gravity: number;
  fallGravityMult: number;
  jumpHeld: boolean;
  dropThrough: boolean;
  worldMinX: number;
  worldMaxX: number;
  minZ?: number;
  maxZ?: number;
}

/**
 * Purpose-built 2.5D Action-RPG Physics & Kinematics Solver.
 * Gives crisp 8-directional courtyard movement (X, Z) + responsive vertical platforming (Y):
 * - Smooth spring-like ground acceleration & snappy counter-strafe responsiveness
 * - Full mid-air directional drift & variable jump-cut gravity
 * - 3D (X, Y, Z) elevated platform landing & drop-through
 * - Soft-body 2.5D cylinder separation so enemies and heroes never stack on a 1px line
 * - Impulse knockback & juggling physics
 */
export class PhysicsWorld {
  public stepCharacter(
    body: PhysicsBody,
    params: CharacterMoveParams,
    platforms: PlatformRect[],
    dt: number,
    overrideVelocity = false
  ) {
    // Normalize diagonal 8-way input so diagonal movement isn't 1.414x faster
    let wx = params.wishX;
    let wz = params.wishZ;
    const wishLen = Math.hypot(wx, wz);
    if (wishLen > 1) {
      wx /= wishLen;
      wz /= wishLen;
    }

    if (!overrideVelocity) {
      const accel = body.grounded ? params.groundAccel : params.airAccel;
      const targetVx = wx * params.maxSpeedX;
      const targetVz = wz * params.maxSpeedZ;

      if (Math.abs(wx) > 0.01) {
        // Extra counter-strafe snap when reversing direction
        const reversingX = body.vx * wx < -10;
        const effAccelX = reversingX ? accel * 1.85 : accel;
        body.vx = this.moveToward(body.vx, targetVx, effAccelX * dt);
      } else {
        const decelX = body.grounded ? params.groundFriction : params.airDrag;
        body.vx = this.moveToward(body.vx, 0, decelX * dt);
      }

      if (Math.abs(wz) > 0.01) {
        const reversingZ = body.vz * wz < -10;
        const effAccelZ = reversingZ ? accel * 1.85 : accel;
        body.vz = this.moveToward(body.vz, targetVz, effAccelZ * dt);
      } else {
        const decelZ = body.grounded ? params.groundFriction : params.airDrag;
        body.vz = this.moveToward(body.vz, 0, decelZ * dt);
      }
    }

    // Variable-height jump physics: higher gravity when falling or when jump button is released early
    let grav = params.gravity;
    if (body.vy > 0) {
      grav *= params.fallGravityMult;
    } else if (body.vy < -120 && !params.jumpHeld) {
      grav *= 1.95;
    }

    const prevY = body.y;
    body.vy += grav * dt;

    body.x += body.vx * dt;
    body.y += body.vy * dt;
    body.z += body.vz * dt;

    // Clamp to walkable 3D courtyard bounds (or walk-in shop interiors when minZ/maxZ are extended)
    const minZ = params.minZ ?? COURTYARD_Z_MIN;
    const maxZ = params.maxZ ?? COURTYARD_Z_MAX;
    body.x = Math.max(params.worldMinX, Math.min(params.worldMaxX, body.x));
    body.z = Math.max(minZ, Math.min(maxZ, body.z));

    // Resolve 3D elevated stone balcony landings (only when within the balcony's Z depth band!)
    body.grounded = false;
    if (
      body.vy >= 0 &&
      !params.dropThrough &&
      body.z >= PLATFORM_Z_MIN &&
      body.z <= PLATFORM_Z_MAX
    ) {
      for (const plat of platforms) {
        if (
          body.x >= plat.x - 10 &&
          body.x <= plat.x + plat.w + 10 &&
          prevY <= plat.y + 14 &&
          body.y >= plat.y
        ) {
          body.y = plat.y;
          body.vy = 0;
          body.grounded = true;
          break;
        }
      }
    }

    // Main stone courtyard floor at GROUND_Y
    if (body.y >= GROUND_Y) {
      body.y = GROUND_Y;
      body.vy = 0;
      body.grounded = true;
    }
  }

  public applyImpulse(body: PhysicsBody, ix: number, iy: number, iz = 0) {
    const invMass = 1 / Math.max(0.25, body.mass);
    body.vx += ix * invMass;
    body.vy += iy * invMass;
    body.vz += iz * invMass;
    if (iy < -20) {
      body.grounded = false;
    }
  }

  /**
   * Soft-body 2.5D cylinder separation on the (X, Z) plane so enemies fan out naturally
   * in 3D courtyard depth around the player instead of overlapping in a flat stack.
   */
  public resolveCrowdSeparation(
    bodies: PhysicsBody[],
    dt: number,
    worldMinX = -Infinity,
    worldMaxX = Infinity
  ) {
    const n = bodies.length;
    const gain = Math.min(0.45, 5.5 * dt);
    for (let i = 0; i < n; i++) {
      const a = bodies[i];
      for (let j = i + 1; j < n; j++) {
        const b = bodies[j];
        // Only separate bodies at similar vertical elevation
        if (Math.abs(a.y - b.y) > 72) continue;
        const dx = b.x - a.x;
        const dz = (b.z - a.z) * 1.35;
        const dist = Math.hypot(dx, dz);
        const minDist = (a.radius + b.radius) * 0.78;
        if (dist < minDist) {
          const nx = dist > 0.01 ? dx / dist : (i % 2 === 0 ? 1 : -1);
          const nz = dist > 0.01 ? (b.z - a.z) / dist : (j % 2 === 0 ? 0.6 : -0.6);
          const overlap = minDist - dist;
          const totalMass = a.mass + b.mass;
          const pushA = (b.mass / totalMass) * overlap * gain;
          const pushB = (a.mass / totalMass) * overlap * gain;

          a.x = Math.max(worldMinX, Math.min(worldMaxX, a.x - nx * pushA));
          a.z = Math.max(COURTYARD_Z_MIN, Math.min(COURTYARD_Z_MAX, a.z - nz * pushA * 0.85));
          b.x = Math.max(worldMinX, Math.min(worldMaxX, b.x + nx * pushB));
          b.z = Math.max(COURTYARD_Z_MIN, Math.min(COURTYARD_Z_MAX, b.z + nz * pushB * 0.85));
        }
      }
    }
  }

  private moveToward(current: number, target: number, maxDelta: number): number {
    if (Math.abs(target - current) <= maxDelta) return target;
    return current + Math.sign(target - current) * maxDelta;
  }
}
