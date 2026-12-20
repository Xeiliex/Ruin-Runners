/**
 * Reusable In-Game Runtime Benchmark Recorder (Phase A Acceptance Tooling).
 *
 * Captures live WebGL frame timings, draw calls, triangles, geometry/texture counts,
 * JS heap usage (when exposed by the browser), chamber transition durations, and
 * hardware/backend metadata — with zero external debugging dependencies.
 *
 * Exports deterministic JSON and CSV reports directly from the playable app.
 */

export const BENCHMARK_SCENARIOS = [
  'Outdoor idle',
  'Continuous traversal',
  'Dense vegetation',
  'Active combat',
  'Multiple enemies',
  'Environmental destruction',
  'Toll-Bell activation',
  'Hidden chamber',
  'Chamber transitions',
  'Extended gameplay',
] as const;

export type BenchmarkScenarioName = (typeof BENCHMARK_SCENARIOS)[number];

export interface BenchmarkEnvironmentInfo {
  userAgent: string;
  platform: string;
  hardwareConcurrency: number | null;
  deviceMemoryGb: number | null;
  webglRenderer: string;
  webglVendor: string;
  resolution: string;
  devicePixelRatio: number;
  volumetricEnabled: boolean;
  alinaMode: string;
}

export interface BenchmarkSampleInput {
  frameMs: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  heapUsedMb: number | null;
}

export interface BenchmarkScenarioResult {
  scenario: string;
  startedAtIso: string;
  durationSec: number;
  sampleCount: number;
  totalFramesObserved: number;
  droppedSamples: number;
  avgFps: number;
  medianFps: number;
  low1Fps: number;
  medianMs: number;
  p95Ms: number;
  p99Ms: number;
  maxMs: number;
  avgDrawCalls: number;
  maxDrawCalls: number;
  avgTriangles: number;
  maxTriangles: number;
  geometriesStart: number;
  geometriesEnd: number;
  texturesStart: number;
  texturesEnd: number;
  heapStartMb: number | null;
  heapEndMb: number | null;
  heapDeltaMb: number | null;
}

export interface BenchmarkReport {
  schemaVersion: '1.0.0';
  exportedAtIso: string;
  environment: BenchmarkEnvironmentInfo;
  initialLoadMs: number | null;
  chamberTransitionsMs: number[];
  results: BenchmarkScenarioResult[];
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor(sorted.length * p)));
  return sorted[idx];
}

const MAX_RING_SAMPLES = 75000; // >10 min @ 120 Hz in O(1) per sample!

export class BenchmarkRecorder {
  private recording = false;
  private activeScenario: string = BENCHMARK_SCENARIOS[0];
  private startedAtIso = '';
  private startPerfMs = 0;
  private frameTimes: number[] = [];
  private drawCalls: number[] = [];
  private triangles: number[] = [];
  private writeIdx = 0;
  private totalFramesObserved = 0;
  private droppedSamples = 0;
  private geometriesStart = 0;
  private geometriesEnd = 0;
  private texturesStart = 0;
  private texturesEnd = 0;
  private heapStartMb: number | null = null;
  private heapEndMb: number | null = null;

  private results: BenchmarkScenarioResult[] = [];
  private initialLoadMs: number | null = null;
  private chamberTransitionsMs: number[] = [];
  private environment: BenchmarkEnvironmentInfo | null = null;

  public setEnvironment(info: BenchmarkEnvironmentInfo) {
    this.environment = info;
  }

  public recordInitialLoadMs(ms: number) {
    if (this.initialLoadMs === null && ms >= 0) {
      this.initialLoadMs = round1(ms);
    }
  }

  public recordChamberTransitionMs(ms: number) {
    if (ms >= 0) {
      this.chamberTransitionsMs.push(round1(ms));
      if (this.chamberTransitionsMs.length > 64) {
        this.chamberTransitionsMs.shift();
      }
    }
  }

  public isRecording(): boolean {
    return this.recording;
  }

  public getActiveScenario(): string {
    return this.activeScenario;
  }

  public getSampleCount(): number {
    return this.frameTimes.length;
  }

  public getResults(): readonly BenchmarkScenarioResult[] {
    return this.results;
  }

  public start(scenario?: string) {
    if (scenario) this.activeScenario = scenario;
    this.recording = true;
    this.startedAtIso = new Date().toISOString();
    this.startPerfMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.frameTimes = [];
    this.drawCalls = [];
    this.triangles = [];
    this.frameTimes = [];
    this.drawCalls = [];
    this.triangles = [];
    this.writeIdx = 0;
    this.totalFramesObserved = 0;
    this.droppedSamples = 0;
    this.geometriesStart = 0;
    this.geometriesEnd = 0;
    this.texturesStart = 0;
    this.texturesEnd = 0;
    this.heapStartMb = null;
    this.heapEndMb = null;
  }

  public sample(input: BenchmarkSampleInput) {
    if (!this.recording || !(input.frameMs > 0) || !Number.isFinite(input.frameMs)) return;
    if (this.totalFramesObserved === 0) {
      this.geometriesStart = input.geometries;
      this.texturesStart = input.textures;
      this.heapStartMb = input.heapUsedMb;
    }
    this.totalFramesObserved++;
    if (this.frameTimes.length < MAX_RING_SAMPLES) {
      this.frameTimes.push(input.frameMs);
      this.drawCalls.push(input.drawCalls);
      this.triangles.push(input.triangles);
    } else {
      // O(1) ring-buffer overwrite (zero array shifting!)
      this.frameTimes[this.writeIdx] = input.frameMs;
      this.drawCalls[this.writeIdx] = input.drawCalls;
      this.triangles[this.writeIdx] = input.triangles;
      this.writeIdx = (this.writeIdx + 1) % MAX_RING_SAMPLES;
      this.droppedSamples++;
    }
    this.geometriesEnd = input.geometries;
    this.texturesEnd = input.textures;
    if (input.heapUsedMb !== null) {
      this.heapEndMb = input.heapUsedMb;
    }
  }

  public stop(): BenchmarkScenarioResult | null {
    if (!this.recording) return null;
    this.recording = false;
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const durationSec = round1(Math.max(0, (nowMs - this.startPerfMs) / 1000));
    const n = this.frameTimes.length;
    if (n === 0) return null;

    const sorted = [...this.frameTimes].sort((a, b) => a - b);
    const sumMs = this.frameTimes.reduce((a, b) => a + b, 0);
    const avgMs = sumMs / n;
    const medianMs = percentile(sorted, 0.5);
    const p95Ms = percentile(sorted, 0.95);
    const p99Ms = percentile(sorted, 0.99);
    const maxMs = sorted[sorted.length - 1];

    // 1% low FPS derived from average of slowest 1% frame times
    const slowCount = Math.max(1, Math.ceil(n * 0.01));
    let slowSum = 0;
    for (let i = n - slowCount; i < n; i++) slowSum += sorted[i];
    const slowAvgMs = slowSum / slowCount;

    const avgDrawCalls = Math.round(this.drawCalls.reduce((a, b) => a + b, 0) / n);
    const maxDrawCalls = Math.max(...this.drawCalls);
    const avgTriangles = Math.round(this.triangles.reduce((a, b) => a + b, 0) / n);
    const maxTriangles = Math.max(...this.triangles);

    const heapDeltaMb =
      this.heapStartMb !== null && this.heapEndMb !== null
        ? round2(this.heapEndMb - this.heapStartMb)
        : null;

    const result: BenchmarkScenarioResult = {
      scenario: this.activeScenario,
      startedAtIso: this.startedAtIso,
      durationSec,
      sampleCount: n,
      totalFramesObserved: this.totalFramesObserved,
      droppedSamples: this.droppedSamples,
      avgFps: round1(avgMs > 0 ? 1000 / avgMs : 0),
      medianFps: round1(medianMs > 0 ? 1000 / medianMs : 0),
      low1Fps: round1(slowAvgMs > 0 ? 1000 / slowAvgMs : 0),
      medianMs: round2(medianMs),
      p95Ms: round2(p95Ms),
      p99Ms: round2(p99Ms),
      maxMs: round2(maxMs),
      avgDrawCalls,
      maxDrawCalls,
      avgTriangles,
      maxTriangles,
      geometriesStart: this.geometriesStart,
      geometriesEnd: this.geometriesEnd,
      texturesStart: this.texturesStart,
      texturesEnd: this.texturesEnd,
      heapStartMb: this.heapStartMb !== null ? round2(this.heapStartMb) : null,
      heapEndMb: this.heapEndMb !== null ? round2(this.heapEndMb) : null,
      heapDeltaMb,
    };

    this.results.push(result);
    return result;
  }

  public clear() {
    this.recording = false;
    this.frameTimes = [];
    this.drawCalls = [];
    this.triangles = [];
    this.results = [];
    this.chamberTransitionsMs = [];
  }

  public buildReport(): BenchmarkReport {
    return {
      schemaVersion: '1.0.0',
      exportedAtIso: new Date().toISOString(),
      environment: this.environment ?? {
        userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
        platform: typeof navigator !== 'undefined' ? navigator.platform : 'unknown',
        hardwareConcurrency:
          typeof navigator !== 'undefined' && navigator.hardwareConcurrency
            ? navigator.hardwareConcurrency
            : null,
        deviceMemoryGb: null,
        webglRenderer: 'unknown',
        webglVendor: 'unknown',
        resolution: 'unknown',
        devicePixelRatio: typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
        volumetricEnabled: false,
        alinaMode: 'unknown',
      },
      initialLoadMs: this.initialLoadMs,
      chamberTransitionsMs: [...this.chamberTransitionsMs],
      results: [...this.results],
    };
  }

  public exportJson(): string {
    return JSON.stringify(this.buildReport(), null, 2);
  }

  public exportCsv(): string {
    const header = [
      'scenario',
      'durationSec',
      'sampleCount',
      'avgFps',
      'medianFps',
      'low1Fps',
      'medianMs',
      'p95Ms',
      'p99Ms',
      'maxMs',
      'avgDrawCalls',
      'maxDrawCalls',
      'avgTriangles',
      'maxTriangles',
      'geometriesStart',
      'geometriesEnd',
      'texturesStart',
      'texturesEnd',
      'heapStartMb',
      'heapEndMb',
      'heapDeltaMb',
    ].join(',');
    const rows = this.results.map((r) =>
      [
        `"${r.scenario.replace(/"/g, '""')}"`,
        r.durationSec,
        r.sampleCount,
        r.avgFps,
        r.medianFps,
        r.low1Fps,
        r.medianMs,
        r.p95Ms,
        r.p99Ms,
        r.maxMs,
        r.avgDrawCalls,
        r.maxDrawCalls,
        r.avgTriangles,
        r.maxTriangles,
        r.geometriesStart,
        r.geometriesEnd,
        r.texturesStart,
        r.texturesEnd,
        r.heapStartMb ?? '',
        r.heapEndMb ?? '',
        r.heapDeltaMb ?? '',
      ].join(',')
    );
    return [header, ...rows].join('\n');
  }
}

export function triggerTextDownload(filename: string, content: string, mimeType: string) {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
