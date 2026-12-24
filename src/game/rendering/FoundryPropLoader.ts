import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { assetUrl } from '../assetUrl';

/**
 * Meshy world-item integration (2026-12-23): static camp/vegetation/prop dressing.
 * Presentation only — never collision, never gameplay. Lazy per-stage loading,
 * same pattern as FoundryLandmarkLoader. Art direction: WORLD_ART_DIRECTION.md.
 * REVISIT: coffer reroll still held (navy again); dummy/root-arch/damage-span closed 2026-12-24.
 * NON-DESTRUCTIBLE by design: background dressing only; destructibles stay in the
 * voxel prop system (DamageArtwork + FoundryDamageLoader, 20 damage GLBs untouched).
 * Damage variants for new props = REVISIT follow-up (generation or Blender).
 */

export interface WorldPropSpec {
  stageId: string;
  assetId: string;
  url: string;
  worldXFraction: number;
  worldZ: number;
  scale: number;
  rotationY: number;
  note: string;
}

const camp = (assetId: string, file: string, fx: number, note: string, z = -3.4, rot = 0): WorldPropSpec => ({
  stageId: 'wayside-salvage-camp', assetId, url: assetUrl(`/assets/foundry/camp/${file}`),
  worldXFraction: fx, worldZ: z, scale: 1, rotationY: rot, note,
});
const prop = (stageId: string, assetId: string, dir: string, file: string, fx: number, z: number, rot = 0): WorldPropSpec => ({
  stageId, assetId, url: assetUrl(`/assets/foundry/${dir}/${file}`),
  worldXFraction: fx, worldZ: z, scale: 1, rotationY: rot, note: 'Static dressing; combat lane kept clear.',
});

export const WORLD_PROPS: readonly WorldPropSpec[] = [
  // Camp dressing behind the combat lane, aligned to stations (forge 340, kiln 800, hearth 1260, outpost 1720 of 2560).
  camp('camp_forge_anvil', 'camp_forge_anvil.glb', 0.10, 'Forge dressing behind smithy station.'),
  camp('camp_bell_kiln', 'camp_bell_kiln.glb', 0.28, 'Bell-casting kiln dressing behind Brasswright station.'),
  camp('camp_hearth_kettle', 'camp_hearth_kettle.glb', 0.46, 'Hearth dressing behind cook station.'),
  camp('camp_contract_board', 'camp_contract_board.glb', 0.64, 'Contract board near outpost. Blank parchment reroll 2026-12-23, no baked text.'),
  camp('camp_waystone_lantern', 'camp_waystone_lantern.glb', 0.55, 'Waystone lantern reroll 2026-12-23, replaces held Victorian lamp.'),
  camp('camp_departure_gate', 'camp_departure_gate.glb', 0.94, 'Departure gate dressing. Blank sign reroll 2026-12-23, no baked text.'),
  // Straw practice dummy (Meshy reroll v1, 2026-12-24) beside the interactive
  // training dummy (x 2080/2560 = 0.8125): sparring-yard pair, presentation
  // only — the wobbling gameplay dummy keeps its own mesh and hit reactions.
  camp('camp_practice_dummy', 'camp_practice_dummy.glb', 0.785, 'Practice dummy dressing beside interactive training dummy.', -3.1, 0.15),
  prop('wayside-salvage-camp', 'crates_sacks', 'props', 'crates_sacks.glb', 0.72, -3.2, 0.4),
  prop('wayside-salvage-camp', 'tipped_barrel', 'props', 'tipped_barrel.glb', 0.76, -3.0, -0.3),
  prop('wayside-salvage-camp', 'waystone_pylon', 'props', 'waystone_pylon.glb', 0.85, -3.3),
  prop('wayside-salvage-camp', 'lead_lined_coffer', 'props', 'lead_lined_coffer.glb', 0.33, -3.1, 0.2),
  // Stage vegetation / prop dressing for the six newly-landmarked stages.
  prop('sunken-granary', 'fen_reed_cluster', 'vegetation', 'fen_reed_cluster.glb', 0.30, -3.6),
  prop('sunken-granary', 'fen_reed_cluster', 'vegetation', 'fen_reed_cluster.glb', 0.70, -3.8, 1.9),
  prop('sunken-granary', 'bramble_arch', 'vegetation', 'bramble_arch.glb', 0.55, -4.2),
  prop('drowned-abbey', 'fen_reed_cluster', 'vegetation', 'fen_reed_cluster.glb', 0.40, -3.6, 0.8),
  prop('drowned-abbey', 'dead_twisted_tree', 'vegetation', 'dead_twisted_tree.glb', 0.75, -4.4, 2.4),
  prop('ashen-kiln', 'crates_sacks', 'props', 'crates_sacks.glb', 0.30, -3.4, -0.5),
  prop('ashen-kiln', 'tipped_barrel', 'props', 'tipped_barrel.glb', 0.65, -3.2, 1.1),
  prop('ironback-watchtower', 'dead_twisted_tree', 'vegetation', 'dead_twisted_tree.glb', 0.60, -4.4),
  prop('salt-causeway', 'fen_reed_cluster', 'vegetation', 'fen_reed_cluster.glb', 0.35, -3.6, 2.8),
  prop('salt-causeway', 'fen_reed_cluster', 'vegetation', 'fen_reed_cluster.glb', 0.65, -3.8, 0.4),
  prop('vaelor-highlands', 'dead_twisted_tree', 'vegetation', 'dead_twisted_tree.glb', 0.30, -4.4, 1.2),
  prop('vaelor-highlands', 'bramble_arch', 'vegetation', 'bramble_arch.glb', 0.70, -4.2, -0.6),
];

export function getWorldPropsForStage(stageId: string): WorldPropSpec[] {
  return WORLD_PROPS.filter((p) => p.stageId === stageId);
}

export class FoundryPropLoader {
  private readonly parsedCache = new Map<string, THREE.Group>();
  private readonly gltfLoader = new GLTFLoader();
  private generation = 0;

  public async loadForStage(stageId: string): Promise<{ spec: WorldPropSpec; scene: THREE.Group }[]> {
    const specs = getWorldPropsForStage(stageId);
    const gen = this.generation;
    const out: { spec: WorldPropSpec; scene: THREE.Group }[] = [];
    await Promise.all(specs.map(async (spec) => {
      const cached = this.parsedCache.get(spec.assetId);
      if (cached) { out.push({ spec, scene: cached.clone(true) }); return; }
      try {
        const res = await fetch(spec.url);
        if (!res.ok || gen !== this.generation) {
          if (!res.ok) console.warn(`[FoundryProp] HTTP ${res.status} loading ${spec.url}`);
          return;
        }
        const buf = await res.arrayBuffer();
        if (gen !== this.generation) return;
        const root = await new Promise<THREE.Group | null>((resolve) => {
          this.gltfLoader.parse(buf, '', (gltf) => {
            const g = gltf.scene; let meshes = 0;
            g.traverse((obj) => {
              if (obj instanceof THREE.Mesh && obj.geometry && obj.material) {
                meshes++; obj.castShadow = true; obj.receiveShadow = true; obj.frustumCulled = true;
              }
            });
            const box = new THREE.Box3().setFromObject(g);
            if (meshes === 0 || box.isEmpty() || !Number.isFinite(box.min.y)) { resolve(null); return; }
            this.parsedCache.set(spec.assetId, g); resolve(g);
          }, () => resolve(null));
        });
        if (root && gen === this.generation) out.push({ spec, scene: root.clone(true) });
      } catch (err) {
        console.warn(`[FoundryProp] fetch error for ${spec.assetId}:`, err);
      }
    }));
    return out;
  }

  public dispose() {
    this.generation += 1;
    for (const root of this.parsedCache.values()) {
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            const std = m as unknown as Record<string, unknown>;
            for (const slot of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap']) {
              const tex = std?.[slot];
              if (tex instanceof THREE.Texture) tex.dispose();
            }
            m?.dispose();
          }
        }
      });
    }
    this.parsedCache.clear();
  }
}
