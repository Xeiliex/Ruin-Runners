import type { WorldProp } from './types';

/**
 * Project Volumetric — Stabilization Pass (Section 2)
 * Authoritative Toll-Bell & Secret Entrance State Machine.
 *
 * Cleanly separates three distinct progression states:
 *   1. `unlocked`   — Mechanism (Toll-Bell resonance or Brass Vault Key) has lifted the seal.
 *   2. `opened`     — Visual slab / doorway state is open and passable.
 *   3. `discovered` — Secret discovery credit (`secretsFound`) awarded EXACTLY ONCE upon entry.
 */

export const TOLLHOUSE_POSTERN_DOOR_ID = 'tollhouse_postern_cave';
export const TOLLHOUSE_VAULT_DOOR_ID = 'tollhouse_reliquary_vault';
export const TOLLHOUSE_CRYPT_DOOR_ID = 'tollhouse_under_crypt';

export interface TollBellUnlockResult {
  linkedDoor: WorldProp | null;
  newlyUnlocked: boolean;
}

export interface SecretDoorInteractionResult {
  action: 'blocked_bell' | 'blocked_key' | 'enter';
  consumeKey: boolean;
  awardDiscovery: boolean;
  feedbackToast?: string;
}

/**
 * Unlocks ONLY the specific secret entrance matched by `bellProp.targetDoorId`.
 * Never modifies unrelated secret doors or key-operated vaults, and never prematurely
 * marks `discovered = true` so discovery credit is awarded cleanly when entering.
 */
export function applyTollBellUnlock(
  bellProp: WorldProp,
  props: readonly WorldProp[]
): TollBellUnlockResult {
  if (!bellProp.targetDoorId) {
    return { linkedDoor: null, newlyUnlocked: false };
  }
  const linked = props.find(
    (p) => p.kind === 'secretDoor' && p.doorId === bellProp.targetDoorId
  );
  if (!linked) {
    return { linkedDoor: null, newlyUnlocked: false };
  }

  // Never bypass a key-locked vault via a bell mechanism
  if (linked.requiresKey) {
    return { linkedDoor: linked, newlyUnlocked: false };
  }

  const newlyUnlocked = !linked.unlocked;
  if (newlyUnlocked) {
    linked.unlocked = true;
    linked.opened = true;
  }
  return { linkedDoor: linked, newlyUnlocked };
}

/**
 * Evaluates a player interaction attempt on any `secretDoor` prop.
 * Guarantees:
 * - Bell-sealed entrances cannot be entered until unlocked by their linked Toll-Bell.
 * - Key-locked vaults consume exactly 1 key on first unlock.
 * - Discovery credit (`awardDiscovery`) fires strictly once per entrance even across re-entries.
 */
export function resolveSecretDoorInteraction(
  doorProp: WorldProp,
  keysHeld: number
): SecretDoorInteractionResult {
  const needsBell = Boolean(doorProp.requiresBell);
  const needsKey = doorProp.requiresKey === true;
  const isUnlocked = Boolean(doorProp.unlocked) || (!needsBell && !needsKey && doorProp.opened);

  if (!isUnlocked && needsBell) {
    return {
      action: 'blocked_bell',
      consumeKey: false,
      awardDiscovery: false,
      feedbackToast:
        'Sealed by Brasswright Resonance! Attack or press [F / A] at the Mossbound Toll-Bell nearby.',
    };
  }

  if (!isUnlocked && needsKey && keysHeld <= 0) {
    return {
      action: 'blocked_key',
      consumeKey: false,
      awardDiscovery: false,
      feedbackToast: 'Sealed Vault Locked! Climb the Sky-Balconies for the Brass Vault Key.',
    };
  }

  const consumeKey = !isUnlocked && needsKey;
  doorProp.unlocked = true;
  doorProp.opened = true;

  const awardDiscovery = !doorProp.discovered;
  if (awardDiscovery) {
    doorProp.discovered = true;
  }

  return {
    action: 'enter',
    consumeKey,
    awardDiscovery,
  };
}

/** Accurate keyboard (`[F]`) and controller (`[A]`) prompt for any secret entrance. */
export function getSecretDoorPrompt(doorProp: WorldProp, keysHeld: number): string {
  const doorName = doorProp.roomLabel ?? 'Secret Vault';
  const needsBell = Boolean(doorProp.requiresBell);
  const needsKey = doorProp.requiresKey === true;
  const isUnlocked = Boolean(doorProp.unlocked) || (!needsBell && !needsKey && doorProp.opened);

  if (isUnlocked) {
    return doorProp.discovered
      ? `Press [F / A] to Re-Enter ${doorName}`
      : `Press [F / A] to Enter ${doorName} (Unsealed!)`;
  }
  if (needsBell) {
    return `Sealed ${doorName} — Ring the Mossbound Toll-Bell nearby [Attack / F / A]`;
  }
  if (needsKey) {
    return keysHeld > 0
      ? `Press [F / A] to Unlock ${doorName}! (Consumes 1 Brass Key)`
      : `Locked ${doorName} — Find the Brass Vault Key on the Sky-Balconies!`;
  }
  return `Press [F / A] to Enter ${doorName} (Secret Chamber!)`;
}

/** Accurate keyboard (`[F]`) and controller (`[A]`) prompt for the Mossbound Toll-Bell. */
export function getTollBellPrompt(
  bellProp: WorldProp,
  props: readonly WorldProp[]
): string {
  const linked = bellProp.targetDoorId
    ? props.find((p) => p.kind === 'secretDoor' && p.doorId === bellProp.targetDoorId)
    : undefined;
  if (linked && !linked.unlocked) {
    return 'Attack or Press [F / A] to Ring Mossbound Toll-Bell (Unseals Postern Cave!)';
  }
  return 'Attack or Press [F / A] to Ring Mossbound Toll-Bell (Harmonic Shockwave)';
}
