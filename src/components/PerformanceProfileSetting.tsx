import { useEffect, useState } from 'react';
import {
  PERFORMANCE_PROFILES,
  PERFORMANCE_PROFILE_EVENT,
  PERFORMANCE_PROFILE_ORDER,
  loadPerformanceProfileSetting,
  persistPerformanceProfileSetting,
  resolvePerformanceProfile,
  type PerformanceProfileResolution,
  type PerformanceProfileSetting as Setting,
} from '../game/rendering/RenderQuality';

const LABELS: Record<Setting, string> = {
  auto: 'Auto',
  potato: 'Potato',
  low: 'Low',
  balanced: 'Balanced',
  high: 'High',
};

/**
 * Performance profile picker for pause menu / Controls & Saves.
 * Auto detects the GPU class; a manual pick is persisted and applied live
 * by the renderer (resolution, shadows, post, dressing density). Only
 * antialiasing and the environment probe wait for the next area load.
 */
export function PerformanceProfileSetting() {
  const [resolution, setResolution] = useState<PerformanceProfileResolution>(() =>
    resolvePerformanceProfile()
  );

  useEffect(() => {
    const refresh = () => setResolution(resolvePerformanceProfile());
    const onChange = (event: Event) => {
      const detail = (event as CustomEvent<{ resolution?: PerformanceProfileResolution }>).detail;
      if (detail?.resolution) setResolution(detail.resolution);
      else refresh();
    };
    window.addEventListener(PERFORMANCE_PROFILE_EVENT, onChange);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(PERFORMANCE_PROFILE_EVENT, onChange);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  const setting = resolution.setting;
  const active = PERFORMANCE_PROFILES[resolution.resolved];
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-[#faf4ea]">Performance Profile</div>
          <div className="text-[11px] text-[#a89b88]">
            {setting === 'auto'
              ? `${resolution.reason} → ${active.label}`
              : `${active.label}: ${active.description}`}
          </div>
        </div>
        <div
          role="group"
          aria-label="Performance profile"
          data-performance-resolved={resolution.resolved}
          className="flex flex-wrap items-center gap-0.5 rounded-md border border-[#45382c] bg-[#120e0b] p-0.5"
        >
          {PERFORMANCE_PROFILE_ORDER.map((id) => {
            const isActive = setting === id;
            return (
              <button
                key={id}
                type="button"
                data-performance-setting={id}
                aria-pressed={isActive}
                onClick={() => {
                  persistPerformanceProfileSetting(id);
                  // The live renderer also broadcasts its resolution; this
                  // immediate refresh covers menus opened outside a stage.
                  setResolution(resolvePerformanceProfile({}, loadPerformanceProfileSetting()));
                }}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded transition-colors ${
                  isActive
                    ? 'bg-[#d9a441] text-[#140f0b]'
                    : 'text-[#a89b88] hover:text-[#faf4ea]'
                }`}
              >
                {LABELS[id]}
              </button>
            );
          })}
        </div>
      </div>
      <div className="text-[11px] text-[#8c7e6d]">
        Applies live. Antialiasing and environment lighting refresh on the next area.
      </div>
    </div>
  );
}
