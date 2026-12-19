import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import * as THREE from 'three';
import {
  BUILTIN_FOUNDRY_ASSETS,
  FoundryAssetRegistry,
  type FoundryAssetMetadata,
} from './FoundryAssetRegistry';
import { MATERIAL_REGISTRY } from '../voxel/MaterialRegistry';
import { VoxelMaterialId } from '../voxel/VoxelTypes';

/**
 * Project Foundry — Phase 7 Automated Runtime & Export Verification Harness.
 * Run via: `npx tsx src/game/rendering/foundry/verifyFoundryPipeline.ts`
 */

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(`FOUNDRY ASSERTION FAILED: ${msg}`);
}

const VALID_REGISTRY_KEYS = new Set(
  Object.values(MATERIAL_REGISTRY)
    .filter((d) => d.id !== VoxelMaterialId.Empty)
    .map((d) => d.name)
);

async function main() {
  const publicFoundry = path.resolve(process.cwd(), 'public/assets/foundry');
  const manifestPath = path.join(publicFoundry, 'foundry_manifest.json');
  assert(fs.existsSync(manifestPath), `Missing runtime manifest at ${manifestPath}`);

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8')) as {
    schemaVersion: string;
    assetCount: number;
    assets: Record<string, { runtimeUrl: string; glbBytes: number; glbSha256Short: string }>;
  };

  console.log('=== Project Foundry Phase I: Export, Grounding, Metadata & Registry Verification ===');
  assert(manifest.assetCount >= 3, `Expected >= 3 exported benchmark assets, got ${manifest.assetCount}`);

  for (const [assetId, desc] of Object.entries(BUILTIN_FOUNDRY_ASSETS)) {
    const relGlb = desc.url.replace(/^\/assets\/foundry\//, '');
    const relMeta = (desc.metaUrl || '').replace(/^\/assets\/foundry\//, '');
    const glbPath = path.join(publicFoundry, relGlb);
    const metaPath = path.join(publicFoundry, relMeta);

    assert(fs.existsSync(glbPath), `Missing runtime GLB: ${glbPath}`);
    assert(fs.existsSync(metaPath), `Missing runtime metadata: ${metaPath}`);

    const buf = fs.readFileSync(glbPath);
    // Validate binary glTF 2.0 header magic ("glTF") and version (2)
    assert(buf.toString('ascii', 0, 4) === 'glTF', `${assetId}: Invalid GLB magic header`);
    assert(buf.readUInt32LE(4) === 2, `${assetId}: Expected glTF version 2`);
    assert(buf.readUInt32LE(8) === buf.length, `${assetId}: GLB header length mismatch`);

    const shaShort = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 16);
    const meta = JSON.parse(fs.readFileSync(metaPath, 'utf-8')) as FoundryAssetMetadata;

    assert(meta.validation.valid, `${assetId}: Blender validation failed: ${meta.validation.errors.join('; ')}`);
    assert(meta.glbBytes === buf.length, `${assetId}: Byte size mismatch between GLB and metadata`);
    assert(meta.glbSha256Short === shaShort, `${assetId}: SHA-256 mismatch between GLB and metadata`);

    const minY = meta.validation.boundsThreeYUp.min[1];
    assert(Math.abs(minY) <= 0.005, `${assetId}: Three.js Y-up ground contact violated (minY=${minY}m)`);
    assert(
      meta.validation.triangleCount > 0 && meta.validation.triangleCount <= meta.validation.triangleBudget,
      `${assetId}: Triangle count ${meta.validation.triangleCount} out of budget`
    );

    // Check MaterialRegistry linkage
    assert(meta.validation.materialRegistryKeys.length > 0, `${assetId}: Missing MaterialRegistry keys`);
    for (const k of meta.validation.materialRegistryKeys) {
      assert(VALID_REGISTRY_KEYS.has(k), `${assetId}: Unknown MaterialRegistry key '${k}'`);
    }

    if (assetId === 'alina_hero') {
      assert(meta.validation.boneCount === 30, `alina_hero: Expected 30 bones, got ${meta.validation.boneCount}`);
      assert(
        meta.validation.sockets.includes('SwordGrip') && meta.validation.sockets.length >= 7,
        `alina_hero: Expected >= 7 named sockets incl. SwordGrip, got ${meta.validation.sockets.join(', ')}`
      );
      for (const clip of ['Idle', 'Run', 'Slash']) {
        assert(meta.validation.clips.includes(clip), `alina_hero: Missing clip '${clip}'`);
      }
    }
    if (assetId === 'scavenger_brigand') {
      assert(meta.validation.boneCount === 19, `scavenger_brigand: Expected 19 bones, got ${meta.validation.boneCount}`);
      for (const clip of ['Idle', 'Walk', 'Windup', 'Attack', 'Hurt']) {
        assert(meta.validation.clips.includes(clip), `scavenger_brigand: Missing clip '${clip}'`);
      }
    }

    console.log(
      `  [PASS] ${assetId.padEnd(24)} ${(buf.length / 1024).toFixed(1).padStart(6)} KB | ` +
        `${String(meta.validation.triangleCount).padStart(5)} tris | ` +
        `minY=${minY.toFixed(5)}m | ` +
        `mats=[${meta.validation.materialRegistryKeys.join(',')}] | ` +
        `sockets=${meta.validation.sockets.length} | clips=${meta.validation.clips.length}`
    );
  }

  // Verify FoundryAssetRegistry procedural fallback & reference-counted resource disposal
  const reg = new FoundryAssetRegistry();
  const fbInst = await reg.instantiateWithFallback('missing_demo_asset', () => {
    const g = new THREE.Group();
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial({ color: 0x888888 })
    );
    const sock = new THREE.Object3D();
    sock.name = 'Socket_Test';
    g.add(m, sock);
    return g;
  });
  assert(fbInst.isFallback && fbInst.sockets.has('Socket_Test'), 'Fallback instance or socket extraction failed');
  fbInst.release();
  reg.disposeAll();
  assert(reg.getRegistryStats().activeInstances === 0, 'Registry activeInstances must be 0 after disposal');
  console.log('  [PASS] FoundryAssetRegistry: caching descriptors, socket discovery, procedural fallback & disposal verified');
  console.log('\nALL PROJECT FOUNDRY PHASE I VERIFICATION CHECKS PASSED!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
