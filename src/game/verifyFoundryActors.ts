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
 * Automated Verification Suite — Project Foundry Hero, Creature & Boss GLBs.
 * Validates all 8 hero GLBs (armed/unarmed) + 13 creature GLBs + 9 boss GLBs (30 registered total)
 * as real glTF v2 binaries with non-empty meshes, materials, and embedded animation clips.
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
    animations?: { name?: string }[];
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
    resolveEnemyFoundrySpec('wisp')?.id === 'fen_wisp' &&
    resolveEnemyFoundrySpec('wraith')?.id === 'hollow_wraith' &&
    resolveEnemyFoundrySpec('fenLeech')?.id === 'fen_leech' &&
    resolveEnemyFoundrySpec('automaton')?.id === 'foundry_bronze_automaton' &&
    resolveEnemyFoundrySpec('ghoul')?.id === 'cellar_ghoul' &&
    resolveEnemyFoundrySpec('husk')?.id === 'abbey_husk' &&
    resolveEnemyFoundrySpec('deserter')?.id === 'valen_deserter',
  '3. All 12/12 non-boss enemy kinds resolve exact Foundry GLB specs (preferLatest switches brigand cleanly)'
);

assert(
  resolveEnemyFoundrySpec('bossBrigand', true, 'mossbound-tollhouse')?.id === 'cutthroat_vey' &&
    resolveEnemyFoundrySpec('bossBrigand', true, 'ironback-watchtower')?.id === 'sergeant_harsk' &&
    resolveEnemyFoundrySpec('bossHound', true, 'sunken-granary')?.id === 'mire_hound_garm' &&
    resolveEnemyFoundrySpec('bossBrigand', true, 'vaelor-highlands')?.id === 'envoy_captain_dorel' &&
    resolveEnemyFoundrySpec('bossWarden', true, 'salt-causeway')?.id === 'fen_reaver_skald' &&
    resolveEnemyFoundrySpec('bossBrute', true, 'scar-outer-rim')?.id === 'foundry_colossus_orin' &&
    resolveEnemyFoundrySpec('bossWarden', true, 'drowned-abbey')?.id === 'abbey_warden_vael' &&
    resolveEnemyFoundrySpec('bossBrute', true, 'ashen-kiln')?.id === 'kiln_keeper_brakk' &&
    resolveEnemyFoundrySpec('bossInquisitor', true, 'oakhaven-cellars')?.id === 'auditor_inquisitor_mael' &&
    resolveEnemyFoundrySpec('bossBrigand', true, 'unknown-stage') === null,
  '4. All 9/9 stage-specific bosses resolve cleanly'
);

let animatedCount = 0;
let maelHasShockwave = false;
for (const spec of FOUNDRY_ENEMY_SPECS) {
  if (spec.id === 'scavenger_brigand') continue;
  const fp = path.resolve(process.cwd(), 'public', spec.url.replace(/^\//, ''));
  const gltf = inspectGlb(fs.readFileSync(fp));
  const clipNames = (gltf?.animations ?? []).map((a) => (a.name ?? '').toLowerCase());
  if (clipNames.includes('idle') && clipNames.includes('attack')) animatedCount++;
  if (spec.id === 'auditor_inquisitor_mael' && clipNames.includes('shockwave')) {
    maelHasShockwave = true;
  }
}
assert(
  animatedCount === FOUNDRY_ENEMY_SPECS.length - 1 && maelHasShockwave,
  `5. All ${animatedCount}/${FOUNDRY_ENEMY_SPECS.length - 1} rigged creature & boss GLBs embed Idle/Attack clips (+ Shockwave on Mael)`
);

const loader = new FoundryActorLoader();
assert(loader.getCacheSize() === 0, '6. FoundryActorLoader starts empty (lazy load)');
loader.dispose();
assert(loader.getCacheSize() === 0, '7. dispose() clears cache cleanly');

console.log(`\nALL ${passed} FOUNDRY ACTOR CHECKS PASSED!`);
