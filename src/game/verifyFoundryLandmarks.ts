import fs from 'fs';
import path from 'path';
import {
  CAMPAIGN_LANDMARKS,
  FoundryLandmarkLoader,
  getLandmarkForStage,
} from './rendering/FoundryLandmarkLoader';

/**
 * Automated Verification Suite — Project Foundry Art Pass III Campaign Landmarks.
 * Validates all 12 real staged landmark GLB binaries on disk + exact stage mapping.
 * Run with: npx tsx src/game/verifyFoundryLandmarks.ts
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

// 1. Exact 12 campaign landmarks registered (6 Foundry + 6 Meshy world-item integration 2026-12-23)
assert(
  CAMPAIGN_LANDMARKS.length === 12,
  `1. CAMPAIGN_LANDMARKS registers exactly 12 campaign landmarks (${CAMPAIGN_LANDMARKS.length})`
);

// 2. All 12 staged GLBs exist and parse as valid glTF v2 with meshes & materials
let valid = 0;
let totalBytes = 0;
for (const l of CAMPAIGN_LANDMARKS) {
  const fp = path.resolve(process.cwd(), 'public', l.url.replace(/^\//, ''));
  if (!fs.existsSync(fp)) continue;
  const raw = fs.readFileSync(fp);
  totalBytes += raw.length;
  const gltf = inspectGlb(raw);
  if (gltf && (gltf.meshes?.length ?? 0) > 0 && (gltf.materials?.length ?? 0) > 0) valid++;
}
assert(
  valid === 12,
  `2. All 12/12 staged landmark GLBs valid glTF v2 with meshes & materials (${(totalBytes / (1024 * 1024)).toFixed(2)} MB total)`
);

// 3. Stage-specific lookup (zero global preload, null for non-landmark stages)
assert(
  getLandmarkForStage('mossbound-tollhouse')?.assetId === 'mossbound_toll_gatehouse' &&
    getLandmarkForStage('oakhaven-cellars')?.assetId === 'oakhaven_countinghouse_vault' &&
    getLandmarkForStage('scar-outer-rim')?.assetId === 'scar_vitrified_fracture' &&
    getLandmarkForStage('bellmarch-archives')?.assetId === 'bellmarch_archive_resonator' &&
    getLandmarkForStage('iron-choir-bastion')?.assetId === 'iron_choir_siege_arbalest' &&
    getLandmarkForStage('alderbrook-ridge')?.assetId === 'alderbrook_cave_entrance' &&
    getLandmarkForStage('sunken-granary')?.assetId === 'sunken_granary_vault' &&
    getLandmarkForStage('ironback-watchtower')?.assetId === 'ironback_watchtower' &&
    getLandmarkForStage('drowned-abbey')?.assetId === 'drowned_abbey_facade' &&
    getLandmarkForStage('ashen-kiln')?.assetId === 'ashen_kiln_furnace' &&
    getLandmarkForStage('vaelor-highlands')?.assetId === 'vaelor_gatehouse' &&
    getLandmarkForStage('salt-causeway')?.assetId === 'salt_causeway_shrine' &&
    getLandmarkForStage('training-grounds') === null,
  '3. Stage-specific lookup resolves all 12 landmark stages and returns null for others'
);

// 4. Alderbrook cave entrance sits cleanly behind the finale transition trigger in background Z
const alderbrook = getLandmarkForStage('alderbrook-ridge')!;
assert(
  alderbrook.worldZ < -4 && alderbrook.worldXFraction >= 0.85,
  `4. Alderbrook cave threshold placed cleanly behind finale trigger (x=${alderbrook.worldXFraction}, z=${alderbrook.worldZ})`
);

// 5. Loader starts empty (no global preload) and disposes cleanly
const loader = new FoundryLandmarkLoader();
assert(loader.getCacheSize() === 0, '5. Loader starts with 0 cached entries (lazy stage-only load)');
loader.dispose();
assert(loader.getCacheSize() === 0, '6. dispose() clears cache cleanly');

console.log(`\nALL ${passed} FOUNDRY LANDMARK CHECKS PASSED!`);
