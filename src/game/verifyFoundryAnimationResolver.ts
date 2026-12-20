import {
  FOUNDRY_CREATURE_ANIM_PROFILE,
  FOUNDRY_HERO_ANIM_PROFILE,
  collectCrossedAnimMarkers,
  computeSimDrivenClipTime,
  resolveFoundryAnimationClip,
} from './rendering/FoundryAnimationResolver';

/**
 * Verification Suite — Project Foundry Art Pass V Animation Resolver Groundwork.
 * Run with: npx tsx src/game/verifyFoundryAnimationResolver.ts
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

const heroClips = ['Idle', 'Run', 'Slash'];
const creatureClips = ['Idle', 'Walk', 'Windup', 'Attack', 'Hurt'];
const inquisitorClips = ['Idle', 'Walk', 'Windup', 'Attack', 'Volley', 'Shockwave', 'Hurt'];

// 1. Hero attack resolves to non-looping Slash fallback
const heroAtk = resolveFoundryAnimationClip('attack', heroClips, FOUNDRY_HERO_ANIM_PROFILE);
assert(
  heroAtk !== null && heroAtk.clipName === 'slash' && heroAtk.usedFallback && !heroAtk.loop && heroAtk.clampWhenFinished,
  '1. Hero attack resolves to non-looping Slash fallback with clampWhenFinished'
);

// 2. Hero walk resolves to looping Run fallback
const heroWalk = resolveFoundryAnimationClip('walk', heroClips, FOUNDRY_HERO_ANIM_PROFILE);
assert(
  heroWalk !== null && heroWalk.clipName === 'run' && heroWalk.loop && heroWalk.usedFallback,
  '2. Hero walk falls back to looping Run clip'
);

// 3. Inquisitor resolves Shockwave directly; standard creature falls back to Attack
const inqShock = resolveFoundryAnimationClip('shockwave', inquisitorClips, FOUNDRY_CREATURE_ANIM_PROFILE);
const stdShock = resolveFoundryAnimationClip('shockwave', creatureClips, FOUNDRY_CREATURE_ANIM_PROFILE);
assert(
  inqShock?.clipName === 'shockwave' && !inqShock.usedFallback && stdShock?.clipName === 'attack' && stdShock.usedFallback,
  '3. Shockwave resolves directly for Inquisitor bosses and falls back to Attack for standard creatures'
);

// 4. Windup is one-shot and clamped to hold pose until execution
const windup = resolveFoundryAnimationClip('windup', creatureClips, FOUNDRY_CREATURE_ANIM_PROFILE);
assert(
  windup !== null && !windup.loop && windup.clampWhenFinished,
  '4. Windup holds final pose until execution (LoopOnce + clampWhenFinished)'
);

// 5. Marker crossing detects cosmetic cues and emits nothing when frozen
const markersMoved = heroAtk ? collectCrossedAnimMarkers(heroAtk, 0.1, 0.5) : [];
const markersFrozen = heroAtk ? collectCrossedAnimMarkers(heroAtk, 0.3, 0.3) : [];
assert(
  markersMoved.length === 2 && markersMoved[0].kind === 'swingWhoosh' && markersMoved[1].kind === 'impactHint' && markersFrozen.length === 0,
  '5. Cosmetic event markers fire cleanly during playback and stay silent when frozen'
);

// 6. Simulation-driven clip time freezes strictly when simPaused is true
const activeT = computeSimDrivenClipTime(0.2, 0.4, 1.0, false, 0.1);
const frozenT = computeSimDrivenClipTime(0.1, 0.4, 1.0, true, activeT);
assert(
  Math.abs(activeT - 0.5) < 0.001 && frozenT === activeT,
  '6. Simulation-driven clip time tracks phase accurately and freezes strictly when paused'
);

// 7. Missing clip set returns null cleanly
assert(
  resolveFoundryAnimationClip('attack', ['UnknownOnly'], FOUNDRY_HERO_ANIM_PROFILE) === null,
  '7. Unmatched clip set returns null cleanly without throwing'
);

console.log(`\nALL ${passed} ART PASS V ANIMATION RESOLVER CHECKS PASSED!`);
