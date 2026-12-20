import {
  FoundryDamageLoader,
  getApprovedFourteenVariants,
  resolveDebrisVariant,
  resolveStructuralVariant,
} from './rendering/FoundryDamageLoader';

/**
 * Automated Regression Suite — Optional Foundry Damage GLB Loader (14 variants).
 * Runs independently without requiring authored `.glb` exports.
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

async function main() {
  // 1. Exact 14 approved environmental destruction variants
  const all14 = getApprovedFourteenVariants();
  assert(
    all14.length === 14,
    `1. Manifest exposes exactly 14 approved environmental destruction variants (${all14.length})`
  );

  // 2. Structural variants strictly separated from debris clusters
  const timberMod = resolveStructuralVariant(4, 'moderate');
  const stoneDest = resolveStructuralVariant(1, 'destroyed');
  const intact = resolveStructuralVariant(4, 'intact');
  const debA = resolveDebrisVariant(4, 7);
  const debB = resolveDebrisVariant(4, 7);
  const debStone = resolveDebrisVariant(1, 2);
  assert(
    timberMod?.variantId === 'timber_barricade_dmg_moderate' &&
      stoneDest?.variantId === 'waystone_masonry_dmg_destroyed' &&
      intact === null &&
      debA?.assetFamily === 'debris_splinter_cluster' &&
      debA?.variantId === debB?.variantId &&
      debStone?.assetFamily === 'debris_stone_rubble',
    '2. Structural & debris lookups separated cleanly and deterministic per scarSeed'
  );

  // 3. Shared caching deduplicates repeated loads
  let fetchCount = 0;
  const loaderOk = new FoundryDamageLoader(async () => {
    fetchCount++;
    return {
      ok: true,
      status: 200,
      arrayBuffer: async () => new Uint8Array([0x67, 0x6c, 0x54, 0x46]).buffer,
    };
  });
  const first = await loaderOk.loadVariant(timberMod!);
  const second = await loaderOk.loadVariant(timberMod!);
  assert(
    fetchCount === 1 && first.status === 'loaded' && second.status === 'cached' && first.source === 'foundry_glb',
    '3. Repeated GLB load hits cache cleanly (1 fetch)'
  );

  // 4. Missing (404) & throwing fetches safely fall back to procedural artwork
  const loaderMiss = new FoundryDamageLoader(async () => ({
    ok: false,
    status: 404,
    arrayBuffer: async () => new ArrayBuffer(0),
  }));
  const miss = await loaderMiss.loadVariant(stoneDest!);

  const loaderErr = new FoundryDamageLoader(async () => {
    throw new Error('Network offline');
  });
  const errRes = await loaderErr.loadVariant(debA!);
  assert(
    miss.status === 'fallback_missing' &&
      miss.source === 'procedural_fallback' &&
      errRes.status === 'fallback_error' &&
      errRes.source === 'procedural_fallback',
    '4. Missing (404) and failing fetches fall back cleanly to procedural artwork'
  );

  // 5. Resource disposal clears cache cleanly
  loaderOk.dispose();
  assert(
    loaderOk.getCacheSize() === 0,
    '5. dispose() clears cached entries cleanly'
  );

  console.log(`\nALL ${passed} FOUNDRY DAMAGE LOADER CHECKS PASSED!`);
}

main();
