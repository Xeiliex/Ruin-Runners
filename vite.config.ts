import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';
import {APP_ICON_WEBP_BASE64} from './build/app-icon-data';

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

// PWA-lite icons (manifest.webmanifest + apple-touch-icon + favicon),
// generated at build time so no icon binaries are committed. Source art
// is the cracked-bell icon (chosen 2026-12-22), embedded as base64 WebP
// in build/app-icon-data.ts — see that file for Project Foundry swap
// instructions. Maskable gets the icon's dark-teal background padded
// around a smaller glyph so Android's circular crop cannot eat the arch.
const ICON_SOURCE_FILE: string | null = null; // e.g. 'src/assets/images/app-icon.png'
const ICON_BACKGROUND = '#01191f'; // sampled from the icon art's edge
const ICONS: Array<{ served: string; size: number; maskable?: boolean }> = [
  { served: 'icons/icon-192.png', size: 192 },
  { served: 'icons/icon-512.png', size: 512 },
  { served: 'icons/icon-maskable-512.png', size: 512, maskable: true },
  { served: 'icons/apple-touch-icon.png', size: 180 },
  { served: 'icons/favicon-32.png', size: 32 },
  { served: 'icons/favicon-16.png', size: 16 },
];

function iconSource(root: string): Buffer | string {
  return ICON_SOURCE_FILE
    ? path.resolve(root, ICON_SOURCE_FILE)
    : Buffer.from(APP_ICON_WEBP_BASE64.replace(/\s/g, ''), 'base64');
}

async function toIcon(source: Buffer | string, size: number, maskable = false): Promise<Buffer> {
  const { default: sharp } = await import('sharp');
  if (!maskable) {
    // Square, edge-to-edge source; platforms apply their own masks.
    return sharp(source)
      .resize(size, size, { fit: 'cover', position: 'centre' })
      .png({ palette: true, quality: 90 })
      .toBuffer();
  }
  const inner = Math.round(size * 0.8);
  const glyph = await sharp(source)
    .resize(inner, inner, { fit: 'cover', position: 'centre' })
    .png({ palette: true, quality: 90 })
    .toBuffer();
  const pad = Math.round((size - inner) / 2);
  return sharp({
    create: { width: size, height: size, channels: 4, background: ICON_BACKGROUND },
  })
    .composite([{ input: glyph, left: pad, top: pad }])
    .png({ palette: true, quality: 90 })
    .toBuffer();
}

// GLB embedded textures (2026-12-22 scope, GLB-COMPRESSION-SCOPE.md): the
// 74 Foundry GLBs in public/ embed ~10 MB of PNG textures that barely gzip
// (~60% of actual wire bytes; geometry already compresses well). Converting
// embedded PNG/JPEG textures to WebP (EXT_texture_webp, quality 85) at build
// time cuts GLB wire bytes ~55% with zero runtime changes — Three.js handles
// EXT_texture_webp natively and browsers decode WebP themselves. Source GLBs
// stay canonical in the repo; any GLB dropped into public/ converts
// automatically, no per-file list. Meshopt geometry compression added 2026-12-24 (decoder wired in
// meshoptLoader.ts, skin-split QA in MESHOOPT.md). A file that fails
// conversion ships as the original
// with a warning rather than failing the deploy.
const GLB_TEXTURE_QUALITY = 85;

type GlbConversion = { buf: Buffer<ArrayBuffer>; texturesConverted: number; texturesTotal: number };

let glbIoPromise: Promise<import('@gltf-transform/core').NodeIO> | null = null;
function glbIo(): Promise<import('@gltf-transform/core').NodeIO> {
  glbIoPromise ??= (async () => {
    const { NodeIO } = await import('@gltf-transform/core');
    const { ALL_EXTENSIONS } = await import('@gltf-transform/extensions');
    const { MeshoptEncoder, MeshoptDecoder } = await import('meshoptimizer');
    await MeshoptEncoder.ready;
    await MeshoptDecoder.ready;
    // Register every known extension so existing ones (e.g.
    // KHR_materials_emissive_strength) survive the round-trip untouched.
    return new NodeIO()
      .registerExtensions(ALL_EXTENSIONS)
      .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
  })();
  return glbIoPromise;
}

async function convertGlbTextures(input: Buffer<ArrayBuffer>): Promise<GlbConversion> {
  const io = await glbIo();
  const doc = await io.readBinary(new Uint8Array(input));
  const textures = doc.getRoot().listTextures();
  const convertible = textures.filter((t) => /image\/(png|jpeg)/.test(t.getMimeType()));
  const { default: sharp } = await import('sharp');
  const { textureCompress, meshopt } = await import('@gltf-transform/functions');
  const { MeshoptEncoder } = await import('meshoptimizer');
  await MeshoptEncoder.ready;
  // Meshopt geometry+animation compression (EXT_meshopt_compression +
  // KHR_mesh_quantization) layered on WebP textures; runtime loaders wire
  // three's MeshoptDecoder via src/game/rendering/meshoptLoader.ts.
  const transforms = [];
  if (convertible.length > 0) {
    transforms.push(textureCompress({ encoder: sharp, targetFormat: 'webp', quality: GLB_TEXTURE_QUALITY }));
  }
  transforms.push(meshopt({ encoder: MeshoptEncoder, level: 'high' }));
  await doc.transform(...transforms);
  const out = Buffer.from(await io.writeBinary(doc));
  // Never ship a conversion that grew the file.
  if (out.length >= input.length) {
    return { buf: input, texturesConverted: 0, texturesTotal: textures.length };
  }
  return { buf: out, texturesConverted: convertible.length, texturesTotal: textures.length };
}

function walkGlbs(dir: string): string[] {
  const found: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      found.push(...walkGlbs(full));
    } else if (entry.name.toLowerCase().endsWith('.glb')) {
      found.push(full);
    }
  }
  return found;
}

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
  const devGlbCache = new Map<string, { mtimeMs: number; buf: Buffer<ArrayBuffer> }>();
  return {
    name: 'bundle-housekeeping',
    // Dev: serve the WebP conversions on demand (originals stay in public/).
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = decodeURIComponent((req.url ?? '').split('?')[0].replace(/^\//, ''));
        if (url.toLowerCase().endsWith('.glb')) {
          // Serve the same WebP-texture conversion production ships, cached
          // per file mtime, so dev matches prod. Fall back to the original
          // on any conversion error (same policy as the build).
          const publicDir = path.resolve(root, 'public');
          const source = path.resolve(publicDir, url);
          if (!source.startsWith(publicDir + path.sep) || !fs.existsSync(source)) {
            next();
            return;
          }
          try {
            const { mtimeMs } = fs.statSync(source);
            let cached = devGlbCache.get(source);
            if (!cached || cached.mtimeMs !== mtimeMs) {
              const original = fs.readFileSync(source);
              let buf = original;
              try {
                buf = (await convertGlbTextures(original)).buf;
              } catch (err) {
                console.warn(`[bundle-housekeeping] GLB texture conversion failed for ${url}, serving original:`, err);
              }
              cached = { mtimeMs, buf };
              devGlbCache.set(source, cached);
            }
            res.writeHead(200, { 'Content-Type': 'model/gltf-binary', 'Content-Length': cached.buf.length });
            res.end(cached.buf);
          } catch (err) {
            next(err as Error);
          }
          return;
        }
        const icon = ICONS.find((i) => i.served === url);
        if (icon) {
          try {
            let buf = devCache.get(icon.served);
            if (!buf) {
              buf = await toIcon(iconSource(root), icon.size, icon.maskable);
              devCache.set(icon.served, buf);
            }
            res.writeHead(200, { 'Content-Type': 'image/png', 'Content-Length': buf.length });
            res.end(buf);
          } catch (err) {
            next(err as Error);
          }
          return;
        }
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
      for (const icon of ICONS) {
        const dest = path.resolve(distDir, icon.served);
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, await toIcon(iconSource(root), icon.size, icon.maskable));
      }
      // GLB embedded textures -> WebP, in place in dist (see
      // convertGlbTextures). Per-file fallback: ship the original + warn.
      const glbStart = Date.now();
      let glbFiles = 0;
      let glbConverted = 0;
      let texturesConverted = 0;
      let glbBytesBefore = 0;
      let glbBytesAfter = 0;
      for (const file of walkGlbs(distDir)) {
        const original = fs.readFileSync(file);
        glbFiles++;
        glbBytesBefore += original.length;
        try {
          const result = await convertGlbTextures(original);
          if (result.texturesConverted > 0) {
            fs.writeFileSync(file, result.buf);
            glbConverted++;
            texturesConverted += result.texturesConverted;
          }
          glbBytesAfter += result.buf.length;
        } catch (err) {
          console.warn(
            `[bundle-housekeeping] GLB texture conversion failed for ${path.relative(distDir, file)}, shipping original:`,
            err,
          );
          glbBytesAfter += original.length;
        }
      }
      console.log(
        `[bundle-housekeeping] GLB textures: ${texturesConverted} converted in ${glbConverted}/${glbFiles} files, ` +
          `${(glbBytesBefore / 1e6).toFixed(2)} MB -> ${(glbBytesAfter / 1e6).toFixed(2)} MB raw, ` +
          `${((Date.now() - glbStart) / 1000).toFixed(1)}s`,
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
