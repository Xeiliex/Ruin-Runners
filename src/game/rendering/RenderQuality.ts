/**
 * Performance profiles + the reversible Project Volumetric feature flag.
 *
 * Profiles are presentation-only. They never change simulation, collision,
 * encounter composition, destructible identity, or save data. `Auto` is
 * deliberately conservative: integrated graphics (including Core Ultra
 * iGPUs) land on Low, software WebGL on Potato, and only recognisably strong
 * discrete / Apple-silicon GPUs start on High. A manual choice is persisted
 * separately from the profile Auto resolves to, so telemetry can always say
 * both what the player picked and what is actually running.
 */

export type PerformanceProfileSetting = 'auto' | 'potato' | 'low' | 'balanced' | 'high';
export type ResolvedPerformanceProfile = Exclude<PerformanceProfileSetting, 'auto'>;
export type ShadowQuality = 'off' | 'basic' | 'pcf' | 'soft';
export type PostProcessingQuality = 'off' | 'bloom' | 'full';

export interface PerformanceProfileConfig {
  id: ResolvedPerformanceProfile;
  label: string;
  description: string;
  maxPixelRatio: number;
  antialias: boolean;
  shadowMapSize: number;
  shadowQuality: ShadowQuality;
  postProcessing: PostProcessingQuality;
  anisotropy: number;
  forestDensity: number;
  foregroundDensity: number;
  grassDensity: number;
  particleDensity: number;
  rainDensity: number;
  wildlifeDensity: number;
  torchLights: number;
  drawDistance: number;
  fogDensityMultiplier: number;
  environment: boolean;
  /** Update decorative forest/grass sway every Nth rendered frame. */
  vegetationAnimationStride: number;
}

export const PERFORMANCE_PROFILES: Record<ResolvedPerformanceProfile, PerformanceProfileConfig> = {
  potato: {
    id: 'potato',
    label: 'Potato',
    description: '0.75× resolution, no shadows or post, sparse dressing',
    maxPixelRatio: 0.75,
    antialias: false,
    shadowMapSize: 0,
    shadowQuality: 'off',
    postProcessing: 'off',
    anisotropy: 1,
    forestDensity: 0.35,
    foregroundDensity: 0.35,
    grassDensity: 0.3,
    particleDensity: 0.3,
    rainDensity: 0.35,
    wildlifeDensity: 0.25,
    torchLights: 1,
    drawDistance: 105,
    fogDensityMultiplier: 1.32,
    environment: false,
    vegetationAnimationStride: 3,
  },
  low: {
    id: 'low',
    label: 'Low',
    description: '1× resolution, 512 shadows, no post, reduced dressing',
    maxPixelRatio: 1,
    antialias: false,
    shadowMapSize: 512,
    shadowQuality: 'basic',
    postProcessing: 'off',
    anisotropy: 2,
    forestDensity: 0.55,
    foregroundDensity: 0.55,
    grassDensity: 0.5,
    particleDensity: 0.5,
    rainDensity: 0.55,
    wildlifeDensity: 0.5,
    torchLights: 2,
    drawDistance: 125,
    fogDensityMultiplier: 1.16,
    environment: false,
    vegetationAnimationStride: 2,
  },
  balanced: {
    id: 'balanced',
    label: 'Balanced',
    description: '1.35× resolution, 1024 shadows, bloom, near-full dressing',
    maxPixelRatio: 1.35,
    antialias: true,
    shadowMapSize: 1024,
    shadowQuality: 'pcf',
    postProcessing: 'bloom',
    anisotropy: 4,
    forestDensity: 0.8,
    foregroundDensity: 0.8,
    grassDensity: 0.75,
    particleDensity: 0.75,
    rainDensity: 0.8,
    wildlifeDensity: 0.8,
    torchLights: 3,
    drawDistance: 150,
    fogDensityMultiplier: 1.05,
    environment: true,
    vegetationAnimationStride: 1,
  },
  high: {
    id: 'high',
    label: 'High',
    description: '2× resolution, 2048 soft shadows, full post and dressing',
    maxPixelRatio: 2,
    antialias: true,
    shadowMapSize: 2048,
    shadowQuality: 'soft',
    postProcessing: 'full',
    anisotropy: 8,
    forestDensity: 1,
    foregroundDensity: 1,
    grassDensity: 1,
    particleDensity: 1,
    rainDensity: 1,
    wildlifeDensity: 1,
    torchLights: 4,
    drawDistance: 180,
    fogDensityMultiplier: 1,
    environment: true,
    vegetationAnimationStride: 1,
  },
};

export const PERFORMANCE_PROFILE_ORDER: PerformanceProfileSetting[] = [
  'auto',
  'potato',
  'low',
  'balanced',
  'high',
];

const PROFILE_RANK: Record<ResolvedPerformanceProfile, number> = {
  potato: 0,
  low: 1,
  balanced: 2,
  high: 3,
};
const RANKED_PROFILES: ResolvedPerformanceProfile[] = ['potato', 'low', 'balanced', 'high'];

export interface HardwareSignals {
  renderer: string;
  vendor: string;
  softwareGl: boolean;
  hardwareConcurrency: number | null;
  deviceMemoryGb: number | null;
  mobile: boolean;
  touch: boolean;
  viewportWidth: number;
  viewportHeight: number;
  devicePixelRatio: number;
}

export interface PerformanceProfileResolution {
  setting: PerformanceProfileSetting;
  resolved: ResolvedPerformanceProfile;
  config: PerformanceProfileConfig;
  reason: string;
  signals: HardwareSignals;
  autoStepDowns: number;
}

export const PERFORMANCE_PROFILE_EVENT = 'rr-performance-profile-changed';
const STORAGE_KEY_PROFILE = 'ruin_runners_performance_profile_v1';
const SESSION_KEY_AUTO_STEP_DOWN = 'ruin_runners_performance_auto_step_down_v1';
const STORAGE_KEY_VOLUMETRIC = 'ruin_runners_volumetric_benchmark_v1';

function isProfileSetting(value: unknown): value is PerformanceProfileSetting {
  return value === 'auto' || value === 'potato' || value === 'low' || value === 'balanced' || value === 'high';
}

let queryProfileApplied = false;

export function loadPerformanceProfileSetting(): PerformanceProfileSetting {
  if (typeof window === 'undefined') return 'auto';
  try {
    // ?perf= is a one-time seed for this page load. Re-applying it on every
    // resolve would silently override a manual pause-menu pick made later
    // in the same session (caught by the headless profile-switch verifier).
    if (!queryProfileApplied) {
      queryProfileApplied = true;
      const query = new URLSearchParams(window.location.search).get('perf');
      if (isProfileSetting(query)) {
        window.localStorage.setItem(STORAGE_KEY_PROFILE, query);
        return query;
      }
    }
    const saved = window.localStorage.getItem(STORAGE_KEY_PROFILE);
    if (isProfileSetting(saved)) return saved;
  } catch {
    // Storage can be unavailable in private / embedded contexts.
  }
  return 'auto';
}

export function persistPerformanceProfileSetting(setting: PerformanceProfileSetting): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY_PROFILE, setting);
    // Choosing Auto again is the player's explicit request to re-test the
    // hardware, so forget any FPS step-down earned earlier in this session.
    if (setting === 'auto') window.sessionStorage.removeItem(SESSION_KEY_AUTO_STEP_DOWN);
  } catch {
    // Ignore storage restrictions; the event below still applies live.
  }
  window.dispatchEvent(
    new CustomEvent<{ setting: PerformanceProfileSetting }>(PERFORMANCE_PROFILE_EVENT, {
      detail: { setting },
    })
  );
}

let cachedProbe: { renderer: string; vendor: string; softwareGl: boolean } | null = null;

function probeWebGl(): { renderer: string; vendor: string; softwareGl: boolean } {
  if (cachedProbe) return cachedProbe;
  let renderer = '';
  let vendor = '';
  let softwareGl = false;
  if (typeof document !== 'undefined') {
    try {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2') || probe.getContext('webgl');
      if (!gl) {
        softwareGl = true;
      } else {
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        if (ext) {
          renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
          vendor = String(gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) || '');
        }
        softwareGl = /SwiftShader|llvmpipe|Software|Mesa OffScreen|Basic Render/i.test(renderer);
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      }
    } catch {
      // Unknown renderer: classification falls back to CPU/memory signals.
    }
  }
  cachedProbe = { renderer, vendor, softwareGl };
  return cachedProbe;
}

export function collectHardwareSignals(
  overrides: Partial<HardwareSignals> = {}
): HardwareSignals {
  const probe = overrides.renderer !== undefined || overrides.softwareGl !== undefined
    ? {
        renderer: overrides.renderer ?? '',
        vendor: overrides.vendor ?? '',
        softwareGl: overrides.softwareGl ?? false,
      }
    : probeWebGl();
  const nav = typeof navigator !== 'undefined'
    ? (navigator as Navigator & { deviceMemory?: number })
    : null;
  const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const viewportHeight = typeof window !== 'undefined' ? window.innerHeight : 720;
  const coarsePointer =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;
  const touchPoints = Boolean(nav && nav.maxTouchPoints > 0);
  const mobile = coarsePointer && Math.min(viewportWidth, viewportHeight) <= 1024;

  return {
    renderer: probe.renderer,
    vendor: probe.vendor,
    softwareGl: probe.softwareGl,
    hardwareConcurrency: nav?.hardwareConcurrency ?? null,
    deviceMemoryGb: nav?.deviceMemory ?? null,
    mobile,
    touch: coarsePointer || touchPoints,
    viewportWidth,
    viewportHeight,
    devicePixelRatio: typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
    ...overrides,
  };
}

function classifyAuto(signals: HardwareSignals): { profile: ResolvedPerformanceProfile; reason: string } {
  const renderer = signals.renderer || '';
  const cores = signals.hardwareConcurrency ?? 0;
  const memory = signals.deviceMemoryGb ?? 0;
  const weakCpuMemory = (cores > 0 && cores <= 4) || (memory > 0 && memory <= 4);

  if (signals.softwareGl || /SwiftShader|llvmpipe|Software|Mesa OffScreen|Basic Render/i.test(renderer)) {
    return { profile: 'potato', reason: 'Auto: software WebGL renderer' };
  }

  // Apple silicon: M3/M4-class and every Pro/Max/Ultra part run the authored
  // High presentation. Base M1/M2 start Balanced; phone/tablet Apple GPUs
  // are treated as mobile parts, not desktop M-series.
  if (!signals.mobile && /Apple M[3-9]\b|Apple M\d (Pro|Max|Ultra)\b/i.test(renderer)) {
    return { profile: 'high', reason: `Auto: ${renderer}` };
  }
  if (!signals.mobile && /Apple M[12]\b/i.test(renderer)) {
    return { profile: 'balanced', reason: `Auto: ${renderer}` };
  }

  // Recognisably strong discrete GPUs. Intel Arc only counts with a discrete
  // A/B-series model number (A770, B580, Pro B50): Core Ultra integrated
  // graphics also report as Arc ("Arc Graphics", "Arc 130V/140V/140T") and
  // must fall through to the integrated branch below, not land on High.
  if (
    /GeForce RTX (30|40|50)\d\d|GeForce GTX 16\d\d|Radeon RX (5[6-9]\d\d|6\d{3}|7\d{3})|Arc(\(TM\))?\s+(Pro\s+)?[AB]\d{3}/i.test(renderer)
  ) {
    return {
      profile: signals.mobile ? 'balanced' : 'high',
      reason: `Auto: discrete GPU (${renderer})`,
    };
  }
  if (/GeForce|Quadro|Radeon RX|Radeon Pro/i.test(renderer)) {
    return { profile: 'balanced', reason: `Auto: discrete GPU (${renderer})` };
  }

  // Integrated graphics are the weak-work-machine case. Core Ultra / Iris Xe
  // / UHD and AMD integrated Radeon parts get Low, never Balanced by default;
  // older HD/UHD 6xx parts and very small machines get Potato.
  if (/Intel.*(UHD|Iris|HD Graphics|Graphics|Arc)|Core Ultra/i.test(renderer)) {
    const oldIntel = /HD Graphics (5|6)\d\d|UHD Graphics 6\d\d/i.test(renderer);
    return {
      profile: oldIntel || weakCpuMemory ? 'potato' : 'low',
      reason: `Auto: integrated Intel graphics (${renderer})`,
    };
  }
  if (/AMD Radeon.*Graphics|Radeon Vega|Radeon\(TM\) Graphics/i.test(renderer)) {
    return {
      profile: weakCpuMemory ? 'potato' : 'low',
      reason: `Auto: integrated AMD graphics (${renderer})`,
    };
  }

  if (signals.mobile || /Adreno|Mali|PowerVR|Apple GPU/i.test(renderer)) {
    if (cores >= 8 && memory >= 8) {
      return { profile: 'balanced', reason: 'Auto: strong mobile hardware signals' };
    }
    return {
      profile: weakCpuMemory ? 'potato' : 'low',
      reason: 'Auto: mobile / touch GPU',
    };
  }

  // Unknown renderer (masked by the browser): trust only strong, combined
  // CPU + memory signals, and never start an unknown desktop on High.
  if (cores >= 12 && memory >= 8) {
    return { profile: 'balanced', reason: 'Auto: unknown GPU, strong CPU/memory signals' };
  }
  if (weakCpuMemory) {
    return { profile: 'potato', reason: 'Auto: unknown GPU, weak CPU/memory signals' };
  }
  return { profile: 'low', reason: 'Auto: unknown GPU, conservative default' };
}

function autoStepDownFingerprint(signals: HardwareSignals): string {
  return [
    signals.renderer,
    signals.hardwareConcurrency ?? '',
    signals.deviceMemoryGb ?? '',
    signals.mobile ? 'mobile' : 'desktop',
  ].join('|');
}

export function loadAutoStepDowns(signals: HardwareSignals): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = window.sessionStorage.getItem(SESSION_KEY_AUTO_STEP_DOWN);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as { fingerprint?: string; count?: number };
    if (parsed.fingerprint !== autoStepDownFingerprint(signals)) return 0;
    return Math.max(0, Math.min(3, Math.floor(parsed.count ?? 0)));
  } catch {
    return 0;
  }
}

export function recordAutoStepDown(signals: HardwareSignals, count: number): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(
      SESSION_KEY_AUTO_STEP_DOWN,
      JSON.stringify({
        fingerprint: autoStepDownFingerprint(signals),
        count: Math.max(0, Math.min(3, Math.floor(count))),
      })
    );
  } catch {
    // Session persistence is best-effort.
  }
}

export function stepDownProfile(
  profile: ResolvedPerformanceProfile,
  steps = 1
): ResolvedPerformanceProfile {
  return RANKED_PROFILES[Math.max(0, PROFILE_RANK[profile] - Math.max(0, steps))];
}

export function resolvePerformanceProfile(
  signalOverrides: Partial<HardwareSignals> = {},
  setting: PerformanceProfileSetting = loadPerformanceProfileSetting()
): PerformanceProfileResolution {
  const signals = collectHardwareSignals(signalOverrides);
  if (setting !== 'auto') {
    return {
      setting,
      resolved: setting,
      config: PERFORMANCE_PROFILES[setting],
      reason: `Manual: ${PERFORMANCE_PROFILES[setting].label}`,
      signals,
      autoStepDowns: 0,
    };
  }
  const classified = classifyAuto(signals);
  const autoStepDowns = loadAutoStepDowns(signals);
  const resolved = stepDownProfile(classified.profile, autoStepDowns);
  return {
    setting,
    resolved,
    config: PERFORMANCE_PROFILES[resolved],
    reason:
      autoStepDowns > 0 && resolved !== classified.profile
        ? `${classified.reason}; stepped down for sustained frame time`
        : classified.reason,
    signals,
    autoStepDowns,
  };
}

export function dispatchPerformanceProfileResolution(
  resolution: PerformanceProfileResolution
): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<{ setting: PerformanceProfileSetting; resolution: PerformanceProfileResolution }>(
      PERFORMANCE_PROFILE_EVENT,
      { detail: { setting: resolution.setting, resolution } }
    )
  );
}

/**
 * Resolves whether the Mossbound Tollhouse Volumetric Benchmark starts enabled.
 * Priority: URL query param (`?volumetric=0` / `?volumetric=1`) -> localStorage -> default `true`.
 */
export function resolveInitialVolumetricEnabled(): boolean {
  if (typeof window !== 'undefined') {
    try {
      const params = new URLSearchParams(window.location.search);
      const q = params.get('volumetric');
      if (q === '0' || q === 'false') return false;
      if (q === '1' || q === 'true') return true;
      const saved = window.localStorage.getItem(STORAGE_KEY_VOLUMETRIC);
      if (saved === '0') return false;
      if (saved === '1') return true;
    } catch {
      // Ignore storage access restrictions
    }
  }
  return true;
}

export function persistVolumetricEnabled(enabled: boolean) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY_VOLUMETRIC, enabled ? '1' : '0');
  } catch {
    // Ignore storage access restrictions
  }
}

// Legacy benchmark-preset surface, retained for older callers. New code should
// use PerformanceProfileSetting / resolvePerformanceProfile above.
export type RenderQualityPreset = 'low' | 'medium' | 'high' | 'ultra';

export interface RenderQualityConfig {
  preset: RenderQualityPreset;
  maxPixelRatio: number;
  shadowMapSize: number;
  enableBloom: boolean;
  enableVolumetricBenchmark: boolean;
}

export const RENDER_QUALITY_PRESETS: Record<RenderQualityPreset, Omit<RenderQualityConfig, 'enableVolumetricBenchmark'>> = {
  low: { preset: 'low', maxPixelRatio: 1, shadowMapSize: 512, enableBloom: false },
  medium: { preset: 'medium', maxPixelRatio: 1.35, shadowMapSize: 1024, enableBloom: true },
  high: { preset: 'high', maxPixelRatio: 2, shadowMapSize: 2048, enableBloom: true },
  ultra: { preset: 'ultra', maxPixelRatio: 2, shadowMapSize: 2048, enableBloom: true },
};

export function resolveRenderQuality(): RenderQualityConfig {
  const resolution = resolvePerformanceProfile();
  const preset: RenderQualityPreset =
    resolution.resolved === 'balanced'
      ? 'medium'
      : resolution.resolved === 'potato'
        ? 'low'
        : resolution.resolved;
  return {
    ...RENDER_QUALITY_PRESETS[preset],
    maxPixelRatio: resolution.config.maxPixelRatio,
    shadowMapSize: resolution.config.shadowMapSize,
    enableBloom: resolution.config.postProcessing !== 'off',
    enableVolumetricBenchmark: resolveInitialVolumetricEnabled(),
  };
}
