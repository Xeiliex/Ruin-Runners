/**
 * Base-aware URL for runtime-loaded public assets (GLBs, portraits, meta JSON).
 *
 * Production builds use Vite `base: './'` so the game works from a domain
 * root, a GitHub Pages project subpath (`/Ruin-Runners/`), and itch.io's
 * iframe subpath alike. Root-relative URLs (`/assets/...`) 404 under any
 * subpath, so every runtime asset reference must go through this helper.
 * In dev, BASE_URL is `/` and the result is unchanged.
 */
export function assetUrl(path: string): string {
  const base = (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || '/';
  return `${base}${path.replace(/^\//, '')}`;
}
