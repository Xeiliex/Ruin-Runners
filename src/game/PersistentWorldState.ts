import type { VoxelMaterialId } from './rendering/voxel/VoxelTypes';

/**
 * Project Volumetric — Volume VI: Echoes (Phase I — The World Remembers)
 *
 * Sparse, simulation-owned persistent environmental state layer.
 * Stores ONLY meaningful deltas relative to authored stage geometry so untouched
 * areas require zero extra storage.
 *
 * Key guarantees:
 *  - Stable composite keys: `${worldId}:${stageId}:${roomId}:${targetId}`
 *    (never renderer instance IDs, array indices, or dynamic runtime IDs).
 *  - Explicit 5-tier lifetime classification (`transient`, `temporary`,
 *    `encounter`, `persistent`, `recoverable`). Temporary effects are never
 *    promoted to durable persistent storage.
 *  - Deterministic sorted JSON serialization (`version: 1`).
 *  - Logical simulation time only (no wall-clock / offline recovery).
 *  - Safe legacy save migration & slot isolation.
 */

export type PersistenceClass =
  | 'transient'
  | 'temporary'
  | 'encounter'
  | 'persistent'
  | 'recoverable';

export type RecoveryPolicy =
  | 'never'
  | 'on_stage_restart'
  | 'on_death_retry'
  | 'manual_reset';

export type PersistentEntityKind =
  | 'timber_barricade'
  | 'masonry'
  | 'resource_pickup'
  | 'secret_entrance';

export interface PersistentEntityRecord {
  version: 1;
  worldId: string;
  stageId: string;
  roomId: string;
  targetId: string;
  kind: PersistentEntityKind;
  materialId: VoxelMaterialId;
  authoredState: string;
  currentState: string;
  hp?: number;
  maxHp?: number;
  structuralDamage?: number;
  /** Whether physical collision obstruction remains active (false once destroyed/open). */
  collisionBlocked?: boolean;
  unlocked?: boolean;
  opened?: boolean;
  discovered?: boolean;
  rewardClaimed?: boolean;
  logicalTimestampSec: number;
  classification: PersistenceClass;
  recoveryPolicy: RecoveryPolicy;
}

export interface SerializedPersistentWorld {
  version: 1;
  slotId: string;
  records: PersistentEntityRecord[];
}

export interface PersistentStorageStats {
  modifiedEntities: number;
  serializedBytes: number;
  lastSerializeMs: number;
  lastRestoreMs: number;
}

export function makePersistentKey(
  worldId: string,
  stageId: string,
  roomId: string,
  targetId: string
): string {
  return `${worldId}:${stageId}:${roomId}:${targetId}`;
}

function isValidRecord(r: unknown): r is PersistentEntityRecord {
  if (!r || typeof r !== 'object') return false;
  const rec = r as Partial<PersistentEntityRecord>;
  return (
    rec.version === 1 &&
    typeof rec.worldId === 'string' &&
    rec.worldId.length > 0 &&
    typeof rec.stageId === 'string' &&
    rec.stageId.length > 0 &&
    typeof rec.roomId === 'string' &&
    rec.roomId.length > 0 &&
    typeof rec.targetId === 'string' &&
    rec.targetId.length > 0 &&
    typeof rec.currentState === 'string' &&
    typeof rec.authoredState === 'string'
  );
}

export class PersistentWorldState {
  private readonly records = new Map<string, PersistentEntityRecord>();
  private slotId: string;
  private lastSerializeMs = 0;
  private lastRestoreMs = 0;
  private lastSerializedBytes = 0;

  constructor(slotId = 'default') {
    this.slotId = slotId;
  }

  public getSlotId(): string {
    return this.slotId;
  }

  public getRecord(
    worldId: string,
    stageId: string,
    roomId: string,
    targetId: string
  ): PersistentEntityRecord | undefined {
    const rec = this.records.get(makePersistentKey(worldId, stageId, roomId, targetId));
    return rec ? { ...rec } : undefined;
  }

  /**
   * Records a delta relative to the authored environment.
   * Rejects `transient`, `temporary`, and `encounter` classifications so short-lived
   * combat effects never leak into durable world persistence.
   * Overwriting an existing key keeps storage strictly bounded (no growth on repeat edits).
   */
  public recordChange(input: Omit<PersistentEntityRecord, 'version'>): boolean {
    if (
      input.classification !== 'persistent' &&
      input.classification !== 'recoverable'
    ) {
      return false;
    }
    if (!input.worldId || !input.stageId || !input.roomId || !input.targetId) {
      return false;
    }
    const key = makePersistentKey(input.worldId, input.stageId, input.roomId, input.targetId);
    // If restored back to authored state with no claimed reward/discovery, prune to stay sparse!
    if (
      input.currentState === input.authoredState &&
      !input.rewardClaimed &&
      !input.discovered
    ) {
      this.records.delete(key);
      return true;
    }
    this.records.set(key, {
      version: 1,
      ...input,
    });
    return true;
  }

  /** Returns all modified records matching a stage (optionally narrowed to a room). */
  public getStageRecords(stageId: string, roomId?: string): PersistentEntityRecord[] {
    const out: PersistentEntityRecord[] = [];
    for (const rec of this.records.values()) {
      if (rec.stageId !== stageId) continue;
      if (roomId && rec.roomId !== roomId) continue;
      out.push({ ...rec });
    }
    return out;
  }

  /** Applies death/retry recovery policy without erasing `never`-recover persistent changes. */
  public applyRecoveryPolicy(policy: RecoveryPolicy) {
    for (const [key, rec] of this.records.entries()) {
      if (rec.recoveryPolicy === policy) {
        this.records.delete(key);
      }
    }
  }

  public getModifiedCount(): number {
    return this.records.size;
  }

  public clear() {
    this.records.clear();
  }

  /** Deterministic sorted JSON serialization (stable ordering independent of insertion order). */
  public serialize(): SerializedPersistentWorld {
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const sorted = Array.from(this.records.entries())
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([, rec]) => ({ ...rec }));
    const payload: SerializedPersistentWorld = {
      version: 1,
      slotId: this.slotId,
      records: sorted,
    };
    const json = JSON.stringify(payload);
    this.lastSerializedBytes = json.length;
    this.lastSerializeMs =
      Math.round(((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0) * 1000) /
      1000;
    return payload;
  }

  /**
   * Safe, idempotent migration & restoration.
   * Missing/legacy payloads safely default to empty state without mutating player saves.
   * Invalid or obsolete records are skipped cleanly.
   */
  public restore(data: SerializedPersistentWorld | null | undefined): {
    loaded: number;
    skipped: number;
  } {
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.records.clear();
    if (!data || typeof data !== 'object' || !Array.isArray(data.records)) {
      this.lastRestoreMs =
        Math.round(((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0) * 1000) /
        1000;
      return { loaded: 0, skipped: 0 };
    }
    if (typeof data.slotId === 'string' && data.slotId.length > 0) {
      this.slotId = data.slotId;
    }
    let loaded = 0;
    let skipped = 0;
    for (const raw of data.records) {
      if (!isValidRecord(raw)) {
        skipped++;
        continue;
      }
      const key = makePersistentKey(raw.worldId, raw.stageId, raw.roomId, raw.targetId);
      this.records.set(key, { ...raw });
      loaded++;
    }
    this.lastRestoreMs =
      Math.round(((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0) * 1000) /
      1000;
    return { loaded, skipped };
  }

  public getStorageStats(): PersistentStorageStats {
    return {
      modifiedEntities: this.records.size,
      serializedBytes: this.lastSerializedBytes,
      lastSerializeMs: this.lastSerializeMs,
      lastRestoreMs: this.lastRestoreMs,
    };
  }
}
