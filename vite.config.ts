import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';

// Bundle housekeeping (2026-12-22 audit): the NPC portraits and the Tactics
// Bell sheet are multi-MB PNG/JPEG originals in public/. They are converted
// to WebP (quality 90) at build time and the originals are pruned from dist,
// so the repo keeps the source art but players download ~1/10th the bytes.
// Runtime references in src/game/data.ts point at the .webp paths; the dev
// server middleware below serves the same conversion on the fly so `npm run
// dev` behaves identically. To add a future image, add one row here and
// reference the .webp path in code.
const WEBP_CONVERSIONS: Array<{ source: string; served: string }> = [
  { source: 'public/assets/portraits/npc-smith.png', served: 'assets/portraits/npc-smith.webp' },
  { source: 'public/assets/portraits/npc-brasswright.png', served: 'assets/portraits/npc-brasswright.webp' },
  { source: 'public/assets/portraits/npc-cook.png', served: 'assets/portraits/npc-cook.webp' },
  { source: 'public/assets/portraits/npc-quartermaster.png', served: 'assets/portraits/npc-quartermaster.webp' },
  {
    source: 'public/assets/aistudio/Gemini_Generated_Image_bu1azsbu1azsbu1a_6aff062f.jpeg',
    served: 'assets/aistudio/tactics-bell-sheet.webp',
  },
];

// Files that live in public/ for the repo's sake but must not ship to
// players: the story bible (spoilers + dead weight) and the unconverted
// originals of the WebP conversions above.
const PRUNE_FROM_DIST = [
  'assets/aistudio/STORY_BIBLE_94d0bed4.MD',
  ...WEBP_CONVERSIONS.map((c) => c.source.replace(/^public\//, '')),
];

async function toWebp(sourcePath: string): Promise<Buffer> {
  const { default: sharp } = await import('sharp');
  return sharp(sourcePath).webp({ quality: 90, effort: 6 }).toBuffer();
}

// Social share card (og:image / twitter:image in index.html). Generated at
// build time from existing repo art so no binary needs to be committed —
// and so swapping in Project Foundry key art later is a one-line change
// here. Placeholder source: sunken-ruins backdrop (1376x768).
const OG_IMAGE_SOURCE = 'src/assets/images/backdrop_sunken_ruins_1797013488506.jpg';
const OG_IMAGE_SERVED = 'og-image.jpg';

async function toOgImage(sourcePath: string): Promise<Buffer> {
  const { default: sharp } = await import('sharp');
  return sharp(sourcePath)
    .resize(1200, 630, { fit: 'cover', position: 'centre' })
    .jpeg({ quality: 85 })
    .toBuffer();
}

function bundleHousekeeping(): Plugin {
  const root = import.meta.dirname;
  const devCache = new Map<string, Buffer>();
  return {
    name: 'bundle-housekeeping',
    // Dev: serve the WebP conversions on demand (originals stay in public/).
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = (req.url ?? '').split('?')[0].replace(/^\//, '');
        if (url === OG_IMAGE_SERVED) {
          try {
            const buf = await toOgImage(path.resolve(root, OG_IMAGE_SOURCE));
            res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Content-Length': buf.length });
            res.end(buf);
          } catch (err) {
            next(err as Error);
          }
          return;
        }
        const conv = WEBP_CONVERSIONS.find((c) => c.served === url);
        if (!conv) {
          next();
          return;
        }
        try {
          let buf = devCache.get(conv.served);
          if (!buf) {
            buf = await toWebp(path.resolve(root, conv.source));
            devCache.set(conv.served, buf);
          }
          res.writeHead(200, { 'Content-Type': 'image/webp', 'Content-Length': buf.length });
          res.end(buf);
        } catch (err) {
          next(err as Error);
        }
      });
    },
    // Build: write the WebP files into dist and prune what must not ship.
    // Note: src/assets is deliberately NOT copied into dist anymore. The
    // 2026-12-22 audit found zero runtime references to /src/assets/...
    // (backdrops, hero portraits, Alina GLB/blend sources — 8.2 MB); the
    // files remain in the repo as source art. If a future asset is
    // referenced by URL, put it in public/ instead.
    async closeBundle(error?: Error): Promise<void> {
      if (error) {
        return;
      }
      const distDir = path.resolve(root, 'dist');
      if (!fs.existsSync(distDir)) {
        return;
      }
      for (const conv of WEBP_CONVERSIONS) {
        const dest = path.resolve(distDir, conv.served);
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, await toWebp(path.resolve(root, conv.source)));
      }
      for (const rel of PRUNE_FROM_DIST) {
        fs.rmSync(path.resolve(distDir, rel), { force: true });
      }
      fs.writeFileSync(
        path.resolve(distDir, OG_IMAGE_SERVED),
        await toOgImage(path.resolve(root, OG_IMAGE_SOURCE)),
      );
    },
  };
}

export default defineConfig(({ command }) => {
  return {
    // Relative base in production so the build works from a domain root, a
    // GitHub Pages project subpath (/Ruin-Runners/), and itch.io's iframe
    // subpath. Runtime asset URLs go through src/game/assetUrl.ts, which
    // prefixes import.meta.env.BASE_URL. Dev stays at '/' as before.
    base: command === 'build' ? './' : '/',
    plugins: [react(), tailwindcss(), bundleHousekeeping()],
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              { name: 'three-vendor', test: /node_modules[\\/]three[\\/]/ },
              { name: 'react-vendor', test: /node_modules[\\/](react|react-dom|lucide-react)[\\/]/ },
            ],
          },
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
