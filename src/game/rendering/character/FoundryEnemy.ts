import * as THREE from 'three';
import type { EnemyEntity } from '../../types';
import {
  foundryAssetRegistry,
  type FoundryAssetInstance,
} from '../foundry/FoundryAssetRegistry';

/**
 * Project Foundry — Vertical Slice Fully Developed Rigged 3D Enemy (`scavenger_brigand.glb`).
 *
 * Drives the 19-bone Blender-authored Scavenger Brigand (and scaled Boss variant Cutthroat Vey)
 * using shared cached GPU geometry/textures from `FoundryAssetRegistry`, independent per-instance
 * `AnimationMixer` blending across 5 clips (`Idle`, `Walk`, `Windup`, `Attack`, `Hurt`),
 * combat telegraph lighting, and exact `y = 0.000m` ground contact.
 */
export class FoundryEnemy {
  public readonly root = new THREE.Group();
  public ready = false;
  /** loading: hide sprite fallback; failed: sprite fallback may show. */
  public loadState: 'loading' | 'ready' | 'failed' = 'loading';

  private disposed = false;
  private instance: FoundryAssetInstance | null = null;
  private mat: THREE.MeshStandardMaterial | null = null;
  private mixer: THREE.AnimationMixer | null = null;
  private actions = new Map<string, THREE.AnimationAction>();
  private activeClip = '';
  private currentYaw = -Math.PI * 0.5;
  private readonly baseTint = new THREE.Color(1, 1, 1);

  constructor(private readonly isBoss: boolean, private readonly isElite: boolean, shadows: boolean) {
    this.root.name = isBoss ? 'FoundryBossBrigand' : 'FoundryBrigand';
    const scale = isBoss ? 1.38 : isElite ? 1.15 : 1.02;
    this.root.scale.setScalar(scale);

    if (isBoss) {
      // Commanding crimson-gold boss coloration for Cutthroat Vey
      this.baseTint.setRGB(1.16, 0.94, 0.88);
    } else if (isElite) {
      this.baseTint.setRGB(1.1, 1.04, 0.9);
    }

    const opts = { castShadow: shadows, receiveShadow: true, skinned: true };
    const cached = foundryAssetRegistry.instantiateCached('scavenger_brigand', opts);
    if (cached) {
      this.acceptInstance(cached, shadows);
    } else if (foundryAssetRegistry.getLoadState('scavenger_brigand') === 'failed') {
      this.loadState = 'failed';
    } else {
      foundryAssetRegistry
        .instantiate('scavenger_brigand', opts)
        .then((inst) => {
          if (this.disposed) {
            inst.release();
            return;
          }
          this.acceptInstance(inst, shadows);
        })
        .catch(() => {
          // Only now may the sprite fallback show; while loading it stays
          // hidden so the old model never flashes on area entry.
          this.loadState = 'failed';
        });
    }
  }

  private acceptInstance(inst: FoundryAssetInstance, shadows: boolean) {
    try {
      this.instance = inst;
      inst.scene.traverse((o) => {
        if (o instanceof THREE.SkinnedMesh) {
          const srcMat = Array.isArray(o.material) ? o.material[0] : o.material;
          if (srcMat instanceof THREE.MeshStandardMaterial) {
            this.mat = srcMat.clone();
            this.mat.vertexColors = true;
          } else {
            this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84 });
          }
          this.mat.color.copy(this.baseTint);
          o.material = this.mat;
          o.castShadow = shadows;
          o.receiveShadow = true;
          o.frustumCulled = false;
        }
      });

      this.mixer = new THREE.AnimationMixer(inst.scene);
      for (const clipName of ['Idle', 'Walk', 'Windup', 'Attack', 'Hurt']) {
        const clip = THREE.AnimationClip.findByName(inst.clips, clipName);
        if (!clip) continue;
        const act = this.mixer.clipAction(clip);
        if (clipName === 'Windup' || clipName === 'Attack' || clipName === 'Hurt') {
          act.setLoop(THREE.LoopOnce, 1);
          act.clampWhenFinished = true;
        }
        this.actions.set(clipName, act);
      }
      this.switchClip('Idle', 0.01);
      this.root.add(inst.scene);
      this.ready = true;
      this.loadState = 'ready';
    } catch {
      this.ready = false;
      this.loadState = 'failed';
      this.instance = null;
      inst.release();
    }
  }

  private switchClip(nextName: string, fadeSec = 0.1) {
    if (this.activeClip === nextName) return;
    const next = this.actions.get(nextName);
    if (!next) return;
    const prev = this.actions.get(this.activeClip);
    next.reset().setEffectiveWeight(1).play();
    if (prev && prev !== next) {
      prev.crossFadeTo(next, fadeSec, false);
    }
    this.activeClip = nextName;
  }

  public update(e: EnemyEntity, pathYaw: number, dt: number, worldTime: number) {
    if (!this.ready || !this.mixer) return;
    const safeDt = dt <= 0 ? 0 : Math.min(0.05, dt);

    // Smooth facing yaw along curvilinear stage path
    const targetYaw = e.facing > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    this.currentYaw = THREE.MathUtils.damp(this.currentYaw, targetYaw, 14, safeDt);
    this.root.rotation.y = pathYaw + this.currentYaw;

    // Resolve authoritative EnemyEntity combat state -> authored Blender clip
    const isMoving = Math.abs(e.vx) > 16 || Math.abs(e.vz || 0) > 12;
    const isStaggered = (e.brokenTimer ?? 0) > 0 || (e.stunTimer ?? 0) > 0;
    let desired = 'Idle';
    if (e.state === 'hurt' || isStaggered) {
      desired = 'Hurt';
    } else if (e.state === 'windup') {
      desired = 'Windup';
    } else if (e.state === 'attack') {
      desired = 'Attack';
    } else if (isMoving || e.state === 'chase' || e.state === 'patrol') {
      desired = 'Walk';
    }
    this.switchClip(desired, desired === 'Attack' || desired === 'Hurt' ? 0.05 : 0.12);

    const walkAct = this.actions.get('Walk');
    if (walkAct && desired === 'Walk') {
      const spd = Math.hypot(e.vx, e.vz || 0);
      walkAct.timeScale = Math.max(0.7, Math.min(1.65, spd / 115));
    }
    this.mixer.update(safeDt);

    // Crisp combat telegraph & hit-flash shading (never excessive bloom!)
    if (this.mat) {
      if (e.hitFlash > 0) {
        this.mat.emissive.setHex(0xffffff);
        this.mat.emissiveIntensity = 0.52;
      } else if (e.state === 'windup') {
        const pulse = 0.35 + Math.sin(worldTime * 24) * 0.2;
        this.mat.emissive.setHex(e.telegraphKind === 'gold' ? 0xfbbf24 : 0xef4444);
        this.mat.emissiveIntensity = pulse;
      } else if (isStaggered) {
        this.mat.emissive.setHex(0xfbbf24);
        this.mat.emissiveIntensity = 0.34;
      } else if (this.isBoss) {
        this.mat.emissive.setHex(0x6b1414);
        this.mat.emissiveIntensity = 0.08;
      } else {
        this.mat.emissive.setHex(0x000000);
        this.mat.emissiveIntensity = 0;
      }
    }
  }

  public dispose() {
    this.disposed = true;
    this.mixer?.stopAllAction();
    this.mixer = null;
    this.actions.clear();
    this.instance?.release();
    this.instance = null;
    if (this.mat) {
      this.mat.dispose();
      this.mat = null;
    }
    this.root.removeFromParent();
  }
}
