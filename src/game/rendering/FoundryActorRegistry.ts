import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { HeroId, EnemyKind } from '../types';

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
  url: string;
  note: string;
}

export const FOUNDRY_HERO_SPECS: readonly FoundryActorSpec[] = [
  { id: 'alina_runner', role: 'hero', heroId: 'alina', armed: false, url: '/assets/foundry/characters/alina_runner.glb', note: 'Unarmed camp/exploration variant' },
  { id: 'alina_runner_armed', role: 'hero', heroId: 'alina', armed: true, url: '/assets/foundry/characters/alina_runner_armed.glb', note: 'Armed combat variant' },
  { id: 'garren_knight', role: 'hero', heroId: 'garren', armed: false, url: '/assets/foundry/characters/garren_knight.glb', note: 'Unarmed camp/exploration variant' },
  { id: 'garren_knight_armed', role: 'hero', heroId: 'garren', armed: true, url: '/assets/foundry/characters/garren_knight_armed.glb', note: 'Armed combat variant' },
  { id: 'sareth_ranger', role: 'hero', heroId: 'sareth', armed: false, url: '/assets/foundry/characters/sareth_ranger.glb', note: 'Unarmed camp/exploration variant' },
  { id: 'sareth_ranger_armed', role: 'hero', heroId: 'sareth', armed: true, url: '/assets/foundry/characters/sareth_ranger_armed.glb', note: 'Armed combat variant' },
  { id: 'vespera_firebinder', role: 'hero', heroId: 'vespera', armed: false, url: '/assets/foundry/characters/vespera_firebinder.glb', note: 'Unarmed camp/exploration variant' },
  { id: 'vespera_firebinder_armed', role: 'hero', heroId: 'vespera', armed: true, url: '/assets/foundry/characters/vespera_firebinder_armed.glb', note: 'Armed combat variant' },
];

export const FOUNDRY_ENEMY_SPECS: readonly FoundryActorSpec[] = [
  { id: 'scavenger_brigand', role: 'enemy', enemyKind: 'brigand', url: '/assets/foundry/creatures/scavenger_brigand.glb', note: 'Baseline brigand GLB' },
  { id: 'scavenger_brigand_ivb', role: 'enemy', enemyKind: 'brigand', url: '/assets/foundry/creatures/scavenger_brigand_ivb.glb', note: 'Updated IV-B brigand GLB' },
  { id: 'valen_crossbowman', role: 'enemy', enemyKind: 'crossbowman', url: '/assets/foundry/creatures/valen_crossbowman.glb', note: 'Valen ranged crossbowman' },
  { id: 'iron_choir_shieldbearer', role: 'enemy', enemyKind: 'shieldbearer', url: '/assets/foundry/creatures/iron_choir_shieldbearer.glb', note: 'Iron Choir heavy shieldbearer' },
  { id: 'iron_choir_bell_cultist', role: 'enemy', enemyKind: 'bellCultist', url: '/assets/foundry/creatures/iron_choir_bell_cultist.glb', note: 'Iron Choir bell cultist' },
  { id: 'rogue_collegium_pyromancer', role: 'enemy', enemyKind: 'collegiumAcolyte', url: '/assets/foundry/creatures/rogue_collegium_pyromancer.glb', note: 'Rogue Collegium pyromancer' },
  { id: 'fen_wisp', role: 'enemy', enemyKind: 'wisp', url: '/assets/foundry/creatures/fen_wisp.glb', note: 'Misty fen wisp' },
  // Depths IV-B
  { id: 'hollow_wraith', role: 'enemy', enemyKind: 'wraith', url: '/assets/foundry/creatures/hollow_wraith.glb', note: 'Hollow wraith (Depths IV-B)' },
  { id: 'fen_leech', role: 'enemy', enemyKind: 'fenLeech', url: '/assets/foundry/creatures/fen_leech.glb', note: 'Fen leech (Depths IV-B)' },
  { id: 'foundry_bronze_automaton', role: 'enemy', enemyKind: 'automaton', url: '/assets/foundry/creatures/foundry_bronze_automaton.glb', note: 'Foundry bronze automaton (Depths IV-B)' },
  // Ruins IV-B
  { id: 'cellar_ghoul', role: 'enemy', enemyKind: 'ghoul', url: '/assets/foundry/creatures/cellar_ghoul.glb', note: 'Cellar ghoul (Ruins IV-B)' },
  { id: 'abbey_husk', role: 'enemy', enemyKind: 'husk', url: '/assets/foundry/creatures/abbey_husk.glb', note: 'Abbey husk (Ruins IV-B)' },
  { id: 'valen_deserter', role: 'enemy', enemyKind: 'deserter', url: '/assets/foundry/creatures/valen_deserter.glb', note: 'Valen deserter (Ruins IV-B)' },
  // Bosses IV-C (stage-specific)
  { id: 'cutthroat_vey', role: 'enemy', enemyKind: 'bossBrigand', stageId: 'mossbound-tollhouse', url: '/assets/foundry/creatures/cutthroat_vey.glb', note: 'Boss: Cutthroat Vey (Mossbound Tollhouse)' },
  { id: 'mire_hound_garm', role: 'enemy', enemyKind: 'bossHound', stageId: 'sunken-granary', url: '/assets/foundry/creatures/mire_hound_garm.glb', note: 'Boss: Mire-Hound Garm (Sunken Granary)' },
  { id: 'sergeant_harsk', role: 'enemy', enemyKind: 'bossBrigand', stageId: 'ironback-watchtower', url: '/assets/foundry/creatures/sergeant_harsk.glb', note: 'Boss: Sergeant Harsk (Ironback Watchtower)' },
  // Rim IV-C (stage-specific bosses)
  { id: 'envoy_captain_dorel', role: 'enemy', enemyKind: 'bossBrigand', stageId: 'vaelor-highlands', url: '/assets/foundry/creatures/envoy_captain_dorel.glb', note: 'Boss: Envoy-Captain Dorel (Vaelor Highlands)' },
  { id: 'fen_reaver_skald', role: 'enemy', enemyKind: 'bossWarden', stageId: 'salt-causeway', url: '/assets/foundry/creatures/fen_reaver_skald.glb', note: 'Boss: Fen-Reaver Skald (Salt Causeway)' },
  { id: 'foundry_colossus_orin', role: 'enemy', enemyKind: 'bossBrute', stageId: 'scar-outer-rim', url: '/assets/foundry/creatures/foundry_colossus_orin.glb', note: 'Boss: Foundry-Colossus Orin (Scar Outer Rim)' },
  // Wardens IV-C (stage-specific bosses)
  { id: 'abbey_warden_vael', role: 'enemy', enemyKind: 'bossWarden', stageId: 'drowned-abbey', url: '/assets/foundry/creatures/abbey_warden_vael.glb', note: 'Boss: Abbey Warden Vael (Drowned Abbey)' },
  { id: 'kiln_keeper_brakk', role: 'enemy', enemyKind: 'bossBrute', stageId: 'ashen-kiln', url: '/assets/foundry/creatures/kiln_keeper_brakk.glb', note: 'Boss: Kiln-Keeper Brakk (Ashen Kiln)' },
  { id: 'auditor_inquisitor_mael', role: 'enemy', enemyKind: 'bossInquisitor', stageId: 'oakhaven-cellars', url: '/assets/foundry/creatures/auditor_inquisitor_mael.glb', note: 'Boss: Auditor-Inquisitor Mael (Oakhaven Cellars)' },
];

export function resolveHeroFoundrySpec(heroId: HeroId, armed = true): FoundryActorSpec | null {
  return (
    FOUNDRY_HERO_SPECS.find((s) => s.heroId === heroId && Boolean(s.armed) === armed) ??
    FOUNDRY_HERO_SPECS.find((s) => s.heroId === heroId) ??
    null
  );
}

export function resolveEnemyFoundrySpec(
  kind: EnemyKind,
  preferLatest = true,
  stageId?: string
): FoundryActorSpec | null {
  if (stageId) {
    const stageMatch = FOUNDRY_ENEMY_SPECS.find(
      (s) => s.enemyKind === kind && s.stageId === stageId
    );
    if (stageMatch) return stageMatch;
  }
  const matches = FOUNDRY_ENEMY_SPECS.filter((s) => s.enemyKind === kind && !s.stageId);
  if (matches.length === 0) return null;
  return preferLatest ? matches[matches.length - 1] : matches[0];
}

export interface LoadedFoundryActor {
  root: THREE.Group;
  animations: THREE.AnimationClip[];
}

export class FoundryActorLoader {
  private readonly parsedCache = new Map<string, LoadedFoundryActor>();
  private readonly gltfLoader = new GLTFLoader();
  private generation = 0;

  public getCacheSize(): number {
    return this.parsedCache.size;
  }

  private instantiate(template: LoadedFoundryActor): LoadedFoundryActor {
    const cloned = cloneSkinned(template.root) as THREE.Group;
    return { root: cloned, animations: template.animations };
  }

  public async loadSpec(spec: FoundryActorSpec): Promise<LoadedFoundryActor | null> {
    const cached = this.parsedCache.get(spec.id);
    if (cached) return this.instantiate(cached);

    const gen = this.generation;
    try {
      const res = await fetch(spec.url);
      if (!res.ok || gen !== this.generation) {
        if (!res.ok) console.warn(`[FoundryActor] HTTP ${res.status} loading ${spec.url}`);
        return null;
      }
      const buf = await res.arrayBuffer();
      if (gen !== this.generation) return null;
      const loaded = await new Promise<LoadedFoundryActor | null>((resolve) => {
        this.gltfLoader.parse(
          buf,
          '',
          (gltf) => {
            if (gen !== this.generation) {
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
              resolve(null);
              return;
            }
            const animations = gltf.animations ?? [];
            console.info(`[FoundryActor] loaded ${spec.id} (${meshes} meshes, ${animations.length} clips)`);
            const entry: LoadedFoundryActor = { root: g, animations };
            this.parsedCache.set(spec.id, entry);
            resolve(entry);
          },
          (err) => {
            console.warn(`[FoundryActor] parse failed for ${spec.id}:`, err);
            resolve(null);
          }
        );
      });
      return loaded ? this.instantiate(loaded) : null;
    } catch (err) {
      console.warn(`[FoundryActor] fetch error for ${spec.id}:`, err);
      return null;
    }
  }

  public dispose() {
    this.generation += 1;
    const disposedGeo = new Set<THREE.BufferGeometry>();
    const disposedMat = new Set<THREE.Material>();
    const disposedTex = new Set<THREE.Texture>();
    const texSlots = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap'] as const;
    for (const cached of this.parsedCache.values()) {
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
    this.parsedCache.clear();
  }
}
