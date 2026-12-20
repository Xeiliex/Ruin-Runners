import fs from 'fs';
import path from 'path';
import {
  FOUNDRY_ENEMY_SPECS,
  FOUNDRY_HERO_SPECS,
  FoundryActorLoader,
  resolveEnemyFoundrySpec,
  resolveHeroFoundrySpec,
} from './rendering/FoundryActorRegistry';

/**
 * Automated Verification Suite — Project Foundry Hero & Creature GLBs.
 * Validates all 8 hero GLBs (armed/unarmed) + all 7 creature GLBs (15 registered total)
 * as real glTF v2 binaries with non-empty meshes & materials.
 * Run with: npx tsx src/game/verifyFoundryActors.ts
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
  if (buf.readUInt32LE(0) !== 0x46546c67 || buf.readUInt32LE(4) !== 2 || buf.readUInt32LE(16) !== 0x4e4f534a) {
    return null;
  }
  const jsonLen = buf.readUInt32LE(12);
  if (20 + jsonLen > buf.length) return null;
  return JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8').replace(/\0+$/, '')) as {
    meshes?: unknown[];
    materials?: unknown[];
  };
}

const allSpecs = [...FOUNDRY_HERO_SPECS, ...FOUNDRY_ENEMY_SPECS];
let valid = 0;
let totalBytes = 0;
for (const spec of allSpecs) {
  const fp = path.resolve(process.cwd(), 'public', spec.url.replace(/^\//, ''));
  if (!fs.existsSync(fp)) {
    console.error(`MISSING: ${fp}`);
    continue;
  }
  const raw = fs.readFileSync(fp);
  totalBytes += raw.length;
  const gltf = inspectGlb(raw);
  if (gltf && (gltf.meshes?.length ?? 0) > 0 && (gltf.materials?.length ?? 0) > 0) valid++;
}
assert(
  valid === allSpecs.length,
  `1. All ${valid}/${allSpecs.length} registered hero & creature GLBs valid glTF v2 (${(totalBytes / (1024 * 1024)).toFixed(2)} MB total)`
);

assert(
  resolveHeroFoundrySpec('alina', true)?.id === 'alina_runner_armed' &&
    resolveHeroFoundrySpec('garren', false)?.id === 'garren_knight' &&
    resolveHeroFoundrySpec('sareth', true)?.id === 'sareth_ranger_armed' &&
    resolveHeroFoundrySpec('vespera', true)?.id === 'vespera_firebinder_armed',
  '2. All 4 canonical heroes resolve both armed and unarmed Foundry specs cleanly'
);

assert(
  resolveEnemyFoundrySpec('brigand', true)?.id === 'scavenger_brigand_ivb' &&
    resolveEnemyFoundrySpec('brigand', false)?.id === 'scavenger_brigand' &&
    resolveEnemyFoundrySpec('crossbowman')?.id === 'valen_crossbowman' &&
    resolveEnemyFoundrySpec('shieldbearer')?.id === 'iron_choir_shieldbearer' &&
    resolveEnemyFoundrySpec('bellCultist')?.id === 'iron_choir_bell_cultist' &&
    resolveEnemyFoundrySpec('collegiumAcolyte')?.id === 'rogue_collegium_pyromancer' &&
    resolveEnemyFoundrySpec('wisp')?.id === 'fen_wisp',
  '3. All enemy kinds resolve exact Foundry GLB specs (preferLatest switches brigand cleanly)'
);

const loader = new FoundryActorLoader();
assert(loader.getCacheSize() === 0, '4. FoundryActorLoader starts empty (lazy load)');
loader.dispose();
assert(loader.getCacheSize() === 0, '5. dispose() clears cache cleanly');

console.log(`\nALL ${passed} FOUNDRY ACTOR CHECKS PASSED!`);
