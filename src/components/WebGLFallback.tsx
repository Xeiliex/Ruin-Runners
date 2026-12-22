import { Component, type ReactNode } from 'react';

/**
 * Graceful degradation for browsers without WebGL.
 *
 * The HD-2D renderer (THREE.WebGLRenderer in Hd2dSceneRenderer) throws when
 * no WebGL context can be created, which used to leave players on a blank
 * screen. main.tsx checks support up front and renders this instead, and
 * the error boundary below catches any renderer-creation throw that slips
 * past the check (e.g. context creation failing later, GPU blocklists).
 */
export function isWebGLSupported(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return false;
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    return true;
  } catch {
    return false;
  }
}

export function WebGLFallback() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#120f0d] px-6 py-16 text-[#f5efe6]">
      <div className="w-full max-w-xl rounded-lg border border-[#d9a441]/40 bg-[#1b1611] px-8 py-10 text-center shadow-[0_0_60px_rgba(217,164,65,0.12)]">
        <p className="font-[Cinzel,serif] text-sm tracking-[0.35em] text-[#d9a441] uppercase">
          Tactics Bell
        </p>
        <h1 className="mt-2 font-[Cinzel,serif] text-4xl font-bold">Ruin-Runners</h1>
        <p className="mt-6 text-base leading-relaxed text-[#e8ddcb]">
          The ruins need WebGL to render their HD-2D dioramas, and this browser
          couldn&rsquo;t create a WebGL context.
        </p>
        <p className="mt-4 text-sm leading-relaxed text-[#b8a98f]">
          Try a recent version of Chrome, Edge, Firefox, or Safari with hardware
          acceleration enabled, or update your graphics drivers and reload. Your
          save data is stored locally and will still be here.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-8 rounded border border-[#d9a441] bg-[#d9a441]/15 px-6 py-2.5 font-[Cinzel,serif] text-sm font-semibold tracking-widest text-[#f0c96a] uppercase transition-colors hover:bg-[#d9a441]/30"
        >
          Reload
        </button>
      </div>
    </main>
  );
}

interface BoundaryState {
  failed: boolean;
}

/** Catches renderer-creation throws anywhere under the app. */
export class WebGLErrorBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  state: BoundaryState = { failed: false };

  static getDerivedStateFromError(): BoundaryState {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error('Ruin-Runners failed to start its renderer:', error);
  }

  render() {
    if (this.state.failed) return <WebGLFallback />;
    return this.props.children;
  }
}
