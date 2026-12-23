import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { assetUrl } from '../assetUrl';

/**
 * Project Foundry — Art Pass III: Stage-Specific Campaign Landmark Loader.
 *
 * Strictly static presentation assets — NEVER generates collision boxes or alters gameplay.
 * NON-DESTRUCTIBLE by design (2026-12-23): landmarks sit behind the combat lane
 * (worldZ <= -5); destructible environments remain the voxel pillar/prop system
 * with FoundryDamageLoader variants. Damage variants for landmarks = REVISIT follow-up.
 * Loads ONLY the active stage's landmark on demand (zero global preloading!).
 */

export interface CampaignLandmarkSpec {
  stageId: string;
  assetId: string;
  url: string;
  /** Fraction of stage world length (0..1) where the focal landmark sits. */
  worldXFraction: number;
  /** Background Z offset (meters) keeping foreground combat lanes clear. */
  worldZ: number;
  scale: number;
  rotationY: number;
  /** Material color multiplier (>1 brightens dark Meshy textures in situ). */
  brightness?: number;
  note: string;
}

export const CAMPAIGN_LANDMARKS: readonly CampaignLandmarkSpec[] = [
  {
    stageId: 'mossbound-tollhouse',
    assetId: 'mossbound_toll_gatehouse',
    url: assetUrl('/assets/foundry/architecture/mossbound_toll_gatehouse.glb'),
    worldXFraction: 0.22,
    worldZ: -4.6,
    scale: 1.0,
    rotationY: 0,
    note: 'Broken toll arm & belfry visible behind courtyard combat lane; preserves waystone arch.',
  },
  {
    stageId: 'oakhaven-cellars',
    assetId: 'oakhaven_countinghouse_vault',
    url: assetUrl('/assets/foundry/architecture/oakhaven_countinghouse_vault.glb'),
    worldXFraction: 0.62,
    worldZ: -6.2,
    scale: 1.0,
    rotationY: 0,
    note: 'Mechanical countinghouse vault focal point; no unimplemented puzzle.',
  },
  {
    stageId: 'scar-outer-rim',
    assetId: 'scar_vitrified_fracture',
    url: assetUrl('/assets/foundry/architecture/scar_vitrified_fracture.glb'),
    worldXFraction: 0.52,
    worldZ: -8.0,
    scale: 1.15,
    rotationY: 0,
    note: 'Obsidian monolith & amber fissures framing the crater silhouette.',
  },
  {
    stageId: 'bellmarch-archives',
    assetId: 'bellmarch_archive_resonator',
    url: assetUrl('/assets/foundry/architecture/bellmarch_archive_resonator.glb'),
    worldXFraction: 0.55,
    worldZ: -6.4,
    scale: 1.0,
    rotationY: 0,
    note: 'Five-pipe archive resonator & lectern; zero premature lore reveals added.',
  },
  {
    stageId: 'iron-choir-bastion',
    assetId: 'iron_choir_siege_arbalest',
    url: assetUrl('/assets/foundry/architecture/iron_choir_siege_arbalest.glb'),
    worldXFraction: 0.48,
    worldZ: -6.8,
    scale: 1.0,
    rotationY: -0.35,
    note: 'Static siege arbalest & crimson standards; no new projectile mechanics.',
  },
  // Meshy world-item integration 2026-12-23: six previously unlandmarked stages.
  // Winners rescaled to existing landmark band (4.0-5.9 m); see WORLD_ART_DIRECTION.md.
  // Placement pass 2026-12-23: in-situ check found all six occluded by foreground
  // bridge pillars and reading dark; fractions shifted off mid-stage, Z brought
  // forward, scale 1.15-1.3, material brightness raised. Destructibles untouched.
  {
    stageId: 'sunken-granary',
    assetId: 'sunken_granary_vault',
    url: assetUrl('/assets/foundry/architecture/sunken_granary_vault.glb'),
    worldXFraction: 0.38,
    worldZ: -5.0,
    scale: 1.15,
    rotationY: 0,
    brightness: 1.25,
    note: 'Flooded granary vault + broken silo dome behind combat lane (Meshy v1 winner).',
  },
  {
    stageId: 'ironback-watchtower',
    assetId: 'ironback_watchtower',
    url: assetUrl('/assets/foundry/architecture/ironback_watchtower.glb'),
    worldXFraction: 0.42,
    worldZ: -4.8,
    scale: 1.3,
    rotationY: 0,
    brightness: 1.45,
    note: 'Leaning timber-hoarded watchtower (Meshy v2 winner, rescaled 10 m -> 6 m).',
  },
  {
    stageId: 'drowned-abbey',
    assetId: 'drowned_abbey_facade',
    url: assetUrl('/assets/foundry/architecture/drowned_abbey_facade.glb'),
    worldXFraction: 0.58,
    worldZ: -5.6,
    scale: 1.2,
    rotationY: 0,
    brightness: 1.3,
    note: 'Drowned abbey facade, empty bell opening (Meshy v1 winner, rescaled 15 m -> 6 m).',
  },
  {
    stageId: 'ashen-kiln',
    assetId: 'ashen_kiln_furnace',
    url: assetUrl('/assets/foundry/architecture/ashen_kiln_furnace.glb'),
    worldXFraction: 0.4,
    worldZ: -4.8,
    scale: 1.2,
    rotationY: 0,
    brightness: 1.4,
    note: 'Brick kiln furnace, ember cracks. REVISIT: brick saturation vs palette.',
  },
  {
    stageId: 'vaelor-highlands',
    assetId: 'vaelor_gatehouse',
    url: assetUrl('/assets/foundry/architecture/vaelor_gatehouse.glb'),
    worldXFraction: 0.44,
    worldZ: -5.2,
    scale: 1.3,
    rotationY: 0,
    brightness: 1.45,
    note: 'Highland gatehouse arch (rescaled 12 m -> 5.5 m; 19.9k tris, heaviest landmark).',
  },
  {
    stageId: 'salt-causeway',
    assetId: 'salt_causeway_shrine',
    url: assetUrl('/assets/foundry/architecture/salt_causeway_shrine.glb'),
    worldXFraction: 0.58,
    worldZ: -4.6,
    scale: 1.25,
    rotationY: 0,
    brightness: 1.4,
    note: 'Salt-crusted causeway shrine. REVISIT: ornament density vs ruin restraint.',
  },
  {
    stageId: 'alderbrook-ridge',
    assetId: 'alderbrook_cave_entrance',
    url: assetUrl('/assets/foundry/architecture/alderbrook_cave_entrance.glb'),
    worldXFraction: 0.91,
    worldZ: -5.4,
    scale: 1.08,
    rotationY: -Math.PI * 0.5,
    note: 'Hillside cave threshold aligned behind finale transition trigger; interior concealed.',
  },
];

export function getLandmarkForStage(stageId: string): CampaignLandmarkSpec | null {
  return CAMPAIGN_LANDMARKS.find((l) => l.stageId === stageId) ?? null;
}

export class FoundryLandmarkLoader {
  private readonly parsedCache = new Map<string, THREE.Group>();
  private readonly gltfLoader = new GLTFLoader();
  private generation = 0;

  public async loadForStage(stageId: string): Promise<{ spec: CampaignLandmarkSpec; scene: THREE.Group } | null> {
    const spec = getLandmarkForStage(stageId);
    if (!spec) return null;

    const cached = this.parsedCache.get(spec.assetId);
    if (cached) return { spec, scene: cached.clone(true) };

    const gen = this.generation;
    try {
      const res = await fetch(spec.url);
      if (!res.ok || gen !== this.generation) {
        if (!res.ok) console.warn(`[FoundryLandmark] HTTP ${res.status} loading ${spec.url}`);
        return null;
      }
      const buf = await res.arrayBuffer();
      if (gen !== this.generation) return null;
      const root = await new Promise<THREE.Group | null>((resolve) => {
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
                if (spec.brightness && spec.brightness !== 1) {
                  const brighten = (m: THREE.Material) => {
                    const c = m.clone() as THREE.MeshStandardMaterial;
                    if (c.color) c.color.multiplyScalar(spec.brightness!);
                    if ('envMapIntensity' in c) c.envMapIntensity = 1.35;
                    return c;
                  };
                  obj.material = Array.isArray(obj.material)
                    ? obj.material.map(brighten)
                    : brighten(obj.material);
                }
                obj.castShadow = true;
                obj.receiveShadow = true;
                obj.frustumCulled = true;
              }
            });
            const box = new THREE.Box3().setFromObject(g);
            if (meshes === 0 || box.isEmpty() || !Number.isFinite(box.min.y)) {
              console.warn(`[FoundryLandmark] Invalid geometry bounds in ${spec.assetId} (meshes=${meshes})`);
              resolve(null);
              return;
            }
            console.info(`[FoundryLandmark] loaded ${spec.assetId} (${meshes} meshes)`);
            this.parsedCache.set(spec.assetId, g);
            resolve(g);
          },
          (err) => {
            console.warn(`[FoundryLandmark] parse failed for ${spec.assetId}:`, err);
            resolve(null);
          }
        );
      });
      return root ? { spec, scene: root.clone(true) } : null;
    } catch (err) {
      console.warn(`[FoundryLandmark] fetch error for ${spec.assetId}:`, err);
      return null;
    }
  }

  public getCacheSize(): number {
    return this.parsedCache.size;
  }

  public dispose() {
    this.generation += 1;
    const disposedGeo = new Set<THREE.BufferGeometry>();
    const disposedMat = new Set<THREE.Material>();
    const disposedTex = new Set<THREE.Texture>();
    const texSlots = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap'] as const;
    for (const root of this.parsedCache.values()) {
      root.traverse((obj) => {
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
