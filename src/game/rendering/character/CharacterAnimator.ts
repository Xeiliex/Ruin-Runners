import type * as THREE from 'three';
import type { PlayerEntity } from '../../types';
import type { CharacterMovementProfile } from './ModularCharacter';

/**
 * Project Volumetric — Volume IV-C (Section 3: Animation Polish)
 * Kinetic Articulated Character Animation System.
 *
 * Refinements in Volume IV-C:
 * - Speed-integrated stride phase (`stridePhase += speedRatio * tempo * dt`) to cut foot sliding.
 * - Natural contrapposto resting posture with subtle hip weight transfer & breathing.
 * - Articulated wrist orientation (`rightWrist` / `leftWrist`) for poised resting sword guard,
 *   swept running carry, coiled attack anticipation, and snapping follow-through.
 * - Turn-velocity & torso-twist coupled secondary motion on back hair, twin braids & pleated cloak.
 * - Exact analytical sole-contact grounding (`rig-local y = 0.000m`) preserved across all states.
 * - Optional `overrideYawRad` for Inspection Studio turntable rotation without mutating gameplay.
 */

export interface ArticulatedJoints {
  pelvis: THREE.Group;
  spine: THREE.Group;
  head: THREE.Group;
  hairBack: THREE.Group;
  braidLeft: THREE.Group;
  braidRight: THREE.Group;
  cloak: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  rightWrist?: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  leftWrist?: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  weaponSlashMesh?: THREE.Mesh;
}

export interface SkeletonGroundingMetrics {
  /** Vertical offset from pelvis origin to hip joint (typically 0 or slightly negative). */
  hipOffsetY: number;
  /** Exact distance from hip joint to knee joint in rig-local meters. */
  thighLength: number;
  /** Exact distance from knee joint down to bottom of boot sole in rig-local meters. */
  shinToSoleLength: number;
}

export interface AnimationStepEvents {
  footstep: boolean;
  landed: boolean;
  landStrength: number;
  slashActive: boolean;
  /** Exact rig-local sole Y values after grounding (0.000 = exact ground contact!). */
  leftSoleLocalY: number;
  rightSoleLocalY: number;
  pelvisLocalY: number;
}

function damp(current: number, target: number, speed: number, dt: number): number {
  const t = 1 - Math.exp(-speed * dt);
  return current + (target - current) * t;
}

export class CharacterAnimator {
  private readonly profile: CharacterMovementProfile;
  private readonly metrics: SkeletonGroundingMetrics;
  private currentFacingYaw = Math.PI * 0.5;
  private prevRootYaw = Math.PI * 0.5;
  private wasGrounded = true;
  private lastAirVy = 0;
  private landTimer = 0;
  private landStrength = 0;
  private stridePhase = 0;
  private lastStrideSign = 0;
  private runBlend = 0;
  private pelvisInitialized = false;

  constructor(
    profile: CharacterMovementProfile,
    metrics: SkeletonGroundingMetrics = {
      hipOffsetY: 0,
      thighLength: 0.3,
      shinToSoleLength: 0.34,
    }
  ) {
    this.profile = profile;
    this.metrics = metrics;
  }

  /**
   * Computes exact rig-local sole offset relative to pelvis origin for a leg with hip angle `hipX`
   * and knee bend `kneeX` (accounting for pelvis forward/back pitch).
   */
  private computeSoleOffsetFromPelvis(hipX: number, kneeX: number, pelvisPitch: number): number {
    const a1 = pelvisPitch + hipX;
    const a2 = a1 + kneeX;
    return (
      this.metrics.hipOffsetY -
      this.metrics.thighLength * Math.cos(a1) -
      this.metrics.shinToSoleLength * Math.cos(a2)
    );
  }

  public update(
    root: THREE.Group,
    joints: ArticulatedJoints,
    p: PlayerEntity,
    worldTime: number,
    dt: number,
    pathYaw: number,
    overrideYawRad?: number | null
  ): AnimationStepEvents {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    const prof = this.profile;

    // 1. Smooth directional turning (or clean studio turntable override in Inspection Mode)
    const targetFacingYaw = p.facing > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    this.currentFacingYaw = damp(this.currentFacingYaw, targetFacingYaw, prof.turnSpeed, safeDt);
    const nextRootYaw =
      overrideYawRad !== undefined && overrideYawRad !== null
        ? pathYaw + overrideYawRad
        : pathYaw + this.currentFacingYaw;
    const yawVel = Math.max(-8, Math.min(8, (nextRootYaw - this.prevRootYaw) / safeDt));
    this.prevRootYaw = nextRootYaw;
    root.rotation.y = nextRootYaw;

    // 2. Landing impact detection & weighted squash absorption
    let landed = false;
    if (p.grounded && !this.wasGrounded) {
      this.landStrength = Math.min(1, Math.max(0.28, Math.abs(this.lastAirVy) / 680));
      this.landTimer = 0.16;
      landed = true;
    } else if (!p.grounded) {
      this.lastAirVy = Math.max(this.lastAirVy, Math.abs(p.vy));
    } else {
      this.lastAirVy = 0;
    }
    this.wasGrounded = p.grounded;
    if (this.landTimer > 0) this.landTimer = Math.max(0, this.landTimer - safeDt);
    const landSquash =
      this.landTimer > 0
        ? Math.sin((this.landTimer / 0.16) * Math.PI) * prof.weightSquash * this.landStrength
        : 0;

    // 3. Speed-coupled locomotion blend & velocity-integrated stride phase (cuts foot sliding!)
    const speedMag = Math.hypot(p.vx, p.vz || 0);
    const speedRatio = Math.min(1.25, speedMag / 220);
    const targetRunBlend =
      p.grounded && p.action === 'run' ? Math.min(1, Math.max(0.2, speedRatio)) : 0;
    this.runBlend = damp(this.runBlend, targetRunBlend, 14, safeDt);

    if (this.runBlend > 0.04 && p.grounded) {
      const cadenceMult = Math.max(0.55, speedRatio > 0.05 ? speedRatio : 1.0);
      this.stridePhase += prof.strideTempo * cadenceMult * safeDt;
    }

    const strideSin = Math.sin(this.stridePhase);
    const strideCos = Math.cos(this.stridePhase);
    let footstep = false;
    if (this.runBlend > 0.35 && p.grounded) {
      const sign = strideSin >= 0 ? 1 : -1;
      if (this.lastStrideSign !== 0 && sign !== this.lastStrideSign) {
        footstep = true;
      }
      this.lastStrideSign = sign;
    } else {
      this.lastStrideSign = 0;
    }

    const breath = Math.sin(worldTime * prof.idleBreathRate) * prof.idleBreathAmp;
    const standingPelvisY =
      this.metrics.thighLength + this.metrics.shinToSoleLength - this.metrics.hipOffsetY;

    // Target joint angles
    let extraAirLiftY = 0;
    let pelvisPitch = 0;
    let pelvisRoll = 0;
    let pelvisShiftX = 0;
    let spinePitch = 0;
    let spineYaw = 0;
    let spineRoll = 0;
    let headPitch = 0;
    let headYaw = 0;

    let lHipX = 0.08;
    let lKneeX = 0.14;
    let rHipX = -0.1;
    let rKneeX = 0.16;

    let rShX = -0.16;
    let rShY = 0.04;
    let rShZ = -0.16;
    let rElbX = -0.44;
    let rWristX = 0.28; // Poised downward-forward sword guard angle at rest!
    let rWristZ = -0.06;

    let lShX = 0.1;
    let lShY = 0;
    let lShZ = 0.16;
    let lElbX = -0.34;
    let lWristX = 0.08;

    // Base Locomotion Layer
    if (!p.grounded) {
      const rising = p.vy < 0;
      extraAirLiftY = 0.06;
      pelvisPitch = rising ? -0.12 : 0.14;
      lHipX = rising ? -0.74 : -0.38;
      lKneeX = rising ? 1.08 : 0.6;
      rHipX = rising ? 0.32 : 0.44;
      rKneeX = 0.52;
      rShX = -0.45;
      rElbX = -0.48;
      rWristX = 0.42;
      lShX = 0.36;
      lElbX = -0.58;
    } else if (this.runBlend > 0.05) {
      const rb = this.runBlend;
      // Weight transfer sway synchronized with footfalls
      pelvisRoll = strideSin * 0.065 * rb;
      pelvisShiftX = -strideSin * 0.022 * rb;
      spinePitch = prof.forwardLean * rb;
      spineYaw = -strideSin * 0.18 * rb;
      spineRoll = -strideSin * 0.05 * rb;
      headPitch = -prof.forwardLean * 0.68 * rb;

      // Ground-matched stride arc: slightly steeper swing lift, firmer push-off extension
      const strideAmp = prof.strideAngle * (0.65 + 0.35 * Math.min(1, speedRatio || 1)) * rb;
      lHipX = strideSin * strideAmp;
      lKneeX = Math.max(0.05, (-strideCos * 0.62 + 0.5) * prof.kneeLift * rb);
      rHipX = -strideSin * strideAmp;
      rKneeX = Math.max(0.05, (strideCos * 0.62 + 0.5) * prof.kneeLift * rb);

      // Swept athletic sword carry while sprinting (blade angled back-and-down safely)
      rShX = 0.18 - strideSin * 0.34 * rb;
      rShZ = -0.2;
      rElbX = -0.46 - Math.max(0, strideSin) * 0.24 * rb;
      rWristX = 0.48 + strideSin * 0.14 * rb;
      rWristZ = -0.12;

      lShX = strideSin * 0.64 * rb;
      lShZ = 0.16;
      lElbX = -0.58 - Math.max(0, -strideSin) * 0.34 * rb;
    } else {
      // Natural resting contrapposto posture with gentle weight transfer & alert poise
      const weightCycle = Math.sin(worldTime * prof.idleBreathRate * 0.5);
      pelvisRoll = 0.032 + weightCycle * 0.026;
      pelvisShiftX = 0.012 + weightCycle * 0.01;
      spinePitch = 0.035 + breath * 0.5;
      spineYaw = -0.16 + weightCycle * 0.055;
      spineRoll = -pelvisRoll * 0.65;
      headYaw = 0.16 - weightCycle * 0.03;
      headPitch = -0.02 - breath * 0.4;

      // Relaxed athletic stance (slight front/back stagger + landing knee flex absorption)
      lHipX = -0.15 - landSquash * 1.5;
      lKneeX = 0.23 + landSquash * 2.7;
      rHipX = 0.11 - landSquash * 1.3;
      rKneeX = 0.16 + landSquash * 2.5;

      rShX = -0.14 + breath * 1.4;
      rElbX = -0.46 + breath * 1.6;
      rWristX = 0.3 + breath * 1.2;
      lShX = 0.08 - breath * 1.1;
      lElbX = -0.34 - breath * 1.2;
    }

    // 4. Combat & Action Choreography Layer (Anticipation -> Snap Contact -> Follow-Through!)
    const phase =
      p.actionDuration > 0.01
        ? Math.max(0, Math.min(1, 1 - p.actionTimer / p.actionDuration))
        : 0;
    let slashActive = false;
    let slashTiltZ = 0;

    if (p.action === 'dash') {
      pelvisRoll = 0.08;
      spinePitch = 0.44;
      spineYaw = -0.18;
      headPitch = -0.32;
      headYaw = 0.16;
      lHipX = -0.76;
      lKneeX = 0.88;
      rHipX = 0.64;
      rKneeX = 0.36;
      rShX = 1.05;
      rShZ = -0.24;
      rElbX = -0.2;
      rWristX = 0.68; // Blade trails smoothly in slipstream!
      lShX = -0.62;
      lElbX = -0.64;
    } else if (p.action === 'hurt') {
      spinePitch = -0.32;
      spineYaw = 0.22;
      headPitch = -0.18;
      rShX = -0.72;
      rShZ = -0.44;
      rElbX = -0.9;
      rWristX = -0.2;
      lShX = -0.64;
      lShZ = 0.44;
      lElbX = -0.88;
    } else if (
      p.action === 'attack1' ||
      p.action === 'attack2' ||
      p.action === 'attack3' ||
      p.action === 'heavy1' ||
      p.action === 'heavy2' ||
      p.action === 'heavyFinisher' ||
      p.action === 'dashAttack' ||
      p.action === 'counterStrike' ||
      p.action === 'launcher' ||
      p.action === 'airAttack' ||
      p.action === 'plunge' ||
      p.action === 'skill'
    ) {
      const isOverhead =
        p.action === 'attack3' ||
        p.action === 'heavy2' ||
        p.action === 'heavyFinisher' ||
        p.action === 'plunge';
      const isRising = p.action === 'attack2' || p.action === 'launcher';

      let swingT = 0;
      let isFollowThrough = false;
      if (phase < 0.24) {
        // Coiled anticipation
        const u = phase / 0.24;
        swingT = -Math.sin(u * Math.PI * 0.5);
      } else if (phase < 0.58) {
        // Explosive strike contact
        const u = (phase - 0.24) / 0.34;
        swingT = -1 + 2 * (1 - (1 - u) * (1 - u));
        slashActive = u > 0.1 && u < 0.88;
      } else {
        // Weighted follow-through & controlled recovery
        const u = (phase - 0.58) / 0.42;
        swingT = 1 - u * 0.68;
        isFollowThrough = true;
      }

      if (isOverhead) {
        spinePitch = swingT < 0 ? -0.22 : 0.42 * swingT;
        spineYaw = -swingT * 0.28;
        rShX = swingT < 0 ? -2.32 * -swingT : -2.32 + 3.48 * ((swingT + 1) * 0.5);
        rShZ = -0.14;
        rElbX = swingT < 0 ? -0.74 : isFollowThrough ? -0.26 : -0.14;
        rWristX = swingT < 0 ? -0.42 : 0.58 * swingT; // Crisp wrist snap into downward cleave!
        lShX = swingT < 0 ? -1.3 : 0.72 * swingT;
        lElbX = -0.52;
        slashTiltZ = 0.05;
      } else if (isRising) {
        spinePitch = swingT < 0 ? 0.32 : -0.18 * swingT;
        spineYaw = swingT * prof.followThroughTwist * 0.9;
        rShX = 1.0 - (swingT + 1) * 1.42;
        rShY = swingT * 0.68;
        rShZ = -0.54;
        rElbX = -0.24;
        rWristX = swingT < 0 ? 0.45 : -0.32 * swingT;
        lShX = -swingT * 0.82;
        lShZ = 0.44;
        slashTiltZ = -0.72;
      } else {
        spinePitch = 0.22;
        spineYaw =
          swingT < 0 ? -prof.anticipationTwist * -swingT : prof.followThroughTwist * swingT;
        spineRoll = -swingT * 0.13;
        rShX = -1.1;
        rShY = swingT * 1.35;
        rShZ = -0.88;
        rElbX = swingT < 0 ? -0.45 : -0.18;
        rWristX = swingT < 0 ? -0.35 : 0.42 * swingT; // Blade leads horizontal slash cleanly!
        rWristZ = -0.18 * swingT;
        lShX = -0.35 + swingT * 0.64;
        lShZ = 0.38;
        lElbX = -0.64;
        slashTiltZ = Math.PI * 0.45;
      }

      if (p.grounded) {
        pelvisRoll = -0.05 * Math.sign(swingT || 1);
        lHipX = -0.56;
        lKneeX = 0.66;
        rHipX = 0.48;
        rKneeX = 0.22;
      }
    } else if (p.action === 'bellCast' || p.action === 'aoeCast' || p.action === 'ultCast') {
      spinePitch = -0.12;
      rShX = -2.28;
      rShZ = -0.24;
      rElbX = -0.22;
      rWristX = -0.24;
      lShX = -1.05;
      lShZ = 0.38;
      lElbX = -0.38;
    }

    // 5. Apply Damped Joint Blending
    const blend = p.action === 'dash' || slashActive ? 28 : 18;
    joints.pelvis.rotation.x = damp(joints.pelvis.rotation.x, pelvisPitch, blend, safeDt);
    joints.pelvis.rotation.z = damp(joints.pelvis.rotation.z, pelvisRoll, 14, safeDt);
    joints.pelvis.position.x = damp(joints.pelvis.position.x, pelvisShiftX, 12, safeDt);

    joints.spine.rotation.x = damp(joints.spine.rotation.x, spinePitch, blend, safeDt);
    joints.spine.rotation.y = damp(joints.spine.rotation.y, spineYaw, blend, safeDt);
    joints.spine.rotation.z = damp(joints.spine.rotation.z, spineRoll, blend, safeDt);
    joints.spine.position.y = damp(joints.spine.position.y, 0.1 + breath * 0.6, 14, safeDt);

    joints.head.rotation.x = damp(joints.head.rotation.x, headPitch, 16, safeDt);
    joints.head.rotation.y = damp(joints.head.rotation.y, headYaw - spineYaw * 0.45, 16, safeDt);

    joints.rightShoulder.rotation.x = damp(joints.rightShoulder.rotation.x, rShX, blend + 4, safeDt);
    joints.rightShoulder.rotation.y = damp(joints.rightShoulder.rotation.y, rShY, blend + 4, safeDt);
    joints.rightShoulder.rotation.z = damp(joints.rightShoulder.rotation.z, rShZ, blend + 4, safeDt);
    joints.rightElbow.rotation.x = damp(joints.rightElbow.rotation.x, rElbX, blend + 4, safeDt);
    if (joints.rightWrist) {
      joints.rightWrist.rotation.x = damp(joints.rightWrist.rotation.x, rWristX, blend + 6, safeDt);
      joints.rightWrist.rotation.z = damp(joints.rightWrist.rotation.z, rWristZ, blend + 4, safeDt);
    }

    joints.leftShoulder.rotation.x = damp(joints.leftShoulder.rotation.x, lShX, blend, safeDt);
    joints.leftShoulder.rotation.y = damp(joints.leftShoulder.rotation.y, lShY, blend, safeDt);
    joints.leftShoulder.rotation.z = damp(joints.leftShoulder.rotation.z, lShZ, blend, safeDt);
    joints.leftElbow.rotation.x = damp(joints.leftElbow.rotation.x, lElbX, blend, safeDt);
    if (joints.leftWrist) {
      joints.leftWrist.rotation.x = damp(joints.leftWrist.rotation.x, lWristX, blend, safeDt);
    }

    joints.leftHip.rotation.x = damp(joints.leftHip.rotation.x, lHipX, blend, safeDt);
    joints.leftKnee.rotation.x = damp(joints.leftKnee.rotation.x, lKneeX, blend, safeDt);
    joints.rightHip.rotation.x = damp(joints.rightHip.rotation.x, rHipX, blend, safeDt);
    joints.rightKnee.rotation.x = damp(joints.rightKnee.rotation.x, rKneeX, blend, safeDt);

    // EXACT ANALYTICAL GROUNDING SOLVER (0.00000m boot sole contact invariant!)
    const actualLeftOff = this.computeSoleOffsetFromPelvis(
      joints.leftHip.rotation.x,
      joints.leftKnee.rotation.x,
      joints.pelvis.rotation.x
    );
    const actualRightOff = this.computeSoleOffsetFromPelvis(
      joints.rightHip.rotation.x,
      joints.rightKnee.rotation.x,
      joints.pelvis.rotation.x
    );
    const lowestSoleOffset = Math.min(actualLeftOff, actualRightOff);

    const exactGroundedPelvisY = -lowestSoleOffset;
    const targetPelvisY = p.grounded ? exactGroundedPelvisY : standingPelvisY + extraAirLiftY;
    if (!this.pelvisInitialized) {
      joints.pelvis.position.y = targetPelvisY;
      this.pelvisInitialized = true;
    } else if (p.grounded) {
      if (this.landTimer > 0.1) {
        const damped = damp(joints.pelvis.position.y, exactGroundedPelvisY, 36, safeDt);
        joints.pelvis.position.y = Math.max(exactGroundedPelvisY, damped);
      } else {
        joints.pelvis.position.y = exactGroundedPelvisY;
      }
    } else {
      joints.pelvis.position.y = damp(joints.pelvis.position.y, targetPelvisY, 16, safeDt);
    }

    const leftSoleLocalY = joints.pelvis.position.y + actualLeftOff;
    const rightSoleLocalY = joints.pelvis.position.y + actualRightOff;

    // 6. Refined Secondary Motion (Flowing Back Hair, Articulated Copper Braids & Pleated Cloak!)
    const speedFactor =
      p.action === 'dash'
        ? 1.0
        : this.runBlend > 0.1
          ? 0.65 * this.runBlend
          : !p.grounded
            ? 0.82
            : 0.14;
    const inert = prof.hairInertia;
    const lateralLag = Math.max(-0.36, Math.min(0.36, -yawVel * 0.045 - joints.spine.rotation.y * 0.22));

    const targetBackHairX =
      (0.16 +
        speedFactor * 0.64 +
        Math.sin(worldTime * 7.6 + this.stridePhase * 0.6) * (0.06 + speedFactor * 0.12)) *
      inert;
    joints.hairBack.rotation.x = damp(joints.hairBack.rotation.x, targetBackHairX, 11, safeDt);
    joints.hairBack.rotation.z = damp(joints.hairBack.rotation.z, lateralLag * 0.7, 9, safeDt);

    const braidWave = Math.sin(worldTime * 6.2 + this.stridePhase * 0.5) * 0.075;
    joints.braidLeft.rotation.x = damp(
      joints.braidLeft.rotation.x,
      -0.06 - speedFactor * 0.26 + braidWave,
      10,
      safeDt
    );
    joints.braidLeft.rotation.z = damp(
      joints.braidLeft.rotation.z,
      -0.08 - speedFactor * 0.12 + lateralLag * 0.45,
      10,
      safeDt
    );
    joints.braidRight.rotation.x = damp(
      joints.braidRight.rotation.x,
      -0.06 - speedFactor * 0.24 - braidWave,
      10,
      safeDt
    );
    joints.braidRight.rotation.z = damp(
      joints.braidRight.rotation.z,
      0.08 + speedFactor * 0.12 + lateralLag * 0.45,
      10,
      safeDt
    );

    const cloakPitch =
      (0.12 +
        speedFactor * 0.7 +
        Math.abs(joints.spine.rotation.y) * 0.34 +
        Math.sin(worldTime * 5.8 + this.stridePhase * 0.5) * (0.05 + speedFactor * 0.08)) *
      inert;
    joints.cloak.rotation.x = damp(joints.cloak.rotation.x, cloakPitch, 9, safeDt);
    joints.cloak.rotation.z = damp(joints.cloak.rotation.z, lateralLag * 0.85, 8, safeDt);

    // 7. Attached 3D Weapon Slash Arc Ribbon
    if (joints.weaponSlashMesh) {
      joints.weaponSlashMesh.visible = slashActive;
      if (slashActive) {
        joints.weaponSlashMesh.rotation.z = slashTiltZ;
        joints.weaponSlashMesh.rotation.y = (phase - 0.3) * 3.8;
      }
    }

    return {
      footstep,
      landed,
      landStrength: this.landStrength,
      slashActive,
      leftSoleLocalY,
      rightSoleLocalY,
      pelvisLocalY: joints.pelvis.position.y,
    };
  }
}
