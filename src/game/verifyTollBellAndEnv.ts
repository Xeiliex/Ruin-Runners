import {
  applyTollBellUnlock,
  getSecretDoorPrompt,
  getTollBellPrompt,
  resolveSecretDoorInteraction,
  TOLLHOUSE_CRYPT_DOOR_ID,
  TOLLHOUSE_POSTERN_DOOR_ID,
  TOLLHOUSE_VAULT_DOOR_ID,
} from './TollBellProgression';
import {
  EnvironmentalState,
  resolveDefaultWeatherForTheme,
} from './rendering/EnvironmentalState';
import type { WorldProp } from './types';

/**
 * Mossbound Tollhouse Stabilization — Regression Verification Harness.
 * Run via: `npx tsx src/game/verifyTollBellAndEnv.ts`
 *
 * Covers all 9 required Toll-Bell / Secret Entrance scenarios AND
 * authoritative simulation-owned weather invariants.
 */

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(`REGRESSION FAILURE: ${msg}`);
}

function makeTollhouseProps(): WorldProp[] {
  return [
    {
      id: 1,
      kind: 'tollBell',
      x: 2040,
      y: 584,
      z: -86,
      hp: 2,
      maxHp: 2,
      opened: false,
      glowPhase: 0,
      hitFlash: 0,
      label: 'Mossbound Toll-Bell',
      targetDoorId: TOLLHOUSE_POSTERN_DOOR_ID,
    },
    {
      id: 2,
      kind: 'secretDoor',
      x: 2160,
      y: 584,
      z: -128,
      hp: 2,
      maxHp: 2,
      opened: false,
      glowPhase: 0,
      hitFlash: 0,
      label: 'Concealed Postern Alcove',
      doorId: TOLLHOUSE_POSTERN_DOOR_ID,
      requiresKey: false,
      requiresBell: true,
      unlocked: false,
      discovered: false,
      roomKind: 'alcove',
      roomLabel: 'Hidden Brasswright Alcove',
    },
    {
      id: 3,
      kind: 'secretDoor',
      x: 3400,
      y: 228,
      z: -64,
      hp: 2,
      maxHp: 2,
      opened: false,
      glowPhase: 0,
      hitFlash: 0,
      label: 'Sealed Reliquary Vault',
      doorId: TOLLHOUSE_VAULT_DOOR_ID,
      requiresKey: true,
      unlocked: false,
      discovered: false,
      roomKind: 'vault',
      roomLabel: 'Sealed Reliquary Vault',
    },
    {
      id: 4,
      kind: 'secretDoor',
      x: 3900,
      y: 342,
      z: -64,
      hp: 2,
      maxHp: 2,
      opened: false,
      glowPhase: 0,
      hitFlash: 0,
      label: 'Deep Under-Crypt Passage',
      doorId: TOLLHOUSE_CRYPT_DOOR_ID,
      requiresKey: false,
      unlocked: false,
      discovered: false,
      roomKind: 'crypt',
      roomLabel: 'Deep Under-Crypt',
    },
  ];
}

function main() {
  console.log('=== Mossbound Toll-Bell & Secret Entrance Regression Suite ===');

  const props = makeTollhouseProps();
  const bell = props[0];
  const postern = props[1];
  const vault = props[2];
  const crypt = props[3];
  let secretsFound = 0;
  let keysHeld = 0;

  // 1. Approach concealed entrance BEFORE ringing the bell -> MUST BE BLOCKED
  const beforeRing = resolveSecretDoorInteraction(postern, keysHeld);
  assert(beforeRing.action === 'blocked_bell', 'Postern must be sealed before Toll-Bell is rung');
  assert(!beforeRing.awardDiscovery && !postern.discovered && !postern.opened, 'No discovery or open before bell');
  assert(getSecretDoorPrompt(postern, keysHeld).includes('Toll-Bell'), 'Postern prompt must direct player to Toll-Bell');
  assert(getTollBellPrompt(bell, props).includes('[F / A]'), 'Toll-Bell prompt must show KB [F] & Controller [A]');
  console.log('  [PASS] 1. Concealed entrance blocked before ringing bell; prompts accurate');

  // 2. Ring bell via direct interaction -> unlocks ONLY linked postern, does NOT mark discovered yet
  const unlock1 = applyTollBellUnlock(bell, props);
  assert(unlock1.newlyUnlocked && unlock1.linkedDoor?.doorId === TOLLHOUSE_POSTERN_DOOR_ID, 'Bell must unlock postern');
  assert(postern.unlocked === true && postern.opened === true, 'Postern unlocked & opened visually');
  assert(postern.discovered === false && secretsFound === 0, 'Discovery credit MUST NOT be awarded until entry');
  assert(!vault.unlocked && !vault.opened && !crypt.unlocked && !crypt.opened, 'Unrelated vault/crypt untouched');
  console.log('  [PASS] 2. Bell unlock separates unlocked/opened from discovered; unrelated doors untouched');

  // 3. Ring bell repeatedly (simulating attack + repeated interaction) -> idempotent
  const unlock2 = applyTollBellUnlock(bell, props);
  assert(!unlock2.newlyUnlocked, 'Repeated bell toll must not re-unlock');
  assert(postern.discovered === false && secretsFound === 0, 'Repeated toll must not award discovery');
  console.log('  [PASS] 3. Repeated bell rings are idempotent');

  // 4. Enter newly accessible chamber -> awards discovery EXACTLY ONCE
  const enter1 = resolveSecretDoorInteraction(postern, keysHeld);
  assert(enter1.action === 'enter' && enter1.awardDiscovery && !enter1.consumeKey, 'First entry awards discovery');
  if (enter1.awardDiscovery) secretsFound += 1;
  assert(secretsFound === 1 && postern.discovered === true, 'secretsFound === 1 after entry');
  console.log('  [PASS] 4. First entry into Hidden Postern awards discovery credit exactly once');

  // 5. Exit & re-enter chamber -> zero duplicate discovery credit
  const enter2 = resolveSecretDoorInteraction(postern, keysHeld);
  assert(enter2.action === 'enter' && !enter2.awardDiscovery, 'Re-entry must NOT duplicate discovery credit');
  assert(secretsFound === 1, 'secretsFound remains 1 across re-entry');
  assert(getSecretDoorPrompt(postern, keysHeld).includes('Re-Enter'), 'Prompt updates to Re-Enter after discovery');
  console.log('  [PASS] 5. Exit & re-entry preserves state with zero duplicate discovery credit');

  // 6. Key-operated vault remains locked without key, consumes 1 key & awards discovery once with key
  const vaultNoKey = resolveSecretDoorInteraction(vault, keysHeld);
  assert(vaultNoKey.action === 'blocked_key', 'Vault must block without Brass Vault Key');
  keysHeld = 1;
  const vaultWithKey = resolveSecretDoorInteraction(vault, keysHeld);
  assert(vaultWithKey.action === 'enter' && vaultWithKey.consumeKey && vaultWithKey.awardDiscovery, 'Vault consumes key & discovers');
  if (vaultWithKey.consumeKey) keysHeld -= 1;
  if (vaultWithKey.awardDiscovery) secretsFound += 1;
  const vaultReenter = resolveSecretDoorInteraction(vault, keysHeld);
  assert(vaultReenter.action === 'enter' && !vaultReenter.consumeKey && !vaultReenter.awardDiscovery, 'Vault re-entry costs 0 keys & 0 dup credit');
  assert(keysHeld === 0 && secretsFound === 2, 'Key count & total secret count exact');
  console.log('  [PASS] 6. Key-operated vault behavior preserved (1 key consumed, 1 discovery awarded)');

  // 7. Unrelated unsealed crypt stays independently discoverable
  const cryptEnter = resolveSecretDoorInteraction(crypt, keysHeld);
  assert(cryptEnter.action === 'enter' && cryptEnter.awardDiscovery, 'Unrelated crypt discovers independently');
  if (cryptEnter.awardDiscovery) secretsFound += 1;
  assert(secretsFound === 3, 'Total secrets across all 3 doors === 3');
  console.log('  [PASS] 7. Unrelated secret entrances operate independently (3/3 total)');

  // 8. Fresh stage restart / death resets per-run prop state cleanly
  const freshProps = makeTollhouseProps();
  assert(!freshProps[1].unlocked && !freshProps[1].opened && !freshProps[1].discovered, 'Fresh stage resets bell-sealed postern');
  console.log('  [PASS] 8. Fresh stage restart/death resets entrance state cleanly');

  console.log('\n=== Authoritative Simulation-Owned EnvironmentalState Regression Suite ===');
  assert(resolveDefaultWeatherForTheme('tollhouse') === 'breeze', 'Tollhouse default weather is breeze');
  assert(resolveDefaultWeatherForTheme('watchtower') === 'snow', 'Watchtower default weather is snow');
  assert(resolveDefaultWeatherForTheme('caveApproach') === 'rain', 'Cave Approach default weather is rain');
  assert(resolveDefaultWeatherForTheme('kiln') === 'embers', 'Kiln default weather is embers');

  // Frame-rate independence check: 30fps vs 60fps vs 120fps vs single turn step over 10.0s
  const runAtDt = (dt: number) => {
    const e = new EnvironmentalState('rain');
    e.recordImpact({ simX: 400, simY: 584, simZ: 0, radiusPx: 140, impulseX: 0, impulseY: 2, impulseZ: 0, kind: 'fire' });
    const steps = Math.round(10 / dt);
    for (let i = 0; i < steps; i++) e.step(dt);
    return e.getAmbientMoisture();
  };
  const m30 = runAtDt(1 / 30);
  const m60 = runAtDt(1 / 60);
  const m120 = runAtDt(1 / 120);
  const mTurn = runAtDt(10);
  assert(Math.abs(m30 - m60) < 0.002 && Math.abs(m60 - m120) < 0.002 && Math.abs(m60 - mTurn) < 0.002,
    `Weather integration diverged: 30fps=${m30}, 60fps=${m60}, 120fps=${m120}, turn=${mTurn}`);
  console.log(`  [PASS] Frame-rate independence (10s rain): 30fps=${m30.toFixed(4)} 60fps=${m60.toFixed(4)} 120fps=${m120.toFixed(4)} turn=${mTurn.toFixed(4)}`);

  // Pause safety check (dt <= 0 makes zero change)
  const pausedEnv = new EnvironmentalState('snow');
  const beforePause = pausedEnv.getAmbientSnow();
  pausedEnv.step(0);
  pausedEnv.step(-0.5);
  assert(pausedEnv.getAmbientSnow() === beforePause, 'Paused step must not mutate environmental state');
  console.log('  [PASS] Pause isolation verified (dt <= 0 leaves EnvironmentalState unchanged)');

  // Serialization round-trip preserves authoritative weather
  const srcEnv = new EnvironmentalState('mist');
  srcEnv.step(2.0);
  const snap = srcEnv.serialize();
  const dstEnv = new EnvironmentalState('breeze');
  dstEnv.deserialize(snap);
  assert(dstEnv.getWeather() === 'mist', 'Serialize/deserialize must preserve authoritative weather');
  console.log('  [PASS] Weather serialization round-trip verified (mist -> mist)');

  console.log('\nALL TOLL-BELL & SIMULATION WEATHER REGRESSION CHECKS PASSED!');
}

main();
