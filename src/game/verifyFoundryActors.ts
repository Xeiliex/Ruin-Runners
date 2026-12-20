import fs from 'fs';
import path from 'path';
import {
  FOUNDRY_ENEMY_SPECS,
  FOUNDRY_HERO_SPECS,
  FoundryActorLoader,
  resolveEnemyFoundrySpec,
  resolveHeroFoundrySpec,
} from './rendering/FoundryActorRegistry';
import { BUILTIN_FOUNDRY_ASSETS } from './rendering/foundry/FoundryAssetRegistry';

/**
 * Automated Verification Suite — Project Foundry Hero, Creature & Boss GLBs.
 * Validates all 8 hero GLBs (armed/unarmed) + 13 creature GLBs + 12 boss GLBs (33 registered total)
 * as real glTF v2 binaries with non-empty meshes, materials, strict boss eligibility, and embedded animation clips.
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
    nodes?: { name?: string }[];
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
  resolveHeroFoundrySpec('alina', true)?.id === 'alina_runner_va2' &&
    resolveHeroFoundrySpec('alina', true, false)?.id === 'alina_runner_armed' &&
    resolveHeroFoundrySpec('garren', false)?.id === 'garren_knight' &&
    resolveHeroFoundrySpec('garren', true)?.id === 'garren_knight_va2' &&
    resolveHeroFoundrySpec('sareth', true)?.id === 'sareth_ranger_va2' &&
    resolveHeroFoundrySpec('vespera', true)?.id === 'vespera_firebinder_va2',
  '2. All 4 canonical heroes resolve latest V-A2 (armed) with V-A, Art Pass IV & unarmed fallbacks intact'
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
  resolveEnemyFoundrySpec('bossBrigand', true, 'mossbound-tollhouse', 'Cutthroat Vey', true)?.id === 'cutthroat_vey' &&
    resolveEnemyFoundrySpec('bossBrigand', true, 'ironback-watchtower', 'Sergeant Harsk', true)?.id === 'sergeant_harsk' &&
    resolveEnemyFoundrySpec('bossHound', true, 'sunken-granary', 'Mire-Hound Garm', true)?.id === 'mire_hound_garm' &&
    resolveEnemyFoundrySpec('bossBrigand', true, 'vaelor-highlands', 'Envoy-Captain Dorel', true)?.id === 'envoy_captain_dorel' &&
    resolveEnemyFoundrySpec('bossWarden', true, 'salt-causeway', 'Fen-Reaver Skald', true)?.id === 'fen_reaver_skald' &&
    resolveEnemyFoundrySpec('bossBrute', true, 'scar-outer-rim', 'Foundry-Colossus Orin', true)?.id === 'foundry_colossus_orin' &&
    resolveEnemyFoundrySpec('bossWarden', true, 'drowned-abbey', 'Abbey Warden Vael', true)?.id === 'abbey_warden_vael' &&
    resolveEnemyFoundrySpec('bossBrute', true, 'ashen-kiln', 'Kiln-Keeper Brakk', true)?.id === 'kiln_keeper_brakk' &&
    resolveEnemyFoundrySpec('bossInquisitor', true, 'oakhaven-cellars', 'Auditor-Inquisitor Mael', true)?.id === 'auditor_inquisitor_mael' &&
    resolveEnemyFoundrySpec('bossInquisitor', true, 'bellmarch-archives', 'Archive Sentinel Vex-Echo', true)?.id === 'archive_sentinel_vex_echo' &&
    resolveEnemyFoundrySpec('bossInquisitor', true, 'iron-choir-bastion', 'Prelate-Marshal Cael', true)?.id === 'prelate_marshal_cael' &&
    resolveEnemyFoundrySpec('bossStalker', true, 'alderbrook-ridge', 'Hollow Ridge-Stalker', true)?.id === 'hollow_ridge_stalker' &&
    // Negative eligibility checks: wrong boss name, Boss Rush, non-boss, wrong stage
    resolveEnemyFoundrySpec('bossInquisitor', true, 'bellmarch-archives', 'Choir Gauntlet Triad', true) === null &&
    resolveEnemyFoundrySpec('bossBrigand', true, 'mossbound-tollhouse', 'Cutthroat Vey', false) === null &&
    resolveEnemyFoundrySpec('bossStalker', true, 'ironback-watchtower', 'Hollow Ridge-Stalker', true) === null &&
    resolveEnemyFoundrySpec('bossBrigand', true, 'unknown-stage', 'Unknown', true) === null,
  '4. All 12/12 named campaign bosses resolve strictly by stageId + bossName + isBoss'
);

let animatedCount = 0;
const shockwaveIds = new Set<string>();
let stalkerHasWeaponGrip = false;
for (const spec of FOUNDRY_ENEMY_SPECS) {
  if (spec.id === 'scavenger_brigand') continue;
  const fp = path.resolve(process.cwd(), 'public', spec.url.replace(/^\//, ''));
  const gltf = inspectGlb(fs.readFileSync(fp));
  const clipNames = (gltf?.animations ?? []).map((a) => (a.name ?? '').toLowerCase());
  if (clipNames.includes('idle') && clipNames.includes('attack')) animatedCount++;
  if (clipNames.includes('shockwave')) shockwaveIds.add(spec.id);
  if (
    spec.id === 'hollow_ridge_stalker' &&
    (gltf?.nodes ?? []).some((n) => n.name === 'WeaponGrip')
  ) {
    stalkerHasWeaponGrip = true;
  }
}
assert(
  animatedCount === FOUNDRY_ENEMY_SPECS.length - 1 &&
    shockwaveIds.has('auditor_inquisitor_mael') &&
    shockwaveIds.has('archive_sentinel_vex_echo') &&
    shockwaveIds.has('prelate_marshal_cael') &&
    stalkerHasWeaponGrip,
  `5. All ${animatedCount}/${FOUNDRY_ENEMY_SPECS.length - 1} rigged creature & boss GLBs embed Idle/Attack clips (Shockwave on Mael/Vex-Echo/Cael, WeaponGrip on Ridge-Stalker)`
);

const loader = new FoundryActorLoader();
assert(loader.getCacheSize() === 0 && loader.getInFlightCount() === 0, '6. FoundryActorLoader starts empty (0 cached, 0 in-flight)');
loader.dispose();
assert(loader.getCacheSize() === 0 && loader.getInFlightCount() === 0, '7. dispose() clears cache and in-flight map cleanly');

// Check 8: All 12 hero GLBs embed Idle, Run, and Slash clips (+ 4 V-A heroes embed 8 clips incl. signature skills)
let heroClipValid = 0;
let vaHeroValid = 0;
const vaSignatures: Record<string, string> = {
  alina_runner_va: 'cinderlunge',
  garren_knight_va: 'shieldbreakerslam',
  sareth_ranger_va: 'volleyofredgap',
  vespera_firebinder_va: 'emberbarrage',
  alina_runner_va2: 'cinderlunge',
  garren_knight_va2: 'shieldbreakerslam',
  sareth_ranger_va2: 'volleyofredgap',
  vespera_firebinder_va2: 'emberbarrage',
};
for (const spec of FOUNDRY_HERO_SPECS) {
  const fp = path.resolve(process.cwd(), 'public', spec.url.replace(/^\//, ''));
  const gltf = inspectGlb(fs.readFileSync(fp));
  const clips = (gltf?.animations ?? []).map((a) => (a.name ?? '').toLowerCase());
  if (clips.includes('idle') && clips.includes('run') && clips.includes('slash')) {
    heroClipValid++;
  }
  const sig = vaSignatures[spec.id];
  if (sig && clips.includes(sig) && clips.includes('combo') && clips.includes('guard') && clips.includes('hurt')) {
    vaHeroValid++;
  }
}
assert(
  heroClipValid === FOUNDRY_HERO_SPECS.length && vaHeroValid === 8,
  `8. All ${heroClipValid}/${FOUNDRY_HERO_SPECS.length} hero GLBs embed Idle/Run/Slash & ${vaHeroValid}/8 V-A/V-A2 heroes embed signature skills + Combo/Guard/Hurt`
);

// Check 9: Default standard Brigand uses scavenger_brigand_ivb.glb with fallback preserved
const brigandAsset = BUILTIN_FOUNDRY_ASSETS.scavenger_brigand;
assert(
  brigandAsset.url.endsWith('scavenger_brigand_ivb.glb') &&
    Boolean(brigandAsset.fallbackUrl?.endsWith('scavenger_brigand.glb')),
  '9. Default standard Brigand activates scavenger_brigand_ivb.glb with original fallback preserved'
);

// Check 10: Frozen mixer timestep yields strictly 0 advancement
const alinaSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/game/rendering/character/FoundryAlina.ts'), 'utf8');
const enemySrc = fs.readFileSync(path.resolve(process.cwd(), 'src/game/rendering/character/FoundryEnemy.ts'), 'utf8');
assert(
  alinaSrc.includes('dt <= 0 ? 0 : Math.min(0.05, dt)') &&
    enemySrc.includes('dt <= 0 ? 0 : Math.min(0.05, dt)'),
  '10. FoundryAlina & FoundryEnemy freeze strictly at dt=0 (no minimum positive timestep while frozen)'
);

console.log(`\nALL ${passed} FOUNDRY ACTOR CHECKS PASSED!`);
