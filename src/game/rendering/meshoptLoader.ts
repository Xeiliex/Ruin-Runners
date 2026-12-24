import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

// Build-time meshopt compression (vite.config.ts bundle-housekeeping) emits
// EXT_meshopt_compression GLBs; every runtime loader must register three's
// decoder or compressed files throw. Single factory so new loaders can't
// forget. Decoder is ~29 KB, already in three, no wasm fetch.
export function createGltfLoader(): GLTFLoader {
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
}
