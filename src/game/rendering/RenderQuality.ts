/**
 * Project Volumetric — Graphics Quality Presets & Reversible Feature Flag.
 *
 * Allows instant runtime toggling between Classic HD-2D and Volumetric HD-2D
 * in the Mossbound Tollhouse visual benchmark (via URL `?volumetric=0|1`,
 * localStorage, or F9 / HUD button) without touching gameplay simulation.
 */

export type RenderQualityPreset = 'low' | 'medium' | 'high' | 'ultra';

export interface RenderQualityConfig {
  preset: RenderQualityPreset;
  maxPixelRatio: number;
  shadowMapSize: number;
  enableBloom: boolean;
  enableVolumetricBenchmark: boolean;
}

export const RENDER_QUALITY_PRESETS: Record<RenderQualityPreset, Omit<RenderQualityConfig, 'enableVolumetricBenchmark'>> = {
  low: {
    preset: 'low',
    maxPixelRatio: 1.0,
    shadowMapSize: 1024,
    enableBloom: false,
  },
  medium: {
    preset: 'medium',
    maxPixelRatio: 1.5,
    shadowMapSize: 2048,
    enableBloom: true,
  },
  high: {
    preset: 'high',
    maxPixelRatio: 2.0,
    shadowMapSize: 2048,
    enableBloom: true,
  },
  ultra: {
    preset: 'ultra',
    maxPixelRatio: 2.0,
    shadowMapSize: 4096,
    enableBloom: true,
  },
};

const STORAGE_KEY_VOLUMETRIC = 'ruin_runners_volumetric_benchmark_v1';
const STORAGE_KEY_QUALITY = 'ruin_runners_render_quality_v1';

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

export function resolveRenderQuality(): RenderQualityConfig {
  let preset: RenderQualityPreset = 'high';
  if (typeof window !== 'undefined') {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY_QUALITY) as RenderQualityPreset | null;
      if (saved && saved in RENDER_QUALITY_PRESETS) {
        preset = saved;
      }
    } catch {
      // Ignore storage access restrictions
    }
  }
  return {
    ...RENDER_QUALITY_PRESETS[preset],
    enableVolumetricBenchmark: resolveInitialVolumetricEnabled(),
  };
}
