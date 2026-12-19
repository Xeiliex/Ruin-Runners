import {
  VoxelMaterialId,
  VoxelVolumeBuilder,
  voxelIndex,
  type VoxelAsset,
  type VoxelPaletteEntry,
} from './VoxelTypes';

/**
 * MagicaVoxel `.vox` binary parser & serializer.
 *
 * Supports standard RIFF chunk layout:
 *   VOX <version> -> MAIN -> SIZE + XYZI + optional RGBA palette.
 * Maps MagicaVoxel Z-up coordinates cleanly into Three.js Y-up space:
 *   (mvX, mvY, mvZ) -> (x = mvX, y = mvZ, z = mvY)
 */

function readAscii(view: DataView, offset: number, len: number): string {
  let out = '';
  for (let i = 0; i < len; i++) {
    out += String.fromCharCode(view.getUint8(offset + i));
  }
  return out;
}

function buildFallbackVoxPalette(): VoxelPaletteEntry[] {
  const pal: VoxelPaletteEntry[] = [{ color: 0x000000, material: VoxelMaterialId.Empty }];
  for (let i = 1; i < 256; i++) {
    const r = ((i * 53) & 0xff);
    const g = ((i * 97) & 0xff);
    const b = ((i * 151) & 0xff);
    pal.push({ color: (r << 16) | (g << 8) | b, material: VoxelMaterialId.Stone });
  }
  return pal;
}

export function parseMagicaVoxel(
  buffer: ArrayBuffer,
  opts: { id: string; name?: string; voxelSize?: number; license?: string }
): VoxelAsset {
  const view = new DataView(buffer);
  if (buffer.byteLength < 20 || readAscii(view, 0, 4) !== 'VOX ') {
    throw new Error('Invalid MagicaVoxel .vox file: missing VOX header.');
  }

  let offset = 8; // Skip "VOX " + uint32 version
  let sx = 0;
  let sy = 0;
  let sz = 0;
  let rawVoxels: Array<[number, number, number, number]> = [];
  let palette: VoxelPaletteEntry[] = buildFallbackVoxPalette();

  const readChunk = (start: number, end: number) => {
    let pos = start;
    while (pos + 12 <= end) {
      const chunkId = readAscii(view, pos, 4);
      const contentBytes = view.getUint32(pos + 4, true);
      const childrenBytes = view.getUint32(pos + 8, true);
      const contentStart = pos + 12;
      const childrenStart = contentStart + contentBytes;
      const chunkEnd = childrenStart + childrenBytes;

      if (chunkId === 'SIZE' && contentBytes >= 12) {
        const mvX = view.getUint32(contentStart, true);
        const mvY = view.getUint32(contentStart + 4, true);
        const mvZ = view.getUint32(contentStart + 8, true);
        // Convert MagicaVoxel Z-up to Three.js Y-up
        sx = mvX;
        sy = mvZ;
        sz = mvY;
      } else if (chunkId === 'XYZI' && contentBytes >= 4) {
        const count = view.getUint32(contentStart, true);
        rawVoxels = [];
        for (let i = 0; i < count; i++) {
          const base = contentStart + 4 + i * 4;
          if (base + 4 > childrenStart) break;
          const vx = view.getUint8(base);
          const vy = view.getUint8(base + 1);
          const vz = view.getUint8(base + 2);
          const colorIdx = view.getUint8(base + 3);
          rawVoxels.push([vx, vz, vy, colorIdx]);
        }
      } else if (chunkId === 'RGBA' && contentBytes >= 1024) {
        palette = [{ color: 0x000000, material: VoxelMaterialId.Empty }];
        for (let i = 0; i < 255; i++) {
          const base = contentStart + i * 4;
          const r = view.getUint8(base);
          const g = view.getUint8(base + 1);
          const b = view.getUint8(base + 2);
          palette.push({
            color: (r << 16) | (g << 8) | b,
            material: VoxelMaterialId.Stone,
          });
        }
      }

      if (childrenBytes > 0) {
        readChunk(childrenStart, Math.min(end, chunkEnd));
      }
      pos = chunkEnd;
    }
  };

  readChunk(offset, buffer.byteLength);

  if (sx <= 0 || sy <= 0 || sz <= 0) {
    throw new Error('Invalid MagicaVoxel .vox file: missing SIZE chunk.');
  }

  const builder = new VoxelVolumeBuilder(sx, sy, sz, palette);
  for (const [x, y, z, colorIdx] of rawVoxels) {
    if (colorIdx > 0) builder.set(x, y, z, colorIdx);
  }

  return builder.build({
    id: opts.id,
    name: opts.name ?? opts.id,
    voxelSize: opts.voxelSize ?? 0.1,
    pivot: [sx * 0.5, 0, sz * 0.5],
    destructible: false,
    provenance: 'magicavoxel',
    license: opts.license ?? 'Project Original',
  });
}

/**
 * Serializes any `VoxelAsset` back to a standard MagicaVoxel `.vox` binary buffer
 * (useful for round-trip verification and exporting procedural assets to MagicaVoxel/Blender).
 */
export function serializeMagicaVoxel(asset: VoxelAsset): ArrayBuffer {
  const voxels: Array<[number, number, number, number]> = [];
  for (let y = 0; y < asset.sy; y++) {
    for (let z = 0; z < asset.sz; z++) {
      for (let x = 0; x < asset.sx; x++) {
        const pIdx = asset.paletteIndices[voxelIndex(x, y, z, asset.sx, asset.sz)];
        if (pIdx > 0) {
          // Convert Three.js Y-up back to MagicaVoxel Z-up
          voxels.push([x, z, y, pIdx]);
        }
      }
    }
  }

  const sizeChunkBytes = 12 + 12;
  const xyziContentBytes = 4 + voxels.length * 4;
  const xyziChunkBytes = 12 + xyziContentBytes;
  const rgbaChunkBytes = 12 + 1024;
  const mainChildrenBytes = sizeChunkBytes + xyziChunkBytes + rgbaChunkBytes;
  const totalBytes = 8 + 12 + mainChildrenBytes;

  const buf = new ArrayBuffer(totalBytes);
  const view = new DataView(buf);
  let pos = 0;

  const writeAscii = (s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(pos++, s.charCodeAt(i));
  };
  const writeU32 = (v: number) => {
    view.setUint32(pos, v >>> 0, true);
    pos += 4;
  };

  // Header
  writeAscii('VOX ');
  writeU32(150);

  // MAIN
  writeAscii('MAIN');
  writeU32(0);
  writeU32(mainChildrenBytes);

  // SIZE (mvX = sx, mvY = sz, mvZ = sy)
  writeAscii('SIZE');
  writeU32(12);
  writeU32(0);
  writeU32(asset.sx);
  writeU32(asset.sz);
  writeU32(asset.sy);

  // XYZI
  writeAscii('XYZI');
  writeU32(xyziContentBytes);
  writeU32(0);
  writeU32(voxels.length);
  for (const [x, y, z, c] of voxels) {
    view.setUint8(pos++, x & 0xff);
    view.setUint8(pos++, y & 0xff);
    view.setUint8(pos++, z & 0xff);
    view.setUint8(pos++, c & 0xff);
  }

  // RGBA (256 entries, palette index 1..255 stored at slot 0..254)
  writeAscii('RGBA');
  writeU32(1024);
  writeU32(0);
  for (let i = 1; i <= 256; i++) {
    const entry = asset.palette[i];
    const hex = entry?.color ?? 0x000000;
    view.setUint8(pos++, (hex >> 16) & 0xff);
    view.setUint8(pos++, (hex >> 8) & 0xff);
    view.setUint8(pos++, hex & 0xff);
    view.setUint8(pos++, 255);
  }

  return buf;
}
