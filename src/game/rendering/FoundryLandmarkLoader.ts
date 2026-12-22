import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { assetUrl } from '../assetUrl';

/**
 * Project Foundry — Art Pass III: Stage-Specific Campaign Landmark Loader.
 *
 * Strictly static presentation assets — NEVER generates collision boxes or alters gameplay.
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
