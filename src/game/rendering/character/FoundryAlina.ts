import * as THREE from 'three';
import type { AnimationStepEvents } from './CharacterAnimator';
import type {
  CharacterEquipmentVisual,
  CharacterSurfaceState,
} from './ModularCharacter';
import type { AlinaHybridRig } from './AlinaHybridCharacter';
import {
  foundryAssetRegistry,
  type FoundryAssetInstance,
  type FoundryAssetMetadata,
} from '../foundry/FoundryAssetRegistry';
import type { PlayerEntity } from '../../types';
import { FoundryMaterialAdapter } from './FoundryMaterialAdapter';

/**
 * Project Foundry — Mode E: Alina Combat Rig (`AlinaCombatV2.glb` — 30 bones, 10 authored clips).
 *
 * Root-Cause Fix (Twisted Limbs / Broken Pose):
 * Previously, `FoundryAlina` ran `AnimationMixer` AND then overwrote 13 bones every frame using
 * `CharacterAnimator` procedural rotations transformed by `bindWorldQuat^-1 * delta * bindWorldQuat`,
 * which conflicted with parent bone animations and caused twisted arms/legs/torso.
 *
 * Now, the authored Blender `AnimationMixer` drives all 30 bones directly with clean crossfades
 * across all 10 combat & locomotion clips:
 *   Idle, Run, BellStep, Light1, Light2, Light3, EmberPommelRend, CinderCyclone,
 *   SunburstExecution, Slash.
 * Procedural code only handles smooth root facing yaw, equipment socket alignment (`SwordGrip`),
 * cosmetic moisture/soot weathering, and footstep/landing events.
 */
export class FoundryAlina {
  readonly root = new THREE.Group();
  readonly sockets = new Map<string, THREE.Object3D>();
  ready = false;
  /** loading: hide sprite fallback; failed: sprite fallback may show. */
  loadState: 'loading' | 'ready' | 'failed' = 'loading';
  metadata: FoundryAssetMetadata | null = null;
  /** Bell-Step counter window open: hold Guard stance when idle (set by renderer). */
  counterReady = false;

  private disposed = false;
  private instance: FoundryAssetInstance | null = null;
  private materials = new FoundryMaterialAdapter();
  private sword?: THREE.Object3D;
  private grip = new THREE.Group();
  private mixer: THREE.AnimationMixer | null = null;
  private actions = new Map<string, THREE.AnimationAction>();
  private activeClip = '';
  private currentFacingYaw = Math.PI * 0.5;
  private wasGrounded = true;
  private runPhase = 0;
  private lastStrideSign = 0;
  private stats = { triangleCount: 0, meshCount: 0, lastAnimUpdateMs: 0 };

  constructor(private hybrid: AlinaHybridRig, private shadows: boolean) {
    this.root.name = 'Foundry Alina';
    this.root.visible = false;
    this.root.scale.setScalar(1.03);

    const opts = { castShadow: shadows, receiveShadow: true, skinned: true };
    // Area transition after a previous load: bind synchronously in the
    // constructor so the first frame already has the real model and the
    // legacy sprite never flashes.
    const cached = foundryAssetRegistry.instantiateCached('alina_hero', opts);
    if (cached) {
      this.acceptInstance(cached);
    } else if (foundryAssetRegistry.getLoadState('alina_hero') === 'failed') {
      this.loadState = 'failed';
    } else {
      foundryAssetRegistry
        .instantiate('alina_hero', opts)
        .then((inst) => {
          if (this.disposed) {
            inst.release();
            return;
          }
          this.acceptInstance(inst);
        })
        .catch((error) => {
          this.loadState = 'failed';
          console.error('Foundry rig unavailable. Using fallback.', error);
        });
    }
  }

  private acceptInstance(inst: FoundryAssetInstance) {
    try {
      this.instance = inst;
      this.metadata = inst.metadata;
      this.bind(inst.scene, inst.clips);
    } catch (error) {
      this.ready = false;
      this.loadState = 'failed';
      this.instance = null;
      inst.release();
      console.error('Foundry rig unavailable. Using fallback.', error);
    }
  }

  private bind(scene: THREE.Object3D, clips: THREE.AnimationClip[]) {
    scene.updateMatrixWorld(true);
    let swordGripBone: THREE.Bone | null = null;
    let boneCount = 0;

    scene.traverse((o) => {
      if (o instanceof THREE.Bone) {
        boneCount++;
        if (o.name === 'SwordGrip') {
          swordGripBone = o;
        }
      }
      if (o.name === 'SwordGrip' || o.name.startsWith('Socket_')) {
        this.sockets.set(o.name, o);
      }
      if (o instanceof THREE.SkinnedMesh) {
        o.castShadow = this.shadows;
        o.receiveShadow = true;
        o.frustumCulled = false;
        this.stats.meshCount++;
        this.stats.triangleCount += Math.round(
          (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3
        );
      }
    });

    // Authored materials (atlas/normal/double-sided cloth) are respected;
    // material-less COLOR_0 models keep the exact legacy faceted look.
    this.materials.adapt(scene);

    if (!this.stats.meshCount || boneCount < 20) {
      throw new Error(`Incomplete Alina skeleton (bones=${boneCount})`);
    }

    if (swordGripBone) {
      const gripBone = swordGripBone as THREE.Bone;
      const worldQ = gripBone.getWorldQuaternion(new THREE.Quaternion());
      this.grip.quaternion.copy(worldQ).invert();
      this.grip.scale.setScalar(0.84);
      gripBone.add(this.grip);
    }

    this.mixer = new THREE.AnimationMixer(scene);
    const loopOnceSet = new Set([
      'BellStep',
      'Light1',
      'Light2',
      'Light3',
      'EmberPommelRend',
      'CinderCyclone',
      'SunburstExecution',
      'Slash',
      'BellCast',
      'BellRing',
      'RingBell',
    ]);

    for (const clip of clips) {
      const act = this.mixer.clipAction(clip);
      if (loopOnceSet.has(clip.name)) {
        act.setLoop(THREE.LoopOnce, 1);
        act.clampWhenFinished = true;
      }
      this.actions.set(clip.name, act);
    }

    this.switchClip('Idle', 0.01);
    this.root.add(scene);
    this.syncWeapon();
    this.ready = true;
    this.loadState = 'ready';
  }

  private resolveDesiredClip(p: PlayerEntity): { clip: string; oneShot: boolean } {
    const pick = (preferred: string, fallback = 'Slash') =>
      this.actions.has(preferred) ? preferred : this.actions.has(fallback) ? fallback : 'Idle';

    switch (p.action) {
      case 'run':
        return { clip: pick('Run', 'Idle'), oneShot: false };
      case 'dash':
        return { clip: pick('BellStep', 'Run'), oneShot: true };
      case 'attack1':
        return { clip: pick('Light1'), oneShot: true };
      case 'attack2':
        return { clip: pick('Light2'), oneShot: true };
      case 'attack3':
        return { clip: pick('Light3'), oneShot: true };
      case 'heavy1':
        return { clip: pick('EmberPommelRend'), oneShot: true };
      case 'heavy2':
      case 'aoeCast':
        return { clip: pick('CinderCyclone'), oneShot: true };
      case 'heavyFinisher':
      case 'ultCast':
        return { clip: pick('SunburstExecution'), oneShot: true };
      case 'bellCast':
        // Dedicated BellCast clip when AlinaCombatV2 ships one (aliases
        // BellRing/RingBell); Slash fallback keeps today's animation.
        return {
          clip: this.actions.has('BellCast')
            ? 'BellCast'
            : this.actions.has('BellRing')
              ? 'BellRing'
              : this.actions.has('RingBell')
                ? 'RingBell'
                : pick('Slash'),
          oneShot: true,
        };
      case 'dashAttack':
      case 'counterStrike':
      case 'launcher':
      case 'airAttack':
      case 'plunge':
      case 'skill':
        return { clip: pick('Slash'), oneShot: true };
      default:
        // Counter-ready stance holds Guard when the clip exists
        // (AlinaCombatV2 has none yet — Idle until Foundry ships it).
        if (this.counterReady && p.grounded && p.action === 'idle' && this.actions.has('Guard')) {
          return { clip: 'Guard', oneShot: false };
        }
        return { clip: 'Idle', oneShot: false };
    }
  }

  private switchClip(nextName: string, fadeSec: number) {
    if (this.activeClip === nextName) return;
    const next = this.actions.get(nextName);
    if (!next) return;
    const prev = this.actions.get(this.activeClip);
    next.reset().setEffectiveWeight(1).setEffectiveTimeScale(1).play();
    if (prev && prev !== next) {
      prev.crossFadeTo(next, fadeSec, false);
    }
    this.activeClip = nextName;
  }

  private syncWeapon() {
    const source = this.hybrid.sockets.mainHand?.children[0];
    if (source === this.sword) return;
    this.sword = source;
    this.grip.clear();
    if (source) this.grip.add(source.clone());
  }

  applyEquipment(eq: CharacterEquipmentVisual) {
    this.hybrid.applyEquipment(eq);
    this.syncWeapon();
  }

  updateSurfaceState(s: Partial<CharacterSurfaceState>, _dt: number) {
    // Moisture/soot weathering relative to each material's authored base;
    // legacy material reproduces the pre-adapter tone/roughness exactly.
    this.materials.applySurfaceState(s);
  }

  update(
    p: PlayerEntity,
    _t: number,
    pathYaw: number,
    dt: number,
    overrideYawRad?: number | null
  ): AnimationStepEvents {
    const start = performance.now();
    const safeDt = dt <= 0 ? 0 : Math.min(0.05, dt);

    // Smooth facing yaw along curvilinear stage path (or turntable override in F8 Studio)
    const targetFacingYaw = p.facing > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    this.currentFacingYaw = THREE.MathUtils.damp(this.currentFacingYaw, targetFacingYaw, 18, safeDt);
    this.root.rotation.y =
      overrideYawRad !== undefined && overrideYawRad !== null
        ? pathYaw + overrideYawRad
        : pathYaw + this.currentFacingYaw;

    // Hurt hit-flash (emissive white, FoundryEnemy mechanism) on authored
    // and legacy materials alike; decays with the hurt action timer.
    this.materials.setHitFlash(
      p.action === 'hurt' && p.actionDuration > 0.02
        ? THREE.MathUtils.clamp(p.actionTimer / p.actionDuration, 0, 1)
        : 0
    );

    // Drive authored Blender clips directly — zero bone fighting!
    let slashActive = false;
    if (this.ready && this.mixer) {
      const { clip, oneShot } = this.resolveDesiredClip(p);
      this.switchClip(clip, oneShot ? 0.06 : 0.14);

      const act = this.actions.get(this.activeClip);
      if (act && oneShot && p.actionDuration > 0.02) {
        const phase = THREE.MathUtils.clamp(1 - p.actionTimer / p.actionDuration, 0, 1);
        act.paused = true;
        act.time = Math.min(0.999, phase) * act.getClip().duration;
        slashActive = phase > 0.22 && phase < 0.62 && clip !== 'BellStep';
      } else if (act && this.activeClip === 'Run') {
        act.paused = false;
        const speedRatio = Math.max(0.55, Math.min(1.5, Math.hypot(p.vx, p.vz || 0) / 220));
        act.setEffectiveTimeScale(speedRatio);
      } else if (act) {
        act.paused = false;
        act.setEffectiveTimeScale(1);
      }

      this.mixer.update(safeDt);
    }

    // Emit grounded footstep & landing events for foley audio and debris kicking
    const landed = p.grounded && !this.wasGrounded;
    this.wasGrounded = p.grounded;
    let footstep = false;
    if (p.grounded && p.action === 'run' && Math.hypot(p.vx, p.vz || 0) > 40) {
      this.runPhase += safeDt * 11.5;
      const sign = Math.sin(this.runPhase) >= 0 ? 1 : -1;
      if (this.lastStrideSign !== 0 && sign !== this.lastStrideSign) {
        footstep = true;
      }
      this.lastStrideSign = sign;
    } else {
      this.lastStrideSign = 0;
    }

    this.stats.lastAnimUpdateMs = Math.round((performance.now() - start) * 1000) / 1000;
    return {
      footstep,
      landed,
      landStrength: landed ? 0.65 : 0,
      slashActive,
      leftSoleLocalY: 0,
      rightSoleLocalY: 0,
      pelvisLocalY: 0.66,
    };
  }

  getStats() {
    return this.stats;
  }

  getVisualScale() {
    return this.root.scale.x;
  }

  dispose() {
    this.disposed = true;
    this.grip.clear(); // Weapon geometry belongs to the hybrid rig.
    this.mixer?.stopAllAction();
    this.mixer = null;
    this.actions.clear();
    this.instance?.release();
    this.instance = null;
    this.materials.dispose();
    this.sockets.clear();
    this.root.removeFromParent();
  }
}
