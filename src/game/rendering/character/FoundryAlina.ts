import * as THREE from 'three';
import { CharacterAnimator, type ArticulatedJoints } from './CharacterAnimator';
import {
  CHARACTER_MOVEMENT_PROFILES,
  type CharacterEquipmentVisual,
  type CharacterSurfaceState,
} from './ModularCharacter';
import type { AlinaHybridRig } from './AlinaHybridCharacter';
import {
  foundryAssetRegistry,
  type FoundryAssetInstance,
  type FoundryAssetMetadata,
} from '../foundry/FoundryAssetRegistry';
import type { PlayerEntity } from '../../types';

/**
 * Project Foundry — Phase 5 Character Benchmark: Alina (Mode E).
 *
 * Preserves the user's 30-bone FoundryAlina rig, dual-layer AnimationMixer +
 * spring-damped braid/cape secondary motion, while upgrading loading & ownership
 * through the shared cached `FoundryAssetRegistry`:
 * - Loads validated `/assets/foundry/characters/alina_hero.glb` (with automatic fallback
 *   to `/src/assets/chars/Alina-ulre7q7m/AlinaRig.glb`!)
 * - Preserves UV-textured PBR fabric detail + vertex color shading from Blender
 * - Exposes named equipment sockets (`SwordGrip`, `Socket_OffHand`, `Socket_BackMount`,
 *   `Socket_Cloak`, `Socket_Headgear`, `Socket_LeftPauldron`, `Socket_RightPauldron`)
 * - Clean reference-counted disposal on stage transitions
 */
export class FoundryAlina {
  readonly root = new THREE.Group();
  readonly sockets = new Map<string, THREE.Object3D>();
  ready = false;
  metadata: FoundryAssetMetadata | null = null;

  private disposed = false;
  private instance: FoundryAssetInstance | null = null;
  private joints!: ArticulatedJoints;
  private animator = new CharacterAnimator(CHARACTER_MOVEMENT_PROFILES.alina, {
    hipOffsetY: 0,
    thighLength: 0.265,
    shinToSoleLength: 0.395,
  });
  private clothMat: THREE.MeshStandardMaterial | null = null;
  private ownsClothMat = false;
  private sword?: THREE.Object3D;
  private grip = new THREE.Group();
  private stats = { triangleCount: 0, meshCount: 0, lastAnimUpdateMs: 0 };

  constructor(private hybrid: AlinaHybridRig, private shadows: boolean) {
    this.root.name = 'Foundry Alina';
    this.root.visible = false;
    this.root.scale.setScalar(1.03);

    foundryAssetRegistry
      .instantiate('alina_hero', {
        castShadow: shadows,
        receiveShadow: true,
        skinned: true,
      })
      .then((inst) => {
        if (this.disposed) {
          inst.release();
          return;
        }
        this.instance = inst;
        this.metadata = inst.metadata;
        this.bind(inst.scene, inst.clips);
      })
      .catch((error) => console.error('Foundry rig unavailable. Using fallback.', error));
  }

  private bones = new Map<string, THREE.Bone>();
  private rest = new Map<string, THREE.Quaternion>();
  private axes = new Map<string, THREE.Quaternion>();
  private mixer!: THREE.AnimationMixer;
  private idle!: THREE.AnimationAction;
  private run!: THREE.AnimationAction;
  private slash!: THREE.AnimationAction;
  private speed = 0;
  private swing = 0;
  private lag = new Float32Array(7);
  private velocity = new Float32Array(7);
  private rotation = new THREE.Quaternion();
  private offset = new THREE.Quaternion();
  private angles = new THREE.Euler();

  private bind(scene: THREE.Object3D, clips: THREE.AnimationClip[]) {
    scene.updateMatrixWorld(true);
    scene.traverse((o) => {
      if (o instanceof THREE.Bone) {
        this.bones.set(o.name, o);
        this.rest.set(o.name, o.quaternion.clone());
        this.axes.set(o.name, o.getWorldQuaternion(new THREE.Quaternion()));
      }
      if (o.name === 'SwordGrip' || o.name.startsWith('Socket_')) {
        this.sockets.set(o.name, o);
      }
      if (o instanceof THREE.SkinnedMesh) {
        // Clone the exported PBR material per instance so moisture/soot weathering is isolated
        // while keeping the Blender-baked UV fabric grain texture + vertex colors intact!
        const srcMat = Array.isArray(o.material) ? o.material[0] : o.material;
        if (srcMat instanceof THREE.MeshStandardMaterial) {
          this.clothMat = srcMat.clone();
          this.clothMat.vertexColors = true;
          this.clothMat.roughness = 0.84;
          this.ownsClothMat = true;
        } else {
          this.clothMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
          this.ownsClothMat = true;
        }
        o.material = this.clothMat;
        o.castShadow = this.shadows;
        o.receiveShadow = true;
        o.frustumCulled = false;
        this.stats.meshCount++;
        this.stats.triangleCount +=
          (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
      }
    });

    if (!this.stats.meshCount || this.bones.size < 20) {
      throw new Error(`Incomplete Alina skeleton (bones=${this.bones.size})`);
    }

    const socket = this.bones.get('SwordGrip')!;
    this.grip.quaternion.copy(this.axes.get('SwordGrip')!).invert();
    socket.add(this.grip);

    this.mixer = new THREE.AnimationMixer(scene);
    const action = (name: string) =>
      this.mixer.clipAction(THREE.AnimationClip.findByName(clips, name)!).play();
    this.idle = action('Idle');
    this.run = action('Run');
    this.slash = action('Slash');
    this.slash.paused = true;
    this.slash.setLoop(THREE.LoopOnce, 1);
    this.slash.clampWhenFinished = true;

    // Existing combat poses drive a control skeleton in game coordinates.
    const control = () => new THREE.Group();
    this.joints = {
      pelvis: control(),
      spine: control(),
      head: control(),
      cloak: control(),
      braidLeft: control(),
      braidRight: control(),
      hairBack: control(),
      leftShoulder: control(),
      leftElbow: control(),
      leftWrist: control(),
      rightShoulder: control(),
      rightElbow: control(),
      rightWrist: control(),
      leftHip: control(),
      leftKnee: control(),
      rightHip: control(),
      rightKnee: control(),
    };
    this.joints.spine.position.y = 0.1;
    this.root.add(scene);
    this.syncWeapon();
    this.ready = true;
  }

  // Convert game-space rotation deltas into each Blender bone's rest frame.
  private pose(name: string, delta: THREE.Quaternion, authored = 0) {
    const axis = this.axes.get(name);
    const restQ = this.rest.get(name);
    const bone = this.bones.get(name);
    if (!axis || !restQ || !bone) return;
    const target = this.rotation
      .copy(axis)
      .invert()
      .multiply(delta)
      .multiply(axis)
      .premultiply(restQ);
    bone.quaternion.slerp(target, 1 - authored);
  }

  private bend(name: string, x: number, y: number, z: number, mix = 0) {
    this.pose(name, this.offset.setFromEuler(this.angles.set(x, y, z)), mix);
  }

  private spring(i: number, target: number, dt: number) {
    const omega = 18 - (i % 4) * 2;
    for (let left = Math.min(dt, 0.06); left > 0; left -= 0.008) {
      const h = Math.min(left, 0.008);
      this.velocity[i] += h * (omega * omega * (target - this.lag[i]) - 1.52 * omega * this.velocity[i]);
      this.lag[i] += h * this.velocity[i];
    }
    return this.lag[i];
  }

  private animate(p: PlayerEntity, t: number, dt: number) {
    const j = this.joints;
    const phase =
      p.actionDuration > 0 ? THREE.MathUtils.clamp(1 - p.actionTimer / p.actionDuration, 0, 1) : 0;
    const cut = ['attack1', 'heavy1', 'dashAttack', 'counterStrike', 'airAttack'].includes(p.action);
    this.speed = THREE.MathUtils.damp(
      this.speed,
      p.grounded ? Math.min(1, Math.abs(p.vx) / 220) : 0,
      10,
      dt
    );
    this.swing = THREE.MathUtils.damp(this.swing, cut ? Math.sin(Math.PI * phase) : 0, 26, dt);
    this.idle.weight = (1 - this.speed) * (1 - this.swing);
    this.run.weight = this.speed * (1 - this.swing);
    this.run.timeScale = 0.65 + 0.65 * this.speed;
    this.slash.weight = this.swing;
    this.slash.time = Math.min(0.999, phase) * this.slash.getClip().duration;
    this.mixer.update(dt);

    const pelvisBone = this.bones.get('Pelvis');
    const spineBone = this.bones.get('Spine');
    if (pelvisBone) pelvisBone.position.y = j.pelvis.position.y;
    if (spineBone) spineBone.position.y = j.spine.position.y;

    this.pose('Pelvis', j.pelvis.quaternion);
    this.pose('Spine', j.spine.quaternion, 0.12);
    this.pose('Head', j.head.quaternion);
    this.pose('ThighL', j.leftHip.quaternion);
    this.pose('ThighR', j.rightHip.quaternion);
    this.pose('ShinL', j.leftKnee.quaternion);
    this.pose('ShinR', j.rightKnee.quaternion);
    this.pose('ArmL', j.leftShoulder.quaternion, 0.15 * this.speed);
    this.pose('ForearmL', j.leftElbow.quaternion);
    this.pose('HandL', j.leftWrist!.quaternion);
    this.pose('ArmR', j.rightShoulder.quaternion, 0.22 * this.swing + 0.08 * this.speed);
    this.pose('ForearmR', j.rightElbow.quaternion, 0.19 * this.swing);
    this.pose('HandR', j.rightWrist!.quaternion, 0.32 * this.swing);

    const turn = j.cloak.rotation.z;
    const wind = this.speed * 0.26 + Math.min(0.17, Math.abs(p.vy) * 0.00032);
    let follow = turn * 0.42 - j.spine.rotation.y * 0.14;
    for (let i = 0; i < 4; i++) {
      follow = this.spring(i, follow, dt);
      this.bend(
        'Braid' + i,
        -0.025 - 0.045 * this.speed + 0.033 * Math.sin(t * 6 - i * 0.8),
        follow * 0.4,
        follow + 0.035 * Math.sin(t * 4.3 - i * 0.71),
        0.24
      );
    }

    let pitch = j.cloak.rotation.x * 0.48 + wind;
    for (let i = 0; i < 3; i++) {
      pitch = this.spring(4 + i, pitch * (i === 0 ? 1 : 0.55), dt);
      for (const side of ['L', 'C', 'R']) {
        const edge = side === 'L' ? -1 : side === 'R' ? 1 : 0;
        const ripple = (0.026 + wind * 0.18) * Math.sin(t * 5.2 - i * 0.87 + edge * 0.7);
        this.bend('Cape' + side + i, pitch + ripple, turn * 0.18, turn * 0.42 + edge * wind * 0.09, 0.22);
      }
    }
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
    if (!this.clothMat) return;
    this.clothMat.color.setScalar(1 - 0.22 * (s.moisture ?? 0) - 0.28 * (s.soot ?? 0));
    this.clothMat.roughness = 0.84 - 0.38 * (s.moisture ?? 0);
  }

  update(p: PlayerEntity, t: number, yaw: number, dt: number, override?: number | null) {
    const start = performance.now();
    const events = this.animator.update(this.root, this.joints, p, t, dt, yaw, override);
    this.animate(p, t, dt);
    this.stats.lastAnimUpdateMs = Math.round((performance.now() - start) * 1000) / 1000;
    return events;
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
    this.instance?.release();
    this.instance = null;
    if (this.ownsClothMat && this.clothMat) {
      this.clothMat.dispose();
      this.clothMat = null;
    }
    this.sockets.clear();
    this.root.removeFromParent();
  }
}
