import * as THREE from 'three';
import { createGltfLoader } from './meshoptLoader';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { HeroId, EnemyKind } from '../types';
import { assetUrl } from '../assetUrl';

/**
 * Project Foundry — Art Pass IV: Optional Hero & Creature GLB Registry.
 *
 * Strictly presentation-only — authoritative combat, hitboxes, stats, and AI stay in
 * `GameEngine` / `CombatSimulation`. Lazy-loads & caches templates on demand with full
 * geometry/material/texture disposal and stale-async `generation` guard.
 */

export interface FoundryActorSpec {
  id: string;
  role: 'hero' | 'enemy';
  heroId?: HeroId;
  armed?: boolean;
  enemyKind?: EnemyKind;
  stageId?: string;
  bossName?: string;
  url: string;
  note: string;
}

export const FOUNDRY_HERO_SPECS: readonly FoundryActorSpec[] = [
  { id: 'alina_runner', role: 'hero', heroId: 'alina', armed: false, url: assetUrl('/assets/foundry/characters/alina_runner.glb'), note: 'Unarmed camp/exploration variant' },
  { id: 'alina_runner_armed', role: 'hero', heroId: 'alina', armed: true, url: assetUrl('/assets/foundry/characters/alina_runner_armed.glb'), note: 'Armed combat variant' },
  { id: 'garren_knight', role: 'hero', heroId: 'garren', armed: false, url: assetUrl('/assets/foundry/characters/garren_knight.glb'), note: 'Unarmed camp/exploration variant' },
  { id: 'garren_knight_armed', role: 'hero', heroId: 'garren', armed: true, url: assetUrl('/assets/foundry/characters/garren_knight_armed.glb'), note: 'Armed combat variant' },
  { id: 'sareth_ranger', role: 'hero', heroId: 'sareth', armed: false, url: assetUrl('/assets/foundry/characters/sareth_ranger.glb'), note: 'Unarmed camp/exploration variant' },
  { id: 'sareth_ranger_armed', role: 'hero', heroId: 'sareth', armed: true, url: assetUrl('/assets/foundry/characters/sareth_ranger_armed.glb'), note: 'Armed combat variant' },
  { id: 'vespera_firebinder', role: 'hero', heroId: 'vespera', armed: false, url: assetUrl('/assets/foundry/characters/vespera_firebinder.glb'), note: 'Unarmed camp/exploration variant' },
  { id: 'vespera_firebinder_armed', role: 'hero', heroId: 'vespera', armed: true, url: assetUrl('/assets/foundry/characters/vespera_firebinder_armed.glb'), note: 'Armed combat variant (Art Pass IV)' },
  // Art Pass V-A (8-clip animated heroes with signature skills)
  { id: 'alina_runner_va', role: 'hero', heroId: 'alina', armed: true, url: assetUrl('/assets/foundry/characters/alina_runner_va.glb'), note: 'V-A animated (8 clips incl. CinderLunge, Combo, Guard)' },
  { id: 'garren_knight_va', role: 'hero', heroId: 'garren', armed: true, url: assetUrl('/assets/foundry/characters/garren_knight_va.glb'), note: 'V-A animated (8 clips incl. ShieldBreakerSlam, Combo, Guard)' },
  { id: 'sareth_ranger_va', role: 'hero', heroId: 'sareth', armed: true, url: assetUrl('/assets/foundry/characters/sareth_ranger_va.glb'), note: 'V-A animated (8 clips incl. VolleyOfRedgap, Combo, Guard)' },
  { id: 'vespera_firebinder_va', role: 'hero', heroId: 'vespera', armed: true, url: assetUrl('/assets/foundry/characters/vespera_firebinder_va.glb'), note: 'V-A animated (8 clips incl. EmberBarrage, Combo, Guard)' },
  // Art Pass V-A2 (refined 8-clip animated heroes)
  { id: 'alina_runner_va2', role: 'hero', heroId: 'alina', armed: true, url: assetUrl('/assets/foundry/characters/alina_runner_va2.glb'), note: 'V-A2 refined animated (8 clips)' },
  { id: 'garren_knight_va2', role: 'hero', heroId: 'garren', armed: true, url: assetUrl('/assets/foundry/characters/garren_knight_va2.glb'), note: 'V-A2 refined animated (8 clips)' },
  { id: 'sareth_ranger_va2', role: 'hero', heroId: 'sareth', armed: true, url: assetUrl('/assets/foundry/characters/sareth_ranger_va2.glb'), note: 'V-A2 refined animated (8 clips)' },
  { id: 'vespera_firebinder_va2', role: 'hero', heroId: 'vespera', armed: true, url: assetUrl('/assets/foundry/characters/vespera_firebinder_va2.glb'), note: 'V-A2 refined animated (8 clips)' },
];

export const FOUNDRY_ENEMY_SPECS: readonly FoundryActorSpec[] = [
  { id: 'scavenger_brigand', role: 'enemy', enemyKind: 'brigand', url: assetUrl('/assets/foundry/creatures/scavenger_brigand.glb'), note: 'Baseline brigand GLB' },
  { id: 'scavenger_brigand_ivb', role: 'enemy', enemyKind: 'brigand', url: assetUrl('/assets/foundry/creatures/scavenger_brigand_ivb.glb'), note: 'Updated IV-B brigand GLB' },
  { id: 'valen_crossbowman', role: 'enemy', enemyKind: 'crossbowman', url: assetUrl('/assets/foundry/creatures/valen_crossbowman.glb'), note: 'Valen ranged crossbowman' },
  { id: 'iron_choir_shieldbearer', role: 'enemy', enemyKind: 'shieldbearer', url: assetUrl('/assets/foundry/creatures/iron_choir_shieldbearer.glb'), note: 'Iron Choir heavy shieldbearer' },
  { id: 'iron_choir_bell_cultist', role: 'enemy', enemyKind: 'bellCultist', url: assetUrl('/assets/foundry/creatures/iron_choir_bell_cultist.glb'), note: 'Iron Choir bell cultist' },
  { id: 'rogue_collegium_pyromancer', role: 'enemy', enemyKind: 'collegiumAcolyte', url: assetUrl('/assets/foundry/creatures/rogue_collegium_pyromancer.glb'), note: 'Rogue Collegium pyromancer' },
  { id: 'fen_wisp', role: 'enemy', enemyKind: 'wisp', url: assetUrl('/assets/foundry/creatures/fen_wisp.glb'), note: 'Misty fen wisp' },
  // Depths IV-B
  { id: 'hollow_wraith', role: 'enemy', enemyKind: 'wraith', url: assetUrl('/assets/foundry/creatures/hollow_wraith.glb'), note: 'Hollow wraith (Depths IV-B)' },
  { id: 'fen_leech', role: 'enemy', enemyKind: 'fenLeech', url: assetUrl('/assets/foundry/creatures/fen_leech.glb'), note: 'Fen leech (Depths IV-B)' },
  { id: 'foundry_bronze_automaton', role: 'enemy', enemyKind: 'automaton', url: assetUrl('/assets/foundry/creatures/foundry_bronze_automaton.glb'), note: 'Foundry bronze automaton (Depths IV-B)' },
  // Ruins IV-B
  { id: 'cellar_ghoul', role: 'enemy', enemyKind: 'ghoul', url: assetUrl('/assets/foundry/creatures/cellar_ghoul.glb'), note: 'Cellar ghoul (Ruins IV-B)' },
  { id: 'abbey_husk', role: 'enemy', enemyKind: 'husk', url: assetUrl('/assets/foundry/creatures/abbey_husk.glb'), note: 'Abbey husk (Ruins IV-B)' },
  { id: 'valen_deserter', role: 'enemy', enemyKind: 'deserter', url: assetUrl('/assets/foundry/creatures/valen_deserter.glb'), note: 'Valen deserter (Ruins IV-B)' },
  // Bosses IV-C (stage-specific + named campaign boss eligibility)
  { id: 'cutthroat_vey', role: 'enemy', enemyKind: 'bossBrigand', stageId: 'mossbound-tollhouse', bossName: 'Cutthroat Vey', url: assetUrl('/assets/foundry/creatures/cutthroat_vey.glb'), note: 'Boss: Cutthroat Vey (Mossbound Tollhouse)' },
  { id: 'mire_hound_garm', role: 'enemy', enemyKind: 'bossHound', stageId: 'sunken-granary', bossName: 'Mire-Hound Garm', url: assetUrl('/assets/foundry/creatures/mire_hound_garm.glb'), note: 'Boss: Mire-Hound Garm (Sunken Granary)' },
  { id: 'sergeant_harsk', role: 'enemy', enemyKind: 'bossBrigand', stageId: 'ironback-watchtower', bossName: 'Sergeant Harsk', url: assetUrl('/assets/foundry/creatures/sergeant_harsk.glb'), note: 'Boss: Sergeant Harsk (Ironback Watchtower)' },
  // Rim IV-C (stage-specific bosses)
  { id: 'envoy_captain_dorel', role: 'enemy', enemyKind: 'bossBrigand', stageId: 'vaelor-highlands', bossName: 'Envoy-Captain Dorel', url: assetUrl('/assets/foundry/creatures/envoy_captain_dorel.glb'), note: 'Boss: Envoy-Captain Dorel (Vaelor Highlands)' },
  { id: 'fen_reaver_skald', role: 'enemy', enemyKind: 'bossWarden', stageId: 'salt-causeway', bossName: 'Fen-Reaver Skald', url: assetUrl('/assets/foundry/creatures/fen_reaver_skald.glb'), note: 'Boss: Fen-Reaver Skald (Salt Causeway)' },
  { id: 'foundry_colossus_orin', role: 'enemy', enemyKind: 'bossBrute', stageId: 'scar-outer-rim', bossName: 'Foundry-Colossus Orin', url: assetUrl('/assets/foundry/creatures/foundry_colossus_orin.glb'), note: 'Boss: Foundry-Colossus Orin (Scar Outer Rim)' },
  // Wardens IV-C (stage-specific bosses)
  { id: 'abbey_warden_vael', role: 'enemy', enemyKind: 'bossWarden', stageId: 'drowned-abbey', bossName: 'Abbey Warden Vael', url: assetUrl('/assets/foundry/creatures/abbey_warden_vael.glb'), note: 'Boss: Abbey Warden Vael (Drowned Abbey)' },
  { id: 'kiln_keeper_brakk', role: 'enemy', enemyKind: 'bossBrute', stageId: 'ashen-kiln', bossName: 'Kiln-Keeper Brakk', url: assetUrl('/assets/foundry/creatures/kiln_keeper_brakk.glb'), note: 'Boss: Kiln-Keeper Brakk (Ashen Kiln)' },
  { id: 'auditor_inquisitor_mael', role: 'enemy', enemyKind: 'bossInquisitor', stageId: 'oakhaven-cellars', bossName: 'Auditor-Inquisitor Mael', url: assetUrl('/assets/foundry/creatures/auditor_inquisitor_mael.glb'), note: 'Boss: Auditor-Inquisitor Mael (Oakhaven Cellars)' },
  // Finale IV-C (final 3 campaign bosses — 12/12 complete)
  { id: 'archive_sentinel_vex_echo', role: 'enemy', enemyKind: 'bossInquisitor', stageId: 'bellmarch-archives', bossName: 'Archive Sentinel Vex-Echo', url: assetUrl('/assets/foundry/creatures/archive_sentinel_vex_echo.glb'), note: 'Boss: Archive Sentinel Vex-Echo (Bellmarch Archives)' },
  { id: 'prelate_marshal_cael', role: 'enemy', enemyKind: 'bossInquisitor', stageId: 'iron-choir-bastion', bossName: 'Prelate-Marshal Cael', url: assetUrl('/assets/foundry/creatures/prelate_marshal_cael.glb'), note: 'Boss: Prelate-Marshal Cael (Iron Choir Bastion)' },
  { id: 'hollow_ridge_stalker', role: 'enemy', enemyKind: 'bossStalker', stageId: 'alderbrook-ridge', bossName: 'Hollow Ridge-Stalker', url: assetUrl('/assets/foundry/creatures/hollow_ridge_stalker.glb'), note: 'Boss: Hollow Ridge-Stalker (Alderbrook Ridge)' },
  // Art Pass V-B (animated creatures with signature combat clips)
  { id: 'scavenger_brigand_vb', role: 'enemy', enemyKind: 'brigand', url: assetUrl('/assets/foundry/creatures/scavenger_brigand_vb.glb'), note: 'V-B brigand (6 clips incl. HookAndReturn)' },
  { id: 'iron_choir_shieldbearer_vb', role: 'enemy', enemyKind: 'shieldbearer', url: assetUrl('/assets/foundry/creatures/iron_choir_shieldbearer_vb.glb'), note: 'V-B shieldbearer (6 clips incl. ShieldBash)' },
  { id: 'valen_crossbowman_vb', role: 'enemy', enemyKind: 'crossbowman', url: assetUrl('/assets/foundry/creatures/valen_crossbowman_vb.glb'), note: 'V-B crossbowman (6 clips incl. Reload)' },
];

export function resolveHeroFoundrySpec(heroId: HeroId, armed = true, preferLatest = true): FoundryActorSpec | null {
  const matches = FOUNDRY_HERO_SPECS.filter(
    (s) => s.heroId === heroId && Boolean(s.armed) === armed
  );
  if (matches.length > 0) {
    return preferLatest ? matches[matches.length - 1] : matches[0];
  }
  return FOUNDRY_HERO_SPECS.find((s) => s.heroId === heroId) ?? null;
}

export function resolveEnemyFoundrySpec(
  kind: EnemyKind,
  preferLatest = true,
  stageId?: string,
  bossName?: string,
  isBoss?: boolean
): FoundryActorSpec | null {
  if (isBoss !== false && stageId && bossName) {
    const namedBossMatch = FOUNDRY_ENEMY_SPECS.find(
      (s) =>
        s.enemyKind === kind &&
        s.stageId === stageId &&
        s.bossName === bossName
    );
    if (namedBossMatch) return namedBossMatch;
  }
  const matches = FOUNDRY_ENEMY_SPECS.filter(
    (s) => s.enemyKind === kind && !s.stageId && !s.bossName
  );
  if (matches.length === 0) return null;
  return preferLatest ? matches[matches.length - 1] : matches[0];
}

export interface LoadedFoundryActor {
  root: THREE.Group;
  animations: THREE.AnimationClip[];
  materials: THREE.MeshStandardMaterial[];
}

export function disposeFoundryActorInstance(root: THREE.Object3D): void {
  const seen = new Set<THREE.Material>();
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m && !seen.has(m)) {
          seen.add(m);
          m.dispose();
        }
      }
    }
  });
}

export type FoundryActorLoadState = 'idle' | 'loading' | 'ready' | 'failed';

type FoundryActorTemplate = Omit<LoadedFoundryActor, 'materials'>;

/**
 * Actor template cache is session-level, shared by every renderer.
 *
 * It used to be per-Hd2dSceneRenderer and disposed on every area change, so
 * camp -> stage -> secret room re-fetched and re-parsed the same hero/enemy
 * GLBs while the legacy sprite fallback was already visible. That was the
 * old-model pop-in. Templates now survive renderer disposal; only an
 * explicit dispose() (tests / true shutdown) clears them.
 */
export class FoundryActorLoader {
  private static readonly parsedCache = new Map<string, FoundryActorTemplate>();
  private static readonly inFlight = new Map<string, Promise<FoundryActorTemplate | null>>();
  private static readonly failures = new Set<string>();
  private static readonly gltfLoader = createGltfLoader();
  private static generation = 0;

  public getCacheSize(): number {
    return FoundryActorLoader.parsedCache.size;
  }

  public getInFlightCount(): number {
    return FoundryActorLoader.inFlight.size;
  }

  public getLoadState(spec: FoundryActorSpec): FoundryActorLoadState {
    if (FoundryActorLoader.parsedCache.has(spec.id)) return 'ready';
    if (FoundryActorLoader.inFlight.has(spec.id)) return 'loading';
    if (FoundryActorLoader.failures.has(spec.id)) return 'failed';
    return 'idle';
  }

  private instantiate(template: FoundryActorTemplate): LoadedFoundryActor {
    const cloned = cloneSkinned(template.root) as THREE.Group;
    const matMap = new Map<THREE.Material, THREE.Material>();
    const instanceMats: THREE.MeshStandardMaterial[] = [];
    cloned.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.material) {
        const cloneMat = (m: THREE.Material): THREE.Material => {
          const existing = matMap.get(m);
          if (existing) return existing;
          const c = m.clone();
          matMap.set(m, c);
          if (c instanceof THREE.MeshStandardMaterial) {
            c.userData.__baseEmissiveHex = c.emissive.getHex();
            c.userData.__baseEmissiveIntensity = c.emissiveIntensity;
            c.userData.__baseColorHex = c.color.getHex();
            instanceMats.push(c);
          }
          return c;
        };
        if (Array.isArray(obj.material)) {
          obj.material = obj.material.map(cloneMat);
        } else {
          obj.material = cloneMat(obj.material);
        }
      }
    });
    return { root: cloned, animations: template.animations, materials: instanceMats };
  }

  /**
   * Synchronous instance from an already-parsed template, or null. Lets a
   * new area bind the real model before its first frame instead of flashing
   * the sprite fallback while a promise resolves.
   */
  public instantiateCached(spec: FoundryActorSpec): LoadedFoundryActor | null {
    const cached = FoundryActorLoader.parsedCache.get(spec.id);
    return cached ? this.instantiate(cached) : null;
  }

  /** Starts (or joins) a template load without creating an instance. */
  public async preloadSpec(spec: FoundryActorSpec): Promise<boolean> {
    return (await this.loadTemplate(spec)) !== null;
  }

  public async loadSpec(spec: FoundryActorSpec): Promise<LoadedFoundryActor | null> {
    const cached = this.instantiateCached(spec);
    if (cached) return cached;
    const template = await this.loadTemplate(spec);
    return template ? this.instantiate(template) : null;
  }

  private async loadTemplate(spec: FoundryActorSpec): Promise<FoundryActorTemplate | null> {
    const cached = FoundryActorLoader.parsedCache.get(spec.id);
    if (cached) return cached;
    if (FoundryActorLoader.failures.has(spec.id)) return null;

    const existingPromise = FoundryActorLoader.inFlight.get(spec.id);
    if (existingPromise) return existingPromise;

    const gen = FoundryActorLoader.generation;
    const promise = (async (): Promise<FoundryActorTemplate | null> => {
      try {
        const res = await fetch(spec.url);
        if (!res.ok) {
          console.warn(`[FoundryActor] HTTP ${res.status} loading ${spec.url}`);
          if (gen === FoundryActorLoader.generation) FoundryActorLoader.failures.add(spec.id);
          return null;
        }
        if (gen !== FoundryActorLoader.generation) return null;
        const buf = await res.arrayBuffer();
        if (gen !== FoundryActorLoader.generation) return null;
        return await new Promise<FoundryActorTemplate | null>((resolve) => {
          FoundryActorLoader.gltfLoader.parse(
            buf,
            '',
            (gltf) => {
              if (gen !== FoundryActorLoader.generation) {
                resolve(null);
                return;
              }
              const g = gltf.scene;
              let meshes = 0;
              g.traverse((obj) => {
                if (obj instanceof THREE.Mesh && obj.geometry && obj.material) {
                  meshes++;
                  obj.castShadow = true;
                  obj.receiveShadow = true;
                  obj.frustumCulled = true;
                }
              });
              const box = new THREE.Box3().setFromObject(g);
              if (meshes === 0 || box.isEmpty() || !Number.isFinite(box.min.y)) {
                console.warn(`[FoundryActor] Invalid geometry bounds in ${spec.id} (meshes=${meshes})`);
                FoundryActorLoader.failures.add(spec.id);
                resolve(null);
                return;
              }
              const animations = gltf.animations ?? [];
              console.info(`[FoundryActor] loaded ${spec.id} (${meshes} meshes, ${animations.length} clips)`);
              const entry = { root: g, animations };
              FoundryActorLoader.parsedCache.set(spec.id, entry);
              FoundryActorLoader.failures.delete(spec.id);
              resolve(entry);
            },
            (err) => {
              console.warn(`[FoundryActor] parse failed for ${spec.id}:`, err);
              if (gen === FoundryActorLoader.generation) FoundryActorLoader.failures.add(spec.id);
              resolve(null);
            }
          );
        });
      } catch (err) {
        console.warn(`[FoundryActor] fetch error for ${spec.id}:`, err);
        if (gen === FoundryActorLoader.generation) FoundryActorLoader.failures.add(spec.id);
        return null;
      } finally {
        if (gen === FoundryActorLoader.generation) {
          FoundryActorLoader.inFlight.delete(spec.id);
        }
      }
    })();

    FoundryActorLoader.inFlight.set(spec.id, promise);
    return promise;
  }

  /**
   * Clears the shared session cache. Area renderers must NOT call this on
   * disposal — that reintroduces the pop-in this cache exists to prevent.
   */
  public dispose() {
    FoundryActorLoader.generation += 1;
    FoundryActorLoader.inFlight.clear();
    FoundryActorLoader.failures.clear();
    const disposedGeo = new Set<THREE.BufferGeometry>();
    const disposedMat = new Set<THREE.Material>();
    const disposedTex = new Set<THREE.Texture>();
    const texSlots = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap'] as const;
    for (const cached of FoundryActorLoader.parsedCache.values()) {
      cached.root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          if (obj.geometry && !disposedGeo.has(obj.geometry)) {
            disposedGeo.add(obj.geometry);
            obj.geometry.dispose();
          }
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (m && !disposedMat.has(m)) {
              disposedMat.add(m);
              const std = m as unknown as Record<string, unknown>;
              for (const slot of texSlots) {
                const tex = std[slot];
                if (tex instanceof THREE.Texture && !disposedTex.has(tex)) {
                  disposedTex.add(tex);
                  tex.dispose();
                }
              }
              m.dispose();
            }
          }
        }
      });
    }
    FoundryActorLoader.parsedCache.clear();
  }
}
