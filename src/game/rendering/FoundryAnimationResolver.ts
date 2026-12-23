/**
 * Project Foundry — Art Pass V Integration Groundwork:
 * Extensible, strictly presentation-only animation resolver.
 *
 * Design contract:
 * - The shared simulation (`GameEngine` / `CombatSimulation`) exclusively owns damage,
 *   movement, hit timing, cooldowns, projectiles, targeting, and deterministic replay.
 * - This resolver ONLY maps semantic presentation states to concrete glTF clip names
 *   with explicit fallback chains, playback mode, blend durations, and cosmetic event
 *   markers (audio foley / VFX hints).
 * - Compatible with all existing Art Pass IV exports (`Idle`, `Run`, `Walk`, `Slash`,
 *   `Windup`, `Attack`, `Volley`, `Shockwave`, `Hurt`) and `AlinaCombatV2`.
 */

export type SemanticAnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'windup'
  | 'attack'
  | 'heavyAttack'
  | 'combo'
  | 'guard'
  | 'bellCast'
  | 'signatureSkill'
  | 'volley'
  | 'shockwave'
  | 'dash'
  | 'hurt'
  | 'stagger'
  | 'cast'
  | 'bellStep'
  | 'dead';

export type AnimEventKind =
  | 'footstep'
  | 'swingWhoosh'
  | 'telegraphPeak'
  | 'impactHint'
  | 'castRelease';

export interface AnimEventMarker {
  /** Normalized clip progress in [0, 1]. */
  readonly at: number;
  readonly kind: AnimEventKind;
  readonly label?: string;
}

export interface ClipPlaybackPolicy {
  readonly loop: boolean;
  readonly clampWhenFinished: boolean;
  readonly fadeInSec: number;
  readonly fadeOutSec: number;
  readonly markers?: readonly AnimEventMarker[];
}

export interface ActorAnimationProfile {
  readonly profileId: string;
  /** Semantic state -> ordered fallback chain of lowercased clip names. */
  readonly fallbacks: Partial<Record<SemanticAnimState, readonly string[]>>;
  /** Optional policy overrides per resolved clip name (lowercased). */
  readonly policies?: Record<string, Partial<ClipPlaybackPolicy>>;
}

export interface ResolvedAnimationClip {
  readonly state: SemanticAnimState;
  readonly clipName: string;
  readonly usedFallback: boolean;
  readonly loop: boolean;
  readonly clampWhenFinished: boolean;
  readonly fadeInSec: number;
  readonly fadeOutSec: number;
  readonly markers: readonly AnimEventMarker[];
}

/**
 * Signature-skill clip chain, shared by `signatureSkill` and as the
 * `bellCast` fallback so ringing a bell keeps today's animation until a
 * dedicated BellCast clip ships in the hero GLBs.
 */
const SIGNATURE_SKILL_CHAIN: readonly string[] = [
  'cinderlunge',
  'shieldbreakerslam',
  'volleyofredgap',
  'emberbarrage',
  'hookandreturn',
  'shieldbash',
  'reload',
  'attack',
  'slash',
  'idle',
];

const DEFAULT_FALLBACKS: Record<SemanticAnimState, readonly string[]> = {
  idle: ['idle'],
  walk: ['walk', 'run', 'idle'],
  run: ['run', 'walk', 'idle'],
  windup: ['windup', 'idle'],
  attack: ['attack', 'slash', 'idle'],
  heavyAttack: ['combo', 'heavyattack', 'heavy', 'attack', 'slash', 'idle'],
  combo: ['combo', 'attack', 'slash', 'idle'],
  guard: ['guard', 'idle'],
  // Exact clip name `BellCast` (aliases `BellRing` / `RingBell`); matching is
  // case-insensitive but otherwise exact — `Bell Cast` will not match.
  bellCast: ['bellcast', 'bellring', 'ringbell', ...SIGNATURE_SKILL_CHAIN],
  signatureSkill: SIGNATURE_SKILL_CHAIN,
  volley: ['volley', 'attack', 'slash', 'idle'],
  shockwave: ['shockwave', 'volley', 'attack', 'idle'],
  dash: ['dash', 'bellstep', 'run', 'walk', 'idle'],
  hurt: ['hurt', 'idle'],
  stagger: ['stagger', 'hurt', 'idle'],
  cast: ['cast', 'bellcast', 'bellring', 'ringbell', 'attack', 'slash', 'idle'],
  bellStep: ['bellstep', 'dash', 'run', 'idle'],
  dead: ['dead', 'hurt', 'idle'],
};

const DEFAULT_POLICY: Record<string, ClipPlaybackPolicy> = {
  idle: { loop: true, clampWhenFinished: false, fadeInSec: 0.14, fadeOutSec: 0.14 },
  walk: {
    loop: true,
    clampWhenFinished: false,
    fadeInSec: 0.12,
    fadeOutSec: 0.12,
    markers: [
      { at: 0.25, kind: 'footstep', label: 'left' },
      { at: 0.75, kind: 'footstep', label: 'right' },
    ],
  },
  run: {
    loop: true,
    clampWhenFinished: false,
    fadeInSec: 0.1,
    fadeOutSec: 0.1,
    markers: [
      { at: 0.22, kind: 'footstep', label: 'left' },
      { at: 0.72, kind: 'footstep', label: 'right' },
    ],
  },
  windup: {
    loop: false,
    clampWhenFinished: true,
    fadeInSec: 0.08,
    fadeOutSec: 0.08,
    markers: [{ at: 0.85, kind: 'telegraphPeak' }],
  },
  attack: {
    loop: false,
    clampWhenFinished: true,
    fadeInSec: 0.06,
    fadeOutSec: 0.12,
    markers: [
      { at: 0.22, kind: 'swingWhoosh' },
      { at: 0.45, kind: 'impactHint' },
    ],
  },
  slash: {
    loop: false,
    clampWhenFinished: true,
    fadeInSec: 0.06,
    fadeOutSec: 0.12,
    markers: [
      { at: 0.2, kind: 'swingWhoosh' },
      { at: 0.45, kind: 'impactHint' },
    ],
  },
  volley: {
    loop: false,
    clampWhenFinished: true,
    fadeInSec: 0.06,
    fadeOutSec: 0.12,
    markers: [{ at: 0.5, kind: 'castRelease' }],
  },
  shockwave: {
    loop: false,
    clampWhenFinished: true,
    fadeInSec: 0.06,
    fadeOutSec: 0.14,
    markers: [
      { at: 0.35, kind: 'telegraphPeak' },
      { at: 0.6, kind: 'impactHint' },
    ],
  },
  dash: { loop: false, clampWhenFinished: true, fadeInSec: 0.05, fadeOutSec: 0.1 },
  bellstep: { loop: false, clampWhenFinished: true, fadeInSec: 0.05, fadeOutSec: 0.1 },
  hurt: { loop: false, clampWhenFinished: true, fadeInSec: 0.04, fadeOutSec: 0.12 },
  stagger: { loop: false, clampWhenFinished: true, fadeInSec: 0.06, fadeOutSec: 0.14 },
  dead: { loop: false, clampWhenFinished: true, fadeInSec: 0.08, fadeOutSec: 0.0 },
  combo: {
    loop: false,
    clampWhenFinished: true,
    fadeInSec: 0.05,
    fadeOutSec: 0.12,
    markers: [
      { at: 0.2, kind: 'swingWhoosh' },
      { at: 0.5, kind: 'impactHint' },
      { at: 0.78, kind: 'impactHint' },
    ],
  },
  guard: { loop: true, clampWhenFinished: false, fadeInSec: 0.08, fadeOutSec: 0.1 },
  bellcast: {
    loop: false,
    clampWhenFinished: true,
    fadeInSec: 0.05,
    fadeOutSec: 0.12,
    markers: [{ at: 0.36, kind: 'castRelease' }],
  },
  bellring: {
    loop: false,
    clampWhenFinished: true,
    fadeInSec: 0.05,
    fadeOutSec: 0.12,
    markers: [{ at: 0.36, kind: 'castRelease' }],
  },
  ringbell: {
    loop: false,
    clampWhenFinished: true,
    fadeInSec: 0.05,
    fadeOutSec: 0.12,
    markers: [{ at: 0.36, kind: 'castRelease' }],
  },
  cinderlunge: {
    loop: false,
    clampWhenFinished: true,
    fadeInSec: 0.05,
    fadeOutSec: 0.12,
    markers: [
      { at: 0.25, kind: 'swingWhoosh' },
      { at: 0.55, kind: 'impactHint' },
    ],
  },
  shieldbreakerslam: {
    loop: false,
    clampWhenFinished: true,
    fadeInSec: 0.05,
    fadeOutSec: 0.14,
    markers: [
      { at: 0.35, kind: 'telegraphPeak' },
      { at: 0.6, kind: 'impactHint' },
    ],
  },
  volleyofredgap: {
    loop: false,
    clampWhenFinished: true,
    fadeInSec: 0.05,
    fadeOutSec: 0.12,
    markers: [{ at: 0.5, kind: 'castRelease' }],
  },
  emberbarrage: {
    loop: false,
    clampWhenFinished: true,
    fadeInSec: 0.05,
    fadeOutSec: 0.12,
    markers: [{ at: 0.45, kind: 'castRelease' }],
  },
  hookandreturn: {
    loop: false,
    clampWhenFinished: true,
    fadeInSec: 0.06,
    fadeOutSec: 0.12,
    markers: [
      { at: 0.28, kind: 'swingWhoosh' },
      { at: 0.56, kind: 'impactHint' },
    ],
  },
  shieldbash: {
    loop: false,
    clampWhenFinished: true,
    fadeInSec: 0.05,
    fadeOutSec: 0.12,
    markers: [
      { at: 0.24, kind: 'telegraphPeak' },
      { at: 0.52, kind: 'impactHint' },
    ],
  },
  reload: {
    loop: false,
    clampWhenFinished: true,
    fadeInSec: 0.08,
    fadeOutSec: 0.1,
  },
};

/** Default profile for Art Pass IV equipped Foundry heroes (`Idle`, `Run`, `Slash`). */
export const FOUNDRY_HERO_ANIM_PROFILE: ActorAnimationProfile = {
  profileId: 'foundry-hero-iv',
  fallbacks: {
    walk: ['walk', 'run', 'idle'],
    attack: ['attack', 'slash', 'idle'],
    heavyAttack: ['heavyattack', 'attack', 'slash', 'idle'],
    cast: ['cast', 'attack', 'slash', 'idle'],
  },
};

/** Default profile for Art Pass IV creatures & bosses (`Idle`, `Walk`, `Windup`, `Attack`, `Hurt`, + optional `Volley`/`Shockwave`). */
export const FOUNDRY_CREATURE_ANIM_PROFILE: ActorAnimationProfile = {
  profileId: 'foundry-creature-iv',
  fallbacks: {
    attack: ['attack', 'slash', 'idle'],
    volley: ['volley', 'attack', 'idle'],
    shockwave: ['shockwave', 'volley', 'attack', 'idle'],
  },
};

/**
 * Resolves a semantic animation state against an actor's available clip names (case-insensitive).
 * Returns `null` only if none of the fallback clips exist in `availableClips`.
 */
export function resolveFoundryAnimationClip(
  state: SemanticAnimState,
  availableClips: readonly string[],
  profile?: ActorAnimationProfile
): ResolvedAnimationClip | null {
  const availableSet = new Set(availableClips.map((c) => c.toLowerCase()));
  const chain = profile?.fallbacks[state] ?? DEFAULT_FALLBACKS[state] ?? ['idle'];
  for (let i = 0; i < chain.length; i++) {
    const candidate = chain[i].toLowerCase();
    if (!availableSet.has(candidate)) continue;
    const basePolicy = DEFAULT_POLICY[candidate] ?? {
      loop: candidate === 'idle' || candidate === 'walk' || candidate === 'run',
      clampWhenFinished: candidate !== 'idle' && candidate !== 'walk' && candidate !== 'run',
      fadeInSec: 0.1,
      fadeOutSec: 0.1,
    };
    const override = profile?.policies?.[candidate];
    return {
      state,
      clipName: candidate,
      usedFallback: i > 0,
      loop: override?.loop ?? basePolicy.loop,
      clampWhenFinished: override?.clampWhenFinished ?? basePolicy.clampWhenFinished,
      fadeInSec: override?.fadeInSec ?? basePolicy.fadeInSec,
      fadeOutSec: override?.fadeOutSec ?? basePolicy.fadeOutSec,
      markers: override?.markers ?? basePolicy.markers ?? [],
    };
  }
  return null;
}

/**
 * Returns cosmetic animation event markers crossed between `prevPhase` and `nextPhase`
 * (normalized `[0, 1]`). Returns empty when frozen (`nextPhase <= prevPhase`).
 */
export function collectCrossedAnimMarkers(
  clip: ResolvedAnimationClip,
  prevPhase: number,
  nextPhase: number
): AnimEventMarker[] {
  if (nextPhase <= prevPhase || clip.markers.length === 0) return [];
  const crossed: AnimEventMarker[] = [];
  for (const m of clip.markers) {
    if (m.at > prevPhase && m.at <= nextPhase) {
      crossed.push(m);
    }
  }
  return crossed;
}

/**
 * Computes a simulation-driven clip time in seconds for one-shot actions.
 * Frozen when `actionDuration <= 0` or `simPaused === true`.
 */
export function computeSimDrivenClipTime(
  actionTimer: number,
  actionDuration: number,
  clipDurationSec: number,
  simPaused: boolean,
  prevTimeSec = 0
): number {
  if (simPaused || actionDuration <= 0.001 || clipDurationSec <= 0) {
    return prevTimeSec;
  }
  const phase = Math.max(0, Math.min(0.999, 1 - actionTimer / actionDuration));
  return phase * clipDurationSec;
}
