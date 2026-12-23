import type { StageTheme, WeatherKind } from '../types';

/**
 * Project Volumetric Pass III — Authoritative World-Owned Environmental State.
 *
 * Sparse 2.0m × 2.0m spatial cell grid owned by the game simulation (`GameEngine`),
 * NOT by Three.js. The renderer strictly consumes this authoritative state.
 *
 * Key engineering guarantees:
 * - Only mutated cells allocate entries (`Map<string, EnvCellState>`).
 * - Pausing simulation halts `step()` immediately so persistent environmental state
 *   never advances unintentionally while paused.
 * - Compatible with both real-time action-RPG (`step(dt)`) and future turn-based /
 *   real-time-with-pause Tactics Bell modes (`step(turnDeltaSec)`).
 */

export type EnvResidueKind = 'none' | 'ash' | 'soot' | 'aether' | 'mossSpore';

export interface EnvCellState {
  cx: number;
  cz: number;
  /** 0..1 localized structural damage density */
  structuralDamage: number;
  /** 0..1 localized heat above ambient (cools back toward 0 when unpaused) */
  temperature: number;
  /** 0..1 localized surface moisture (0 = dry, 1 = rain-soaked) */
  moisture: number;
  /** 0..1 localized snow accumulation (melts where temperature > 0.35) */
  snow: number;
  /** 0..1 persistent charring/scorch intensity */
  scorch: number;
  /** Dominant surface residue */
  residue: EnvResidueKind;
}

export interface EnvImpactEvent {
  id: number;
  simX: number;
  simY: number;
  simZ: number;
  radiusPx: number;
  impulseX: number;
  impulseY: number;
  impulseZ: number;
  kind: 'blade' | 'heavy' | 'fire' | 'bell' | 'footstep';
}

export interface EnvStateSnapshot {
  activeCells: number;
  scorchedCells: number;
  damagedCells: number;
  ambientMoisture: number;
  ambientSnow: number;
  pendingImpacts: EnvImpactEvent[];
}

const CELL_SIZE_PX = 104; // 104 sim px = 2.0 Three.js meters

export interface SerializedEnvironmentalState {
  version: 1;
  weather?: WeatherKind;
  ambientMoisture: number;
  ambientSnow: number;
  cells: EnvCellState[];
}

/**
 * Authoritative simulation default weather per biome theme.
 * Owned by simulation (never queried back from the Three.js renderer).
 */
export function resolveDefaultWeatherForTheme(theme: StageTheme): WeatherKind {
  switch (theme) {
    case 'watchtower':
      return 'snow';
    case 'granary':
    case 'abbey':
      return 'mist';
    case 'kiln':
    case 'scar':
      return 'embers';
    case 'caveApproach':
      return 'rain';
    default:
      return 'breeze';
  }
}

export class EnvironmentalState {
  private readonly cells = new Map<string, EnvCellState>();
  private readonly pendingImpacts: EnvImpactEvent[] = [];
  private nextEventId = 1;
  private weather: WeatherKind = 'breeze';
  private ambientMoisture = 0.25;
  private ambientSnow = 0.0;

  constructor(initialWeather: WeatherKind = 'breeze') {
    this.weather = initialWeather;
  }

  /** Authoritative simulation weather (renderer consumes this; never the reverse). */
  public getWeather(): WeatherKind {
    return this.weather;
  }

  public setWeather(weather: WeatherKind) {
    this.weather = weather;
  }

  /** Applies a bounded local moisture delta (e.g. Vegetation desiccation) to the sparse cell grid. */
  public adjustCellMoisture(simX: number, simZ: number, delta: number) {
    const cell = this.getOrCreate(simX, simZ);
    cell.moisture = Math.max(0, Math.min(1, +(cell.moisture + delta).toFixed(4)));
  }

  private key(cx: number, cz: number): string {
    return `${cx},${cz}`;
  }

  private getOrCreate(simX: number, simZ: number): EnvCellState {
    const cx = Math.floor(simX / CELL_SIZE_PX);
    const cz = Math.floor(simZ / CELL_SIZE_PX);
    const k = this.key(cx, cz);
    let cell = this.cells.get(k);
    if (!cell) {
      cell = {
        cx,
        cz,
        structuralDamage: 0,
        temperature: 0,
        moisture: this.ambientMoisture,
        snow: this.ambientSnow,
        scorch: 0,
        residue: 'none',
      };
      this.cells.set(k, cell);
    }
    return cell;
  }

  /** Records a localized gameplay impact and updates authoritative cell state immediately. */
  public recordImpact(evt: Omit<EnvImpactEvent, 'id'>) {
    const full: EnvImpactEvent = { ...evt, id: this.nextEventId++ };
    if (this.pendingImpacts.length < 32) {
      this.pendingImpacts.push(full);
    }

    const cell = this.getOrCreate(evt.simX, evt.simZ);
    if (evt.kind === 'fire' || evt.kind === 'bell') {
      cell.temperature = Math.min(1, cell.temperature + (evt.kind === 'fire' ? 0.72 : 0.45));
      cell.scorch = Math.min(1, cell.scorch + (evt.kind === 'fire' ? 0.58 : 0.35));
      cell.moisture = Math.max(0, cell.moisture - 0.45);
      cell.snow = Math.max(0, cell.snow - 0.65);
      cell.residue = evt.kind === 'bell' ? 'aether' : 'ash';
      cell.structuralDamage = Math.min(1, cell.structuralDamage + 0.18);
    } else if (evt.kind === 'heavy' || evt.kind === 'blade') {
      cell.structuralDamage = Math.min(1, cell.structuralDamage + (evt.kind === 'heavy' ? 0.22 : 0.08));
    }
  }

  /**
   * Advances persistent environmental simulation ONLY when called by an unpaused game tick
   * (or turn step in turn-based mode). Uses exponential integration with capped substeps so
   * outcomes are frame-rate-independent (30/60/120 fps and large turn steps converge).
   */
  public step(dt: number, weatherOverride?: WeatherKind) {
    if (!(dt > 0)) return;
    if (weatherOverride !== undefined) this.weather = weatherOverride;
    const weather = this.weather;
    const targetMoisture = weather === 'rain' ? 0.92 : weather === 'snow' ? 0.55 : 0.2;
    const targetSnow = weather === 'snow' ? 0.85 : 0.0;

    let remaining = dt;
    while (remaining > 1e-6) {
      const h = Math.min(remaining, 0.05);
      remaining -= h;
      this.integrate(h, targetMoisture, targetSnow);
    }
  }

  private integrate(h: number, targetMoisture: number, targetSnow: number) {
    this.ambientMoisture += (targetMoisture - this.ambientMoisture) * (1 - Math.exp(-0.22 * h));
    this.ambientSnow += (targetSnow - this.ambientSnow) * (1 - Math.exp(-0.14 * h));
    const moistA = 1 - Math.exp(-0.18 * h);
    const snowA = 1 - Math.exp(-0.12 * h);

    for (const [k, c] of this.cells.entries()) {
      if (c.temperature > 0.001) {
        c.temperature = Math.max(0, c.temperature - h * 0.085);
      }
      const localTargetMoist = c.temperature > 0.3 ? 0 : this.ambientMoisture;
      c.moisture += (localTargetMoist - c.moisture) * moistA;

      if (c.temperature > 0.25) {
        c.snow = Math.max(0, c.snow - h * 0.45);
      } else {
        c.snow += (this.ambientSnow - c.snow) * snowA;
      }

      // Prune cells that returned fully to ambient baseline with no persistent scorch/damage
      if (
        c.structuralDamage <= 0.001 &&
        c.scorch <= 0.001 &&
        c.temperature <= 0.001 &&
        c.residue === 'none' &&
        Math.abs(c.moisture - this.ambientMoisture) < 0.02 &&
        Math.abs(c.snow - this.ambientSnow) < 0.02
      ) {
        this.cells.delete(k);
      }
    }
  }

  /** Drains pending impact events for the renderer to visualize this frame. */
  public drainImpacts(): EnvImpactEvent[] {
    if (this.pendingImpacts.length === 0) return [];
    const out = this.pendingImpacts.slice();
    this.pendingImpacts.length = 0;
    return out;
  }

  public getCell(simX: number, simZ: number): EnvCellState | undefined {
    return this.cells.get(this.key(Math.floor(simX / CELL_SIZE_PX), Math.floor(simZ / CELL_SIZE_PX)));
  }

  public getAmbientMoisture(): number {
    return this.ambientMoisture;
  }

  public getAmbientSnow(): number {
    return this.ambientSnow;
  }

  /** Serializes sparse authoritative state cleanly for save/load & room transitions. */
  public serialize(): SerializedEnvironmentalState {
    const cells: EnvCellState[] = [];
    for (const c of this.cells.values()) {
      cells.push({ ...c });
    }
    return {
      version: 1,
      weather: this.weather,
      ambientMoisture: Math.round(this.ambientMoisture * 1000) / 1000,
      ambientSnow: Math.round(this.ambientSnow * 1000) / 1000,
      cells,
    };
  }

  /** Restores previously serialized state cleanly with full location isolation. */
  public deserialize(data: SerializedEnvironmentalState | null | undefined) {
    this.reset();
    if (!data || data.version !== 1) return;
    if (data.weather) this.weather = data.weather;
    this.ambientMoisture = Math.max(0, Math.min(1, data.ambientMoisture ?? 0.25));
    this.ambientSnow = Math.max(0, Math.min(1, data.ambientSnow ?? 0));
    for (const c of data.cells ?? []) {
      this.cells.set(this.key(c.cx, c.cz), { ...c });
    }
  }

  public getStats() {
    let scorchedCells = 0;
    let damagedCells = 0;
    for (const c of this.cells.values()) {
      if (c.scorch > 0.05) scorchedCells++;
      if (c.structuralDamage > 0.05) damagedCells++;
    }
    return {
      activeCells: this.cells.size,
      scorchedCells,
      damagedCells,
      ambientMoisture: Math.round(this.ambientMoisture * 100) / 100,
      ambientSnow: Math.round(this.ambientSnow * 100) / 100,
    };
  }

  public reset() {
    this.cells.clear();
    this.pendingImpacts.length = 0;
  }
}
