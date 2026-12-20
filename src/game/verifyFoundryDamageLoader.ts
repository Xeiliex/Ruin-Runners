import fs from 'fs';
import path from 'path';
import {
  ALL_FOUNDRY_DAMAGE_VARIANT_IDS,
  FoundryDamageLoader,
  getApprovedFourteenVariants,
  getArtPassIIVariants,
  resolveArtPassIIVariant,
  resolveDebrisVariant,
  resolveStructuralVariant,
} from './rendering/FoundryDamageLoader';

/**
 * Automated Regression Suite — Real 14-GLB Foundry Battle Scars Validation.
 * Reads all 14 staged `.glb` binaries from `public/assets/foundry/damage/`,
 * validates GLB v2 header + JSON chunk + non-empty meshes/accessors + caching + fallback.
 * Run with: npx tsx src/game/verifyFoundryDamageLoader.ts
 */

let passed = 0;

function assert(cond: boolean, label: string) {
  if (!cond) {
    console.error(`FAIL: ${label}`);
    process.exit(1);
  }
  passed++;
  console.log(`PASS: ${label}`);
}

function inspectGlb(buf: Buffer) {
  if (buf.length < 20) return null;
  const magic = buf.readUInt32LE(0);
  const version = buf.readUInt32LE(4);
  const jsonLen = buf.readUInt32LE(12);
  const jsonType = buf.readUInt32LE(16);
  if (magic !== 0x46546c67 || version !== 2 || jsonType !== 0x4e4f534a) return null;
  if (20 + jsonLen > buf.length) return null;
  const jsonText = buf.subarray(20, 20 + jsonLen).toString('utf8').replace(/\0+$/, '');
  return JSON.parse(jsonText) as {
    meshes?: Array<{ primitives?: unknown[] }>;
    accessors?: unknown[];
    materials?: unknown[];
  };
}

async function main() {
  const dir = path.resolve(process.cwd(), 'public/assets/foundry/damage');
  const all14 = getApprovedFourteenVariants();
  assert(
    all14.length === 14,
    `1. Manifest exposes exactly 14 approved environmental destruction variants (${all14.length})`
  );

  // 2. Every real staged GLB binary exists, parses as valid glTF v2, and contains real meshes & materials
  let validCount = 0;
  let totalBytes = 0;
  for (const spec of all14) {
    const filePath = path.join(dir, `${spec.variantId}.glb`);
    const exists = fs.existsSync(filePath);
    if (!exists) continue;
    const raw = fs.readFileSync(filePath);
    totalBytes += raw.length;
    const gltf = inspectGlb(raw);
    const meshCount = gltf?.meshes?.length ?? 0;
    const matCount = gltf?.materials?.length ?? 0;
    if (gltf && meshCount > 0 && matCount > 0) validCount++;
  }
  assert(
    validCount === 14,
    `2. All 14/14 staged GLB binaries valid glTF v2 with meshes & materials (${(totalBytes / (1024 * 1024)).toFixed(2)} MB total)`
  );

  // 3. Structural vs debris separation & deterministic scarSeed selection
  const timberMod = resolveStructuralVariant(4, 'moderate');
  const stoneDest = resolveStructuralVariant(1, 'destroyed');
  const debA = resolveDebrisVariant(4, 7);
  const debB = resolveDebrisVariant(4, 7);
  assert(
    timberMod?.variantId === 'timber_barricade_dmg_moderate' &&
      stoneDest?.variantId === 'waystone_masonry_dmg_destroyed' &&
      resolveStructuralVariant(4, 'intact') === null &&
      debA?.assetFamily === 'debris_splinter_cluster' &&
      debA?.variantId === debB?.variantId,
    '3. Structural & debris lookups separated cleanly and deterministic per scarSeed'
  );

  // 4. Shared caching deduplicates repeated loads of real bytes
  let fetchCount = 0;
  const loaderReal = new FoundryDamageLoader(async (url) => {
    fetchCount++;
    const name = path.basename(url);
    const raw = fs.readFileSync(path.join(dir, name));
    return {
      ok: true,
      status: 200,
      arrayBuffer: async () => raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength),
    };
  });
  const first = await loaderReal.loadVariant(timberMod!);
  const second = await loaderReal.loadVariant(timberMod!);
  assert(
    fetchCount === 1 && first.status === 'loaded' && second.status === 'cached' && (first.payload?.byteLength ?? 0) > 100000,
    '4. Real GLB loaded once, validated non-empty, and served from cache on repeat'
  );

  // 5. Missing (404), corrupt bytes, and throwing fetches fall back cleanly
  const loaderMiss = new FoundryDamageLoader(async () => ({
    ok: false,
    status: 404,
    arrayBuffer: async () => new ArrayBuffer(0),
  }));
  const miss = await loaderMiss.loadVariant(stoneDest!);

  const loaderErr = new FoundryDamageLoader(async () => {
    throw new Error('Offline');
  });
  const errRes = await loaderErr.loadVariant(debA!);
  assert(
    miss.status === 'fallback_missing' &&
      miss.source === 'procedural_fallback' &&
      errRes.status === 'fallback_error' &&
      errRes.source === 'procedural_fallback',
    '5. Missing (404) and failing fetches fall back cleanly to procedural artwork'
  );

  // 6. Resource disposal clears cache cleanly
  loaderReal.dispose();
  assert(loaderReal.getCacheSize() === 0, '6. dispose() clears all cached entries cleanly');

  // 7. Art Pass II registry exposes all 6 upcoming IDs AND all 6 real staged GLB binaries validate as glTF v2 (20/20 total)
  const artPassII = getArtPassIIVariants();
  let artPassIIValid = 0;
  let artPassIIBytes = 0;
  for (const spec of artPassII) {
    const fp = path.join(dir, `${spec.variantId}.glb`);
    if (!fs.existsSync(fp)) continue;
    const raw = fs.readFileSync(fp);
    artPassIIBytes += raw.length;
    const gltf = inspectGlb(raw);
    if (gltf && (gltf.meshes?.length ?? 0) > 0 && (gltf.materials?.length ?? 0) > 0) artPassIIValid++;
  }
  assert(
    artPassII.length === 6 &&
      artPassIIValid === 6 &&
      ALL_FOUNDRY_DAMAGE_VARIANT_IDS.length === 20 &&
      resolveArtPassIIVariant(13, 'minor')?.variantId === 'crystal_prism_chipped' &&
      resolveArtPassIIVariant(13, 'severe')?.variantId === 'crystal_prism_fractured' &&
      resolveArtPassIIVariant(5, 'minor')?.variantId === 'metal_conduit_dented' &&
      resolveArtPassIIVariant(6, 'minor')?.variantId === 'metal_bronze_tarnished' &&
      resolveArtPassIIVariant(11, 'moderate')?.variantId === 'bramble_crushed' &&
      resolveArtPassIIVariant(11, 'severe')?.variantId === 'bramble_desiccated',
    `7. All 6/6 Art Pass II GLBs valid glTF v2 (${(artPassIIBytes / (1024 * 1024)).toFixed(2)} MB); 20/20 total manifest verified`
  );

  // 8. Malformed/truncated GLB headers rejected cleanly
  assert(
    inspectGlb(Buffer.from('NOT_A_GLB')) === null &&
      inspectGlb(Buffer.alloc(24, 0)) === null,
    '8. Malformed and truncated GLB binaries rejected cleanly'
  );

  console.log(`\nALL ${passed} REAL FOUNDRY GLB LOADER CHECKS PASSED!`);
}

main();
