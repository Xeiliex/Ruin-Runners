import * as THREE from 'three';
import { SharedDamageArtworkPool } from './rendering/DamageArtwork';
import {
  FoundryDamageLoader,
  resolveArtPassIIVariant,
  resolveDebrisVariant,
  resolveStructuralVariant,
} from './rendering/FoundryDamageLoader';
import {
  FoundryLandmarkLoader,
  getLandmarkForStage,
} from './rendering/FoundryLandmarkLoader';
import { FoundryPropLoader } from './rendering/FoundryPropLoader';
import {
  buildKeystoneAssembly,
  resolveTollhouseKeystoneSpec,
} from './rendering/ArchitecturalAssembly';
import { buildKeystoneTraversal, resolveKeystoneTraversalSpec } from './rendering/KeystoneTraversal';
import {
  FOUNDRY_HERO_ANIM_PROFILE,
  collectCrossedAnimMarkers,
  resolveFoundryAnimationClip,
  type ResolvedAnimationClip,
  type SemanticAnimState,
} from './rendering/FoundryAnimationResolver';
import {
  FoundryActorLoader,
  disposeFoundryActorInstance,
  resolveEnemyFoundrySpec,
  resolveHeroFoundrySpec,
} from './rendering/FoundryActorRegistry';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { RARITY_COLORS } from './data';
import { drawGearArt } from './gearArt';
import {
  createAtmosphericSkyMaterial,
  createBellResonanceMaterial,
  createFluidSurfaceMaterial,
} from './Hd2dShaders';
import {
  createBuildingTextureSet,
  createFogRibbonTexture,
  createThemeTextureSet,
  getEnemySpriteTexture,
  getHeroSpriteTexture,
  getNpcSpriteTexture,
  type BuildingTextureSet,
  type ThemeTextureSet,
} from './Hd2dTextures';
import { SnowField } from './SnowField';
import { AmbientWildlife } from './AmbientWildlife';
import {
  AlinaVoxelRig,
  buildVoxelMesh,
  createVoxelBucketMaterials,
  getTollhouseArchitectureKit,
  getTollhouseStoryProps,
  getTollhouseVoxelLibrary,
  VoxelDestructionSystem,
  VoxelRenderer,
  type VoxelBucketMaterials,
  type VoxelPlacement,
} from './rendering/voxel';
import {
  getStageBendControls,
  StagePathCurve,
  type PathSample,
} from './rendering/StagePathCurve';
import {
  getAlinaHighDetailTexture,
} from './rendering/AlinaHighDetailSprite';
import { FoundryAlina } from './rendering/character/FoundryAlina';
import { FoundryEnemy } from './rendering/character/FoundryEnemy';
import { sound } from './sound';
import {
  foundryAssetRegistry,
  type FoundryAssetInstance,
} from './rendering/foundry/FoundryAssetRegistry';
import { AlinaHybridRig } from './rendering/character/AlinaHybridCharacter';
import { CharacterGroundingDebug } from './rendering/character/CharacterGroundingDebug';
import type {
  CharacterEquipmentVisual,
  CharacterRenderMode,
} from './rendering/character/ModularCharacter';
import { getStageSpec } from './stagespecs/stageSpec';
import { buildKitPieces, type KitRenderResult } from './stagekit/kitRenderer';
import { buildForegroundDepth, type ForegroundDepthResult } from './stagekit/foregroundDepth';
import { buildTollhouseArchitecture } from './stagekit/tollhouseArchitecture';
import type { EnvironmentalState } from './rendering/EnvironmentalState';
import {
  PERFORMANCE_PROFILE_EVENT,
  dispatchPerformanceProfileResolution,
  loadPerformanceProfileSetting,
  persistVolumetricEnabled,
  recordAutoStepDown,
  resolveInitialVolumetricEnabled,
  resolvePerformanceProfile,
  stepDownProfile,
  PERFORMANCE_PROFILES,
  type PerformanceProfileResolution,
} from './rendering/RenderQuality';
import type { BenchmarkRecorder } from './rendering/BenchmarkRecorder';
import {
  drawHd2dAimReticle,
  drawPixelFloatingNumber,
  drawPixelSlashArc,
  getBellSpriteCanvas,
  resolvePlayerFrameKey,
  type HeroFrameKey,
} from './PixelArtSprites';
import type {
  Afterimage,
  ArtificialBellId,
  CampNpcEntity,
  CampNpcKind,
  EnemyEntity,
  FloatingNumber,
  GroundLootDrop,
  HeroAoeZone,
  HeroId,
  Particle,
  PlatformRect,
  PlayerEntity,
  ProjectileEntity,
  SalvageOrb,
  SlashArc,
  StageConfig,
  StageTheme,
  UltimateStrikeVisual,
  WeatherKind,
  WorldProp,
} from './types';

export const HD2D_GROUND_Y = 584;
export const WORLD_SCALE = 1 / 52; // 52 sim px = 1.0 Three.js world unit
export const CAMERA_VIEW_W = 1120; // Exact visible sim width at z = 0 for our 34-deg tilted camera

export interface Hd2dAimOverlay {
  originX: number;
  originY: number;
  originZ?: number;
  targetX: number;
  targetY: number;
  targetZ?: number;
  color: string;
}

export interface Hd2dBellShockwave {
  x: number;
  y: number;
  z?: number;
  color: string;
  glowColor: string;
  bellId: ArtificialBellId;
  progress: number;
}

export interface Hd2dRenderState {
  cameraX: number;
  shakeX: number;
  shakeY: number;
  worldTime: number;
  player: PlayerEntity;
  heroAuraColor: string;
  enemies: EnemyEntity[];
  props: WorldProp[];
  projectiles: ProjectileEntity[];
  orbs: SalvageOrb[];
  groundLoot: GroundLootDrop[];
  particles: Particle[];
  slashArcs: SlashArc[];
  aoeZones: HeroAoeZone[];
  ultimateStrikes: UltimateStrikeVisual[];
  ultFlash: { color: string; alpha: number } | null;
  perfectDodgeFlash?: { alpha: number } | null;
  floatingNumbers: FloatingNumber[];
  afterimages: Afterimage[];
  aimOverlay: Hd2dAimOverlay | null;
  bellShockwave: Hd2dBellShockwave | null;
  campNpcs?: CampNpcEntity[];
  envState?: EnvironmentalState;
  heroEquipment?: CharacterEquipmentVisual;
  simulationFrozen?: boolean;
  /** Bell-Step counter window open (perfect dodge): hero holds Guard stance. */
  counterReady?: boolean;
  indoorBlend?: number;
  indoorFocusX?: number;
  indoorShopIndex?: number;
  cameraZoomPunch?: number;
  cameraFocusX?: number;
  cameraFocusZ?: number;
}

// ==================== SOFTWARE WEBGL DETECTION & PACING ====================
let cachedIsSoftwareGl: boolean | null = null;

function detectSoftwareWebGL(): boolean {
  if (cachedIsSoftwareGl !== null) return cachedIsSoftwareGl;
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) {
      cachedIsSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '') : '';
    const isSoft = /SwiftShader|llvmpipe|Software|Mesa OffScreen|Basic Render/i.test(rendererStr);
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    cachedIsSoftwareGl = isSoft;
    return isSoft;
  } catch {
    cachedIsSoftwareGl = false;
    return false;
  }
}

// ==================== CUSTOM TILT-SHIFT MINIATURE DOF + SECRET OF MANA COLOR GRADE ====================
const TiltShiftColorGradeShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uFocusY: { value: 0.46 },
    uFocusWidth: { value: 0.19 },
    uBlurStrength: { value: 2.8 },
    uTintWarm: { value: new THREE.Color(1.05, 1.01, 0.95) },
    uTintShadow: { value: new THREE.Color(0.93, 0.96, 1.04) },
    uVignette: { value: 0.28 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uFocusY;
    uniform float uFocusWidth;
    uniform float uBlurStrength;
    uniform vec3 uTintWarm;
    uniform vec3 uTintShadow;
    uniform float uVignette;
    varying vec2 vUv;

    void main() {
      // Distance outside the sharp diorama focal band (top background + bottom foreground blur)
      float dist = max(0.0, abs(vUv.y - uFocusY) - uFocusWidth);
      float blurAmt = smoothstep(0.0, 0.34, dist) * uBlurStrength;
      vec2 px = (1.0 / uResolution) * blurAmt;

      vec4 col = texture2D(tDiffuse, vUv);
      if (blurAmt > 0.12) {
        // 9-tap circular bokeh kernel for smooth tilt-shift miniature look
        vec4 sum = col * 0.22;
        sum += texture2D(tDiffuse, vUv + vec2( px.x,  0.0)) * 0.11;
        sum += texture2D(tDiffuse, vUv + vec2(-px.x,  0.0)) * 0.11;
        sum += texture2D(tDiffuse, vUv + vec2( 0.0,  px.y)) * 0.11;
        sum += texture2D(tDiffuse, vUv + vec2( 0.0, -px.y)) * 0.11;
        sum += texture2D(tDiffuse, vUv + vec2( px.x * 0.72,  px.y * 0.72)) * 0.085;
        sum += texture2D(tDiffuse, vUv + vec2(-px.x * 0.72,  px.y * 0.72)) * 0.085;
        sum += texture2D(tDiffuse, vUv + vec2( px.x * 0.72, -px.y * 0.72)) * 0.085;
        sum += texture2D(tDiffuse, vUv + vec2(-px.x * 0.72, -px.y * 0.72)) * 0.085;
        col = sum;
      }

      // Subtle miniature-lens peripheral chromatic fringing (strictly outside center focal band)
      vec2 fromCenter = vUv - 0.5;
      float edgeAmt = smoothstep(0.32, 0.74, length(fromCenter));
      if (edgeAmt > 0.01) {
        vec2 caOff = fromCenter * (0.0018 * edgeAmt);
        float rCh = texture2D(tDiffuse, vUv + caOff).r;
        float bCh = texture2D(tDiffuse, vUv - caOff).b;
        col.r = mix(col.r, rCh, 0.55);
        col.b = mix(col.b, bCh, 0.55);
      }

      // Atmospheric Secret-of-Mana / Octopath color grading: deep shadows, warm golden highlights
      float luma = dot(col.rgb, vec3(0.299, 0.587, 0.114));
      vec3 graded = mix(col.rgb * uTintShadow, col.rgb * uTintWarm, smoothstep(0.16, 0.76, luma));
      // Subtle warm highlight halation sheen on torches, sunbeams & bell flashes
      float hiMask = smoothstep(0.68, 1.0, luma);
      graded += uTintWarm * hiMask * 0.045;
      // Gentle vibrance boost
      float maxC = max(graded.r, max(graded.g, graded.b));
      float minC = min(graded.r, min(graded.g, graded.b));
      float sat = maxC - minC;
      graded = mix(vec3(luma), graded, 1.16 - sat * 0.12);
      // Filmic S-curve contrast
      graded = mix(graded, graded * graded * (3.0 - 2.0 * graded), 0.21);

      // Subtle diorama edge vignette
      vec2 centered = fromCenter * vec2(1.12, 1.0);
      float vig = 1.0 - smoothstep(0.38, 0.86, length(centered)) * uVignette;
      gl_FragColor = vec4(clamp(graded * vig, 0.0, 1.0), 1.0);
    }
  `,
};

// ==================== STAGE ATMOSPHERE PALETTES ====================
interface ThemeAtmosphere {
  skyTop: string;
  skyMid: string;
  skyHor: string;
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  sunDir: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  torchColor: number;
  runeColor: number;
  rayColor: string;
  foliageColors: number[];
  mountainColor: number;
  particleColor: number;
  isRain: boolean;
  isIndoor: boolean;
  defaultWeather: WeatherKind;
  warmTint: [number, number, number];
  shadowTint: [number, number, number];
}

const THEME_ATMOSPHERES: Record<StageTheme, ThemeAtmosphere> = {
  camp: {
    // Sunlit Wayside Frontier Outpost Clearing
    skyTop: '#1f2e4f',
    skyMid: '#7c5c5c',
    skyHor: '#f2be79',
    fogColor: 0x8f745c,
    fogDensity: 0.012,
    sunColor: 0xffd594,
    sunIntensity: 2.75,
    sunDir: [14, 18, 10],
    hemiSky: 0xa5ccff,
    hemiGround: 0x3f572c,
    hemiIntensity: 1.0,
    torchColor: 0xffa03d,
    runeColor: 0xfbbf24,
    rayColor: 'rgba(255, 224, 148, 0.22)',
    foliageColors: [0x3d8f3c, 0x56ad46, 0x2d7035, 0x73bd4c],
    mountainColor: 0x455061,
    particleColor: 0xfef08a,
    isRain: false,
    isIndoor: false,
    defaultWeather: 'breeze',
    warmTint: [1.07, 1.02, 0.93],
    shadowTint: [0.91, 0.95, 1.04],
  },
  tollhouse: {
    // Secret of Mana golden-hour emerald ruins
    skyTop: '#233056',
    skyMid: '#7d535c',
    skyHor: '#f4b36c',
    fogColor: 0x9b7a62,
    fogDensity: 0.0155,
    sunColor: 0xffd28a,
    sunIntensity: 2.8,
    sunDir: [14, 18, 9],
    hemiSky: 0x9ac6ff,
    hemiGround: 0x3b522a,
    hemiIntensity: 0.95,
    torchColor: 0xff9d3b,
    runeColor: 0xfbbf24,
    rayColor: 'rgba(255, 224, 148, 0.24)',
    foliageColors: [0x3d8f3c, 0x57ad46, 0x2f7537, 0x76bf4d],
    mountainColor: 0x454f5e,
    particleColor: 0xfef08a,
    isRain: false,
    isIndoor: false,
    defaultWeather: 'breeze',
    warmTint: [1.08, 1.02, 0.92],
    shadowTint: [0.9, 0.94, 1.05],
  },
  granary: {
    // Amber torch-lit sunken stone vaults
    skyTop: '#140e0b',
    skyMid: '#2a1c15',
    skyHor: '#4d3221',
    fogColor: 0x2c1d15,
    fogDensity: 0.022,
    sunColor: 0xffb067,
    sunIntensity: 1.9,
    sunDir: [8, 15, 10],
    hemiSky: 0x8a6d5c,
    hemiGround: 0x261a12,
    hemiIntensity: 0.72,
    torchColor: 0xff8c2e,
    runeColor: 0xfb923c,
    rayColor: 'rgba(255, 182, 98, 0.2)',
    foliageColors: [0x4c6e34, 0x627d3c, 0x3b5228, 0x788f44],
    mountainColor: 0x291e18,
    particleColor: 0xfdba74,
    isRain: false,
    isIndoor: true,
    defaultWeather: 'mist',
    warmTint: [1.1, 0.99, 0.88],
    shadowTint: [0.92, 0.9, 0.98],
  },
  watchtower: {
    // Crisp violet-silver twilight ridge
    skyTop: '#121a38',
    skyMid: '#37426b',
    skyHor: '#9c788d',
    fogColor: 0x4c4c6b,
    fogDensity: 0.016,
    sunColor: 0xdbeafe,
    sunIntensity: 2.35,
    sunDir: [-12, 17, 10],
    hemiSky: 0x93c5fd,
    hemiGround: 0x2d3a32,
    hemiIntensity: 0.92,
    torchColor: 0xff9238,
    runeColor: 0x60a5fa,
    rayColor: 'rgba(210, 228, 255, 0.2)',
    foliageColors: [0x2f6b4b, 0x3f8256, 0x24523b, 0x529964],
    mountainColor: 0x333c59,
    particleColor: 0xbfdbfe,
    isRain: false,
    isIndoor: false,
    defaultWeather: 'snow',
    warmTint: [1.03, 1.0, 1.05],
    shadowTint: [0.88, 0.93, 1.08],
  },
  abbey: {
    // Mystical Secret-of-Mana emerald-teal sunken cloister
    skyTop: '#0c1f29',
    skyMid: '#1d4d57',
    skyHor: '#4ea39e',
    fogColor: 0x265c5c,
    fogDensity: 0.0175,
    sunColor: 0xa7f3d0,
    sunIntensity: 2.3,
    sunDir: [10, 19, 8],
    hemiSky: 0x6ee7b7,
    hemiGround: 0x163834,
    hemiIntensity: 0.95,
    torchColor: 0x5eead4,
    runeColor: 0x2dd4bf,
    rayColor: 'rgba(153, 246, 228, 0.22)',
    foliageColors: [0x1f7a62, 0x2e9c78, 0x185c4c, 0x4eb88b],
    mountainColor: 0x1c4147,
    particleColor: 0x99f6e4,
    isRain: false,
    isIndoor: false,
    defaultWeather: 'mist',
    warmTint: [0.96, 1.06, 1.04],
    shadowTint: [0.86, 0.98, 1.02],
  },
  kiln: {
    // Volcanic magma-lit bronze catacombs
    skyTop: '#1a0c0a',
    skyMid: '#471a12',
    skyHor: '#9c3619',
    fogColor: 0x471d12,
    fogDensity: 0.02,
    sunColor: 0xffa04a,
    sunIntensity: 2.3,
    sunDir: [10, 14, 11],
    hemiSky: 0xfb923c,
    hemiGround: 0x29110c,
    hemiIntensity: 0.78,
    torchColor: 0xff6b1a,
    runeColor: 0xf97316,
    rayColor: 'rgba(255, 160, 82, 0.22)',
    foliageColors: [0x6e3a24, 0x8a4829, 0x542c1c, 0xa8592d],
    mountainColor: 0x331610,
    particleColor: 0xfb923c,
    isRain: false,
    isIndoor: true,
    defaultWeather: 'embers',
    warmTint: [1.12, 0.98, 0.88],
    shadowTint: [0.95, 0.88, 0.92],
  },
  scar: {
    // Outdoor vitrified crater: ash sky, ember drift, crystal accents.
    // Fixes Scar running the indoor kiln theme (stage audit 2026-12-23).
    skyTop: '#1c1418',
    skyMid: '#4a2c26',
    skyHor: '#b06a3c',
    fogColor: 0x5a4038,
    fogDensity: 0.014,
    sunColor: 0xffb36b,
    sunIntensity: 2.5,
    sunDir: [-10, 16, 10],
    hemiSky: 0xc9a189,
    hemiGround: 0x2e211c,
    hemiIntensity: 0.85,
    torchColor: 0xff8c2e,
    runeColor: 0xf59e0b,
    rayColor: 'rgba(255, 170, 90, 0.18)',
    // Ash / basalt / vitrified crystal, not moss.
    foliageColors: [0x3a3230, 0x55453c, 0x2c2a30, 0x6e5638],
    mountainColor: 0x3d2f2c,
    particleColor: 0xfbbf24,
    isRain: false,
    isIndoor: false,
    defaultWeather: 'embers',
    warmTint: [1.1, 0.99, 0.9],
    shadowTint: [0.93, 0.9, 0.96],
  },
  caveApproach: {
    // Rain-swept Alderbrook Ridge approaching the Stillbell cave mouth
    skyTop: '#0b1324',
    skyMid: '#1f3352',
    skyHor: '#4a6885',
    fogColor: 0x2c4259,
    fogDensity: 0.018,
    sunColor: 0xcbe4ff,
    sunIntensity: 2.1,
    sunDir: [-10, 16, 10],
    hemiSky: 0x94b8db,
    hemiGround: 0x1f3028,
    hemiIntensity: 0.88,
    torchColor: 0xfbbf24,
    runeColor: 0xfbbf24,
    rayColor: 'rgba(186, 230, 253, 0.18)',
    foliageColors: [0x214f38, 0x2e6645, 0x193d2d, 0x3f7d52],
    mountainColor: 0x203045,
    particleColor: 0xbae6fd,
    isRain: true,
    isIndoor: false,
    defaultWeather: 'rain',
    warmTint: [0.98, 1.01, 1.06],
    shadowTint: [0.88, 0.94, 1.06],
  },
};

function createSkyBackdropTexture(atm: ThemeAtmosphere): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, atm.skyTop);
  grad.addColorStop(0.55, atm.skyMid);
  grad.addColorStop(1, atm.skyHor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createLightShaftTexture(rgbaColor: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const hGrad = ctx.createLinearGradient(0, 0, 128, 0);
  hGrad.addColorStop(0, 'rgba(255,255,255,0)');
  hGrad.addColorStop(0.35, rgbaColor);
  hGrad.addColorStop(0.5, rgbaColor);
  hGrad.addColorStop(0.65, rgbaColor);
  hGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, 128, 256);

  // Vertical soft fade top & bottom
  ctx.globalCompositeOperation = 'destination-in';
  const vGrad = ctx.createLinearGradient(0, 0, 0, 256);
  vGrad.addColorStop(0, 'rgba(255,255,255,0.2)');
  vGrad.addColorStop(0.25, 'rgba(255,255,255,1)');
  vGrad.addColorStop(0.8, 'rgba(255,255,255,0.75)');
  vGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, 128, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSoftGlowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.6)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// ==================== DYNAMIC ENTITY POOL ENTRY ====================
interface TorchAnchor {
  x: number;
  y: number;
  z: number;
  phase: number;
  flameMesh: THREE.Mesh;
}

interface PropVisual {
  group: THREE.Group;
  kind: WorldProp['kind'];
  glowMesh?: THREE.Mesh;
  lidMesh?: THREE.Mesh;
  pivotGroup?: THREE.Group;
}

// ==================== MAIN HD-2D THREE.JS DIORAMA RENDERER ====================
export class Hd2dSceneRenderer {
  private mountEl: HTMLElement;
  private stage: StageConfig;
  private platforms: PlatformRect[];
  private worldLength: number;
  private worldLen3d: number;
  private readonly wildlife: AmbientWildlife;
  private atm: ThemeAtmosphere;
  private isSoftwareGl: boolean;
  private performanceResolution: PerformanceProfileResolution;
  private performanceFrameCount = 0;
  private autoStepDownCooldownUntil = 0;
  private profileChangeHandler: ((event: Event) => void) | null = null;
  private foregroundDepth: ForegroundDepthResult | null = null;
  private heroActorLoadFailed = new Set<string>();

  private renderer: THREE.WebGLRenderer;
  private overlayCanvas: HTMLCanvasElement;
  private overlayCtx: CanvasRenderingContext2D;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private tiltShiftPass: ShaderPass | null = null;
  private pmremGenerator: THREE.PMREMGenerator | null = null;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;

  private hemiLight!: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private studioHemiLight!: THREE.HemisphereLight;
  private studioKeyLight!: THREE.DirectionalLight;
  private studioFillLight!: THREE.DirectionalLight;
  private inspectGroundDisc: THREE.Mesh | null = null;
  private baseHemiIntensity = 0.7;
  private baseSunIntensity = 2.0;
  private baseRimIntensity = 0.5;
  private torchLights: THREE.PointLight[] = [];
  private cobbleMat: THREE.MeshStandardMaterial | null = null;
  private skyShaderMat: THREE.ShaderMaterial | null = null;
  private puddleShaderMat: THREE.ShaderMaterial | null = null;
  private puddleMeshes: THREE.Mesh[] = [];
  private lightShafts: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; baseX: number; phase: number }[] = [];
  private cloudRibbon: { tex: THREE.CanvasTexture; mesh: THREE.Mesh } | null = null;
  private starPoints: THREE.Points | null = null;
  private fireflyPoints: THREE.Points | null = null;
  private fireflyPositions: Float32Array | null = null;
  private fireflySeeds: { x: number; y: number; z: number; phase: number; speed: number }[] = [];
  private torchAnchors: TorchAnchor[] = [];
  private torchHaloMeshes: THREE.Mesh[] = [];
  private runeMeshes: THREE.Mesh[] = [];
  private bannerMeshes: THREE.Mesh[] = [];
  private fluidMesh: THREE.Mesh | null = null;
  private fluidShaderMat: THREE.ShaderMaterial | null = null;
  private textures: ThemeTextureSet;
  private buildingTextures: BuildingTextureSet | null = null;
  private campBuildingCutaways: {
    mats: { mat: THREE.MeshStandardMaterial; baseOpacity: number }[];
    snowMeshes: THREE.Mesh[];
  }[] = [];
  // Vertical Slice: Foreground building-arch / cave rock facades that cross-fade (X-Ray) when Alina steps behind them!
  private xrayOccluders: {
    sMin: number;
    sMax: number;
    yMin: number;
    yMax: number;
    zThreshold: number;
    mat: THREE.MeshStandardMaterial;
    baseOpacity: number;
    currentOpacity: number;
  }[] = [];
  private heroXRayMesh: THREE.Mesh | null = null;
  private heroXRayMat: THREE.MeshBasicMaterial | null = null;
  private softGlowTex: THREE.CanvasTexture;
  private skyTex: THREE.CanvasTexture;
  private rayTex: THREE.CanvasTexture;

  // Living Nature, Wind, Weather, Parallax Fog & Accumulating Snow
  private weather: WeatherKind;
  private lastRenderTime = 0;
  private heroWasGrounded = true;
  private heroLastAirVy = 0;
  private heroLandTimer = 0;
  private heroLandStrength = 0;
  private fogBaseTex: THREE.CanvasTexture;
  private snowField: SnowField;
  private snowMesh!: THREE.Mesh;
  private snowMat!: THREE.MeshBasicMaterial;
  private snowCapMeshes: THREE.Mesh[] = [];
  private fogRibbons: {
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    tex: THREE.CanvasTexture;
    parallax: number;
    windSpeed: number;
    baseOpacity: number;
  }[] = [];
  // Forest instancing: tree parts batched per geometry/material/shadow-flag;
  // per-tree wind sway is applied by recomposing instance matrices each frame.
  private forestTrees: {
    pos: THREE.Vector3;
    rotY: number;
    scale: number;
    phase: number;
    amp: number;
  }[] = [];
  private forestBatches: {
    mesh: THREE.InstancedMesh;
    base: THREE.Matrix4[];
    treeIdx: number[];
    snow: boolean;
    selected: number[];
  }[] = [];
  private grassSelected: number[] = [];
  private forestDummy = new THREE.Object3D();
  private forestTmpM = new THREE.Matrix4();
  private grassInst: THREE.InstancedMesh | null = null;
  private grassSeeds: { x: number; y: number; z: number; scale: number; phase: number }[] = [];
  private grassDummy = new THREE.Object3D();

  // Project Volumetric (Phase C & D): Curvilinear Stage Path, Reversible Benchmark, Localized Destruction & Telemetry
  private readonly stagePath: StagePathCurve;
  private skyBackdropGroup: THREE.Group | null = null;
  private classicBenchmarkGroup: THREE.Group | null = null;
  private volumetricBenchmarkRenderer: VoxelRenderer | null = null;
  private platformVoxelRenderer: VoxelRenderer | null = null;
  private voxelDestruction: VoxelDestructionSystem | null = null;
  private foundryEnvGroup: THREE.Group | null = null;
  private foundryEnvInstances: FoundryAssetInstance[] = [];
  private alinaVoxelRig: AlinaVoxelRig | null = null;
  private alinaHybridRig: AlinaHybridRig | null = null;
  private groundingDebug: CharacterGroundingDebug | null = null;
  // Volume IV-B (P1): Retain established default renderer until visual benchmark is reviewed!
  private foundry?: FoundryAlina;
  private alinaMode: CharacterRenderMode = 'foundry';
  private inspectCameraMode = false;
  private inspectCameraBlend = 0;
  private inspectDistance = 6.2;
  private inspectRotationDeg = 22;
  private inspectAutoRotate = false;
  private inspectLighting: 'gameplay' | 'neutral' = 'gameplay';
  private slowCombat = false;
  private inspectPreviewAnim: 'live' | 'idle' | 'run' | 'attack' | 'heavy1' | 'heavy2' | 'heavyFinisher' | 'dodge' = 'live';
  private inspectPreviewClock = 0;
  private lastEnvStats: { activeCells: number; scorchedCells: number } = { activeCells: 0, scorchedCells: 0 };
  private lastScorchTime = -10;
  private diegeticVoxelMats: VoxelBucketMaterials | null = null;
  private propLastHp = new Map<number, number>();
  private propShattered = new Set<number>();
  private volumetricBenchmarkAvailable = false;
  private volumetricBenchmarkEnabled = false;
  private lastCameraS = 10.8;
  private lastCameraYaw = 0;
  private readonly tmpPathPos = new THREE.Vector3();
  private readonly tmpPathPos2 = new THREE.Vector3();
  private readonly tmpPathSample: PathSample = { x: 0, z: 0, tx: 1, tz: 0, rx: 0, rz: 1, yaw: 0 };
  private perfFrameSamples: number[] = [];
  private lastFramePerfMs = 0;
  private lastRenderCalls = 0;
  private lastRenderTriangles = 0;
  private benchmarkRecorder: BenchmarkRecorder | null = null;

  // Ambient 3D floating dust / leaves / snow / mist / embers + Slanted Rain Streaks & Splash Ripples
  private ambientPoints: THREE.Points;
  private ambientMat: THREE.PointsMaterial;
  private ambientPositions: Float32Array;
  private ambientPhases: Float32Array;
  private ambientCount: number;
  private rainInst: THREE.InstancedMesh;
  private rainDrops: { x: number; y: number; z: number; spd: number }[] = [];
  private rainDummy = new THREE.Object3D();
  private rainSplashPool: {
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    phase: number;
    xOffset: number;
    z: number;
  }[] = [];

  // Hero 96x88 pixel billboard + 0.8m tactical base ring + Z-depth guides + air plumb line + Artificial Bell shockwave
  private heroMesh: THREE.Mesh;
  private heroMat: THREE.MeshStandardMaterial;
  private heroAuraMesh: THREE.Mesh;
  private heroAuraMat: THREE.MeshBasicMaterial;
  private heroShadowMesh: THREE.Mesh;
  private heroBaseRingMesh: THREE.Mesh;
  private heroBaseRingMat: THREE.MeshBasicMaterial;
  private heroDepthRailMesh: THREE.Mesh;
  private heroDepthRailMat: THREE.MeshBasicMaterial;
  private heroLaneStripMesh: THREE.Mesh;
  private heroLaneStripMat: THREE.MeshBasicMaterial;
  private heroPlumbMesh: THREE.Mesh;
  private heroPlumbMat: THREE.MeshBasicMaterial;
  private heroGroundLight: THREE.PointLight;
  private bellWaveMesh: THREE.Mesh;
  private bellWaveMat: THREE.ShaderMaterial;
  private bellHaloRingMesh: THREE.Mesh;
  private bellHaloRingMat: THREE.MeshBasicMaterial;
  private bellFlashLight: THREE.PointLight;

  // Dynamic pools (zero per-frame geometry allocation)
  private enemyMeshes = new Map<
    number,
    {
      mesh: THREE.Mesh;
      mat: THREE.MeshStandardMaterial;
      shadow: THREE.Mesh;
      ring: THREE.Mesh;
      ringMat: THREE.MeshBasicMaterial;
      foundryRig?: FoundryEnemy;
      foundryGlb?: THREE.Group;
      foundryGlbBaseY?: number;
      foundryMixer?: THREE.AnimationMixer;
      foundryActions?: Map<string, THREE.AnimationAction>;
      foundryActiveClip?: string;
      foundryMats?: THREE.MeshStandardMaterial[];
      actorSpecId?: string;
      actorLoadState?: 'loading' | 'ready' | 'failed';
    }
  >();
  private npcMeshes = new Map<
    string,
    { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; shadow: THREE.Mesh }
  >();
  private propVisuals = new Map<number, PropVisual>();
  private afterimagePool: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
  private projPool: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
  private orbPool: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
  private lootPool: {
    group: THREE.Group;
    icon: THREE.Sprite;
    beamMat: THREE.MeshBasicMaterial;
  }[] = [];
  private particlePool: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
  private aoePool: {
    group: THREE.Group;
    discMesh: THREE.Mesh;
    discMat: THREE.MeshBasicMaterial;
    wallMesh: THREE.Mesh;
    wallMat: THREE.MeshBasicMaterial;
  }[] = [];
  private ultPool: {
    group: THREE.Group;
    pillarMesh: THREE.Mesh;
    pillarMat: THREE.MeshBasicMaterial;
    coreMesh: THREE.Mesh;
    coreMat: THREE.MeshBasicMaterial;
    swordMesh: THREE.Mesh;
    swordMat: THREE.MeshBasicMaterial;
  }[] = [];

  // Shared reusable geometries (disposed cleanly on unmount)
  private unitPlaneGeo: THREE.PlaneGeometry;
  private shadowDiscGeo: THREE.CircleGeometry;
  private shadowDiscMat: THREE.MeshBasicMaterial;
  private projArrowGeo: THREE.BoxGeometry;
  private projOrbGeo: THREE.OctahedronGeometry;
  private particleGeo: THREE.OctahedronGeometry;
  private lootTextures = new Map<string, THREE.CanvasTexture>();
  private lootBeamGeo: THREE.CylinderGeometry;
  private aoeWallGeo: THREE.CylinderGeometry;
  private ultPillarGeo: THREE.CylinderGeometry;
  private ultSwordGeo: THREE.BoxGeometry;
  private damageArtwork = new SharedDamageArtworkPool();
  private foundryDamageLoader = new FoundryDamageLoader();
  private foundryLandmarkLoader = new FoundryLandmarkLoader();
  private foundryPropLoader = new FoundryPropLoader();
  private activeWorldPropGroup: THREE.Group | null = null;
  private kitRender: KitRenderResult | null = null;
  private foundryActorLoader = new FoundryActorLoader();
  private heroFoundryInstances = new Map<
    string,
    {
      root: THREE.Group;
      baseY: number;
      mixer?: THREE.AnimationMixer;
      actions?: Map<string, THREE.AnimationAction>;
      activeClip?: string;
      activeResolved?: ResolvedAnimationClip | null;
      lastPhase?: number;
      materials: THREE.MeshStandardMaterial[];
    }
  >();
  private heroFoundryLoading = new Set<string>();
  private activeLandmarkGroup: THREE.Group | null = null;
  private useAuthoredDamage = true;
  public setUseAuthoredDamage(enabled: boolean) {
    this.useAuthoredDamage = enabled;
    this.damageSigByPropId.clear();
  }
  public setShowLandmarks(visible: boolean) {
    if (this.activeLandmarkGroup) this.activeLandmarkGroup.visible = visible;
  }
  private damageSigByPropId = new Map<number, string>();
  private damageGroupByPropId = new Map<number, THREE.Group>();
  private disposableGeos: THREE.BufferGeometry[] = [];
  private disposableMats: THREE.Material[] = [];

  // Pre-allocated math objects (zero GC in render loop!)
  private raycaster = new THREE.Raycaster();
  private gameplayPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  private courtyardFloorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private tmpNdc = new THREE.Vector2();
  private tmpHit = new THREE.Vector3();
  private tmpProj = new THREE.Vector3();

  private viewW = 1280;
  private viewH = 720;
  private resizeObserver: ResizeObserver | null = null;
  private disposed = false;

  constructor(
    mountEl: HTMLElement,
    stage: StageConfig,
    worldLength: number,
    platforms: PlatformRect[]
  ) {
    this.mountEl = mountEl;
    this.stage = stage;
    this.platforms = platforms;
    this.worldLength = worldLength;
    this.worldLen3d = worldLength * WORLD_SCALE;
    this.atm = THEME_ATMOSPHERES[stage.theme];
    // Foliage palette pass (Rising depth, held): StageSpec tollhouse stages
    // retune canopy/tuft/vine foliage from lawn green (0x57ad46 family) into
    // the WORLD_ART_DIRECTION moss range (#264222-#689143), matching the
    // emerald backdrop and the darkened meadow. Cloned atmosphere, so other
    // tollhouse-theme stages keep the theme palette unchanged.
    if (stage.theme === 'tollhouse' && getStageSpec(stage.id)) {
      this.atm = {
        ...this.atm,
        foliageColors: [0x33512e, 0x46683a, 0x264222, 0x5a7f43],
        hemiGround: 0x2e4426,
      };
    }
    // Watchtower climb: spec stages retune canopy from lawn green into
    // frost-pine slate so snow reads as snow, not moss. Cloned atmosphere,
    // so other watchtower-theme stages keep the theme palette unchanged.
    if (stage.theme === 'watchtower' && getStageSpec(stage.id)) {
      this.atm = {
        ...this.atm,
        foliageColors: [0x2c4a44, 0x3a5c52, 0x243e3a, 0x4a6e60],
        hemiGround: 0x3a4656,
      };
    }
    // Granary sinks: first indoor spec — retune foliage from granary-theme
    // green into silt-olive so rear dressing reads as damp silt growth in
    // torchlight, not lawn. Cloned atmosphere, so non-spec granary-theme
    // stages (Oakhaven, Archives, contracts) keep the theme palette.
    if (stage.theme === 'granary' && getStageSpec(stage.id)) {
      this.atm = {
        ...this.atm,
        foliageColors: [0x2f3620, 0x3a3d24, 0x272e1c, 0x46422a],
        hemiGround: 0x2e2116,
      };
    }
    // Oakhaven counts: shares the granary theme, but a countinghouse is
    // not a granary — retune from damp silt-olive into dry ink, parchment
    // and seal-brass so order reads against the other ruins' collapse.
    // Keyed by stageId after the granary block: Granary keeps its silt
    // retune, non-spec granary stages (Archives, contracts) keep the
    // theme palette. Resonance teal unspent; brass is the fingerprint.
    if (stage.id === 'oakhaven-cellars' && getStageSpec(stage.id)) {
      this.atm = {
        ...this.atm,
        skyTop: '#100d0a',
        skyHor: '#54402a',
        fogColor: 0x2a211a,
        foliageColors: [0x3a3524, 0x47402a, 0x2e2a1e, 0x554b32],
        hemiGround: 0x241c14,
        runeColor: 0xb08d2f,
      };
    }
    // Abbey floods: spec stages retune foliage from emerald into drowned
    // teal so canopy/reeds sit in the floodwater palette, not lawn. Cloned
    // atmosphere, so non-spec abbey-theme stages keep the theme palette.
    if (stage.theme === 'abbey' && getStageSpec(stage.id)) {
      this.atm = {
        ...this.atm,
        foliageColors: [0x1d4a42, 0x27594c, 0x173a36, 0x2f6650],
        hemiGround: 0x122e2c,
      };
    }
    // Kiln burns: spec stages restrain the kiln theme's saturated orange
    // into charcoal, ash, and banked ember — heat as terrain, not lava
    // theme park (WORLD_ART_DIRECTION). Cloned atmosphere, so non-spec
    // kiln-theme stages (Shattered Kiln contract) keep the theme palette.
    if (stage.theme === 'kiln' && getStageSpec(stage.id)) {
      this.atm = {
        ...this.atm,
        skyHor: '#7a2d16',
        foliageColors: [0x3a2a20, 0x46301f, 0x2e211a, 0x54402a],
        hemiGround: 0x1f130d,
        runeColor: 0xd97706,
      };
    }
    this.weather = this.atm.defaultWeather;
    const profT0 = performance.now();
    this.performanceResolution = resolvePerformanceProfile();
    this.isSoftwareGl = this.performanceResolution.signals.softwareGl || detectSoftwareWebGL();
    const profile = this.performanceResolution.config;
    // Start actor template loads before building the environment so the
    // real models are parsed by the time the first frame needs them.
    this.preloadActorTemplates();

    // 1. Mount WebGL Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: profile.antialias && !this.isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    const profWebglMs = performance.now() - profT0;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, profile.maxPixelRatio));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.renderer.shadowMap.enabled = profile.shadowMapSize > 0;
    this.renderer.shadowMap.type =
      profile.shadowQuality === 'soft'
        ? THREE.PCFSoftShadowMap
        : profile.shadowQuality === 'pcf'
          ? THREE.PCFShadowMap
          : THREE.BasicShadowMap;

    const glCanvas = this.renderer.domElement;
    glCanvas.className = 'block w-full h-full';
    glCanvas.style.position = 'absolute';
    glCanvas.style.inset = '0';
    this.mountEl.innerHTML = '';
    this.mountEl.appendChild(glCanvas);

    // 2. Mount crisp 2D transparent overlay canvas (for aiming reticle, damage numbers, loot labels)
    this.overlayCanvas = document.createElement('canvas');
    this.overlayCanvas.width = 1280;
    this.overlayCanvas.height = 720;
    this.overlayCanvas.className = 'pointer-events-none block w-full h-full';
    this.overlayCanvas.style.position = 'absolute';
    this.overlayCanvas.style.inset = '0';
    this.mountEl.appendChild(this.overlayCanvas);
    this.overlayCtx = this.overlayCanvas.getContext('2d')!;

    // 3. Scene, Atmosphere, Fog & RoomEnvironment PMREM
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(this.atm.fogColor);
    this.scene.fog = new THREE.FogExp2(this.atm.fogColor, this.atm.fogDensity);

    const profPmremT0 = performance.now();
    if (profile.environment) {
      this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
      this.envRenderTarget = this.pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
      this.scene.environment = this.envRenderTarget.texture;
      this.scene.environmentIntensity = 0.2;
    }
    const profPmremMs = performance.now() - profPmremT0;

    // 4. Curvilinear Stage Spine + Tilted Isometric-Style Diorama Camera (16:9 widescreen, exact 1120px sim span at z = 0)
    this.stagePath = new StagePathCurve(
      this.worldLen3d,
      getStageSpec(stage.id)?.bends ?? getStageBendControls(stage.theme, this.atm.isIndoor)
    );
    this.camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.5, profile.drawDistance);
    this.camera.position.set(10.8, 5.4, 19.5);
    this.camera.lookAt(10.8, 1.85, 0);

    // 5. PBR Environment Textures
    const maxAniso = Math.min(profile.anisotropy, this.renderer.capabilities.getMaxAnisotropy());
    const profTexT0 = performance.now();
    this.textures = createThemeTextureSet(stage.theme, maxAniso);
    this.softGlowTex = createSoftGlowTexture();
    this.skyTex = createSkyBackdropTexture(this.atm);
    this.rayTex = createLightShaftTexture(this.atm.rayColor);
    this.fogBaseTex = createFogRibbonTexture();
    this.snowField = new SnowField(worldLength);
    const profTexMs = performance.now() - profTexT0;

    // 6. Shared Dynamic Geometries
    this.unitPlaneGeo = new THREE.PlaneGeometry(1, 1);
    this.shadowDiscGeo = new THREE.CircleGeometry(0.65, 16);
    this.shadowDiscMat = new THREE.MeshBasicMaterial({
      color: 0x090706,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    this.projArrowGeo = new THREE.BoxGeometry(0.68, 0.1, 0.1);
    this.projOrbGeo = new THREE.OctahedronGeometry(0.24, 1);
    this.particleGeo = new THREE.OctahedronGeometry(0.11, 0);
    this.lootBeamGeo = new THREE.CylinderGeometry(0.08, 0.24, 2.8, 8, 1, true);
    this.aoeWallGeo = new THREE.CylinderGeometry(1, 1, 1.05, 24, 1, true);
    this.ultPillarGeo = new THREE.CylinderGeometry(0.85, 1.15, 11.5, 16, 1, true);
    this.ultSwordGeo = new THREE.BoxGeometry(0.75, 8.5, 0.18);

    // 7. Balanced Linear HDR 3-Plane Sculptural Lighting & Tight Contact Shadow Frustum
    const hemi = new THREE.HemisphereLight(
      this.atm.hemiSky,
      this.atm.hemiGround,
      this.atm.hemiIntensity * (stage.theme === 'tollhouse' ? 0.66 : 0.72)
    );
    this.hemiLight = hemi;
    this.baseHemiIntensity = hemi.intensity;
    this.scene.add(hemi);

    const sunBoost = stage.theme === 'tollhouse' ? 0.84 : 0.68;
    this.sunLight = new THREE.DirectionalLight(this.atm.sunColor, this.atm.sunIntensity * sunBoost);
    this.baseSunIntensity = this.sunLight.intensity;
    this.sunLight.position.set(this.atm.sunDir[0], this.atm.sunDir[1], this.atm.sunDir[2]);
    if (profile.shadowMapSize > 0) {
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(profile.shadowMapSize, profile.shadowMapSize);
      this.sunLight.shadow.camera.near = 2;
      this.sunLight.shadow.camera.far = 72;
      this.sunLight.shadow.camera.left = -24;
      this.sunLight.shadow.camera.right = 24;
      this.sunLight.shadow.camera.top = 16;
      this.sunLight.shadow.camera.bottom = -13;
      this.sunLight.shadow.bias = -0.00035;
      this.sunLight.shadow.normalBias = 0.018;
    }
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Architectural rim fill light opposite the sun — sculpts crisp 3-plane voxel stone & roof edge highlights
    this.rimLight = new THREE.DirectionalLight(
      this.atm.hemiSky,
      this.atm.isIndoor ? 0.34 : stage.theme === 'tollhouse' ? 0.6 : 0.48
    );
    this.baseRimIntensity = this.rimLight.intensity;
    this.rimLight.position.set(-this.atm.sunDir[0] * 0.75, 9.5, -14);
    this.scene.add(this.rimLight);

    // Volume IV-C (Section 4): Neutral 3-Point Technical Art Studio Lighting (inactive during normal gameplay!)
    this.studioHemiLight = new THREE.HemisphereLight(0xf8fafc, 0x64748b, 0);
    this.scene.add(this.studioHemiLight);
    this.studioKeyLight = new THREE.DirectionalLight(0xffffff, 0);
    this.studioKeyLight.position.set(6, 10, 9);
    this.scene.add(this.studioKeyLight);
    this.studioFillLight = new THREE.DirectionalLight(0xdbeafe, 0);
    this.studioFillLight.position.set(-8, 6, -7);
    this.scene.add(this.studioFillLight);

    const discGeo = new THREE.CircleGeometry(1.55, 36);
    discGeo.rotateX(-Math.PI / 2);
    const discMat = new THREE.MeshStandardMaterial({
      color: 0xb8bec7,
      roughness: 0.86,
      metalness: 0.04,
      transparent: true,
      opacity: 0.88,
    });
    this.disposableGeos.push(discGeo);
    this.disposableMats.push(discMat);
    this.inspectGroundDisc = new THREE.Mesh(discGeo, discMat);
    this.inspectGroundDisc.receiveShadow = this.shadowsEnabled();
    this.inspectGroundDisc.visible = false;
    this.scene.add(this.inspectGroundDisc);

    // Pool of 4 warm flickering torch PointLights (dynamically assigned to nearest torches)
    for (let i = 0; i < 4; i++) {
      const pl = new THREE.PointLight(this.atm.torchColor, 2.2, 13, 1.6);
      pl.position.set(0, 2.4, -2.5);
      pl.visible = i < profile.torchLights;
      this.scene.add(pl);
      this.torchLights.push(pl);
    }

    // Hero subtle ground-contact bounce light (offset away from boots so it never burns shins!) + Bell flash light
    this.heroGroundLight = new THREE.PointLight(0xffe4b5, 0.12, 3.2, 2.0);
    this.scene.add(this.heroGroundLight);

    this.bellFlashLight = new THREE.PointLight(0x38bdf8, 0, 22, 1.4);
    this.scene.add(this.bellFlashLight);

    // 8. Build the 3D Textured Low-Poly HD-2D Living Nature & Diorama Environment
    this.wildlife = new AmbientWildlife(
      this.worldLen3d,
      this.atm.isIndoor,
      this.stage.theme,
      profile.wildlifeDensity
    );
    this.scene.add(this.wildlife.group);
    this.build3dEnvironment(platforms);
    if (stage.theme === 'camp') {
      for (const center of [340, 800, 1260, 1720]) {
        this.wildlife.addVine(this.scene, center * WORLD_SCALE + 2.2, 2.65, -3.6, 1.55, this.atm.foliageColors[0]);
      }
    }

    // 9. Build Ambient Floating 3D Snowflakes / Mist / Leaves / Embers + Slanted Rain Streaks & Splash Ripples
    this.ambientCount = 240;
    this.ambientPositions = new Float32Array(this.ambientCount * 3);
    this.ambientPhases = new Float32Array(this.ambientCount);
    for (let i = 0; i < this.ambientCount; i++) {
      this.ambientPositions[i * 3] = (Math.random() - 0.5) * 34;
      this.ambientPositions[i * 3 + 1] = 0.25 + Math.random() * 8.8;
      this.ambientPositions[i * 3 + 2] = -7 + Math.random() * 12;
      this.ambientPhases[i] = Math.random() * Math.PI * 2;
    }
    const ptsGeo = new THREE.BufferGeometry();
    ptsGeo.setAttribute('position', new THREE.BufferAttribute(this.ambientPositions, 3));
    this.disposableGeos.push(ptsGeo);
    const ptsMat = new THREE.PointsMaterial({
      color: this.atm.particleColor,
      map: this.softGlowTex,
      size: 0.24,
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.disposableMats.push(ptsMat);
    this.ambientMat = ptsMat;
    this.ambientPoints = new THREE.Points(ptsGeo, ptsMat);
    this.ambientPoints.frustumCulled = false;
    this.scene.add(this.ambientPoints);

    // Slanted 3D Wind-Driven Rain Streaks (InstancedMesh) + Ground Puddle Splash Rings
    const rainGeo = new THREE.BoxGeometry(0.024, 0.58, 0.024);
    const rainMat = new THREE.MeshBasicMaterial({
      color: 0xcbe7ff,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.disposableGeos.push(rainGeo);
    this.disposableMats.push(rainMat);
    const rainCount = 96;
    this.rainInst = new THREE.InstancedMesh(rainGeo, rainMat, rainCount);
    this.rainInst.frustumCulled = false;
    for (let i = 0; i < rainCount; i++) {
      this.rainDrops.push({
        x: (Math.random() - 0.5) * 30,
        y: 0.3 + Math.random() * 9.5,
        z: -5 + Math.random() * 9,
        spd: 14 + Math.random() * 6,
      });
    }
    this.scene.add(this.rainInst);

    const splashGeo = new THREE.RingGeometry(0.14, 0.21, 12);
    this.disposableGeos.push(splashGeo);
    for (let i = 0; i < 14; i++) {
      const sMat = new THREE.MeshBasicMaterial({
        color: 0xdbeafe,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      this.disposableMats.push(sMat);
      const sMesh = new THREE.Mesh(splashGeo, sMat);
      sMesh.rotation.x = -Math.PI / 2;
      sMesh.visible = false;
      this.scene.add(sMesh);
      this.rainSplashPool.push({
        mesh: sMesh,
        mat: sMat,
        phase: (i / 14) + Math.random() * 0.2,
        xOffset: (Math.random() - 0.5) * 20,
        z: -2.6 + Math.random() * 5.2,
      });
    }

    // Apply default stage weather (configures snow, rain streaks, fog density & particles)
    this.setWeather(this.weather);

    // 9b. Volume IV-B Alina Character Benchmark Rigs (Approach C: Refined Voxel, Approach D: Handcrafted Hybrid)
    // Default renderer remains Classic (Mode A) until user reviews A/B/C/D via F10 or HUD selector!
    const profRigT0 = performance.now();
    this.alinaVoxelRig = new AlinaVoxelRig(profile.shadowMapSize > 0);
    this.alinaVoxelRig.root.visible = false;
    this.scene.add(this.alinaVoxelRig.root);

    this.alinaHybridRig = new AlinaHybridRig(profile.shadowMapSize > 0, 256, maxAniso);
    this.alinaHybridRig.root.visible = false;
    this.scene.add(this.alinaHybridRig.root);
    this.foundry = new FoundryAlina(this.alinaHybridRig, profile.shadowMapSize > 0);
    this.scene.add(this.foundry.root);
    const profRigMs = performance.now() - profRigT0;
    if (typeof console !== 'undefined') {
      console.info(
        `[ConstructProfile] theme=${stage.theme} webgl=${profWebglMs.toFixed(1)}ms pmrem=${profPmremMs.toFixed(1)}ms tex=${profTexMs.toFixed(1)}ms rigs=${profRigMs.toFixed(1)}ms total=${(performance.now() - profT0).toFixed(1)}ms`
      );
    }

    // Volume IV-B (P0): Optional F7 Character Grounding Debug Overlay
    this.groundingDebug = new CharacterGroundingDebug();
    this.scene.add(this.groundingDebug.root);

    // 10. Create Hero Crisp HD-2D 192x176 Hi-Bit Sprite Mesh (strictly bloom-safe PBR albedo!)
    const initialHeroTex = getHeroSpriteTexture('alina', 'idle0', '#fbbf24');
    this.heroMat = new THREE.MeshStandardMaterial({
      map: initialHeroTex,
      color: new THREE.Color(0xc8c3bc),
      emissiveMap: initialHeroTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.04,
      envMapIntensity: 0.02,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      roughness: 0.98,
      metalness: 0.0,
    });
    this.heroMesh = new THREE.Mesh(this.unitPlaneGeo, this.heroMat);
    this.heroMesh.scale.set(2.88, 2.64, 1);
    this.heroMesh.castShadow = profile.shadowMapSize > 0;
    this.heroMesh.receiveShadow = false;
    this.scene.add(this.heroMesh);

    // Vertical Slice: Depth-Fail Cave & Ruin X-Ray Hero Silhouette!
    // Renders ONLY pixels where Alina is occluded behind cave rock or ruin building masonry (THREE.GreaterDepth)!
    const xrayGeo = new THREE.CapsuleGeometry(0.32, 1.05, 6, 12);
    this.disposableGeos.push(xrayGeo);
    this.heroXRayMat = new THREE.MeshBasicMaterial({
      color: 0x5eead4,
      transparent: true,
      opacity: 0.42,
      depthTest: true,
      depthFunc: THREE.GreaterDepth,
      depthWrite: false,
    });
    this.disposableMats.push(this.heroXRayMat);
    this.heroXRayMesh = new THREE.Mesh(xrayGeo, this.heroXRayMat);
    this.heroXRayMesh.renderOrder = 950;
    this.scene.add(this.heroXRayMesh);

    this.heroShadowMesh = new THREE.Mesh(this.shadowDiscGeo, this.shadowDiscMat);
    this.heroShadowMesh.rotation.x = -Math.PI / 2;
    this.heroShadowMesh.position.set(4, 0.04, 0.08);
    this.scene.add(this.heroShadowMesh);

    // 0.8m Tactical Brasswright Base Ring + Courtyard Z-Depth Crosshair Guides + Airborne Drop Plumb Line!
    this.heroBaseRingMat = new THREE.MeshBasicMaterial({
      map: this.textures.baseRingMap,
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.heroBaseRingMesh = new THREE.Mesh(this.unitPlaneGeo, this.heroBaseRingMat);
    this.heroBaseRingMesh.rotation.x = -Math.PI / 2;
    this.heroBaseRingMesh.scale.set(1.65, 1.65, 1);
    this.scene.add(this.heroBaseRingMesh);

    // Cross-courtyard Z-axis depth ruler under the hero (spans rear curb to front parapet at hero's X)
    this.heroDepthRailMat = new THREE.MeshBasicMaterial({
      color: 0xd9a441,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.heroDepthRailMesh = new THREE.Mesh(this.unitPlaneGeo, this.heroDepthRailMat);
    this.heroDepthRailMesh.rotation.x = -Math.PI / 2;
    this.heroDepthRailMesh.scale.set(0.065, 5.5, 1);
    this.scene.add(this.heroDepthRailMesh);

    // Horizontal X-strike lane hairline at the hero's exact Z-depth (shows melee alignment across the floor!)
    this.heroLaneStripMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.heroLaneStripMesh = new THREE.Mesh(this.unitPlaneGeo, this.heroLaneStripMat);
    this.heroLaneStripMesh.rotation.x = -Math.PI / 2;
    this.heroLaneStripMesh.scale.set(4.4, 0.065, 1);
    this.scene.add(this.heroLaneStripMesh);

    // Vertical plumb line connecting airborne hero down to exact (X, Z) landing target
    this.heroPlumbMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.52,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.heroPlumbMesh = new THREE.Mesh(this.unitPlaneGeo, this.heroPlumbMat);
    this.heroPlumbMesh.visible = false;
    this.scene.add(this.heroPlumbMesh);

    this.heroAuraMat = new THREE.MeshBasicMaterial({
      map: this.softGlowTex,
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.heroAuraMesh = new THREE.Mesh(this.unitPlaneGeo, this.heroAuraMat);
    this.heroAuraMesh.scale.set(2.7, 2.7, 1);
    this.scene.add(this.heroAuraMesh);

    // 3D Ground Harmonic Shockwave Disc (Custom GLSL 5-Fold Brasswright Shader) + Rising Resonance Ring
    this.bellWaveMat = createBellResonanceMaterial();
    this.disposableMats.push(this.bellWaveMat);
    this.bellWaveMesh = new THREE.Mesh(this.unitPlaneGeo, this.bellWaveMat);
    this.bellWaveMesh.rotation.x = -Math.PI / 2;
    this.bellWaveMesh.visible = false;
    this.scene.add(this.bellWaveMesh);

    const haloRingGeo = new THREE.TorusGeometry(1.0, 0.065, 10, 40);
    this.disposableGeos.push(haloRingGeo);
    this.bellHaloRingMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.disposableMats.push(this.bellHaloRingMat);
    this.bellHaloRingMesh = new THREE.Mesh(haloRingGeo, this.bellHaloRingMat);
    this.bellHaloRingMesh.rotation.x = Math.PI / 2;
    this.bellHaloRingMesh.visible = false;
    this.scene.add(this.bellHaloRingMesh);

    // 11. Post-Processing: UnrealBloomPass + Tilt-Shift Miniature DOF + OutputPass.
    // The composer is built whenever the GPU is real so a live profile
    // switch can enable post without rebuilding the renderer; Low/Potato
    // simply render direct and skip both passes.
    this.handleResize();
    if (!this.isSoftwareGl) {
      this.renderer.info.autoReset = false;
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));

      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(this.viewW, this.viewH),
        0.18, // selective HDR bloom strictly above 1.35 so lit terrain, windows & pixel sprites never wash out!
        0.26,
        1.35
      );
      this.composer.addPass(this.bloomPass);

      this.tiltShiftPass = new ShaderPass(TiltShiftColorGradeShader);
      this.tiltShiftPass.uniforms.uResolution.value.set(this.viewW, this.viewH);
      this.tiltShiftPass.uniforms.uTintWarm.value.setRGB(...this.atm.warmTint);
      this.tiltShiftPass.uniforms.uTintShadow.value.setRGB(...this.atm.shadowTint);
      this.composer.addPass(this.tiltShiftPass);

      this.composer.addPass(new OutputPass());
    }
    this.applyPerformanceProfile(this.performanceResolution, false);
    this.profileChangeHandler = (event: Event) => {
      if (this.disposed) return;
      const detail = (event as CustomEvent<{ resolution?: PerformanceProfileResolution }>).detail;
      if (detail?.resolution) return; // our own broadcast, already applied
      const next = resolvePerformanceProfile(
        {
          renderer: this.performanceResolution.signals.renderer,
          vendor: this.performanceResolution.signals.vendor,
          softwareGl: this.isSoftwareGl,
        },
        loadPerformanceProfileSetting()
      );
      this.applyPerformanceProfile(next, true);
    };
    window.addEventListener(PERFORMANCE_PROFILE_EVENT, this.profileChangeHandler);
    dispatchPerformanceProfileResolution(this.performanceResolution);

    // 12. Responsive ResizeObserver
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.mountEl);
    }
  }

  public isSoftwareWebGL(): boolean {
    return this.isSoftwareGl;
  }

  public getPerformanceResolution(): PerformanceProfileResolution {
    return this.performanceResolution;
  }

  /**
   * Whether meshes should carry cast/receive flags. This is deliberately
   * NOT the profile's shadow switch: flags stay authored on real GPUs so a
   * live Potato -> High switch restores full shadows immediately. The
   * profile gates actual cost via renderer.shadowMap.enabled and the sun's
   * castShadow flag, so Potato still pays no shadow pass.
   */
  private shadowsEnabled(): boolean {
    return !this.isSoftwareGl;
  }

  /**
   * Preload the actor templates this area can actually show, before the
   * first frame: Alina + brigand registry rigs, the hero variants usable
   * here (camp unarmed / combat armed companions), this stage's enemy pool
   * and its named boss. Shared session caches make later areas synchronous.
   */
  private preloadActorTemplates() {
    void foundryAssetRegistry.preload('alina_hero');
    void foundryAssetRegistry.preload('scavenger_brigand');
    const armed = this.stage.theme !== 'camp';
    for (const heroId of ['alina', 'garren', 'sareth', 'vespera'] as const) {
      if (armed && heroId === 'alina') continue; // registry rig above
      const spec = resolveHeroFoundrySpec(heroId, armed);
      if (spec) void this.foundryActorLoader.preloadSpec(spec);
    }
    for (const kind of this.stage.enemyPool ?? []) {
      if (kind === 'brigand' || kind === 'bossBrigand') continue; // registry rig
      const spec = resolveEnemyFoundrySpec(kind, true, this.stage.id, undefined, false);
      if (spec) void this.foundryActorLoader.preloadSpec(spec);
    }
    if (this.stage.bossKind && this.stage.bossName) {
      const boss = resolveEnemyFoundrySpec(
        this.stage.bossKind,
        true,
        this.stage.id,
        this.stage.bossName,
        true
      );
      if (boss) void this.foundryActorLoader.preloadSpec(boss);
    }
  }

  private static densityKeeps(index: number, density: number): boolean {
    if (density >= 1) return true;
    return Math.floor((index + 1) * density) > Math.floor(index * density);
  }

  private applyVegetationDensity() {
    const config = this.performanceResolution.config;
    for (const batch of this.forestBatches) {
      batch.selected = batch.base
        .map((_, i) => i)
        .filter((i) => Hd2dSceneRenderer.densityKeeps(batch.treeIdx[i], config.forestDensity));
      batch.mesh.count = batch.selected.length;
    }
    this.grassSelected = this.grassSeeds
      .map((_, i) => i)
      .filter((i) => Hd2dSceneRenderer.densityKeeps(i, config.grassDensity));
    if (this.grassInst) this.grassInst.count = this.grassSelected.length;
    this.updateForestSway(0, 1);
  }

  /**
   * Apply a resolved profile live. Resolution, shadows, post, anisotropy,
   * lights, draw distance and every density layer switch immediately;
   * antialiasing and the PMREM environment are construction-time and pick
   * up the new profile on the next area load.
   */
  public applyPerformanceProfile(
    resolution: PerformanceProfileResolution,
    broadcast = true
  ): PerformanceProfileResolution {
    const previous = this.performanceResolution?.config;
    this.performanceResolution = resolution;
    const config = resolution.config;

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, config.maxPixelRatio));
    this.composer?.setPixelRatio(Math.min(window.devicePixelRatio || 1, config.maxPixelRatio));
    this.handleResize();

    this.camera.far = config.drawDistance;
    this.camera.updateProjectionMatrix();
    if (this.scene?.fog instanceof THREE.FogExp2) this.setWeather(this.weather);

    const shadowChanged =
      !previous ||
      previous.shadowMapSize !== config.shadowMapSize ||
      previous.shadowQuality !== config.shadowQuality;
    this.renderer.shadowMap.enabled = config.shadowMapSize > 0;
    this.renderer.shadowMap.type =
      config.shadowQuality === 'soft'
        ? THREE.PCFSoftShadowMap
        : config.shadowQuality === 'pcf'
          ? THREE.PCFShadowMap
          : THREE.BasicShadowMap;
    if (this.sunLight) {
      this.sunLight.castShadow = config.shadowMapSize > 0;
      if (config.shadowMapSize > 0) {
        this.sunLight.shadow.mapSize.set(config.shadowMapSize, config.shadowMapSize);
      }
      if (shadowChanged && this.sunLight.shadow.map) {
        this.sunLight.shadow.map.dispose();
        this.sunLight.shadow.map = null;
      }
    }
    if (this.heroMesh) this.heroMesh.castShadow = config.shadowMapSize > 0;

    if (this.bloomPass) this.bloomPass.enabled = config.postProcessing !== 'off';
    if (this.tiltShiftPass) this.tiltShiftPass.enabled = config.postProcessing === 'full';

    if (this.scene) {
      const maxAniso = Math.min(config.anisotropy, this.renderer.capabilities.getMaxAnisotropy());
      const seenTextures = new Set<THREE.Texture>();
      const seenMaterials = new Set<THREE.Material>();
      this.scene.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh)) return;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of mats) {
          if (!mat) continue;
          if (shadowChanged && !seenMaterials.has(mat)) {
            seenMaterials.add(mat);
            mat.needsUpdate = true;
          }
          const std = mat as THREE.MeshStandardMaterial;
          for (const tex of [std.map, std.normalMap, std.bumpMap, std.roughnessMap, std.metalnessMap, std.emissiveMap]) {
            if (tex && !seenTextures.has(tex)) {
              seenTextures.add(tex);
              if (tex.anisotropy !== maxAniso) {
                tex.anisotropy = maxAniso;
                tex.needsUpdate = true;
              }
            }
          }
        }
      });
      this.scene.environmentIntensity = config.environment ? 0.2 : 0;
    }

    this.torchLights.forEach((light, i) => {
      light.visible = i < config.torchLights;
      if (!light.visible) light.intensity = 0;
    });
    this.wildlife?.setDensity(config.wildlifeDensity);
    this.foregroundDepth?.setDensity(config.foregroundDensity);
    this.applyVegetationDensity();

    if (this.ambientPoints) {
      const count = Math.max(1, Math.round(this.ambientCount * config.particleDensity));
      this.ambientPoints.geometry.setDrawRange(0, count);
    }
    if (this.rainInst) {
      this.rainInst.count = Math.max(1, Math.round(this.rainDrops.length * config.rainDensity));
    }
    if (this.fireflyPoints) {
      const count = Math.max(1, Math.round(this.fireflySeeds.length * config.particleDensity));
      this.fireflyPoints.geometry.setDrawRange(0, count);
    }

    if (broadcast) dispatchPerformanceProfileResolution(resolution);
    return resolution;
  }

  /**
   * Auto only: sustained slow frames step the resolved profile down one
   * tier (remembered for the session), with a long cooldown so it cannot
   * oscillate. A manual profile is never overridden.
   */
  private evaluateAutoStepDown(nowMs: number) {
    const resolution = this.performanceResolution;
    if (resolution.setting !== 'auto' || resolution.resolved === 'potato') return;
    if (nowMs < this.autoStepDownCooldownUntil) return;
    if (this.performanceFrameCount < 300 || this.perfFrameSamples.length < 90) return;
    const sorted = [...this.perfFrameSamples].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length * 0.5)];
    const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
    this.autoStepDownCooldownUntil = nowMs + 15000;
    if (median < 26 || p95 < 40) return;
    const nextProfile = stepDownProfile(resolution.resolved, 1);
    const autoStepDowns = resolution.autoStepDowns + 1;
    recordAutoStepDown(resolution.signals, autoStepDowns);
    this.perfFrameSamples = [];
    this.applyPerformanceProfile(
      {
        ...resolution,
        resolved: nextProfile,
        config: PERFORMANCE_PROFILES[nextProfile],
        reason: `${resolution.reason}; stepped down for sustained frame time`,
        autoStepDowns,
      },
      true
    );
  }

  /**
   * Software-WebGL-safe frame pacing using WebGL2 fenceSync so SwiftShader never stalls.
   */
  public scheduleNextFrame(tick: (now: number) => void): { cancel: () => void } {
    let rafId: number | null = null;
    let timerId: number | null = null;
    let cancelled = false;

    const fire = () => {
      if (cancelled || this.disposed) return;
      rafId = requestAnimationFrame(tick);
    };

    if (!this.isSoftwareGl) {
      fire();
    } else {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = typeof gl.fenceSync === 'function' ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (sync) {
        gl.flush();
        const poll = () => {
          if (cancelled || this.disposed) {
            gl.deleteSync(sync);
            return;
          }
          const status = gl.clientWaitSync(sync, 0, 0);
          if (status === gl.TIMEOUT_EXPIRED) {
            timerId = window.setTimeout(poll, 16);
          } else {
            gl.deleteSync(sync);
            timerId = window.setTimeout(fire, 65);
          }
        };
        timerId = window.setTimeout(poll, 16);
      } else {
        timerId = window.setTimeout(fire, 65);
      }
    }

    return {
      cancel: () => {
        cancelled = true;
        if (rafId !== null) cancelAnimationFrame(rafId);
        if (timerId !== null) clearTimeout(timerId);
      },
    };
  }

  public setWeather(weather: WeatherKind) {
    this.weather = weather;
    const isSnow = weather === 'snow';
    const isRain = weather === 'rain';
    const isMist = weather === 'mist';
    const isEmbers = weather === 'embers';

    if (this.snowMesh) {
      this.snowMesh.visible = isSnow;
    }
    if (isSnow) {
      this.snowField.reset(0.48);
    } else {
      this.snowField.clear();
    }
    for (let i = 0; i < this.snowCapMeshes.length; i++) {
      this.snowCapMeshes[i].visible = isSnow;
    }
    for (const batch of this.forestBatches) {
      if (batch.snow) batch.mesh.visible = isSnow;
    }

    if (this.rainInst) {
      this.rainInst.visible = isRain;
    }
    for (let i = 0; i < this.rainSplashPool.length; i++) {
      this.rainSplashPool[i].mesh.visible = isRain;
    }

    // Rain-slicked specular flagstones & shimmering courtyard puddle mirrors
    const isWet = isRain || this.stage.theme === 'abbey' || this.stage.theme === 'caveApproach';
    if (this.cobbleMat) {
      this.cobbleMat.roughness = isWet ? 0.42 : 0.84;
      this.cobbleMat.metalness = isWet ? 0.14 : 0.06;
      this.cobbleMat.envMapIntensity = isWet ? 1.35 : 0.52;
      this.cobbleMat.needsUpdate = true;
    }
    for (let i = 0; i < this.puddleMeshes.length; i++) {
      this.puddleMeshes[i].visible = isWet;
    }
    if (this.puddleShaderMat) {
      this.puddleShaderMat.uniforms.uRainRipples.value = isRain ? 1.0 : 0.0;
    }

    if (this.ambientMat) {
      if (isSnow) {
        this.ambientMat.color.setHex(0xeef6ff);
        this.ambientMat.size = 0.26;
        this.ambientMat.opacity = 0.92;
      } else if (isRain) {
        this.ambientMat.color.setHex(0xbae6fd);
        this.ambientMat.size = 0.11;
        this.ambientMat.opacity = 0.28;
      } else if (isEmbers) {
        this.ambientMat.color.setHex(0xfb923c);
        this.ambientMat.size = 0.25;
        this.ambientMat.opacity = 0.85;
      } else if (isMist) {
        this.ambientMat.color.setHex(0xd1fae5);
        this.ambientMat.size = 0.3;
        this.ambientMat.opacity = 0.55;
      } else {
        this.ambientMat.color.setHex(this.atm.particleColor);
        this.ambientMat.size = 0.22;
        this.ambientMat.opacity = 0.72;
      }
      this.ambientMat.needsUpdate = true;
    }

    if (this.scene.fog instanceof THREE.FogExp2) {
      const fogBoost = isMist ? 1.45 : isSnow ? 1.18 : isRain ? 1.25 : 1.0;
      // Rising depth pass: spec stages push the background a touch further
      // into haze so the dark foreground separates from it.
      const specHaze = getStageSpec(this.stage.id) ? 1.14 : 1.0;
      this.scene.fog.density =
        this.atm.fogDensity *
        fogBoost *
        specHaze *
        this.performanceResolution.config.fogDensityMultiplier;
    }

    for (let i = 0; i < this.fogRibbons.length; i++) {
      const r = this.fogRibbons[i];
      r.mat.color.setHex(isSnow ? 0xdbeafe : isRain ? 0x94b8d6 : isEmbers ? 0xfdba74 : 0xeef2f7);
      r.mat.opacity = r.baseOpacity * (isMist ? 1.75 : isRain || isSnow ? 1.35 : 0.9);
    }
  }

  public getWeather(): WeatherKind {
    return this.weather;
  }

  public carveSnow(
    simX: number,
    simZ: number,
    radiusSim: number,
    strength = 0.65,
    isFireMelt = false
  ) {
    if (this.weather !== 'snow') return;
    this.snowField.carve(simX, simZ, radiusSim, strength, !isFireMelt, isFireMelt ? 3.2 : 0);
  }

  private handleResize() {
    if (this.disposed) return;
    const rect = this.mountEl.getBoundingClientRect();
    const w = Math.max(320, Math.round(rect.width || 1280));
    const h = Math.max(180, Math.round(rect.height || 720));
    this.viewW = w;
    this.viewH = h;

    this.overlayCanvas.width = w;
    this.overlayCanvas.height = h;

    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);

    if (this.composer) {
      this.composer.setSize(w, h);
    }
    if (this.tiltShiftPass) {
      this.tiltShiftPass.uniforms.uResolution.value.set(w, h);
    }
  }

  // ==================== COORDINATE CONVERSION (2.5D SIM <-> 3D HD-2D) ====================
  private to3dX(simX: number): number {
    return simX * WORLD_SCALE;
  }

  private to3dY(simY: number): number {
    return (HD2D_GROUND_Y - simY) * WORLD_SCALE;
  }

  private to3dZ(simZ = 0): number {
    return simZ * WORLD_SCALE;
  }

  /** Maps curvilinear path coordinates `(s, y, lat)` into 3D world space. */
  private pathPos(s: number, y: number, lat: number, out = this.tmpPathPos): THREE.Vector3 {
    return this.stagePath.mapPoint(s, y, lat, out);
  }

  /** Maps 2.5D simulation coordinates `(simX, simY, simZ)` onto the 3D stage path curve. */
  private simToWorld(
    simX: number,
    simY: number,
    simZ = 0,
    out = this.tmpPathPos,
    extraY = 0,
    extraLat = 0
  ): THREE.Vector3 {
    return this.stagePath.mapPoint(
      this.to3dX(simX),
      this.to3dY(simY) + extraY,
      this.to3dZ(simZ) + extraLat,
      out
    );
  }

  /**
   * Raycasts mouse pointer directly onto the active hero's Z-depth plane (curved or straight!)
   * for pixel-accurate ranged aiming, and onto the y=0 3D courtyard floor for placing 2.5D AOE zones!
   */
  public screenToSim(
    clientX: number,
    clientY: number,
    planeSimZ = 0
  ): { x: number; y: number } | null {
    const rect = this.mountEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.tmpNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.tmpNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    const lat = this.to3dZ(planeSimZ);
    if (this.stagePath.isStraight) {
      this.gameplayPlane.set(new THREE.Vector3(0, 0, 1), -lat);
    } else {
      const f = this.stagePath.sample(this.lastCameraS, this.tmpPathSample);
      this.tmpPathPos.set(f.x + f.rx * lat, 0, f.z + f.rz * lat);
      this.tmpPathPos2.set(f.rx, 0, f.rz);
      this.gameplayPlane.setFromNormalAndCoplanarPoint(this.tmpPathPos2, this.tmpPathPos);
    }

    this.raycaster.setFromCamera(this.tmpNdc, this.camera);
    const hit = this.raycaster.ray.intersectPlane(this.gameplayPlane, this.tmpHit);
    if (!hit) return null;

    if (this.stagePath.isStraight) {
      return {
        x: hit.x / WORLD_SCALE,
        y: HD2D_GROUND_Y - hit.y / WORLD_SCALE,
      };
    }
    const local = this.stagePath.worldToLocal(hit.x, hit.z, this.lastCameraS);
    return {
      x: local.s / WORLD_SCALE,
      y: HD2D_GROUND_Y - hit.y / WORLD_SCALE,
    };
  }

  public screenToCourtyardFloor(
    clientX: number,
    clientY: number
  ): { x: number; z: number } | null {
    const rect = this.mountEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.tmpNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.tmpNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.tmpNdc, this.camera);
    const hit = this.raycaster.ray.intersectPlane(this.courtyardFloorPlane, this.tmpHit);
    if (!hit) return null;

    if (this.stagePath.isStraight) {
      return {
        x: hit.x / WORLD_SCALE,
        z: hit.z / WORLD_SCALE,
      };
    }
    const local = this.stagePath.worldToLocal(hit.x, hit.z, this.lastCameraS);
    return {
      x: local.s / WORLD_SCALE,
      z: local.lat / WORLD_SCALE,
    };
  }

  private projectToOverlay(x3d: number, y3d: number, z3d = 0): { x: number; y: number } {
    this.tmpProj.set(x3d, y3d, z3d).project(this.camera);
    return {
      x: (this.tmpProj.x * 0.5 + 0.5) * this.viewW,
      y: (-this.tmpProj.y * 0.5 + 0.5) * this.viewH,
    };
  }

  private projectSimToOverlay(
    simX: number,
    simY: number,
    simZ = 0,
    extraY = 0,
    extraLat = 0
  ): { x: number; y: number } {
    const wp = this.simToWorld(simX, simY, simZ, this.tmpPathPos, extraY, extraLat);
    return this.projectToOverlay(wp.x, wp.y, wp.z);
  }

  // ==================== BUILD 3D TEXTURED LOW-POLY SECRET OF MANA WORLD ====================
  private build3dEnvironment(platforms: PlatformRect[]) {
    const len = this.worldLen3d;
    this.loadWorldDressing(len);
    const pad = 28;
    const totalW = len + pad * 2;
    const centerX = len * 0.5;
    const theme = this.stage.theme;

    const cobbleMat = new THREE.MeshStandardMaterial({
      map: this.textures.cobbleMap,
      bumpMap: this.textures.cobbleBump,
      bumpScale: 0.16,
      roughnessMap: this.textures.cobbleRoughness,
      roughness: 0.84,
      metalness: 0.06,
      envMapIntensity: 0.55,
    });
    this.cobbleMat = cobbleMat;
    const masonryMat = new THREE.MeshStandardMaterial({
      map: this.textures.masonryMap,
      bumpMap: this.textures.masonryBump,
      bumpScale: 0.16,
      roughness: 0.85,
      metalness: 0.06,
    });
    const trimStoneMat = new THREE.MeshStandardMaterial({
      color: theme === 'abbey' ? 0x5d7a78 : theme === 'kiln' || theme === 'scar' ? 0x6b473a : 0x857a6b,
      roughness: 0.78,
      metalness: 0.08,
    });
    const stageSpec = getStageSpec(this.stage.id);
    const groundMat = new THREE.MeshStandardMaterial({
      map: this.textures.groundMap,
      // Rising depth pass: StageSpec stages get a darker, desaturated moss
      // meadow (multiplies the lawn-green ground texture toward the
      // WORLD_ART_DIRECTION moss range) so the foreground stops reading as
      // a flat bright lawn and heroes/telegraphs pop against it.
      color: stageSpec && theme === 'tollhouse' ? 0x687a5e : stageSpec && theme === 'watchtower' ? 0x8fa8bc : stageSpec?.stageId === 'oakhaven-cellars' ? 0xb09a72 : stageSpec && theme === 'granary' ? 0xa88a68 : stageSpec && theme === 'abbey' ? 0x5f7f7a : theme === 'scar' ? 0x77604e : 0xffffff,
      roughness: 0.94,
      metalness: 0.02,
    });
    const cliffMat = new THREE.MeshStandardMaterial({
      color: this.atm.mountainColor,
      roughness: 0.92,
      metalness: 0.04,
      flatShading: true,
    });
    const ironMat = new THREE.MeshStandardMaterial({
      color: 0x302e36,
      roughness: 0.45,
      metalness: 0.75,
    });
    const flameMat = new THREE.MeshBasicMaterial({
      color: this.atm.torchColor,
    });

    this.disposableMats.push(cobbleMat, masonryMat, trimStoneMat, groundMat, cliffMat, ironMat, flameMat);

    // StageSpec kit rendering: editor-authored ruin pieces aligned to rects.
    // When a spec exists it owns platform visuals — timber/Keystone facades
    // and voxel platform dressing below are suppressed for this stage.
    if (stageSpec) {
      this.kitRender = buildKitPieces({
        spec: stageSpec,
        worldLen3d: len,
        stagePath: this.stagePath,
        masonryMat,
        trimMat: trimStoneMat,
        castShadow: this.shadowsEnabled(),
        receiveShadow: this.shadowsEnabled(),
        isAlive: () => !this.disposed,
      });
      this.disposableGeos.push(...this.kitRender.geometries);
      this.disposableMats.push(...this.kitRender.materials);
      this.scene.add(this.kitRender.group);
      // Rising depth pass: near-camera foreground framing clusters in front
      // of the lane (4 instanced meshes). Spec stages only; non-spec stages
      // are untouched.
      const fgDepth = buildForegroundDepth(
        stageSpec,
        len,
        this.stagePath,
        masonryMat,
        () => !this.disposed,
        this.performanceResolution.config.foregroundDensity
      );
      this.foregroundDepth = fgDepth;
      this.disposableGeos.push(...fgDepth.geometries);
      this.disposableMats.push(...fgDepth.materials);
      this.scene.add(fgDepth.group);
      // Christmas Push Section 3: Tollhouse-only architectural presentation
      // layer (visual only, reversible — remove this block + the module).
      if (stageSpec.stageId === 'mossbound-tollhouse') {
        const arch = buildTollhouseArchitecture(stageSpec, len, this.stagePath, masonryMat, () => !this.disposed);
        this.disposableGeos.push(...arch.geometries);
        this.disposableMats.push(...arch.materials);
        this.scene.add(arch.group);
      }
    }

    // 1. Custom GLSL Atmospheric Sky Shader (follows curved stage camera yaw cleanly!)
    this.skyBackdropGroup = new THREE.Group();
    this.skyBackdropGroup.name = 'SkyBackdropGroup';
    this.scene.add(this.skyBackdropGroup);

    const skySpanW = this.stagePath.isStraight ? totalW + 90 : 190;
    const skyGeo = new THREE.PlaneGeometry(skySpanW, 52);
    const isNightSky = theme === 'watchtower' || theme === 'abbey' || theme === 'caveApproach';
    const skyMat = createAtmosphericSkyMaterial({
      topColor: this.atm.skyTop,
      midColor: this.atm.skyMid,
      horColor: this.atm.skyHor,
      sunColor: this.atm.sunColor,
      starStrength: isNightSky ? 0.92 : theme === 'kiln' ? 0.25 : 0.0,
      cloudOpacity: theme === 'caveApproach' ? 0.42 : 0.34,
      isIndoor: this.atm.isIndoor,
    });
    this.skyShaderMat = skyMat;
    this.disposableGeos.push(skyGeo);
    this.disposableMats.push(skyMat);
    const skyMesh = new THREE.Mesh(skyGeo, skyMat);
    skyMesh.position.set(this.stagePath.isStraight ? centerX : 0, 15, -56);
    this.skyBackdropGroup.add(skyMesh);

    // Glowing Moon or Dusk Sun Disc + Multi-Layer Atmospheric Corona Halo, Drifting Sky Clouds & Stars
    if (!this.atm.isIndoor) {
      const orbX = this.stagePath.isStraight ? centerX + 12 : 14;
      const orbY = 16.5;
      const orbGeo = new THREE.CircleGeometry(3.2, 28);
      const orbMat = new THREE.MeshBasicMaterial({
        color: this.atm.sunColor,
        fog: false,
      });
      this.disposableGeos.push(orbGeo);
      this.disposableMats.push(orbMat);
      const sunDisc = new THREE.Mesh(orbGeo, orbMat);
      sunDisc.position.set(orbX, orbY, -52);
      this.skyBackdropGroup.add(sunDisc);

      // Soft glowing solar/lunar corona halo
      const haloGeo = new THREE.PlaneGeometry(19, 19);
      const haloMat = new THREE.MeshBasicMaterial({
        map: this.softGlowTex,
        color: this.atm.sunColor,
        transparent: true,
        opacity: 0.36,
        blending: THREE.AdditiveBlending,
        fog: false,
        depthWrite: false,
      });
      this.disposableGeos.push(haloGeo);
      this.disposableMats.push(haloMat);
      const sunHalo = new THREE.Mesh(haloGeo, haloMat);
      sunHalo.position.set(orbX, orbY, -52.6);
      this.skyBackdropGroup.add(sunHalo);

      // Slow high-altitude drifting cloud veil behind the alpine ridge
      const cloudTex = this.fogBaseTex.clone();
      cloudTex.needsUpdate = true;
      cloudTex.wrapS = THREE.RepeatWrapping;
      cloudTex.wrapT = THREE.ClampToEdgeWrapping;
      cloudTex.repeat.set(Math.max(2, len / 26), 1);
      const cloudGeo = new THREE.PlaneGeometry(skySpanW, 12);
      const cloudMat = new THREE.MeshBasicMaterial({
        map: cloudTex,
        color: this.atm.sunColor,
        transparent: true,
        opacity: theme === 'caveApproach' ? 0.16 : 0.24,
        fog: false,
        depthWrite: false,
      });
      this.disposableGeos.push(cloudGeo);
      this.disposableMats.push(cloudMat);
      const cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
      cloudMesh.position.set(this.stagePath.isStraight ? centerX : 0, 15.5, -50);
      this.skyBackdropGroup.add(cloudMesh);
      this.cloudRibbon = { tex: cloudTex, mesh: cloudMesh };

      // Twinkling high-altitude starfield for twilight / stormy night biomes
      if (theme === 'watchtower' || theme === 'abbey' || theme === 'caveApproach') {
        const starCount = 130;
        const starPos = new Float32Array(starCount * 3);
        const starBaseX = this.stagePath.isStraight ? centerX : 0;
        for (let i = 0; i < starCount; i++) {
          starPos[i * 3] = starBaseX + (Math.random() - 0.5) * skySpanW;
          starPos[i * 3 + 1] = 11.5 + Math.random() * 16;
          starPos[i * 3 + 2] = -54;
        }
        const starGeo = new THREE.BufferGeometry();
        starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
        const starMat = new THREE.PointsMaterial({
          color: 0xe2ecff,
          map: this.softGlowTex,
          size: 0.42,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          fog: false,
          depthWrite: false,
        });
        this.disposableGeos.push(starGeo);
        this.disposableMats.push(starMat);
        this.starPoints = new THREE.Points(starGeo, starMat);
        this.skyBackdropGroup.add(this.starPoints);
      }
    }

    // 2. Extended Lush Surrounding Ground Plane (spans entire curved valley seamlessly!)
    const midFrame = this.stagePath.sample(centerX);
    const meadowGeo = new THREE.PlaneGeometry(totalW + 140, this.stagePath.isStraight ? 86 : 180);
    this.disposableGeos.push(meadowGeo);
    const meadow = new THREE.Mesh(meadowGeo, groundMat);
    meadow.rotation.x = -Math.PI / 2;
    meadow.position.set(midFrame.x, -0.32, midFrame.z - 16);
    meadow.receiveShadow = this.shadowsEnabled();
    this.scene.add(meadow);

    // 3. Textured 3D 3-Lane Architectural Courtyard Walkway (straight BoxGeometry or curved ribbon!)
    const walkW = len + 12;
    let walkGeo: THREE.BufferGeometry;
    if (this.stagePath.isStraight) {
      walkGeo = new THREE.BoxGeometry(walkW, 0.64, 7.6);
      this.textures.cobbleMap.repeat.set(Math.round(walkW / 3.2), 1.0);
      this.textures.cobbleBump.repeat.set(Math.round(walkW / 3.2), 1.0);
      this.textures.cobbleRoughness.repeat.set(Math.round(walkW / 3.2), 1.0);
    } else {
      walkGeo = this.stagePath.buildCurvedStripGeometry({
        sStart: -6,
        sEnd: len + 6,
        latMin: -3.8,
        latMax: 3.8,
        yTop: 0,
        yBottom: -0.64,
        segmentLen: 1.35,
        uvRepeatS: 1 / 3.2,
        uvRepeatLat: 1.0,
      });
      this.textures.cobbleMap.repeat.set(1, 1);
      this.textures.cobbleBump.repeat.set(1, 1);
      this.textures.cobbleRoughness.repeat.set(1, 1);
    }
    this.disposableGeos.push(walkGeo);
    const walkway = new THREE.Mesh(walkGeo, cobbleMat);
    if (this.stagePath.isStraight) {
      walkway.position.set(centerX, -0.32, 0);
    }
    walkway.receiveShadow = this.shadowsEnabled();
    this.scene.add(walkway);

    // Glistening Courtyard Rain Puddle Mirrors (Custom GLSL Animated Ripples & Sky Reflection Shimmer)
    const puddleGeo = new THREE.PlaneGeometry(2.2, 2.2);
    const puddleMat = createFluidSurfaceMaterial({
      deepColor: theme === 'abbey' ? 0x16323d : 0x1a2535,
      shallowColor: theme === 'abbey' ? 0x2f5f6e : 0x3b4f69,
      glowColor: this.atm.sunColor,
      isMagma: false,
      opacity: 0.62,
      rainRipples: this.weather === 'rain',
    });
    this.puddleShaderMat = puddleMat;
    this.disposableGeos.push(puddleGeo);
    this.disposableMats.push(puddleMat);
    const isWetInit = this.weather === 'rain' || theme === 'abbey' || theme === 'caveApproach';
    for (let px = 3.2; px < len - 2; px += 7.4) {
      const pMesh = new THREE.Mesh(puddleGeo, puddleMat);
      pMesh.rotation.x = -Math.PI / 2;
      const sx = 1.15 + ((px * 1.7) % 1.1);
      const sz = 0.58 + ((px * 0.9) % 0.55);
      const pz = Math.sin(px * 0.73) * 1.9;
      pMesh.scale.set(sx, sz, 1);
      const pf = this.stagePath.sample(px);
      pMesh.position.set(pf.x + pf.rx * pz, 0.014, pf.z + pf.rz * pz);
      pMesh.rotation.z = pf.yaw;
      pMesh.visible = isWetInit;
      this.scene.add(pMesh);
      this.puddleMeshes.push(pMesh);
    }

    // Carved stone curb lips along front & back edges of the courtyard
    if (this.stagePath.isStraight) {
      const curbGeo = new THREE.BoxGeometry(walkW, 0.24, 0.42);
      this.disposableGeos.push(curbGeo);
      if (theme !== 'camp') {
        const backCurb = new THREE.Mesh(curbGeo, trimStoneMat);
        backCurb.position.set(centerX, 0.04, -3.75);
        backCurb.receiveShadow = this.shadowsEnabled();
        backCurb.castShadow = this.shadowsEnabled();
        this.scene.add(backCurb);
      }

      const frontCurb = new THREE.Mesh(curbGeo, trimStoneMat);
      frontCurb.position.set(centerX, -0.02, 3.75);
      frontCurb.receiveShadow = this.shadowsEnabled();
      this.scene.add(frontCurb);
    } else {
      if (theme !== 'camp') {
        const backCurbGeo = this.stagePath.buildCurvedStripGeometry({
          sStart: -6,
          sEnd: len + 6,
          latMin: -3.96,
          latMax: -3.54,
          yTop: 0.16,
          yBottom: -0.08,
          segmentLen: 1.35,
          uvRepeatS: 1 / 2.4,
        });
        this.disposableGeos.push(backCurbGeo);
        const backCurb = new THREE.Mesh(backCurbGeo, trimStoneMat);
        backCurb.receiveShadow = this.shadowsEnabled();
        backCurb.castShadow = this.shadowsEnabled();
        this.scene.add(backCurb);
      }
      const frontCurbGeo = this.stagePath.buildCurvedStripGeometry({
        sStart: -6,
        sEnd: len + 6,
        latMin: 3.54,
        latMax: 3.96,
        yTop: 0.1,
        yBottom: -0.14,
        segmentLen: 1.35,
        uvRepeatS: 1 / 2.4,
      });
      this.disposableGeos.push(frontCurbGeo);
      const frontCurb = new THREE.Mesh(frontCurbGeo, trimStoneMat);
      frontCurb.receiveShadow = this.shadowsEnabled();
      this.scene.add(frontCurb);
    }

    // Interactive 2.5D Accumulating Snow Overlay across the entire playable courtyard
    const snowGeo = this.stagePath.isStraight
      ? new THREE.PlaneGeometry(len, 324 * WORLD_SCALE)
      : this.stagePath.buildCurvedStripGeometry({
          sStart: 0,
          sEnd: len,
          latMin: -162 * WORLD_SCALE,
          latMax: 162 * WORLD_SCALE,
          yTop: 0.017,
          segmentLen: 1.5,
          uvRepeatS: 1 / Math.max(1, len),
          uvRepeatLat: 1,
        });
    this.snowMat = new THREE.MeshBasicMaterial({
      map: this.snowField.getTexture(),
      color: 0xe2ecf7,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.disposableGeos.push(snowGeo);
    this.disposableMats.push(this.snowMat);
    this.snowMesh = new THREE.Mesh(snowGeo, this.snowMat);
    if (this.stagePath.isStraight) {
      this.snowMesh.rotation.x = -Math.PI / 2;
      this.snowMesh.position.set(centerX, 0.017, 0);
    }
    this.snowMesh.visible = this.weather === 'snow';
    this.scene.add(this.snowMesh);

    const snowCapMat = new THREE.MeshStandardMaterial({
      color: 0xdbe5f0,
      roughness: 0.96,
      metalness: 0.0,
      flatShading: true,
    });
    this.disposableMats.push(snowCapMat);

    // Low Foreground Carved Stone Parapet Bollards along lat = +3.76
    const bollardGeo = new THREE.BoxGeometry(0.36, 0.36, 0.46);
    const bollardCapGeo = new THREE.BoxGeometry(0.44, 0.09, 0.54);
    this.disposableGeos.push(bollardGeo, bollardCapGeo);
    const bollardCount = Math.max(1, Math.floor((len - 4) / 4.6));
    const bollardInst = new THREE.InstancedMesh(bollardGeo, trimStoneMat, bollardCount);
    const bollardCapInst = new THREE.InstancedMesh(bollardCapGeo, masonryMat, bollardCount);
    const bDummy = new THREE.Object3D();
    for (let i = 0; i < bollardCount; i++) {
      const bx = 2.5 + i * 4.6;
      const bf = this.stagePath.sample(bx);
      const bp = this.pathPos(bx, 0.2, 3.76);
      bDummy.position.set(bp.x, 0.2, bp.z);
      bDummy.rotation.set(0, bf.yaw, 0);
      bDummy.scale.set(1, 1, 1);
      bDummy.updateMatrix();
      bollardInst.setMatrixAt(i, bDummy.matrix);
      bDummy.position.set(bp.x, 0.41, bp.z);
      bDummy.updateMatrix();
      bollardCapInst.setMatrixAt(i, bDummy.matrix);
    }
    bollardInst.instanceMatrix.needsUpdate = true;
    bollardCapInst.instanceMatrix.needsUpdate = true;
    this.scene.add(bollardInst, bollardCapInst);

    // Lower retaining masonry wall dropping from courtyard front edge into the mossy foreground
    const retainGeo = this.stagePath.isStraight
      ? new THREE.BoxGeometry(walkW, 2.2, 0.6)
      : this.stagePath.buildCurvedStripGeometry({
          sStart: -6,
          sEnd: len + 6,
          latMin: 3.35,
          latMax: 3.95,
          yTop: -0.25,
          yBottom: -2.45,
          segmentLen: 1.5,
          uvRepeatS: 1 / 3.2,
        });
    this.disposableGeos.push(retainGeo);
    const retainWall = new THREE.Mesh(retainGeo, masonryMat);
    if (this.stagePath.isStraight) {
      retainWall.position.set(centerX, -1.35, 3.65);
    }
    this.scene.add(retainWall);

    // Stage-specific Custom GLSL glowing emerald water / molten magma channels beside the courtyard
    if (theme === 'abbey' || theme === 'kiln') {
      const fluidGeo = new THREE.PlaneGeometry(walkW + 24, 18);
      const fluidMat = createFluidSurfaceMaterial({
        // Kiln spec stages: banked-ember magma, restrained vs theme lava.
        deepColor: theme === 'kiln' ? (getStageSpec(this.stage.id) ? 0x2b0d05 : 0x5c1808) : 0x093b3c,
        shallowColor: theme === 'kiln' ? (getStageSpec(this.stage.id) ? 0x6e2410 : 0xc2410c) : 0x0f766e,
        glowColor: theme === 'kiln' ? (getStageSpec(this.stage.id) ? 0xa85a14 : 0xfbbf24) : 0x5eead4,
        isMagma: theme === 'kiln',
        opacity: 1.0,
        rainRipples: false,
      });
      this.disposableGeos.push(fluidGeo);
      this.disposableMats.push(fluidMat);
      const fluid = new THREE.Mesh(fluidGeo, fluidMat);
      fluid.rotation.x = -Math.PI / 2;
      fluid.position.set(centerX, -0.22, -11.5);
      this.scene.add(fluid);
      this.fluidMesh = fluid;
      this.fluidShaderMat = fluidMat;
    }

    // 4. Glowing Magical Courtyard Rune Circles inlaid into flagstones (bloom!)
    const runeGeo = new THREE.PlaneGeometry(3.2, 3.2);
    const runeMat = new THREE.MeshBasicMaterial({
      map: this.textures.runeMap,
      color: this.atm.runeColor,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    this.disposableGeos.push(runeGeo);
    this.disposableMats.push(runeMat);

    for (let rx = 7; rx < len - 5; rx += 13.5) {
      const rune = new THREE.Mesh(runeGeo, runeMat);
      rune.rotation.x = -Math.PI / 2;
      const rLat = -0.6 + ((rx * 13) % 3) * 0.4;
      const rp = this.pathPos(rx, 0.03, rLat);
      rune.position.set(rp.x, 0.03, rp.z);
      this.scene.add(rune);
      this.runeMeshes.push(rune);
    }

    // 5. Elevated 3D Stone Platforms matching gameplay PlatformRects
    // Project Keystone II: retain the three approved Phase I benchmarks; extend remaining ruin platforms.
    const keystonePlatformIndices = new Set<number>();
    const corbelGeo = new THREE.BoxGeometry(0.5, 0.72, 1.3);
    this.disposableGeos.push(corbelGeo);
    platforms.forEach((plat, idx) => {
      // StageSpec stages: kit pieces render the platforms (see above).
      if (stageSpec) return;
      const pw = plat.w * WORLD_SCALE;
      const px = (plat.x + plat.w * 0.5) * WORLD_SCALE;
      const topY = this.to3dY(plat.y);

      const keystoneSpec = resolveTollhouseKeystoneSpec(theme, plat, idx);
      const traversalSpec = keystoneSpec ? null : resolveKeystoneTraversalSpec(theme, plat, idx, platforms.length);
      if (keystoneSpec || traversalSpec) {
        keystonePlatformIndices.add(idx);
        const assemblyOptions = {
          worldScale: WORLD_SCALE,
          topY,
          masonryMat,
          trimStoneMat,
          snowCapMat,
          isSnowing: this.weather === 'snow',
          castShadow: this.shadowsEnabled(),
          receiveShadow: this.shadowsEnabled(),
        };
        const built = keystoneSpec
          ? buildKeystoneAssembly(keystoneSpec, this.stagePath, assemblyOptions)
          : buildKeystoneTraversal(traversalSpec!, this.stagePath, assemblyOptions);
        this.disposableGeos.push(...built.geometries);
        this.disposableMats.push(...built.materials);
        this.snowCapMeshes.push(...built.snowCaps);
        this.scene.add(built.group);
        if (built.cutawayMat && (traversalSpec || keystoneSpec?.cutaway.hasFrontFacade)) {
          this.xrayOccluders.push({
            sMin: px - pw * 0.58,
            sMax: px + pw * 0.58,
            yMin: -0.2,
            yMax: keystoneSpec ? topY + 2.4 : topY + .10,
            zThreshold: keystoneSpec?.cutaway.zThreshold ?? 12,
            mat: built.cutawayMat,
            baseOpacity: 1.0,
            currentOpacity: 1.0,
          });
        }
        return;
      }

      const group = new THREE.Group();
      // Main carved stone slab positioned below the beveled cap so top faces never Z-fight
      const slabGeo = new THREE.BoxGeometry(pw, 0.36, 3.0);
      this.disposableGeos.push(slabGeo);
      const slab = new THREE.Mesh(slabGeo, masonryMat);
      slab.position.set(0, -0.3, 0);
      slab.castShadow = this.shadowsEnabled();
      slab.receiveShadow = this.shadowsEnabled();
      group.add(slab);

      // Beveled lighter cap rim
      const capGeo = new THREE.BoxGeometry(pw + 0.16, 0.12, 3.14);
      this.disposableGeos.push(capGeo);
      const cap = new THREE.Mesh(capGeo, trimStoneMat);
      cap.position.set(0, -0.06, 0);
      cap.receiveShadow = this.shadowsEnabled();
      group.add(cap);

      // Winter snow drift cap resting on elevated stone decks
      const platSnowGeo = new THREE.BoxGeometry(pw + 0.08, 0.09, 3.06);
      this.disposableGeos.push(platSnowGeo);
      const platSnow = new THREE.Mesh(platSnowGeo, snowCapMat);
      platSnow.position.set(0, 0.045, 0);
      platSnow.visible = this.weather === 'snow';
      platSnow.receiveShadow = this.shadowsEnabled();
      group.add(platSnow);
      this.snowCapMeshes.push(platSnow);

      // Two stone corbel brackets supporting the ledge + Full Building-Integrated Background Ruin Gallery & Under-Arch!
      for (const side of [-1, 1]) {
        const corbel = new THREE.Mesh(corbelGeo, trimStoneMat);
        corbel.position.set(side * (pw * 0.36), -0.76, -0.15);
        corbel.castShadow = this.shadowsEnabled();
        group.add(corbel);

        // Full masonry arcade piers reaching all the way to y = 0.000m (integrates EVERY balcony into the ruin building!)
        const pierH = Math.max(0.5, topY - 0.2);
        const pierGeo = new THREE.BoxGeometry(0.54, pierH, 0.72);
        this.disposableGeos.push(pierGeo);
        const pier = new THREE.Mesh(pierGeo, masonryMat);
        pier.position.set(side * (pw * 0.43), -pierH * 0.5 - 0.2, -1.12);
        pier.receiveShadow = this.shadowsEnabled();
        pier.castShadow = this.shadowsEnabled();
        group.add(pier);
      }

      // Vertical Slice: Integrate elevated platforms directly into multi-story background ruin buildings
      // with recessed gallery walls, arched windows, warm lanterns & X-Ray cutaway front cave/arcade facades!
      if (theme !== 'camp') {
        const rearWallH = topY + 2.85;
        const rearWallGeo = new THREE.BoxGeometry(pw + 0.55, rearWallH, 0.46);
        this.disposableGeos.push(rearWallGeo);
        const rearWall = new THREE.Mesh(rearWallGeo, masonryMat);
        rearWall.position.set(0, 2.85 - rearWallH * 0.5, -1.68);
        rearWall.receiveShadow = this.shadowsEnabled();
        group.add(rearWall);

        // Recessed dark interior archway niche & upper parapet cornice framing the background jump-in gallery!
        const nicheGeo = new THREE.BoxGeometry(Math.min(2.2, pw * 0.45), 1.85, 0.14);
        const nicheMat = new THREE.MeshStandardMaterial({ color: 0x16141a, roughness: 0.96 });
        const corniceGeo = new THREE.BoxGeometry(pw + 0.72, 0.24, 0.68);
        this.disposableGeos.push(nicheGeo, corniceGeo);
        this.disposableMats.push(nicheMat);

        const niche = new THREE.Mesh(nicheGeo, nicheMat);
        niche.position.set(0, 1.02, -1.42);
        group.add(niche);

        const cornice = new THREE.Mesh(corniceGeo, trimStoneMat);
        cornice.position.set(0, 2.86, -1.56);
        group.add(cornice);

        // Warm glowing interior sconce lantern welcoming the player into the background gallery
        const sconceGeo = new THREE.OctahedronGeometry(0.14, 0);
        const sconceMat = new THREE.MeshBasicMaterial({ color: 0xfcd34d });
        this.disposableGeos.push(sconceGeo);
        this.disposableMats.push(sconceMat);
        const sconce = new THREE.Mesh(sconceGeo, sconceMat);
        sconce.position.set(pw * 0.26, 1.68, -1.36);
        group.add(sconce);

        // Foreground X-Ray Cutaway Arch Facade over the lower vaulted passage & front gallery lip:
        // Solid stone masonry when walking in front; smoothly fades to X-Ray cutaway (opacity 0.16) when
        // Alina steps into the recessed under-arch/cave passage or leaps into the background gallery!
        const facadeMat = masonryMat.clone();
        facadeMat.transparent = true;
        facadeMat.opacity = 1.0;
        this.disposableMats.push(facadeMat);

        const archHeaderGeo = new THREE.BoxGeometry(pw + 0.22, 0.56, 0.42);
        const frontColumnGeo = new THREE.BoxGeometry(0.46, Math.max(0.5, topY - 0.1), 0.48);
        this.disposableGeos.push(archHeaderGeo, frontColumnGeo);
        const archHeader = new THREE.Mesh(archHeaderGeo, facadeMat);
        archHeader.position.set(0, -0.34, 1.28);
        group.add(archHeader);

        for (const side of [-1, 1]) {
          const fCol = new THREE.Mesh(frontColumnGeo, facadeMat);
          fCol.position.set(side * (pw * 0.44), -Math.max(0.5, topY - 0.1) * 0.5 - 0.1, 1.28);
          group.add(fCol);
        }

        this.xrayOccluders.push({
          sMin: px - pw * 0.58,
          sMax: px + pw * 0.58,
          yMin: -0.2,
          yMax: topY + 2.4,
          zThreshold: 12,
          mat: facadeMat,
          baseOpacity: 1.0,
          currentOpacity: 1.0,
        });
      }

      const platFrame = this.stagePath.sample(px);
      const platPos = this.pathPos(px, topY, -1.15);
      group.position.set(platPos.x, topY, platPos.z);
      group.rotation.y = platFrame.yaw;
      this.scene.add(group);

      // Inlaid ground-floor threshold border directly beneath the balcony's Z-footprint (-2.65 .. +0.35)
      // so players can clearly see on the ground where the upper balcony's Z-lane ends!
      const footprintFrameGeo = new THREE.PlaneGeometry(pw + 0.1, 3.0);
      const footprintFrameMat = new THREE.MeshBasicMaterial({
        color: this.atm.runeColor,
        transparent: true,
        opacity: 0.11,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const frontEdgeGeo = new THREE.PlaneGeometry(pw + 0.1, 0.08);
      const frontEdgeMat = new THREE.MeshBasicMaterial({
        color: this.atm.runeColor,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      this.disposableGeos.push(footprintFrameGeo, frontEdgeGeo);
      this.disposableMats.push(footprintFrameMat, frontEdgeMat);

      const fpMesh = new THREE.Mesh(footprintFrameGeo, footprintFrameMat);
      fpMesh.rotation.order = 'YXZ';
      fpMesh.rotation.y = platFrame.yaw;
      fpMesh.rotation.x = -Math.PI / 2;
      fpMesh.position.set(platPos.x, 0.014, platPos.z);
      const fePos = this.pathPos(px, 0.018, 0.36);
      const feMesh = new THREE.Mesh(frontEdgeGeo, frontEdgeMat);
      feMesh.rotation.order = 'YXZ';
      feMesh.rotation.y = platFrame.yaw;
      feMesh.rotation.x = -Math.PI / 2;
      feMesh.position.set(fePos.x, 0.018, fePos.z);
      this.scene.add(fpMesh, feMesh);
    });

    // 5b. Project Volumetric — Integrate elevated platforms into real voxel architecture & story dressing
    if (platforms.length > 0 && !stageSpec) {
      const arch = getTollhouseArchitectureKit();
      const story = getTollhouseStoryProps();
      const pvr = new VoxelRenderer('PlatformVoxelStructure');
      const platPlacements: VoxelPlacement[] = [];
      const castP = this.shadowsEnabled();
      const recvP = this.shadowsEnabled();
      platforms.forEach((plat, idx) => {
        // Keystone: these assemblies already own supports, dressing, and contact shadows.
        if (keystonePlatformIndices.has(idx)) return;
        const pw = plat.w * WORLD_SCALE;
        const px = (plat.x + plat.w * 0.5) * WORLD_SCALE;
        const topY = this.to3dY(plat.y);
        const pf = this.stagePath.sample(px);
        const placeLocal = (
          asset: (typeof arch.pillars)[number],
          sOff: number,
          y: number,
          lat: number,
          rotOff = 0,
          scale = 1
        ) => {
          const s = px + sOff;
          const wp = this.pathPos(s, y, lat);
          platPlacements.push({
            asset,
            position: [wp.x, wp.y, wp.z],
            rotationY: pf.yaw + rotOff,
            scale,
            castShadow: castP,
            receiveShadow: recvP,
          });
        };

        // Grounded voxel piers framing left & right ends of the platform arcade
        const pierOffset = Math.max(1.2, pw * 0.45);
        placeLocal(arch.pillars[idx % arch.pillars.length], -pierOffset, 0, -2.25, 0, 1.0);
        placeLocal(arch.pillars[(idx + 2) % arch.pillars.length], pierOffset, 0, -2.25, Math.PI, 1.0);

        // Background ruin masonry anchored directly behind the elevated gallery ledge
        if (theme !== 'camp') {
          const wallAsset =
            idx % 2 === 0
              ? arch.walls[idx % arch.walls.length]
              : arch.damagedWalls[idx % arch.damagedWalls.length];
          placeLocal(wallAsset, 0, 0, -2.95, 0, 1.0);
          if (pw >= 5.2) {
            placeLocal(arch.walls[(idx + 1) % arch.walls.length], -pw * 0.3, 0, -3.02, 0, 0.96);
          }
        }

        // Non-obstructing interactive-feel voxel story dressing along the rear lip of each platform deck
        const propChoices = [
          story.barrelSackCluster,
          story.discardedGear,
          story.wildflowerFern,
          story.damagedSignpost,
        ];
        const chosen = propChoices[idx % propChoices.length];
        placeLocal(chosen, -pw * 0.28, topY, -2.08, idx * 0.65, 0.9);
        if (pw >= 4.2 && theme !== 'camp') {
          placeLocal(story.tollBarrier, pw * 0.3, topY, -2.14, 0, 0.85);
        }

        // Voxel-stepped stone kerb blocks framing the elevated platform front edge
        const kerbCount = Math.max(2, Math.floor(pw / 1.45));
        const kerbGeo = new THREE.BoxGeometry(0.62, 0.14, 0.22);
        this.disposableGeos.push(kerbGeo);
        for (let ki = 0; ki < kerbCount; ki++) {
          const frac = kerbCount === 1 ? 0 : ki / (kerbCount - 1) - 0.5;
          const kMesh = new THREE.Mesh(kerbGeo, trimStoneMat);
          const kPos = this.pathPos(px + frac * (pw - 0.7), topY + 0.04, 0.26);
          kMesh.position.set(kPos.x, kPos.y, kPos.z);
          kMesh.rotation.y = pf.yaw;
          kMesh.castShadow = this.shadowsEnabled();
          kMesh.receiveShadow = this.shadowsEnabled();
          this.scene.add(kMesh);
        }

        // Soft Contact AO skirt along the base of rear voxel masonry walls (curves cleanly with the path)
        const aoMat = new THREE.MeshBasicMaterial({
          color: 0x05070a,
          transparent: true,
          opacity: theme === 'camp' ? 0.16 : 0.28,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        });
        const aoGeo = this.stagePath.isStraight
          ? new THREE.PlaneGeometry(pw + 1.2, 1.35)
          : this.stagePath.buildCurvedStripGeometry({
              sStart: px - (pw * 0.5 + 0.6),
              sEnd: px + (pw * 0.5 + 0.6),
              latMin: -3.025,
              latMax: -1.675,
              yTop: 0.012,
              segmentLen: 1.35,
            });
        this.disposableGeos.push(aoGeo);
        this.disposableMats.push(aoMat);
        const aoMesh = new THREE.Mesh(aoGeo, aoMat);
        if (this.stagePath.isStraight) {
          const aoPos = this.pathPos(px, 0.012, -2.35);
          aoMesh.rotation.order = 'YXZ';
          aoMesh.rotation.y = pf.yaw;
          aoMesh.rotation.x = -Math.PI / 2;
          aoMesh.position.set(aoPos.x, 0.012, aoPos.z);
        }
        this.scene.add(aoMesh);
      });
      if (platPlacements.length > 0) {
        pvr.populate(platPlacements);
        this.applyVoxelThemePalette(pvr.root, theme);
        this.scene.add(pvr.root);
        this.platformVoxelRenderer = pvr;
      }
    }

    // 6. Composite 3D Ruin Archways, Pillars & Flickering Torch Braziers along the Courtyard Edge
    const colGeo = new THREE.CylinderGeometry(0.36, 0.42, 4.4, 8);
    const plinthGeo = new THREE.BoxGeometry(1.12, 0.48, 1.12);
    const capitalGeo = new THREE.BoxGeometry(1.18, 0.34, 1.18);
    const lintelGeo = new THREE.BoxGeometry(4.8, 0.55, 1.1);
    const keystoneGeo = new THREE.BoxGeometry(0.75, 0.72, 1.24);
    const brazierPostGeo = new THREE.CylinderGeometry(0.11, 0.16, 1.85, 6);
    const brazierBowlGeo = new THREE.CylinderGeometry(0.38, 0.18, 0.36, 6);
    const flameGeo = new THREE.OctahedronGeometry(0.24, 0);
    const bannerGeo = new THREE.PlaneGeometry(0.9, 2.1);
    bannerGeo.translate(0, -1.05, 0); // Pivot cleanly from the lintel crossbar!
    const bannerMat = new THREE.MeshStandardMaterial({
      color: theme === 'watchtower' ? 0x991b1b : theme === 'abbey' ? 0x0f766e : 0x92400e,
      side: THREE.DoubleSide,
      roughness: 0.85,
    });
    const haloMat = new THREE.MeshBasicMaterial({
      map: this.softGlowTex,
      color: this.atm.torchColor,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.disposableGeos.push(
      colGeo,
      plinthGeo,
      capitalGeo,
      lintelGeo,
      keystoneGeo,
      brazierPostGeo,
      brazierBowlGeo,
      flameGeo,
      bannerGeo
    );
    this.disposableMats.push(bannerMat, haloMat);

    if (theme === 'camp') {
      this.buildCampBuildings(
        snowCapMat,
        masonryMat,
        trimStoneMat,
        bannerMat,
        haloMat,
        flameGeo,
        flameMat
      );
    } else {
      // Audit step 1 (2026-12-23): classic primitive archway colonnade is
      // suppressed wherever the voxel rollout/benchmark runs (Tollhouse
      // pattern generalized). Archways live in the classic group, shown only
      // when volumetric is toggled off; torches below stay in-scene so
      // lighting anchors are unchanged. Destructibles untouched.
      this.classicBenchmarkGroup = new THREE.Group();
      this.classicBenchmarkGroup.name =
        theme === 'tollhouse' ? 'MossboundClassicBenchmarkZone' : 'ClassicArchwayColonnade';
      this.scene.add(this.classicBenchmarkGroup);

      const archSpacing = 9.2;
      let archIdx = 0;
      for (let ax = 3.5; ax < len - 3; ax += archSpacing) {
        const archGroup = new THREE.Group();
        const isBroken = archIdx % 3 === 1;

        // Left fluted column + plinth + capital
        const lPlinth = new THREE.Mesh(plinthGeo, trimStoneMat);
        lPlinth.position.set(-1.75, 0.24, 0);
        lPlinth.castShadow = this.shadowsEnabled();
        lPlinth.receiveShadow = this.shadowsEnabled();
        archGroup.add(lPlinth);

        const lCol = new THREE.Mesh(colGeo, masonryMat);
        lCol.position.set(-1.75, 2.45, 0);
        lCol.castShadow = this.shadowsEnabled();
        lCol.receiveShadow = this.shadowsEnabled();
        archGroup.add(lCol);

        const lCap = new THREE.Mesh(capitalGeo, trimStoneMat);
        lCap.position.set(-1.75, 4.7, 0);
        archGroup.add(lCap);

        // Right column (full or fractured ruin height)
        const rPlinth = new THREE.Mesh(plinthGeo, trimStoneMat);
        rPlinth.position.set(1.75, 0.24, 0);
        rPlinth.castShadow = this.shadowsEnabled();
        archGroup.add(rPlinth);

        const rCol = new THREE.Mesh(colGeo, masonryMat);
        rCol.scale.y = isBroken ? 0.62 : 1.0;
        rCol.position.set(1.75, isBroken ? 1.65 : 2.45, 0);
        rCol.castShadow = this.shadowsEnabled();
        archGroup.add(rCol);

        if (!isBroken) {
          const rCap = new THREE.Mesh(capitalGeo, trimStoneMat);
          rCap.position.set(1.75, 4.7, 0);
          archGroup.add(rCap);

          const lintel = new THREE.Mesh(lintelGeo, masonryMat);
          lintel.position.set(0, 5.1, 0);
          lintel.castShadow = this.shadowsEnabled();
          archGroup.add(lintel);

          const keystone = new THREE.Mesh(keystoneGeo, trimStoneMat);
          keystone.position.set(0, 5.15, 0);
          archGroup.add(keystone);

          // Hanging faction banner on Watchtower / Tollhouse arches
          if (theme === 'watchtower' || theme === 'tollhouse' || theme === 'abbey') {
            const banner = new THREE.Mesh(bannerGeo, bannerMat);
            banner.position.set(0, 4.78, 0.58);
            archGroup.add(banner);
            this.bannerMeshes.push(banner);
          }

          // Weathered mossy ivy drapery strips hanging along intact archway lintels
          if (!this.atm.isIndoor) {
            for (const iv of [
              { x: -1.45, s: 1.05 },
              { x: 1.35, s: 0.8 },
            ]) {
              this.wildlife.addVine(archGroup, iv.x, 4.75, .61, iv.s * 1.7, this.atm.foliageColors[0]);
            }
          }
        }

        // Grounded stone & iron flickering torch brazier beside the archway
        const torchS = ax + 3.2;
        const torchLat = -3.1;
        const tp = this.pathPos(torchS, 0, torchLat);
        const tf = this.stagePath.sample(torchS);
        const post = new THREE.Mesh(brazierPostGeo, ironMat);
        post.position.set(tp.x, 0.92, tp.z);
        post.castShadow = this.shadowsEnabled();
        this.scene.add(post);

        const bowl = new THREE.Mesh(brazierBowlGeo, ironMat);
        bowl.position.set(tp.x, 1.92, tp.z);
        this.scene.add(bowl);

        const flame = new THREE.Mesh(flameGeo, flameMat);
        flame.position.set(tp.x, 2.26, tp.z);
        this.scene.add(flame);

        const halo = new THREE.Mesh(this.unitPlaneGeo, haloMat);
        halo.position.set(tp.x + tf.rx * 0.04, 2.28, tp.z + tf.rz * 0.04);
        halo.rotation.y = tf.yaw;
        halo.scale.set(1.35, 1.35, 1);
        this.scene.add(halo);
        this.torchHaloMeshes.push(halo);

        this.torchAnchors.push({
          x: tp.x,
          y: 2.35,
          z: tp.z,
          phase: archIdx * 1.9,
          flameMesh: flame,
        });

        const af = this.stagePath.sample(ax);
        const ap = this.pathPos(ax, 0, -4.35);
        archGroup.position.set(ap.x, 0, ap.z);
        archGroup.rotation.y = af.yaw;
        if (this.classicBenchmarkGroup) {
          this.classicBenchmarkGroup.add(archGroup);
        } else {
          this.scene.add(archGroup);
        }
        archIdx++;
      }

      if (theme === 'tollhouse') {
        this.buildTollhouseVolumetricBenchmark();
      } else {
        this.buildStageVolumetricRollout(theme);
        // Rollout forces volumetric on; hide classic archways to match.
        // Toggling volumetric off (setVolumetricBenchmark) restores them.
        if (this.classicBenchmarkGroup) {
          this.classicBenchmarkGroup.visible = !this.volumetricBenchmarkEnabled;
        }
      }
    }

    // 7. Layered Sculpted Alpine Mountain Ranges (vertex-displaced ridges with rock & snow strata)
    this.buildAlpineMountains(len, pad, this.atm.mountainColor, this.atm.foliageColors, theme);
    const dummy = new THREE.Object3D();

    // 8. Realistic Organic Forest (Layered Alpine Conifers & Spreading Broadleaf Oaks) + Foreground/Edge Grass Clumps
    if (!this.atm.isIndoor) {
      this.buildNaturalForest(len, this.atm.foliageColors, snowCapMat, theme);
    }

    // 8b. 3-Layer Parallax Drifting Fog Ribbons (attached to skyBackdropGroup on curved stages so mist wraps around bends!)
    const fogSpecs = [
      { z: -18.5, y: 3.6, h: 7.4, parallax: 0.34, windSpeed: 0.011, baseOpacity: 0.34 },
      { z: -6.8, y: 2.35, h: 4.6, parallax: 0.16, windSpeed: 0.021, baseOpacity: 0.22 },
      { z: 4.35, y: -0.35, h: 2.5, parallax: -0.14, windSpeed: 0.032, baseOpacity: 0.15 },
    ];
    for (const fs of fogSpecs) {
      const fogTex = this.fogBaseTex.clone();
      fogTex.needsUpdate = true;
      fogTex.wrapS = THREE.RepeatWrapping;
      fogTex.wrapT = THREE.ClampToEdgeWrapping;
      fogTex.repeat.set(Math.max(2, len / 18), 1);
      const fogSpanW = this.stagePath.isStraight ? len + 36 : 140;
      const fGeo = new THREE.PlaneGeometry(fogSpanW, fs.h);
      const fMat = new THREE.MeshBasicMaterial({
        map: fogTex,
        color: 0xeef2f7,
        transparent: true,
        opacity: fs.baseOpacity,
        depthWrite: false,
      });
      this.disposableGeos.push(fGeo);
      this.disposableMats.push(fMat);
      const fMesh = new THREE.Mesh(fGeo, fMat);
      if (this.stagePath.isStraight || !this.skyBackdropGroup) {
        fMesh.position.set(centerX, fs.y, fs.z);
        this.scene.add(fMesh);
      } else {
        fMesh.position.set(0, fs.y, fs.z);
        this.skyBackdropGroup.add(fMesh);
      }
      this.fogRibbons.push({
        mesh: fMesh,
        mat: fMat,
        tex: fogTex,
        parallax: fs.parallax,
        windSpeed: fs.windSpeed,
        baseOpacity: fs.baseOpacity,
      });
    }

    // 9. Mossy Low-Poly Boulders (background + low foreground retaining-wall accents)
    const rockGeo = new THREE.DodecahedronGeometry(0.85, 0);
    const rockMat = new THREE.MeshStandardMaterial({
      color: theme === 'kiln' ? 0x45271f : 0x5a6359,
      roughness: 0.9,
      flatShading: true,
    });
    this.disposableGeos.push(rockGeo);
    this.disposableMats.push(rockMat);
    const rockCount = Math.ceil(len / 4.2);
    const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    for (let i = 0; i < rockCount; i++) {
      const rx = i * 4.2 + Math.sin(i * 3.1) * 1.4;
      const isFg = i % 3 === 0;
      const rz = isFg ? 5.1 + (i % 2) * 0.8 : -4.4 - (i % 4) * 1.1;
      const sc = isFg ? 0.6 + (i % 3) * 0.18 : 0.8 + (i % 4) * 0.28;
      const rp = this.pathPos(rx, isFg ? -1.45 + sc * 0.2 : sc * 0.28 - 0.25, rz);
      dummy.position.set(rp.x, rp.y, rp.z);
      dummy.rotation.set(i * 0.7, i * 1.2, i * 0.4);
      dummy.scale.set(sc * 1.2, sc * 0.72, sc);
      dummy.updateMatrix();
      rockInst.setMatrixAt(i, dummy.matrix);
    }
    rockInst.instanceMatrix.needsUpdate = true;
    this.scene.add(rockInst);

    // 10. Dramatic Animated Volumetric Diagonal God-Ray Light Shafts + Drifting Bokeh Fireflies
    const shaftGeo = new THREE.PlaneGeometry(5.8, 16.5);
    this.disposableGeos.push(shaftGeo);

    for (let sx = 5; sx < len; sx += 11.5) {
      const sMat = new THREE.MeshBasicMaterial({
        map: this.rayTex,
        transparent: true,
        opacity: 0.68,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      this.disposableMats.push(sMat);
      const sf = this.stagePath.sample(sx);
      const sp = this.pathPos(sx, 5.4, -2.1 + ((sx * 7) % 3) * 0.8);
      const shaft = new THREE.Mesh(shaftGeo, sMat);
      shaft.position.set(sp.x, sp.y, sp.z);
      shaft.rotation.order = 'YXZ';
      shaft.rotation.y = sf.yaw;
      shaft.rotation.z = -0.34;
      this.scene.add(shaft);
      this.lightShafts.push({
        mesh: shaft,
        mat: sMat,
        baseX: sp.x,
        phase: sx * 0.41,
      });
    }

    // Glowing soft-bokeh fireflies / sunbeam motes drifting near courtyard torches & meadow edge
    if (!this.isSoftwareGl) {
      const ffCount = Math.min(84, Math.max(28, Math.floor(len * 1.45)));
      const ffPos = new Float32Array(ffCount * 3);
      for (let i = 0; i < ffCount; i++) {
        const fs = (i / ffCount) * len + (Math.random() - 0.5) * 3.5;
        const fy = 0.55 + Math.random() * 3.1;
        const fLat = -3.8 + Math.random() * 7.2;
        const fp = this.pathPos(fs, fy, fLat);
        ffPos[i * 3] = fp.x;
        ffPos[i * 3 + 1] = fp.y;
        ffPos[i * 3 + 2] = fp.z;
        this.fireflySeeds.push({
          x: fp.x,
          y: fp.y,
          z: fp.z,
          phase: Math.random() * Math.PI * 2,
          speed: 0.7 + Math.random() * 1.1,
        });
      }
      const ffGeo = new THREE.BufferGeometry();
      ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
      const ffMat = new THREE.PointsMaterial({
        color: this.atm.runeColor,
        map: this.softGlowTex,
        size: 0.34,
        transparent: true,
        opacity: 0.62,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      this.disposableGeos.push(ffGeo);
      this.disposableMats.push(ffMat);
      this.fireflyPositions = ffPos;
      this.fireflyPoints = new THREE.Points(ffGeo, ffMat);
      this.fireflyPoints.frustumCulled = false;
      this.scene.add(this.fireflyPoints);
    }

    // 11. Alderbrook finale threshold is carried by the alderbrook_cave_entrance
    // landmark GLB (fraction 0.91); the older composite primitive cave that
    // duplicated it was removed in audit step 1 (2026-12-23).
  }

  private buildCampBuildings(
    snowCapMat: THREE.MeshStandardMaterial,
    masonryMat: THREE.MeshStandardMaterial,
    trimStoneMat: THREE.MeshStandardMaterial,
    bannerMat: THREE.MeshStandardMaterial,
    haloMat: THREE.MeshBasicMaterial,
    flameGeo: THREE.BufferGeometry,
    flameMat: THREE.MeshBasicMaterial
  ) {
    const bt = createBuildingTextureSet(this.renderer.capabilities.getMaxAnisotropy());
    this.buildingTextures = bt;
    this.campBuildingCutaways = [
      { mats: [], snowMeshes: [] },
      { mats: [], snowMeshes: [] },
      { mats: [], snowMeshes: [] },
      { mats: [], snowMeshes: [] },
    ];

    const darkTimberMat = new THREE.MeshStandardMaterial({
      color: 0x6b4b32,
      map: bt.woodPlankMap,
      bumpMap: bt.woodPlankBump,
      bumpScale: 0.08,
      roughness: 0.9,
    });
    const warmTimberMat = new THREE.MeshStandardMaterial({
      color: 0x9b6e45,
      map: bt.woodPlankMap,
      bumpMap: bt.woodPlankBump,
      bumpScale: 0.09,
      roughness: 0.86,
    });
    const plasterMat = new THREE.MeshStandardMaterial({
      color: 0xe8dcc6,
      map: bt.plasterMap,
      bumpMap: bt.plasterBump,
      bumpScale: 0.11,
      roughness: 0.92,
    });
    const smithyStoneMat = new THREE.MeshStandardMaterial({
      color: 0xd6cab6,
      map: bt.stoneWallMap,
      bumpMap: bt.stoneWallBump,
      bumpScale: 0.12,
      roughness: 0.9,
    });
    const brickMat = new THREE.MeshStandardMaterial({
      color: 0xd4a99a,
      map: bt.brickMap,
      bumpMap: bt.brickBump,
      bumpScale: 0.14,
      roughness: 0.88,
    });
    const roofSlateMat = new THREE.MeshStandardMaterial({
      color: 0x6c7c92,
      map: bt.roofShingleMap,
      bumpMap: bt.roofShingleBump,
      bumpScale: 0.14,
      roughness: 0.86,
    });
    const roofShingleMat = new THREE.MeshStandardMaterial({
      color: 0x9c7254,
      map: bt.roofShingleMap,
      bumpMap: bt.roofShingleBump,
      bumpScale: 0.14,
      roughness: 0.86,
    });
    const windowGlassMat = new THREE.MeshStandardMaterial({
      color: 0xcbe4f5,
      emissive: new THREE.Color(0xffd79a),
      emissiveIntensity: 0.08,
      roughness: 0.16,
      metalness: 0.12,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const warmGlowMat = new THREE.MeshStandardMaterial({
      color: 0xf6b95c,
      emissive: new THREE.Color(0xd97706),
      emissiveIntensity: 0.45,
      roughness: 0.6,
    });
    const emberGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfb8c32,
      emissive: new THREE.Color(0xea580c),
      emissiveIntensity: 0.52,
      roughness: 0.55,
    });
    const crucibleGlowMat = new THREE.MeshStandardMaterial({
      color: 0x389ea8,
      emissive: new THREE.Color(0x0d9488),
      emissiveIntensity: 0.42,
      roughness: 0.55,
    });
    const parchmentMat = new THREE.MeshStandardMaterial({
      color: 0xe6d6b5,
      roughness: 0.92,
    });
    const ironAnvilMat = new THREE.MeshStandardMaterial({
      color: 0x262f3d,
      roughness: 0.46,
      metalness: 0.72,
    });
    const crimsonAwningMat = new THREE.MeshStandardMaterial({
      color: 0x8f2424,
      roughness: 0.85,
    });
    const brassAccentMat = new THREE.MeshStandardMaterial({
      color: 0xc89638,
      roughness: 0.58,
      metalness: 0.35,
    });
    const backWallMat = new THREE.MeshStandardMaterial({
      color: 0x7a573d,
      map: bt.woodPlankMap,
      bumpMap: bt.woodPlankBump,
      bumpScale: 0.08,
      roughness: 0.92,
    });
    const floorWoodMat = new THREE.MeshStandardMaterial({
      color: 0x9c6e46,
      map: bt.woodPlankMap,
      bumpMap: bt.woodPlankBump,
      bumpScale: 0.09,
      roughness: 0.86,
    });
    const counterWoodMat = new THREE.MeshStandardMaterial({
      color: 0xb37f52,
      map: bt.woodPlankMap,
      bumpMap: bt.woodPlankBump,
      bumpScale: 0.09,
      roughness: 0.82,
    });
    this.disposableMats.push(
      darkTimberMat,
      warmTimberMat,
      plasterMat,
      smithyStoneMat,
      brickMat,
      roofSlateMat,
      roofShingleMat,
      windowGlassMat,
      warmGlowMat,
      emberGlowMat,
      crucibleGlowMat,
      parchmentMat,
      ironAnvilMat,
      crimsonAwningMat,
      brassAccentMat,
      backWallMat,
      floorWoodMat,
      counterWoodMat
    );

    const beamPostGeo = new THREE.BoxGeometry(0.24, 2.85, 0.24);
    const cornerPostGeo = new THREE.BoxGeometry(0.2, 2.88, 0.2);
    const lanternHousingGeo = new THREE.BoxGeometry(0.22, 0.3, 0.22);
    this.disposableGeos.push(beamPostGeo, cornerPostGeo, lanternHousingGeo);

    const registerLantern = (x: number, y: number, z: number, phase: number) => {
      const box = new THREE.Mesh(lanternHousingGeo, darkTimberMat);
      box.position.set(x, y, z);
      this.scene.add(box);

      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.set(x, y + 0.04, z);
      flame.scale.set(0.58, 0.68, 0.58);
      this.scene.add(flame);

      const halo = new THREE.Mesh(this.unitPlaneGeo, haloMat);
      halo.position.set(x, y + 0.05, z + 0.14);
      halo.scale.set(1.05, 1.05, 1);
      this.scene.add(halo);
      this.torchHaloMeshes.push(halo);

      this.torchAnchors.push({ x, y: y + 0.08, z, phase, flameMesh: flame });
    };

    const registerCutawayMat = (
      shopIndex: number,
      baseMat: THREE.MeshStandardMaterial,
      baseOpacity = 1
    ): THREE.MeshStandardMaterial => {
      const cloned = baseMat.clone();
      cloned.opacity = baseOpacity;
      cloned.transparent = baseOpacity < 0.99;
      cloned.depthWrite = baseOpacity > 0.55;
      this.disposableMats.push(cloned);
      this.campBuildingCutaways[shopIndex].mats.push({ mat: cloned, baseOpacity });
      return cloned;
    };

    const buildPitchedRoof = (
      parent: THREE.Group,
      shopIndex: number,
      width: number,
      heightBase: number,
      depth: number,
      roofMat: THREE.MeshStandardMaterial,
      frontRoofMat: THREE.MeshStandardMaterial,
      frontTimberMat: THREE.MeshStandardMaterial
    ) => {
      const slopeLen = depth * 0.56;
      const slopeGeo = new THREE.BoxGeometry(width + 0.45, 0.16, slopeLen);
      const snowSlopeGeo = new THREE.BoxGeometry(width + 0.42, 0.1, slopeLen * 0.96);
      const gableBeamGeo = new THREE.BoxGeometry(0.18, 0.92, 0.18);
      this.disposableGeos.push(slopeGeo, snowSlopeGeo, gableBeamGeo);

      for (const side of [-1, 1]) {
        const slope = new THREE.Mesh(slopeGeo, side === 1 ? frontRoofMat : roofMat);
        slope.position.set(0, heightBase + 0.48, side * (depth * 0.25));
        slope.rotation.x = side * 0.52;
        slope.castShadow = this.shadowsEnabled();
        slope.receiveShadow = this.shadowsEnabled();
        parent.add(slope);

        const snowSlope = new THREE.Mesh(snowSlopeGeo, snowCapMat);
        snowSlope.position.set(0, heightBase + 0.58, side * (depth * 0.25));
        snowSlope.rotation.x = side * 0.52;
        snowSlope.visible = this.weather === 'snow';
        parent.add(snowSlope);
        this.snowCapMeshes.push(snowSlope);
        if (side === 1) {
          this.campBuildingCutaways[shopIndex].snowMeshes.push(snowSlope);
        }
      }

      const ridgeGeo = new THREE.BoxGeometry(width + 0.5, 0.2, 0.24);
      this.disposableGeos.push(ridgeGeo);
      const ridge = new THREE.Mesh(ridgeGeo, frontTimberMat);
      ridge.position.set(0, heightBase + 0.92, 0);
      parent.add(ridge);
    };

    // Spacious Walk-In Diorama Building: open doorway in center, real 4-segment hollow window cutouts
    // with 3D frames/sills/mullions & see-through glass panes, flush timber floor, and cutaway front facade.
    const buildOpenShopShell = (
      g: THREE.Group,
      shopIndex: number,
      worldCenterX: number,
      width: number,
      height: number,
      depth: number,
      extWallMat: THREE.MeshStandardMaterial,
      roofMat: THREE.MeshStandardMaterial,
      interiorGlowMat: THREE.Material
    ) => {
      const frontWallMat = registerCutawayMat(shopIndex, extWallMat, 1);
      const frontTimberMat = registerCutawayMat(shopIndex, darkTimberMat, 1);
      const frontRoofMat = registerCutawayMat(shopIndex, roofMat, 1);
      const frontGlassMat = registerCutawayMat(shopIndex, windowGlassMat, 0.24);

      const floorGeo = new THREE.BoxGeometry(width - 0.12, 0.08, depth);
      const stepGeo = new THREE.BoxGeometry(2.7, 0.06, 0.55);
      const backOuterGeo = new THREE.BoxGeometry(width, height, 0.18);
      const backInnerGeo = new THREE.BoxGeometry(width - 0.28, height - 0.25, 0.12);
      const sideWallGeo = new THREE.BoxGeometry(0.22, height, depth);
      const frontLintelGeo = new THREE.BoxGeometry(width, 0.45, 0.22);
      const shelfGeo = new THREE.BoxGeometry(1.85, 0.1, 0.38);
      const lampGeo = new THREE.SphereGeometry(0.18, 8, 6);

      // True hollow window framing geometry for each cheek wall flanking the center doorway
      const doorHalfW = 1.28;
      const cheekW = width * 0.5 - doorHalfW;
      const winW = 0.86;
      const winH = 0.86;
      const winY = height * 0.53;
      const winBot = winY - winH * 0.5;
      const winTop = winY + winH * 0.5;
      const jambW = Math.max(0.12, (cheekW - winW) * 0.5);

      const winApronGeo = new THREE.BoxGeometry(cheekW, winBot, 0.18);
      const winHeaderGeo = new THREE.BoxGeometry(cheekW, Math.max(0.18, height - winTop), 0.18);
      const winJambGeo = new THREE.BoxGeometry(jambW, winH, 0.18);
      const winFrameTopGeo = new THREE.BoxGeometry(winW + 0.12, 0.07, 0.24);
      const winFrameSideGeo = new THREE.BoxGeometry(0.07, winH, 0.24);
      const winSillGeo = new THREE.BoxGeometry(winW + 0.22, 0.08, 0.32);
      const winMullionVGeo = new THREE.BoxGeometry(0.045, winH - 0.06, 0.06);
      const winMullionHGeo = new THREE.BoxGeometry(winW - 0.06, 0.045, 0.06);
      const winGlassGeo = new THREE.PlaneGeometry(winW - 0.06, winH - 0.06);

      this.disposableGeos.push(
        floorGeo,
        stepGeo,
        backOuterGeo,
        backInnerGeo,
        sideWallGeo,
        frontLintelGeo,
        shelfGeo,
        lampGeo,
        winApronGeo,
        winHeaderGeo,
        winJambGeo,
        winFrameTopGeo,
        winFrameSideGeo,
        winSillGeo,
        winMullionVGeo,
        winMullionHGeo,
        winGlassGeo
      );

      // Walk-in wooden floor flush with courtyard cobblestone (y ~ 0.02)
      const floor = new THREE.Mesh(floorGeo, floorWoodMat);
      floor.position.y = -0.01;
      floor.receiveShadow = this.shadowsEnabled();
      g.add(floor);

      const doorstep = new THREE.Mesh(stepGeo, trimStoneMat);
      doorstep.position.set(0, 0.0, depth * 0.5 + 0.18);
      doorstep.receiveShadow = this.shadowsEnabled();
      g.add(doorstep);

      const backOuter = new THREE.Mesh(backOuterGeo, extWallMat);
      backOuter.position.set(0, height * 0.5, -depth * 0.48);
      backOuter.castShadow = this.shadowsEnabled();
      backOuter.receiveShadow = this.shadowsEnabled();
      g.add(backOuter);

      const backInner = new THREE.Mesh(backInnerGeo, backWallMat);
      backInner.position.set(0, height * 0.48, -depth * 0.41);
      backInner.receiveShadow = this.shadowsEnabled();
      g.add(backInner);

      const frontZ = depth * 0.47;
      for (const side of [-1, 1]) {
        const sWall = new THREE.Mesh(sideWallGeo, extWallMat);
        sWall.position.set(side * (width * 0.48), height * 0.5, 0);
        sWall.castShadow = this.shadowsEnabled();
        sWall.receiveShadow = this.shadowsEnabled();
        g.add(sWall);

        // 4 structural front-wall pieces framing an actual open see-through window cutout
        const cheekCX = side * (doorHalfW + cheekW * 0.5);

        const apron = new THREE.Mesh(winApronGeo, frontWallMat);
        apron.position.set(cheekCX, winBot * 0.5, frontZ);
        apron.castShadow = this.shadowsEnabled();
        apron.receiveShadow = this.shadowsEnabled();
        g.add(apron);

        const header = new THREE.Mesh(winHeaderGeo, frontWallMat);
        header.position.set(cheekCX, winTop + (height - winTop) * 0.5, frontZ);
        header.castShadow = this.shadowsEnabled();
        header.receiveShadow = this.shadowsEnabled();
        g.add(header);

        for (const jSide of [-1, 1]) {
          const jamb = new THREE.Mesh(winJambGeo, frontWallMat);
          jamb.position.set(cheekCX + jSide * ((winW + jambW) * 0.5), winY, frontZ);
          jamb.castShadow = this.shadowsEnabled();
          jamb.receiveShadow = this.shadowsEnabled();
          g.add(jamb);

          const fSide = new THREE.Mesh(winFrameSideGeo, frontTimberMat);
          fSide.position.set(cheekCX + jSide * (winW * 0.5 + 0.015), winY, frontZ);
          g.add(fSide);
        }

        const fTop = new THREE.Mesh(winFrameTopGeo, frontTimberMat);
        fTop.position.set(cheekCX, winTop + 0.015, frontZ);
        g.add(fTop);

        const sill = new THREE.Mesh(winSillGeo, frontTimberMat);
        sill.position.set(cheekCX, winBot - 0.02, frontZ + 0.05);
        g.add(sill);

        // 3D cross mullions (+) inside the window opening
        const mulV = new THREE.Mesh(winMullionVGeo, frontTimberMat);
        mulV.position.set(cheekCX, winY, frontZ);
        g.add(mulV);

        const mulH = new THREE.Mesh(winMullionHGeo, frontTimberMat);
        mulH.position.set(cheekCX, winY, frontZ);
        g.add(mulH);

        // Real see-through window glass pane looking directly into the interior!
        const glass = new THREE.Mesh(winGlassGeo, frontGlassMat);
        glass.position.set(cheekCX, winY, frontZ);
        g.add(glass);

        const post = new THREE.Mesh(beamPostGeo, frontTimberMat);
        post.position.set(side * doorHalfW, height * 0.5, frontZ);
        g.add(post);

        const cornerPost = new THREE.Mesh(cornerPostGeo, frontTimberMat);
        cornerPost.position.set(side * (width * 0.49), height * 0.5, frontZ);
        g.add(cornerPost);
      }

      const frontLintel = new THREE.Mesh(frontLintelGeo, frontTimberMat);
      frontLintel.position.set(0, height - 0.2, frontZ);
      frontLintel.castShadow = this.shadowsEnabled();
      g.add(frontLintel);

      // Right-rear wall display shelf behind where the NPC stands
      const shelf = new THREE.Mesh(shelfGeo, counterWoodMat);
      shelf.position.set(1.1, 1.85, -depth * 0.3);
      g.add(shelf);

      // Interior ceiling lamp + registered point-light anchor so the inside glows warmly through windows!
      const lamp = new THREE.Mesh(lampGeo, interiorGlowMat);
      lamp.position.set(0.25, height - 0.45, -0.15);
      g.add(lamp);
      this.torchAnchors.push({
        x: worldCenterX + 0.25,
        y: height - 0.52,
        z: -5.4,
        phase: shopIndex * 1.4,
        flameMesh: lamp,
      });

      buildPitchedRoof(
        g,
        shopIndex,
        width + 0.2,
        height,
        depth + 0.32,
        roofMat,
        frontRoofMat,
        frontTimberMat
      );

      return { frontTimberMat };
    };

    // 1. Bram's Salvage Smithy (x = 340, Brick Forge & Cast-Iron Anvil cleanly INSIDE!)
    {
      const cx = this.to3dX(340);
      const g = new THREE.Group();
      buildOpenShopShell(g, 0, cx, 5.4, 2.85, 3.2, smithyStoneMat, roofSlateMat, emberGlowMat);
      const frontAwningMat = registerCutawayMat(0, warmTimberMat, 1);

      const chimGeo = new THREE.BoxGeometry(0.95, 4.4, 0.95);
      const hearthGeo = new THREE.BoxGeometry(1.35, 0.95, 0.72);
      const fireCoreGeo = new THREE.BoxGeometry(0.8, 0.42, 0.22);
      const stumpGeo = new THREE.CylinderGeometry(0.28, 0.34, 0.42, 7);
      const anvilGeo = new THREE.BoxGeometry(0.75, 0.36, 0.34);
      const hornGeo = new THREE.ConeGeometry(0.14, 0.44, 6);
      const awningGeo = new THREE.BoxGeometry(3.1, 0.14, 0.95);
      this.disposableGeos.push(
        chimGeo,
        hearthGeo,
        fireCoreGeo,
        stumpGeo,
        anvilGeo,
        hornGeo,
        awningGeo
      );

      const chimney = new THREE.Mesh(chimGeo, masonryMat);
      chimney.position.set(-1.75, 2.2, -1.05);
      chimney.castShadow = this.shadowsEnabled();
      g.add(chimney);

      const innerHearth = new THREE.Mesh(hearthGeo, masonryMat);
      innerHearth.position.set(-1.55, 0.48, -0.82);
      g.add(innerHearth);

      const fireCore = new THREE.Mesh(fireCoreGeo, emberGlowMat);
      fireCore.position.set(-1.55, 0.62, -0.44);
      g.add(fireCore);

      const anvilStump = new THREE.Mesh(stumpGeo, darkTimberMat);
      anvilStump.position.set(-1.15, 0.21, 0.12);
      g.add(anvilStump);

      const anvil = new THREE.Mesh(anvilGeo, ironAnvilMat);
      anvil.position.set(-1.15, 0.56, 0.12);
      anvil.castShadow = this.shadowsEnabled();
      g.add(anvil);

      const horn = new THREE.Mesh(hornGeo, ironAnvilMat);
      horn.rotation.z = -Math.PI / 2;
      horn.position.set(-0.62, 0.62, 0.12);
      g.add(horn);

      const awning = new THREE.Mesh(awningGeo, frontAwningMat);
      awning.position.set(0, 2.65, 1.82);
      awning.rotation.x = 0.24;
      g.add(awning);

      g.position.set(cx, 0, -5.25);
      this.scene.add(g);
      registerLantern(cx - 1.48, 2.32, -3.55, 0.4);
    }

    // 2. Tala's Brasswright Foundry (x = 800, Brick Bell-Casting Kiln & Shelf Chimes cleanly INSIDE!)
    {
      const cx = this.to3dX(800);
      const g = new THREE.Group();
      buildOpenShopShell(g, 1, cx, 5.4, 2.85, 3.2, brickMat, roofSlateMat, crucibleGlowMat);

      const domeGeo = new THREE.CylinderGeometry(0.62, 0.86, 0.72, 8);
      const finialGeo = new THREE.ConeGeometry(0.24, 0.46, 8);
      const kilnBaseGeo = new THREE.CylinderGeometry(0.62, 0.74, 0.85, 8);
      const kilnTopGeo = new THREE.SphereGeometry(0.62, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55);
      const chimeGeo = new THREE.ConeGeometry(0.18, 0.34, 8);
      this.disposableGeos.push(domeGeo, finialGeo, kilnBaseGeo, kilnTopGeo, chimeGeo);

      const cupola = new THREE.Mesh(domeGeo, brassAccentMat);
      cupola.position.set(0, 3.92, 0);
      g.add(cupola);
      const cupolaCap = new THREE.Mesh(finialGeo, snowCapMat);
      cupolaCap.position.set(0, 4.3, 0);
      cupolaCap.visible = this.weather === 'snow';
      g.add(cupolaCap);
      this.snowCapMeshes.push(cupolaCap);

      const kilnBase = new THREE.Mesh(kilnBaseGeo, brickMat);
      kilnBase.position.set(-1.45, 0.42, -0.52);
      kilnBase.castShadow = this.shadowsEnabled();
      g.add(kilnBase);

      const kilnTop = new THREE.Mesh(kilnTopGeo, brickMat);
      kilnTop.position.set(-1.45, 0.84, -0.52);
      g.add(kilnTop);

      const mouthGlow = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.32, 0.14),
        emberGlowMat
      );
      this.disposableGeos.push(mouthGlow.geometry);
      mouthGlow.position.set(-1.45, 0.42, 0.12);
      g.add(mouthGlow);

      for (const sx of [0.45, 1.05, 1.65]) {
        const shelfBell = new THREE.Mesh(chimeGeo, brassAccentMat);
        shelfBell.position.set(sx, 2.08, -0.96);
        g.add(shelfBell);
      }

      const bellSign = new THREE.Mesh(chimeGeo, brassAccentMat);
      bellSign.position.set(1.55, 2.48, 1.8);
      g.add(bellSign);

      g.position.set(cx, 0, -5.25);
      this.scene.add(g);
      registerLantern(cx + 1.48, 2.32, -3.55, 1.7);
    }

    // 3. Mara's Hearth-Kettle Lodge (x = 1260, Copper Cauldron & Cooking Fire cleanly INSIDE!)
    {
      const cx = this.to3dX(1260);
      const g = new THREE.Group();
      buildOpenShopShell(g, 2, cx, 5.6, 2.95, 3.25, plasterMat, roofShingleMat, warmGlowMat);

      const chimGeo = new THREE.BoxGeometry(0.9, 4.5, 0.9);
      const stoneRingGeo = new THREE.TorusGeometry(0.52, 0.12, 6, 10);
      const potGeo = new THREE.SphereGeometry(0.36, 8, 7);
      const potMat = new THREE.MeshStandardMaterial({
        color: 0xb45309,
        roughness: 0.48,
        metalness: 0.55,
      });
      const legGeo = new THREE.CylinderGeometry(0.035, 0.045, 1.32, 5);
      const kettleSignGeo = new THREE.SphereGeometry(0.22, 8, 6);
      this.disposableGeos.push(chimGeo, stoneRingGeo, potGeo, legGeo, kettleSignGeo);
      this.disposableMats.push(potMat);

      const hearthChim = new THREE.Mesh(chimGeo, masonryMat);
      hearthChim.position.set(-1.95, 2.25, -0.95);
      g.add(hearthChim);

      const ring = new THREE.Mesh(stoneRingGeo, masonryMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(-1.35, 0.1, -0.42);
      g.add(ring);

      for (let i = 0; i < 3; i++) {
        const ang = (i * Math.PI * 2) / 3;
        const leg = new THREE.Mesh(legGeo, darkTimberMat);
        leg.position.set(-1.35 + Math.cos(ang) * 0.38, 0.62, -0.42 + Math.sin(ang) * 0.38);
        leg.rotation.set(Math.sin(ang) * 0.32, 0, -Math.cos(ang) * 0.32);
        g.add(leg);
      }

      const cauldron = new THREE.Mesh(potGeo, potMat);
      cauldron.position.set(-1.35, 0.72, -0.42);
      cauldron.scale.set(1.0, 0.85, 1.0);
      g.add(cauldron);

      const fireCore = new THREE.Mesh(
        new THREE.ConeGeometry(0.24, 0.55, 6),
        emberGlowMat
      );
      this.disposableGeos.push(fireCore.geometry);
      fireCore.position.set(-1.35, 0.28, -0.42);
      g.add(fireCore);

      const kettleSign = new THREE.Mesh(kettleSignGeo, brickMat);
      kettleSign.position.set(0, 2.58, 1.82);
      g.add(kettleSign);

      g.position.set(cx, 0, -5.25);
      this.scene.add(g);
      registerLantern(cx - 1.55, 2.35, -3.55, 2.9);
      registerLantern(cx + 1.55, 2.35, -3.55, 3.6);
    }

    // 4. Old Fenn's Outpost Charter Hall (x = 1720, Charter Board, Desk & Barrels cleanly INSIDE!)
    {
      const cx = this.to3dX(1720);
      const g = new THREE.Group();
      buildOpenShopShell(g, 3, cx, 5.4, 2.85, 3.2, plasterMat, roofShingleMat, warmGlowMat);
      const frontCrimsonMat = registerCutawayMat(3, crimsonAwningMat, 1);

      const awningGeo = new THREE.BoxGeometry(3.2, 0.14, 0.95);
      const boardGeo = new THREE.BoxGeometry(1.45, 1.05, 0.1);
      const noteGeo = new THREE.PlaneGeometry(0.36, 0.46);
      const deskGeo = new THREE.BoxGeometry(1.5, 0.72, 0.55);
      const barrelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.6, 8);
      this.disposableGeos.push(awningGeo, boardGeo, noteGeo, deskGeo, barrelGeo);

      const awning = new THREE.Mesh(awningGeo, frontCrimsonMat);
      awning.position.set(0, 2.62, 1.82);
      awning.rotation.x = 0.26;
      g.add(awning);

      // Indoor Charter Board on the left back wall (soft matte parchment, zero glare!)
      const charterBoard = new THREE.Mesh(boardGeo, warmTimberMat);
      charterBoard.position.set(-1.35, 1.48, -1.24);
      g.add(charterBoard);

      for (const nx of [-1.75, -1.35, -0.95]) {
        const note = new THREE.Mesh(noteGeo, parchmentMat);
        note.position.set(nx, 1.52 + (nx === -1.35 ? 0.06 : -0.04), -1.18);
        note.rotation.z = (nx + 1.35) * 0.16;
        g.add(note);
      }

      const ledgerDesk = new THREE.Mesh(deskGeo, counterWoodMat);
      ledgerDesk.position.set(-1.25, 0.36, -0.35);
      g.add(ledgerDesk);

      const guildBanner = new THREE.Mesh(
        new THREE.BoxGeometry(0.6, 1.18, 0.08),
        bannerMat
      );
      this.disposableGeos.push(guildBanner.geometry);
      guildBanner.position.set(-2.2, 2.2, 1.66);
      g.add(guildBanner);
      this.bannerMeshes.push(guildBanner);

      for (const bx of [2.1, 2.52]) {
        const barrel = new THREE.Mesh(barrelGeo, warmTimberMat);
        barrel.position.set(bx, 0.3, 1.45);
        g.add(barrel);
      }

      g.position.set(cx, 0, -5.25);
      this.scene.add(g);
      registerLantern(cx - 1.5, 2.32, -3.55, 4.4);
    }

    // 5. Timber Training Fence (x = 2080) & Ruin Trail Gate Lanterns (x = 2380)
    const fencePostGeo = new THREE.BoxGeometry(0.16, 1.1, 0.16);
    const fenceRailGeo = new THREE.BoxGeometry(2.2, 0.1, 0.1);
    this.disposableGeos.push(fencePostGeo, fenceRailGeo);
    const trainX = this.to3dX(2080);
    for (const dx of [-2.2, 0, 2.2]) {
      const fp = new THREE.Mesh(fencePostGeo, warmTimberMat);
      fp.position.set(trainX + dx, 0.55, -3.85);
      this.scene.add(fp);
    }
    for (const dy of [0.42, 0.84]) {
      const rail = new THREE.Mesh(fenceRailGeo, warmTimberMat);
      rail.position.set(trainX - 1.1, dy, -3.85);
      this.scene.add(rail);
      const rail2 = new THREE.Mesh(fenceRailGeo, warmTimberMat);
      rail2.position.set(trainX + 1.1, dy, -3.85);
      this.scene.add(rail2);
    }
    registerLantern(this.to3dX(2305), 2.25, -3.45, 5.2);
    registerLantern(this.to3dX(2455), 2.25, -3.45, 6.0);
  }

  private buildAlpineMountains(
    len: number,
    pad: number,
    cliffColor: number,
    foliagePalette: number[],
    theme: StageTheme
  ) {
    const totalSpan = len + pad * 2 + 44;
    const centerX = len * 0.5;
    // Volume IV-B (P2): Smooth layered landscape silhouettes with atmospheric depth separation
    // instead of spiky angular flat-shaded polygons.
    const mountainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.96,
      metalness: 0.02,
      flatShading: false,
    });
    this.disposableMats.push(mountainMat);

    const rockBase = new THREE.Color(cliffColor);
    const fogTint = new THREE.Color(this.atm.fogColor);
    const valleyColor = new THREE.Color(foliagePalette[0]).lerp(rockBase, 0.58);
    const ridgeHighlight = rockBase.clone().offsetHSL(0, -0.04, 0.12);
    const snowColor = new THREE.Color(theme === 'kiln' ? 0x6b2718 : 0xdbe6f4);

    const layers = [
      { zCenter: -24.0, depth: 17, segX: 112, segZ: 14, maxH: 7.4, baseY: -1.8, snowMin: 0.78, haze: 0.14, seed: 1.7 },
      { zCenter: -41.0, depth: 26, segX: 144, segZ: 18, maxH: 16.5, baseY: -2.4, snowMin: 0.62, haze: 0.36, seed: 4.3 },
      { zCenter: -60.0, depth: 32, segX: 144, segZ: 16, maxH: 24.5, baseY: -3.4, snowMin: 0.52, haze: 0.58, seed: 8.1 },
    ];

    const colTmp = new THREE.Color();

    for (const layer of layers) {
      const geo = new THREE.PlaneGeometry(totalSpan, layer.depth, layer.segX, layer.segZ);
      geo.rotateX(-Math.PI / 2);

      const pos = geo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vz = pos.getZ(i);
        const wx = vx + centerX;
        const uZ = Math.max(0, Math.min(1, (vz + layer.depth * 0.5) / layer.depth));
        const envelope = Math.pow(Math.sin(uZ * Math.PI), 0.85);

        // Smooth rolling alpine massif silhouette (reduces angular sawtooth spikes!)
        const wave1 = Math.sin(wx * 0.068 + layer.seed + Math.cos(vz * 0.12) * 0.55) * 0.5 + 0.5;
        const wave2 = Math.sin(wx * 0.155 + vz * 0.14 + layer.seed * 2.1) * 0.5 + 0.5;
        const softCrest = 1 - Math.abs(Math.sin(wx * 0.088 + layer.seed * 0.8)) * 0.65;
        const mass = 0.66 + 0.34 * Math.sin(wx * 0.036 + layer.seed * 1.4);

        const rawH = (wave1 * 0.54 + softCrest * 0.28 + wave2 * 0.18) * mass * envelope;
        pos.setY(i, layer.baseY + rawH * layer.maxH);
      }

      geo.computeVertexNormals();
      const norm = geo.attributes.normal as THREE.BufferAttribute;
      const colors = new Float32Array(pos.count * 3);

      for (let i = 0; i < pos.count; i++) {
        const vy = pos.getY(i) - layer.baseY;
        const ny = norm.getY(i);
        const hNorm = Math.max(0, Math.min(1, vy / (layer.maxH * 0.78)));

        if (hNorm > layer.snowMin && ny > 0.5) {
          const snowMix = Math.min(1, ((hNorm - layer.snowMin) / 0.2) * ((ny - 0.46) / 0.28));
          colTmp.copy(ridgeHighlight).lerp(snowColor, snowMix);
        } else if (ny < 0.72) {
          colTmp.copy(rockBase).lerp(ridgeHighlight, hNorm * 0.42);
        } else {
          colTmp.copy(valleyColor).lerp(rockBase, Math.min(1, hNorm * 1.15));
        }
        // Progressive atmospheric aerial perspective per depth layer
        colTmp.lerp(fogTint, layer.haze);
        colors[i * 3] = colTmp.r;
        colors[i * 3 + 1] = colTmp.g;
        colors[i * 3 + 2] = colTmp.b;
      }

      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      if (!this.stagePath.isStraight) {
        const mp = new THREE.Vector3();
        for (let i = 0; i < pos.count; i++) {
          const sCoord = pos.getX(i) + centerX;
          const yCoord = pos.getY(i);
          const latCoord = pos.getZ(i) + layer.zCenter;
          this.stagePath.mapPoint(sCoord, yCoord, latCoord, mp);
          pos.setXYZ(i, mp.x, mp.y, mp.z);
        }
        geo.computeVertexNormals();
        geo.computeBoundingSphere();
      }
      this.disposableGeos.push(geo);

      const mtnMesh = new THREE.Mesh(geo, mountainMat);
      if (this.stagePath.isStraight) {
        mtnMesh.position.set(centerX, 0, layer.zCenter);
      }
      this.scene.add(mtnMesh);
    }
  }

  private perturbGeoWatertight(
    geo: THREE.BufferGeometry,
    ampX: number,
    ampY: number,
    ampZ: number,
    seed: number
  ) {
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const n1 = Math.sin(vx * 5.7 + vy * 7.3 + vz * 4.9 + seed);
      const n2 = Math.cos(vx * 9.1 - vy * 6.2 + vz * 8.4 + seed * 1.7);
      pos.setXYZ(
        i,
        vx + n1 * ampX,
        vy + (n1 * 0.5 + n2 * 0.5) * ampY,
        vz + n2 * ampZ
      );
    }
    geo.computeVertexNormals();
  }

  private createGrassClumpGeometry(): THREE.BufferGeometry {
    // Volume IV-B (P2): Finer, delicate 7-blade meadow tufts (~42% shorter & slimmer than oversized blades)
    const blades = [
      { ox: 0.0, oz: 0.0, yaw: 0.25, lean: 0.11, h: 0.36, w: 0.032 },
      { ox: -0.055, oz: 0.04, yaw: 1.95, lean: 0.19, h: 0.31, w: 0.028 },
      { ox: 0.06, oz: 0.03, yaw: -1.05, lean: 0.18, h: 0.33, w: 0.028 },
      { ox: -0.04, oz: -0.05, yaw: 3.25, lean: 0.22, h: 0.26, w: 0.026 },
      { ox: 0.05, oz: -0.045, yaw: 4.85, lean: 0.21, h: 0.28, w: 0.026 },
      { ox: -0.09, oz: -0.01, yaw: 2.6, lean: 0.24, h: 0.23, w: 0.024 },
      { ox: 0.085, oz: 0.015, yaw: -0.45, lean: 0.23, h: 0.25, w: 0.024 },
    ];
    const verts: number[] = [];
    const cols: number[] = [];

    const pushV = (x: number, y: number, z: number, shade: number) => {
      verts.push(x, y, z);
      cols.push(shade, shade, shade);
    };

    for (const b of blades) {
      const cosY = Math.cos(b.yaw);
      const sinY = Math.sin(b.yaw);
      const tx = (lx: number, lz: number) => b.ox + lx * cosY - lz * sinY;
      const tz = (lx: number, lz: number) => b.oz + lx * sinY + lz * cosY;

      const y0 = 0;
      const y1 = b.h * 0.52;
      const y2 = b.h;
      const off1 = b.lean * 0.22;
      const off2 = b.lean * 0.62;
      const w0 = b.w;
      const w1 = b.w * 0.58;

      const p0L = [tx(-w0, 0), y0, tz(-w0, 0)];
      const p0R = [tx(w0, 0), y0, tz(w0, 0)];
      const p1L = [tx(-w1, off1), y1, tz(-w1, off1)];
      const p1R = [tx(w1, off1), y1, tz(w1, off1)];
      const tip = [tx(0, off2), y2, tz(0, off2)];

      // Lower quad (2 triangles)
      pushV(p0L[0], p0L[1], p0L[2], 0.45);
      pushV(p0R[0], p0R[1], p0R[2], 0.45);
      pushV(p1R[0], p1R[1], p1R[2], 0.84);

      pushV(p0L[0], p0L[1], p0L[2], 0.45);
      pushV(p1R[0], p1R[1], p1R[2], 0.84);
      pushV(p1L[0], p1L[1], p1L[2], 0.84);

      // Upper tapered blade tip
      pushV(p1L[0], p1L[1], p1L[2], 0.84);
      pushV(p1R[0], p1R[1], p1R[2], 0.84);
      pushV(tip[0], tip[1], tip[2], 1.15);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    geo.computeVertexNormals();
    return geo;
  }

  private updateForestSway(t: number, windBoost: number) {
    if (this.forestBatches.length === 0) return;
    const keptTrees = new Set<number>();
    for (const batch of this.forestBatches) {
      for (const i of batch.selected) keptTrees.add(batch.treeIdx[i]);
    }
    const treeMats = new Map<number, THREE.Matrix4>();
    for (const i of keptTrees) {
      const tr = this.forestTrees[i];
      if (!tr) continue;
      this.forestDummy.position.copy(tr.pos);
      this.forestDummy.rotation.set(
        Math.cos(t * 1.05 + tr.phase * 0.7) * tr.amp * 0.5,
        tr.rotY,
        Math.sin(t * 1.45 * windBoost + tr.phase) * tr.amp * windBoost
      );
      this.forestDummy.scale.setScalar(tr.scale);
      this.forestDummy.updateMatrix();
      treeMats.set(i, this.forestDummy.matrix.clone());
    }
    for (const batch of this.forestBatches) {
      batch.mesh.count = batch.selected.length;
      batch.selected.forEach((srcIndex, dstIndex) => {
        const treeMat = treeMats.get(batch.treeIdx[srcIndex]);
        if (!treeMat) return;
        this.forestTmpM.multiplyMatrices(treeMat, batch.base[srcIndex]);
        batch.mesh.setMatrixAt(dstIndex, this.forestTmpM);
      });
      batch.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  private buildNaturalForest(
    len: number,
    foliagePalette: number[],
    snowCapMat: THREE.MeshStandardMaterial,
    theme: StageTheme
  ) {
    // Shared organic perturbed bark & foliage geometries
    const trunkGeo = new THREE.CylinderGeometry(0.09, 0.3, 2.75, 7, 3);
    this.perturbGeoWatertight(trunkGeo, 0.03, 0.04, 0.03, 0.5);

    const coniferTrunkGeo = new THREE.CylinderGeometry(0.05, 0.24, 3.85, 7, 3);
    this.perturbGeoWatertight(coniferTrunkGeo, 0.02, 0.04, 0.02, 1.2);

    const boughGeo = new THREE.CylinderGeometry(0.045, 0.115, 1.65, 6);
    const twigGeo = new THREE.CylinderGeometry(0.024, 0.055, 0.95, 5);

    const oakLeafGeoA = new THREE.DodecahedronGeometry(0.86, 1);
    this.perturbGeoWatertight(oakLeafGeoA, 0.14, 0.11, 0.14, 2.3);
    const oakLeafGeoB = new THREE.DodecahedronGeometry(0.72, 1);
    this.perturbGeoWatertight(oakLeafGeoB, 0.13, 0.09, 0.13, 4.9);

    const pinePadGeo = new THREE.ConeGeometry(0.68, 0.55, 5);
    this.perturbGeoWatertight(pinePadGeo, 0.08, 0.06, 0.08, 3.1);

    const snowPatchGeo = new THREE.SphereGeometry(0.78, 7, 5, 0, Math.PI * 2, 0, Math.PI * 0.48);
    this.perturbGeoWatertight(snowPatchGeo, 0.06, 0.04, 0.06, 5.4);

    const barkMat = new THREE.MeshStandardMaterial({
      color: 0x4b3321,
      roughness: 0.94,
      flatShading: true,
    });

    // Volume IV-C (Section 6): Richer sunlit canopy vs shaded understory foliage contrast for natural tree silhouettes
    const foliageSets = foliagePalette.map((hex) => {
      const base = new THREE.Color(hex);
      const shadow = new THREE.MeshStandardMaterial({
        color: base.clone().offsetHSL(0.018, 0.05, -0.075),
        roughness: 0.9,
        flatShading: true,
      });
      const mid = new THREE.MeshStandardMaterial({
        color: base.clone().offsetHSL(0.004, 0.02, -0.01),
        roughness: 0.85,
        flatShading: true,
      });
      const sun = new THREE.MeshStandardMaterial({
        color: base.clone().offsetHSL(-0.022, 0.08, 0.095),
        roughness: 0.78,
        flatShading: true,
      });
      return { shadow, mid, sun };
    });

    this.disposableGeos.push(
      trunkGeo,
      coniferTrunkGeo,
      boughGeo,
      twigGeo,
      oakLeafGeoA,
      oakLeafGeoB,
      pinePadGeo,
      snowPatchGeo
    );
    this.disposableMats.push(barkMat);
    for (const fs of foliageSets) {
      this.disposableMats.push(fs.shadow, fs.mid, fs.sun);
    }

    const treeSpots: { x: number; yOff: number; z: number; scale: number; isConifer: boolean }[] = [];
    for (let tx = -12; tx < len + 16; tx += 3.6) {
      const jitter = Math.sin(tx * 1.7) * 1.1;
      const z = -7.2 - Math.abs(Math.cos(tx * 0.82)) * 10.6;
      const idx = Math.abs(Math.floor(tx * 3));
      const preferConifer = theme === 'camp' || theme === 'caveApproach' ? idx % 5 !== 0 : idx % 2 === 0;
      treeSpots.push({
        x: tx + jitter,
        yOff: -0.25,
        z,
        scale: 0.84 + (Math.abs(Math.floor(tx * 7)) % 7) * 0.08,
        isConifer: preferConifer,
      });
    }
    // Lower foreground hillside oaks/pines far below retaining wall
    for (let tx = -4; tx < len + 10; tx += 10.5) {
      treeSpots.push({
        x: tx + Math.sin(tx * 2.1) * 1.5,
        yOff: -2.65,
        z: 6.2 + (Math.abs(Math.floor(tx)) % 3) * 0.7,
        scale: 0.56 + (Math.abs(Math.floor(tx * 5)) % 4) * 0.06,
        isConifer: Math.floor(tx) % 2 === 0,
      });
    }

    const oakLimbs = [
      { ang: 0.25, tilt: 0.74, y: 1.78, sc: 1.0 },
      { ang: 1.85, tilt: 0.68, y: 1.98, sc: 0.94 },
      { ang: 3.45, tilt: 0.78, y: 1.68, sc: 0.9 },
      { ang: 5.05, tilt: 0.62, y: 2.14, sc: 0.86 },
    ];

    // Collect every tree part into instanced buckets keyed by
    // geometry + material + shadow flags + snow visibility. Transforms are
    // tree-local; updateForestSway applies the per-tree transform per frame.
    type ForestBucket = {
      geo: THREE.BufferGeometry;
      mat: THREE.Material;
      cast: boolean;
      receive: boolean;
      snow: boolean;
      base: THREE.Matrix4[];
      treeIdx: number[];
    };
    const buckets = new Map<string, ForestBucket>();
    const partDummy = new THREE.Object3D();
    const addPart = (
      treeIdx: number,
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      px: number, py: number, pz: number,
      rx: number, ry: number, rz: number,
      sx: number, sy: number, sz: number,
      cast: boolean, receive: boolean,
      snow = false,
      parent?: THREE.Matrix4
    ) => {
      partDummy.position.set(px, py, pz);
      partDummy.rotation.set(rx, ry, rz);
      partDummy.scale.set(sx, sy, sz);
      partDummy.updateMatrix();
      const local = parent
        ? new THREE.Matrix4().multiplyMatrices(parent, partDummy.matrix)
        : partDummy.matrix.clone();
      const key = `${geo.uuid}|${mat.uuid}|${cast ? 1 : 0}${receive ? 1 : 0}${snow ? 1 : 0}`;
      let bucket = buckets.get(key);
      if (!bucket) {
        bucket = { geo, mat, cast, receive, snow, base: [], treeIdx: [] };
        buckets.set(key, bucket);
      }
      bucket.base.push(local);
      bucket.treeIdx.push(treeIdx);
    };
    const shadow = this.shadowsEnabled();

    for (let i = 0; i < treeSpots.length; i++) {
      const s = treeSpots[i];
      const fSet = foliageSets[i % foliageSets.length];
      const tp = this.pathPos(s.x, s.yOff, s.z);
      this.forestTrees.push({
        pos: new THREE.Vector3(tp.x, tp.y, tp.z),
        rotY: (i * 1.61) % (Math.PI * 2),
        scale: s.scale,
        phase: s.x * 0.42 + i * 0.71,
        amp: 0.028 + (i % 4) * 0.009,
      });

      if (s.isConifer) {
        addPart(i, coniferTrunkGeo, barkMat, 0, 1.92, 0, 0, 0, Math.sin(i * 1.9) * 0.035, 1, 1, 1, shadow, false);

        // 5 irregular drooping bough tiers tapering into a natural pine crown
        const tierCount = 5;
        for (let tIdx = 0; tIdx < tierCount; tIdx++) {
          const frac = tIdx / (tierCount - 1);
          const tierY = 1.35 + frac * 2.55;
          const tierRad = (1 - frac * 0.68) * 1.05;
          const frondCount = 5 - Math.floor(frac * 2);
          const boughMat = tIdx === 0 ? fSet.shadow : tIdx >= 3 ? fSet.sun : fSet.mid;

          for (let f = 0; f < frondCount; f++) {
            const ang = (f * Math.PI * 2) / frondCount + tIdx * 0.7;
            addPart(
              i, pinePadGeo, boughMat,
              Math.cos(ang) * tierRad * 0.62, tierY, Math.sin(ang) * tierRad * 0.62,
              Math.sin(ang) * 0.38, -ang, -Math.cos(ang) * 0.38,
              tierRad * 1.15, 0.85, tierRad * 1.15,
              shadow, shadow
            );
          }

          if (tIdx >= 2) {
            addPart(i, snowPatchGeo, snowCapMat, 0, tierY + 0.16, 0, 0, 0, 0,
              tierRad * 0.88, 0.48, tierRad * 0.88, false, false, true);
          }
        }

        addPart(i, pinePadGeo, fSet.sun, 0, 4.18, 0, 0, 0, 0, 0.55, 1.35, 0.55, false, false);
      } else {
        addPart(i, trunkGeo, barkMat, 0, 1.34, 0, 0, 0, Math.sin(i * 2.1) * 0.06, 1, 1, 1, shadow, shadow);

        // Multi-tiered spreading broadleaf canopy
        addPart(i, oakLeafGeoA, fSet.sun, 0, 3.28, 0, 0, 0, 0, 1.24, 0.78, 1.18, shadow, false);
        addPart(i, oakLeafGeoB, fSet.shadow, 0.18, 2.75, 0.12, 0, 0, 0, 1.15, 0.65, 1.12, false, false);
        addPart(i, snowPatchGeo, snowCapMat, 0, 3.52, 0, 0, 0, 0, 1.14, 0.58, 1.1, false, false, true);

        for (let b = 0; b < oakLimbs.length; b++) {
          const bo = oakLimbs[b];
          partDummy.position.set(0, bo.y, 0);
          partDummy.rotation.set(0, bo.ang + (i % 3) * 0.22, 0);
          partDummy.scale.set(1, 1, 1);
          partDummy.updateMatrix();
          const pivot = partDummy.matrix.clone();

          addPart(i, boughGeo, barkMat, 0.55, 0.44, 0, 0, 0, -bo.tilt, 1, 1, 1, shadow, false, false, pivot);
          addPart(i, twigGeo, barkMat, 1.02, 0.94, 0.18, 0.22, 0, -0.45, 1, 1, 1, false, false, false, pivot);
          addPart(i, b % 2 === 0 ? oakLeafGeoA : oakLeafGeoB, fSet.mid,
            1.18, 0.98, 0, 0, 0, 0, 1.02 * bo.sc, 0.68 * bo.sc, 0.96 * bo.sc, shadow, shadow, false, pivot);
          addPart(i, oakLeafGeoB, b % 2 === 0 ? fSet.sun : fSet.mid,
            1.42, 1.24, 0.34, 0, 0, 0, 0.76 * bo.sc, 0.56 * bo.sc, 0.76 * bo.sc, false, false, false, pivot);
          addPart(i, snowPatchGeo, snowCapMat, 1.18, 1.22, 0, 0, 0, 0,
            0.84 * bo.sc, 0.46 * bo.sc, 0.8 * bo.sc, false, false, true, pivot);
        }
      }
    }

    let batchIdx = 0;
    for (const bucket of buckets.values()) {
      const inst = new THREE.InstancedMesh(bucket.geo, bucket.mat, bucket.base.length);
      inst.name = `Forest_batch${batchIdx++}`;
      inst.castShadow = bucket.cast;
      inst.receiveShadow = bucket.receive;
      inst.frustumCulled = false;
      inst.visible = !bucket.snow || this.weather === 'snow';
      inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.scene.add(inst);
      this.forestBatches.push({
        mesh: inst,
        base: bucket.base,
        treeIdx: bucket.treeIdx,
        snow: bucket.snow,
        selected: bucket.base.map((_, i) => i),
      });
    }
    this.updateForestSway(0, 1);

    // Lush 5-Blade Arched Grass Clumps (Foreground Courtyard Verge + Near-Camera Foreground Framing + Rear Curb)
    const grassClumpGeo = this.createGrassClumpGeometry();
    const grassMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.84,
      side: THREE.DoubleSide,
    });
    this.disposableGeos.push(grassClumpGeo);
    this.disposableMats.push(grassMat);

    // 1. Rear stone verge grass — natural organic clusters with open cobble/earth breathing spaces
    const campShopXs = theme === 'camp' ? [340, 800, 1260, 1720].map((v) => this.to3dX(v)) : [];
    for (let gx = -2; gx < len + 2; gx += 0.54) {
      if (campShopXs.some((cx) => Math.abs(gx - cx) < 2.95)) continue;
      const cluster = Math.sin(gx * 0.52) + 0.55 * Math.cos(gx * 1.37);
      if (cluster < -0.18) continue; // Natural non-uniform breaks between grass patches
      this.grassSeeds.push({
        x: gx + Math.sin(gx * 5.1) * 0.19,
        y: 0.0,
        z: -3.96 - Math.abs(Math.sin(gx * 2.3)) * 0.44,
        scale: 0.72 + (Math.abs(Math.floor(gx * 11)) % 5) * 0.1,
        phase: gx * 0.9,
      });
    }
    // 2. Foreground Meadow Edge — organic clusters nestled along the outer stone curb
    for (let gx = -2; gx < len + 2; gx += 0.48) {
      const cluster = Math.cos(gx * 0.48 + 0.9) + 0.5 * Math.sin(gx * 1.29);
      if (cluster < -0.22) continue;
      this.grassSeeds.push({
        x: gx + Math.cos(gx * 4.3) * 0.18,
        y: -0.04,
        z: 4.02 + Math.abs(Math.sin(gx * 3.1)) * 0.52,
        scale: 0.76 + (Math.abs(Math.floor(gx * 7)) % 4) * 0.12,
        phase: gx * 0.85 + 0.7,
      });
    }
    // 3. Soft Lower-Frame Foreground Meadow Tufts (restrained scale so foreground never obscures characters!)
    for (let gx = -3; gx < len + 3; gx += 0.62) {
      const cluster = Math.sin(gx * 0.41 + 2.1) + 0.45 * Math.cos(gx * 1.13);
      if (cluster < -0.25) continue;
      this.grassSeeds.push({
        x: gx + Math.sin(gx * 2.9) * 0.24,
        y: -0.22 - Math.abs(Math.cos(gx * 1.8)) * 0.24,
        z: 4.65 + Math.abs(Math.sin(gx * 1.7)) * 1.35,
        scale: 0.88 + (Math.abs(Math.floor(gx * 5)) % 4) * 0.11,
        phase: gx * 0.9 + 1.8,
      });
    }

    if (this.grassSeeds.length > 0) {
      if (!this.stagePath.isStraight) {
        for (let i = 0; i < this.grassSeeds.length; i++) {
          const gs = this.grassSeeds[i];
          const gp = this.pathPos(gs.x, gs.y, gs.z);
          gs.x = gp.x;
          gs.z = gp.z;
        }
      }
      this.grassInst = new THREE.InstancedMesh(grassClumpGeo, grassMat, this.grassSeeds.length);
      const colTmp = new THREE.Color();
      for (let i = 0; i < this.grassSeeds.length; i++) {
        const gs = this.grassSeeds[i];
        this.grassDummy.position.set(gs.x, gs.y, gs.z);
        this.grassDummy.rotation.set(0, gs.phase, 0);
        this.grassDummy.scale.setScalar(gs.scale);
        this.grassDummy.updateMatrix();
        this.grassInst.setMatrixAt(i, this.grassDummy.matrix);

        colTmp.setHex(foliagePalette[i % foliagePalette.length]);
        colTmp.offsetHSL(((i % 5) - 2) * 0.012, 0.04, ((i % 3) - 1) * 0.04);
        this.grassInst.setColorAt(i, colTmp);
      }
      this.grassInst.instanceMatrix.needsUpdate = true;
      if (this.grassInst.instanceColor) this.grassInst.instanceColor.needsUpdate = true;
      this.scene.add(this.grassInst);
    }
  }

  // ==================== BUILD COMPOSITE 3D PROP MODELS ====================
  private getOrCreatePropVisual(prop: WorldProp): PropVisual {
    const existing = this.propVisuals.get(prop.id);
    if (existing) return existing;

    const group = new THREE.Group();
    const visual: PropVisual = { group, kind: prop.kind };

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c4624, roughness: 0.85 });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd9a441,
      roughness: 0.35,
      metalness: 0.72,
    });
    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0x525b66,
      roughness: 0.88,
      flatShading: true,
    });
    this.disposableMats.push(woodMat, brassMat, stoneMat);

    // Project Volumetric: Ground interactive props on stepped voxel stone plinths + soft contact AO
    if (
      prop.kind === 'chest' ||
      prop.kind === 'relic' ||
      prop.kind === 'bellCache' ||
      prop.kind === 'campfire' ||
      prop.kind === 'loreTablet'
    ) {
      const plinthGeo = new THREE.BoxGeometry(1.36, 0.1, 1.02);
      const lipGeo = new THREE.BoxGeometry(1.48, 0.05, 1.12);
      const pAoGeo = new THREE.CircleGeometry(0.92, 16);
      const pAoMat = new THREE.MeshBasicMaterial({
        color: 0x05070a,
        transparent: true,
        opacity: 0.26,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      this.disposableGeos.push(plinthGeo, lipGeo, pAoGeo);
      this.disposableMats.push(pAoMat);
      const plinth = new THREE.Mesh(plinthGeo, stoneMat);
      plinth.position.y = 0.05;
      plinth.receiveShadow = this.shadowsEnabled();
      const lip = new THREE.Mesh(lipGeo, stoneMat);
      lip.position.y = 0.025;
      lip.receiveShadow = this.shadowsEnabled();
      const pAo = new THREE.Mesh(pAoGeo, pAoMat);
      pAo.rotation.x = -Math.PI / 2;
      pAo.position.y = 0.008;
      group.add(pAo, lip, plinth);
    }

    if (prop.kind === 'chest') {
      const baseGeo = new THREE.BoxGeometry(0.95, 0.46, 0.62);
      const lidGeo = new THREE.BoxGeometry(1.0, 0.24, 0.66);
      const strapGeo = new THREE.BoxGeometry(0.12, 0.48, 0.66);
      this.disposableGeos.push(baseGeo, lidGeo, strapGeo);

      const base = new THREE.Mesh(baseGeo, woodMat);
      base.position.y = 0.23;
      base.castShadow = this.shadowsEnabled();
      group.add(base);

      const lid = new THREE.Mesh(lidGeo, woodMat);
      lid.position.y = 0.56;
      lid.castShadow = this.shadowsEnabled();
      group.add(lid);
      visual.lidMesh = lid;

      for (const sx of [-0.32, 0.32]) {
        const strap = new THREE.Mesh(strapGeo, brassMat);
        strap.position.set(sx, 0.26, 0);
        group.add(strap);
      }
    } else if (prop.kind === 'relic') {
      const pedGeo = new THREE.CylinderGeometry(0.32, 0.42, 0.5, 6);
      const gemGeo = new THREE.OctahedronGeometry(0.34, 0);
      const gemMat = new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: new THREE.Color(0xfbbf24),
        emissiveIntensity: 1.8,
        roughness: 0.2,
        metalness: 0.5,
      });
      this.disposableGeos.push(pedGeo, gemGeo);
      this.disposableMats.push(gemMat);

      const ped = new THREE.Mesh(pedGeo, stoneMat);
      ped.position.y = 0.25;
      group.add(ped);

      const gem = new THREE.Mesh(gemGeo, gemMat);
      gem.position.y = 1.05;
      group.add(gem);
      visual.glowMesh = gem;
    } else if (prop.kind === 'ore') {
      const rockGeo = new THREE.DodecahedronGeometry(0.45, 0);
      const crysGeo = new THREE.ConeGeometry(0.16, 0.58, 5);
      const crysMat = new THREE.MeshStandardMaterial({
        color: 0x5eead4,
        emissive: new THREE.Color(0x14b8a6),
        emissiveIntensity: 1.2,
        roughness: 0.25,
      });
      this.disposableGeos.push(rockGeo, crysGeo);
      this.disposableMats.push(crysMat);

      const rock = new THREE.Mesh(rockGeo, stoneMat);
      rock.position.y = 0.32;
      rock.castShadow = this.shadowsEnabled();
      group.add(rock);

      for (const [cx, cz, rz] of [
        [-0.14, 0.08, 0.28],
        [0.18, -0.06, -0.32],
      ]) {
        const c = new THREE.Mesh(crysGeo, crysMat);
        c.position.set(cx, 0.62, cz);
        c.rotation.z = rz;
        group.add(c);
      }
    } else if (prop.kind === 'crate') {
      // Phase D: Destructible high-density voxel crate (splinters & shatters into bounded oak/iron debris!)
      if (!this.voxelDestruction) {
        this.voxelDestruction = new VoxelDestructionSystem(this.shadowsEnabled());
        this.scene.add(this.voxelDestruction.root);
      }
      const lib = getTollhouseVoxelLibrary();
      const pf = this.stagePath.sample(this.to3dX(prop.x));
      const wp = this.simToWorld(prop.x, prop.y, prop.z ?? -32);
      const dInst = this.voxelDestruction.addDestructible({
        id: `crate_${prop.id}`,
        template: lib.voxelCrate,
        position: [wp.x, wp.y, wp.z],
        rotationY: pf.yaw + ((prop.id * 0.37) % 0.6) - 0.3,
        propId: prop.id,
        castShadow: this.shadowsEnabled(),
        receiveShadow: this.shadowsEnabled(),
        groundY: wp.y,
      });
      this.propLastHp.set(prop.id, prop.hp);
      visual.group = dInst.group;
      this.propVisuals.set(prop.id, visual);
      return visual;
    } else if (prop.kind === 'herb') {
      const bushGeo = new THREE.DodecahedronGeometry(0.36, 0);
      const bushMat = new THREE.MeshStandardMaterial({
        color: 0x22c55e,
        emissive: new THREE.Color(0x15803d),
        emissiveIntensity: 0.65,
        roughness: 0.7,
        flatShading: true,
      });
      this.disposableGeos.push(bushGeo);
      this.disposableMats.push(bushMat);
      const bush = new THREE.Mesh(bushGeo, bushMat);
      bush.position.y = 0.34;
      group.add(bush);
      visual.glowMesh = bush;
    } else if (prop.kind === 'campfire') {
      const logGeo = new THREE.CylinderGeometry(0.08, 0.09, 0.9, 6);
      const fireGeo = new THREE.ConeGeometry(0.32, 0.78, 6);
      const fireMat = new THREE.MeshBasicMaterial({ color: 0xfb923c });
      this.disposableGeos.push(logGeo, fireGeo);
      this.disposableMats.push(fireMat);

      for (const ang of [0.5, -0.5]) {
        const log = new THREE.Mesh(logGeo, woodMat);
        log.rotation.z = Math.PI / 2;
        log.rotation.y = ang;
        log.position.y = 0.12;
        group.add(log);
      }
      const fire = new THREE.Mesh(fireGeo, fireMat);
      fire.position.y = 0.52;
      group.add(fire);
      visual.glowMesh = fire;
    } else if (prop.kind === 'bellCache') {
      // Lead-Lined Smuggler Bell Coffer with Floating Counterfeit Bronze Chime
      const boxGeo = new THREE.BoxGeometry(0.86, 0.52, 0.64);
      const leadMat = new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.52,
        metalness: 0.65,
      });
      const bellConeGeo = new THREE.ConeGeometry(0.26, 0.44, 8);
      const bellGlowMat = new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: new THREE.Color(0x38bdf8),
        emissiveIntensity: 1.4,
        roughness: 0.25,
        metalness: 0.75,
      });
      this.disposableGeos.push(boxGeo, bellConeGeo);
      this.disposableMats.push(leadMat, bellGlowMat);

      const coffer = new THREE.Mesh(boxGeo, leadMat);
      coffer.position.y = 0.26;
      coffer.castShadow = this.shadowsEnabled();
      group.add(coffer);

      const floatingBell = new THREE.Mesh(bellConeGeo, bellGlowMat);
      floatingBell.position.y = 0.96;
      group.add(floatingBell);
      visual.glowMesh = floatingBell;
    } else if (prop.kind === 'forgeStation') {
      // Salvage Forge: Stone Hearth Base, Cast-Iron Anvil, Glowing Ember Bed & Flue Chimney
      const hearthGeo = new THREE.BoxGeometry(1.75, 0.62, 1.18);
      const anvilBodyGeo = new THREE.BoxGeometry(0.92, 0.42, 0.42);
      const anvilHornGeo = new THREE.ConeGeometry(0.18, 0.56, 6);
      const anvilMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.36,
        metalness: 0.85,
      });
      const emberGeo = new THREE.SphereGeometry(0.28, 7, 5);
      const emberMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
      const pipeGeo = new THREE.CylinderGeometry(0.22, 0.28, 1.9, 8);
      this.disposableGeos.push(hearthGeo, anvilBodyGeo, anvilHornGeo, emberGeo, pipeGeo);
      this.disposableMats.push(anvilMat, emberMat);

      const hearth = new THREE.Mesh(hearthGeo, stoneMat);
      hearth.position.set(-0.35, 0.31, -0.15);
      hearth.castShadow = this.shadowsEnabled();
      hearth.receiveShadow = this.shadowsEnabled();
      group.add(hearth);

      const chimney = new THREE.Mesh(pipeGeo, anvilMat);
      chimney.position.set(-0.68, 1.48, -0.35);
      chimney.castShadow = this.shadowsEnabled();
      group.add(chimney);

      const anvilBase = new THREE.Mesh(anvilBodyGeo, anvilMat);
      anvilBase.position.set(0.55, 0.46, 0.14);
      anvilBase.castShadow = this.shadowsEnabled();
      group.add(anvilBase);

      const horn = new THREE.Mesh(anvilHornGeo, anvilMat);
      horn.rotation.z = -Math.PI / 2;
      horn.position.set(1.18, 0.54, 0.14);
      group.add(horn);

      const embers = new THREE.Mesh(emberGeo, emberMat);
      embers.position.set(-0.18, 0.66, 0.06);
      embers.scale.set(1.2, 0.65, 1.0);
      group.add(embers);
      visual.glowMesh = embers;
    } else if (prop.kind === 'bellKiln') {
      // Brasswright Bell-Casting Kiln with Molten Crucible & Floating Prototype Chime
      const baseGeo = new THREE.CylinderGeometry(0.78, 0.92, 1.05, 8);
      const domeGeo = new THREE.SphereGeometry(0.78, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55);
      const kilnMat = new THREE.MeshStandardMaterial({
        color: 0x7c2d12,
        roughness: 0.85,
        flatShading: true,
      });
      const chimeGeo = new THREE.ConeGeometry(0.28, 0.48, 8);
      const chimeMat = new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: new THREE.Color(0x38bdf8),
        emissiveIntensity: 1.35,
        roughness: 0.24,
        metalness: 0.8,
      });
      this.disposableGeos.push(baseGeo, domeGeo, chimeGeo);
      this.disposableMats.push(kilnMat, chimeMat);

      const base = new THREE.Mesh(baseGeo, kilnMat);
      base.position.y = 0.52;
      base.castShadow = this.shadowsEnabled();
      group.add(base);

      const dome = new THREE.Mesh(domeGeo, kilnMat);
      dome.position.y = 1.02;
      group.add(dome);

      const protoBell = new THREE.Mesh(chimeGeo, chimeMat);
      protoBell.position.set(0.85, 1.05, 0.22);
      group.add(protoBell);
      visual.glowMesh = protoBell;
    } else if (prop.kind === 'campHearth') {
      // Warm Riverstone Campfire Ring, Oak Logs & Simmering Copper Cauldron
      const stoneRingGeo = new THREE.TorusGeometry(0.62, 0.14, 6, 10);
      const potGeo = new THREE.SphereGeometry(0.42, 8, 7);
      const potMat = new THREE.MeshStandardMaterial({
        color: 0xb45309,
        roughness: 0.42,
        metalness: 0.72,
      });
      const legGeo = new THREE.CylinderGeometry(0.04, 0.05, 1.55, 5);
      const flameGeo = new THREE.ConeGeometry(0.32, 0.78, 6);
      const flameMat = new THREE.MeshBasicMaterial({ color: 0xfb923c });
      this.disposableGeos.push(stoneRingGeo, potGeo, legGeo, flameGeo);
      this.disposableMats.push(potMat, flameMat);

      const ring = new THREE.Mesh(stoneRingGeo, stoneMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.12;
      group.add(ring);

      for (let i = 0; i < 3; i++) {
        const ang = (i * Math.PI * 2) / 3;
        const leg = new THREE.Mesh(legGeo, woodMat);
        leg.position.set(Math.cos(ang) * 0.46, 0.72, Math.sin(ang) * 0.46);
        leg.rotation.set(Math.sin(ang) * 0.34, 0, -Math.cos(ang) * 0.34);
        group.add(leg);
      }

      const cauldron = new THREE.Mesh(potGeo, potMat);
      cauldron.position.y = 0.86;
      cauldron.scale.set(1.0, 0.85, 1.0);
      cauldron.castShadow = this.shadowsEnabled();
      group.add(cauldron);

      const fire = new THREE.Mesh(flameGeo, flameMat);
      fire.position.y = 0.36;
      group.add(fire);
      visual.glowMesh = fire;
    } else if (prop.kind === 'outpostBoard') {
      // Contract Charter Noticeboard with Timber Roof & Pinned Parchments
      const postGeo = new THREE.BoxGeometry(0.16, 2.05, 0.16);
      const boardGeo = new THREE.BoxGeometry(1.65, 1.15, 0.12);
      const roofGeo = new THREE.BoxGeometry(1.92, 0.14, 0.56);
      const paperGeo = new THREE.PlaneGeometry(0.42, 0.54);
      const paperMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
      const sealGeo = new THREE.OctahedronGeometry(0.18, 0);
      const sealMat = new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: new THREE.Color(0xf59e0b),
        emissiveIntensity: 0.9,
      });
      this.disposableGeos.push(postGeo, boardGeo, roofGeo, paperGeo, sealGeo);
      this.disposableMats.push(paperMat, sealMat);

      for (const sx of [-0.72, 0.72]) {
        const post = new THREE.Mesh(postGeo, woodMat);
        post.position.set(sx, 1.02, 0);
        post.castShadow = this.shadowsEnabled();
        group.add(post);
      }
      const board = new THREE.Mesh(boardGeo, woodMat);
      board.position.y = 1.32;
      board.castShadow = this.shadowsEnabled();
      group.add(board);

      const roof = new THREE.Mesh(roofGeo, stoneMat);
      roof.position.set(0, 2.02, 0.04);
      roof.rotation.x = 0.22;
      group.add(roof);

      for (const px of [-0.42, 0.1, 0.48]) {
        const note = new THREE.Mesh(paperGeo, paperMat);
        note.position.set(px, 1.34 + (px === 0.1 ? 0.08 : -0.05), 0.07);
        note.rotation.z = px * 0.18;
        group.add(note);
      }

      const seal = new THREE.Mesh(sealGeo, sealMat);
      seal.position.set(0, 2.28, 0.08);
      group.add(seal);
      visual.glowMesh = seal;
    } else if (prop.kind === 'trainingDummy') {
      // Interactive Hinged Training Dummy (wobbles on combo hits!)
      const plinthGeo = new THREE.CylinderGeometry(0.46, 0.56, 0.18, 8);
      const pegGeo = new THREE.CylinderGeometry(0.08, 0.1, 1.65, 6);
      const crossGeo = new THREE.BoxGeometry(1.18, 0.12, 0.12);
      const sackGeo = new THREE.CylinderGeometry(0.28, 0.34, 0.88, 7);
      const helmGeo = new THREE.CylinderGeometry(0.22, 0.26, 0.38, 7);
      const sackMat = new THREE.MeshStandardMaterial({
        color: 0xd6b07a,
        roughness: 0.92,
        flatShading: true,
      });
      const ironMat = new THREE.MeshStandardMaterial({
        color: 0x64748b,
        roughness: 0.4,
        metalness: 0.8,
      });
      this.disposableGeos.push(plinthGeo, pegGeo, crossGeo, sackGeo, helmGeo);
      this.disposableMats.push(sackMat, ironMat);

      const base = new THREE.Mesh(plinthGeo, woodMat);
      base.position.y = 0.09;
      base.receiveShadow = this.shadowsEnabled();
      group.add(base);

      const pivot = new THREE.Group();
      pivot.position.y = 0.16;

      const pole = new THREE.Mesh(pegGeo, woodMat);
      pole.position.y = 0.82;
      pole.castShadow = this.shadowsEnabled();
      pivot.add(pole);

      const arms = new THREE.Mesh(crossGeo, woodMat);
      arms.position.y = 1.24;
      pivot.add(arms);

      const sack = new THREE.Mesh(sackGeo, sackMat);
      sack.position.y = 1.12;
      sack.castShadow = this.shadowsEnabled();
      pivot.add(sack);

      const helm = new THREE.Mesh(helmGeo, ironMat);
      helm.position.y = 1.72;
      helm.castShadow = this.shadowsEnabled();
      pivot.add(helm);

      group.add(pivot);
      visual.pivotGroup = pivot;
    } else if (prop.kind === 'trailGate') {
      // Frontier Departure Trail Gate with Twin Timber Pillars & Brass Expedition Chime
      const pillarGeo = new THREE.BoxGeometry(0.38, 2.95, 0.42);
      const lintelGeo = new THREE.BoxGeometry(2.75, 0.36, 0.52);
      const portalGlowGeo = new THREE.PlaneGeometry(1.75, 2.45);
      const portalGlowMat = new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      this.disposableGeos.push(pillarGeo, lintelGeo, portalGlowGeo);
      this.disposableMats.push(portalGlowMat);

      for (const sx of [-1.05, 1.05]) {
        const post = new THREE.Mesh(pillarGeo, woodMat);
        post.position.set(sx, 1.48, -0.2);
        post.castShadow = this.shadowsEnabled();
        group.add(post);
      }
      const topBeam = new THREE.Mesh(lintelGeo, woodMat);
      topBeam.position.set(0, 2.98, -0.2);
      topBeam.castShadow = this.shadowsEnabled();
      group.add(topBeam);

      const trailBell = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.4, 8), brassMat);
      this.disposableGeos.push(trailBell.geometry);
      trailBell.position.set(0, 2.55, 0.08);
      group.add(trailBell);

      const glow = new THREE.Mesh(portalGlowGeo, portalGlowMat);
      glow.position.set(0, 1.42, -0.15);
      group.add(glow);
      visual.glowMesh = glow;
    } else if (prop.kind === 'sideQuestKey') {
      // Glowing Brass Vault Key floating above a carved bronze pedestal
      const pedGeo = new THREE.CylinderGeometry(0.24, 0.32, 0.36, 6);
      const bowGeo = new THREE.TorusGeometry(0.18, 0.055, 6, 12);
      const shaftGeo = new THREE.BoxGeometry(0.42, 0.075, 0.075);
      const toothGeo = new THREE.BoxGeometry(0.08, 0.14, 0.075);
      const keyMat = new THREE.MeshStandardMaterial({
        color: 0xfde047,
        emissive: new THREE.Color(0xd97706),
        emissiveIntensity: 0.72,
        roughness: 0.28,
        metalness: 0.75,
      });
      this.disposableGeos.push(pedGeo, bowGeo, shaftGeo, toothGeo);
      this.disposableMats.push(keyMat);

      const ped = new THREE.Mesh(pedGeo, stoneMat);
      ped.position.y = 0.18;
      group.add(ped);

      const keyGroup = new THREE.Group();
      const bow = new THREE.Mesh(bowGeo, keyMat);
      bow.position.x = -0.22;
      const shaft = new THREE.Mesh(shaftGeo, keyMat);
      shaft.position.x = 0.1;
      const t1 = new THREE.Mesh(toothGeo, keyMat);
      t1.position.set(0.2, -0.09, 0);
      const t2 = new THREE.Mesh(toothGeo, keyMat);
      t2.position.set(0.3, -0.07, 0);
      keyGroup.add(bow, shaft, t1, t2);
      keyGroup.position.y = 0.96;
      keyGroup.rotation.z = 0.35;
      group.add(keyGroup);
      visual.glowMesh = keyGroup as unknown as THREE.Mesh;
    } else if (prop.kind === 'secretDoor') {
      // Diegetic Background-Blended Secret Entrance: recessed mossy masonry postern archway + flush stone slab!
      if (!this.diegeticVoxelMats) this.diegeticVoxelMats = createVoxelBucketMaterials();
      const lib = getTollhouseVoxelLibrary();
      const archBundle = buildVoxelMesh(lib.secretEntrance, true);
      const slabBundle = buildVoxelMesh(lib.secretSlab, true);

      const propWorldY = this.to3dY(prop.y);
      const isGroundSecret = propWorldY < 0.35;
      // Ground-level secret doors recess seamlessly into the rear stone wall line;
      // elevated balcony vaults get a full grounded stone watchtower shaft down to y = 0 so nothing floats!
      const wallOffsetZ = isGroundSecret ? -1.15 : -0.75;

      if (!isGroundSecret) {
        const towerH = propWorldY + 2.85;
        const towerGeo = new THREE.BoxGeometry(3.25, towerH, 1.55);
        const towerMat = new THREE.MeshStandardMaterial({
          map: this.textures.masonryMap,
          bumpMap: this.textures.masonryBump,
          bumpScale: 0.16,
          roughness: 0.88,
          metalness: 0.04,
        });
        this.disposableGeos.push(towerGeo);
        this.disposableMats.push(towerMat);
        const towerShaft = new THREE.Mesh(towerGeo, towerMat);
        towerShaft.position.set(0, towerH * 0.5 - propWorldY, wallOffsetZ - 0.52);
        towerShaft.castShadow = this.shadowsEnabled();
        towerShaft.receiveShadow = this.shadowsEnabled();
        group.add(towerShaft);
      }

      const archHolder = new THREE.Group();
      archHolder.position.set(0, 0, wallOffsetZ);
      for (const [bKey, geo] of Object.entries(archBundle.geometriesByBucket)) {
        if (!geo) continue;
        const m = new THREE.Mesh(geo, this.diegeticVoxelMats[bKey as keyof VoxelBucketMaterials]);
        m.castShadow = this.shadowsEnabled();
        m.receiveShadow = this.shadowsEnabled();
        archHolder.add(m);
      }
      group.add(archHolder);

      // Flush stone-and-iron concealed postern door slab that retracts cleanly downward when opened
      const slabHolder = new THREE.Group();
      slabHolder.position.set(0, 0.08, wallOffsetZ + 0.24);
      for (const [bKey, geo] of Object.entries(slabBundle.geometriesByBucket)) {
        if (!geo) continue;
        const m = new THREE.Mesh(geo, this.diegeticVoxelMats[bKey as keyof VoxelBucketMaterials]);
        m.castShadow = this.shadowsEnabled();
        m.receiveShadow = this.shadowsEnabled();
        slabHolder.add(m);
      }
      group.add(slabHolder);
      visual.lidMesh = slabHolder as unknown as THREE.Mesh;

      // Subtle warm recessed interior draft glint (no loud neon floating crystal!)
      const draftGeo = new THREE.PlaneGeometry(0.95, 1.45);
      const draftMat = new THREE.MeshBasicMaterial({
        map: this.softGlowTex,
        color: prop.requiresKey ? 0xf59e0b : 0xd9a441,
        transparent: true,
        opacity: 0.24,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      this.disposableGeos.push(draftGeo);
      this.disposableMats.push(draftMat);
      const draftGlow = new THREE.Mesh(draftGeo, draftMat);
      draftGlow.position.set(0, 0.96, wallOffsetZ + 0.08);
      group.add(draftGlow);
      visual.glowMesh = draftGlow;
    } else if (prop.kind === 'loreTablet') {
      // Carved Brasswright World-Lore Stele framed inside a Diegetic Lantern-Lit Stone Shrine Niche!
      const baseGeo = new THREE.BoxGeometry(1.35, 0.24, 0.82);
      const slabGeo = new THREE.BoxGeometry(0.86, 1.55, 0.22);
      const trimGeo = new THREE.BoxGeometry(0.94, 0.14, 0.28);
      const glyphGeo = new THREE.OctahedronGeometry(0.18, 0);
      const steleMat = new THREE.MeshStandardMaterial({
        color: 0x262934,
        roughness: 0.72,
        metalness: 0.28,
      });
      const glyphMat = new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: new THREE.Color(0xd9a441),
        emissiveIntensity: 1.05,
        roughness: 0.2,
      });
      const shrineArchGeo = new THREE.BoxGeometry(1.68, 0.26, 0.76);
      const shrinePierGeo = new THREE.BoxGeometry(0.24, 2.35, 0.62);
      this.disposableGeos.push(baseGeo, slabGeo, trimGeo, glyphGeo, shrineArchGeo, shrinePierGeo);
      this.disposableMats.push(steleMat, glyphMat);

      const base = new THREE.Mesh(baseGeo, stoneMat);
      base.position.set(0, 0.12, 0);
      group.add(base);

      for (const sx of [-0.72, 0.72]) {
        const sp = new THREE.Mesh(shrinePierGeo, stoneMat);
        sp.position.set(sx, 1.24, -0.06);
        group.add(sp);
      }
      const sCap = new THREE.Mesh(shrineArchGeo, stoneMat);
      sCap.position.set(0, 2.48, -0.04);
      group.add(sCap);

      const slab = new THREE.Mesh(slabGeo, steleMat);
      slab.position.set(0, 0.98, 0);
      group.add(slab);

      const cap = new THREE.Mesh(trimGeo, brassMat);
      cap.position.set(0, 1.78, 0);
      group.add(cap);

      for (const gy of [0.68, 0.96, 1.24]) {
        const lineBar = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.045, 0.04), brassMat);
        this.disposableGeos.push(lineBar.geometry);
        lineBar.position.set(0, gy, 0.12);
        group.add(lineBar);
      }

      const glyph = new THREE.Mesh(glyphGeo, glyphMat);
      glyph.position.set(0, 2.16, 0.04);
      group.add(glyph);
      visual.glowMesh = glyph;
    } else if (prop.kind === 'reagentPickup') {
      const rColor =
        prop.reagentId === 'heartwood_resin'
          ? 0xd97706
          : prop.reagentId === 'cinder_ash'
            ? 0x94a3b8
            : 0xc27848;
      const pouchGeo = new THREE.OctahedronGeometry(0.28, 0);
      const pouchMat = new THREE.MeshStandardMaterial({
        color: rColor,
        emissive: new THREE.Color(rColor),
        emissiveIntensity: 0.32,
        roughness: 0.42,
        metalness: prop.reagentId === 'copper_filings' ? 0.72 : 0.08,
      });
      this.disposableGeos.push(pouchGeo);
      this.disposableMats.push(pouchMat);
      const mesh = new THREE.Mesh(pouchGeo, pouchMat);
      mesh.position.y = 0.42;
      group.add(mesh);
      visual.glowMesh = mesh;
    } else if (prop.kind === 'resonanceTarget') {
      // Volume V — Phase III: Distinct visual silhouettes for all 6 material classes
      // (4=Timber, 1=Stone, 5=Iron, 6=Bronze, 11=Vegetation, 13=Crystal)
      const isTimber = prop.materialId === 4;
      const isStone = prop.materialId === 1;
      const isBronze = prop.materialId === 6;
      const isVeg = prop.materialId === 11;
      const isCrystal = prop.materialId === 13;
      const baseColor = isTimber
        ? 0x7b5230
        : isStone
          ? 0x6f6c63
          : isBronze
            ? 0xb8863b
            : isVeg
              ? 0x3b7a3d
              : isCrystal
                ? 0x38bdf8
                : 0x434a54;
      const tMat = new THREE.MeshStandardMaterial({
        color: baseColor,
        roughness: isCrystal ? 0.18 : isBronze ? 0.28 : isTimber || isVeg ? 0.86 : isStone ? 0.9 : 0.36,
        metalness: isBronze ? 0.86 : isCrystal ? 0.22 : isTimber || isStone || isVeg ? 0.04 : 0.82,
        emissive: new THREE.Color(isBronze ? 0xf59e0b : isCrystal ? 0x22d3ee : 0x0ea5e9),
        emissiveIntensity: isCrystal ? 0.22 : 0,
      });
      this.disposableMats.push(tMat);

      const coreGeo = isTimber
        ? new THREE.BoxGeometry(1.15, 1.35, 0.42)
        : isStone
          ? new THREE.CylinderGeometry(0.32, 0.46, 1.65, 6)
          : isBronze
            ? new THREE.CylinderGeometry(0.46, 0.5, 0.18, 12)
            : isVeg
              ? new THREE.DodecahedronGeometry(0.55, 0)
              : isCrystal
                ? new THREE.OctahedronGeometry(0.46, 0)
                : new THREE.CylinderGeometry(0.16, 0.24, 1.48, 8);
      this.disposableGeos.push(coreGeo);
      const coreMesh = new THREE.Mesh(coreGeo, tMat);
      coreMesh.position.y = isTimber ? 0.675 : isStone ? 0.825 : isBronze ? 1.05 : isVeg ? 0.55 : isCrystal ? 1.12 : 0.74;
      if (isBronze) coreMesh.rotation.x = Math.PI * 0.5;
      coreMesh.castShadow = this.shadowsEnabled();
      coreMesh.receiveShadow = this.shadowsEnabled();
      group.add(coreMesh);
      visual.glowMesh = coreMesh;

      if (isTimber) {
        const plankGeo = new THREE.BoxGeometry(1.24, 0.16, 0.48);
        this.disposableGeos.push(plankGeo);
        for (const py of [0.38, 0.98]) {
          const plank = new THREE.Mesh(plankGeo, tMat);
          plank.position.y = py;
          plank.rotation.z = py > 0.6 ? -0.14 : 0.12;
          group.add(plank);
        }
      } else if (isStone) {
        const capGeo = new THREE.BoxGeometry(0.76, 0.2, 0.76);
        this.disposableGeos.push(capGeo);
        const cap = new THREE.Mesh(capGeo, tMat);
        cap.position.y = 1.68;
        group.add(cap);
      } else if (isBronze) {
        const standGeo = new THREE.BoxGeometry(0.18, 1.05, 0.24);
        this.disposableGeos.push(standGeo);
        const stand = new THREE.Mesh(standGeo, stoneMat);
        stand.position.y = 0.525;
        group.add(stand);
      } else if (isCrystal) {
        const baseGeo = new THREE.CylinderGeometry(0.28, 0.36, 0.55, 6);
        this.disposableGeos.push(baseGeo);
        const base = new THREE.Mesh(baseGeo, stoneMat);
        base.position.y = 0.275;
        group.add(base);
      } else if (!isVeg) {
        const ringGeo = new THREE.TorusGeometry(0.3, 0.05, 6, 12);
        this.disposableGeos.push(ringGeo);
        const ring = new THREE.Mesh(ringGeo, tMat);
        ring.position.y = 1.46;
        group.add(ring);
      }
    } else if (prop.kind === 'tollBell') {
      // Vertical Slice Environmental Interaction: Hanging Aressian Bronze Toll-Bell in Timber-and-Stone Belfry!
      const plinthGeo = new THREE.BoxGeometry(1.55, 0.24, 0.78);
      const postGeo = new THREE.BoxGeometry(0.18, 2.35, 0.18);
      const beamGeo = new THREE.BoxGeometry(1.65, 0.22, 0.26);
      const roofGeo = new THREE.ConeGeometry(1.22, 0.56, 4);
      roofGeo.rotateY(Math.PI * 0.25);
      const bellBodyGeo = new THREE.CylinderGeometry(0.19, 0.44, 0.68, 12);
      const bellRimGeo = new THREE.TorusGeometry(0.43, 0.055, 8, 16);
      bellRimGeo.rotateX(Math.PI * 0.5);
      const clapperGeo = new THREE.SphereGeometry(0.1, 8, 6);
      const bellMat = new THREE.MeshStandardMaterial({
        color: 0xd4a03c,
        emissive: new THREE.Color(0x7c4d0f),
        emissiveIntensity: 0.22,
        roughness: 0.28,
        metalness: 0.86,
      });
      this.disposableGeos.push(plinthGeo, postGeo, beamGeo, roofGeo, bellBodyGeo, bellRimGeo, clapperGeo);
      this.disposableMats.push(bellMat);

      const plinth = new THREE.Mesh(plinthGeo, stoneMat);
      plinth.position.set(0, 0.12, 0);
      group.add(plinth);
      for (const sx of [-0.62, 0.62]) {
        const post = new THREE.Mesh(postGeo, woodMat);
        post.position.set(sx, 1.32, 0);
        post.castShadow = this.shadowsEnabled();
        group.add(post);
      }
      const beam = new THREE.Mesh(beamGeo, woodMat);
      beam.position.set(0, 2.46, 0);
      group.add(beam);
      const roof = new THREE.Mesh(roofGeo, stoneMat);
      roof.position.set(0, 2.82, 0);
      group.add(roof);

      const bellPivot = new THREE.Group();
      bellPivot.position.set(0, 2.35, 0);
      const bellBody = new THREE.Mesh(bellBodyGeo, bellMat);
      bellBody.position.set(0, -0.52, 0);
      bellBody.castShadow = this.shadowsEnabled();
      const bellRim = new THREE.Mesh(bellRimGeo, bellMat);
      bellRim.position.set(0, -0.84, 0);
      const clapper = new THREE.Mesh(clapperGeo, brassMat);
      clapper.position.set(0, -0.92, 0);
      bellPivot.add(bellBody, bellRim, clapper);
      group.add(bellPivot);
      visual.pivotGroup = bellPivot;
      visual.glowMesh = bellBody;
    } else {
      // Diegetic Road-Straddling Stage Exit Gatehouse (hero walks naturally THROUGH the vaulted gate!)
      if (!this.diegeticVoxelMats) this.diegeticVoxelMats = createVoxelBucketMaterials();
      const lib = getTollhouseVoxelLibrary();
      const gateBundle = buildVoxelMesh(lib.exitGatehouse, true);

      const isEndExit = prop.x > this.worldLength * 0.55;
      const isLeftReturn = prop.x < 320;
      const gateHolder = new THREE.Group();
      gateHolder.position.set(0, 0, isEndExit || isLeftReturn ? 0 : -0.8);
      for (const [bKey, geo] of Object.entries(gateBundle.geometriesByBucket)) {
        if (!geo) continue;
        const m = new THREE.Mesh(geo, this.diegeticVoxelMats[bKey as keyof VoxelBucketMaterials]);
        m.castShadow = this.shadowsEnabled();
        m.receiveShadow = this.shadowsEnabled();
        gateHolder.add(m);
      }
      group.add(gateHolder);

      // Flanking stone buttress wing-walls tying the road-straddling gatehouse seamlessly to both curbs
      if (isEndExit || isLeftReturn) {
        const wingGeo = new THREE.BoxGeometry(2.1, 2.35, 0.92);
        const wingMat = new THREE.MeshStandardMaterial({
          map: this.textures.masonryMap,
          bumpMap: this.textures.masonryBump,
          bumpScale: 0.14,
          roughness: 0.88,
        });
        this.disposableGeos.push(wingGeo);
        this.disposableMats.push(wingMat);
        for (const side of [-1, 1]) {
          const wing = new THREE.Mesh(wingGeo, wingMat);
          wing.position.set(side * 2.65, 1.12, -0.1);
          wing.castShadow = this.shadowsEnabled();
          wing.receiveShadow = this.shadowsEnabled();
          group.add(wing);
        }
      }

      // Soft warm atmospheric passage mist recessed inside the shadowed stone archway
      const portalGlowGeo = new THREE.PlaneGeometry(1.55, 2.15);
      const portalGlowMat = new THREE.MeshBasicMaterial({
        map: this.softGlowTex,
        color: prop.kind === 'caveMouth' ? 0xfbbf24 : 0xe7c888,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      this.disposableGeos.push(portalGlowGeo);
      this.disposableMats.push(portalGlowMat);
      const glow = new THREE.Mesh(portalGlowGeo, portalGlowMat);
      glow.position.set(0, 1.25, isEndExit || isLeftReturn ? 0.08 : -0.72);
      group.add(glow);
      visual.glowMesh = glow;
    }

    const propS = this.to3dX(prop.x);
    const propFrame = this.stagePath.sample(propS);
    const propPos = this.simToWorld(prop.x, prop.y, prop.z ?? -32);
    group.position.set(propPos.x, propPos.y, propPos.z);
    if (prop.kind === 'portal' || prop.kind === 'caveMouth') {
      if (prop.x > this.worldLength * 0.55) {
        // Straddle the road perpendicular to travel so the player walks straight into the gatehouse!
        group.rotation.y = propFrame.yaw - Math.PI * 0.5;
      } else if (prop.x < 320) {
        // Secret room return archway seated cleanly on the left entry wall
        group.rotation.y = propFrame.yaw + Math.PI * 0.5;
      } else {
        group.rotation.y = propFrame.yaw;
      }
    } else {
      group.rotation.y = propFrame.yaw;
    }
    this.scene.add(group);
    this.propVisuals.set(prop.id, visual);
    return visual;
  }

  private resolveHeroFrame(p: PlayerEntity): HeroFrameKey {
    return resolvePlayerFrameKey(p);
  }

  // ==================== PER-FRAME HD-2D RENDER ====================
  public renderFrame(state: Hd2dRenderState) {
    if (this.disposed) return;

    const t = state.worldTime;
    const rawDt =
      this.lastRenderTime > 0 ? Math.min(0.05, Math.max(0.001, t - this.lastRenderTime)) : 0.016;
    this.lastRenderTime = t;
    this.snowField.update(rawDt, this.weather === 'snow');

    // 1. Update Tilted Diorama Camera + Smooth Walk-In House Follow & Combat Zoom-Punch Framing
    const rawBlend = Math.max(0, Math.min(1, state.indoorBlend ?? 0));
    const sb = rawBlend * rawBlend * (3 - 2 * rawBlend);
    this.wildlife.update(
      t,
      (state.indoorShopIndex ?? -1) >= 0 && rawBlend > 0.55,
      this.weather
    );
    const punchRaw = Math.max(0, Math.min(1, state.cameraZoomPunch ?? 0));
    const punch = sb < 0.05 ? punchRaw * (1 - sb * 20) : 0;

    const outdoorCamX = this.to3dX(state.cameraX + CAMERA_VIEW_W * 0.5);
    const indoorCamX = this.to3dX(state.indoorFocusX ?? state.player.x);
    const climbLift = sb < 0.05 ? Math.max(0, (440 - state.player.y) * WORLD_SCALE * 0.62) : 0;
    let camCenterX = outdoorCamX + (indoorCamX - outdoorCamX) * sb;
    let camY = 5.4 + climbLift + (3.35 - 5.4) * sb;
    let camZ = 19.5 + (10.5 - 19.5) * sb;
    let lookY = 1.85 + climbLift * 0.9 + (1.32 - 1.85) * sb;
    let lookZ = -5.15 * sb;

    if (punch > 0.001) {
      const focus3dX = this.to3dX(state.cameraFocusX ?? state.player.x);
      const focus3dZ = this.to3dZ(state.cameraFocusZ ?? state.player.z);
      camCenterX += (focus3dX - camCenterX) * 0.38 * punch;
      camY -= 0.68 * punch;
      camZ -= 3.6 * punch;
      lookY -= 0.16 * punch;
      lookZ += focus3dZ * 0.45 * punch;
    }

    // Volume IV-C (Section 4): Technical Art Character Inspection Camera (F8) w/ adjustable distance & lighting
    const targetInspect = this.inspectCameraMode && sb < 0.05 ? 1 : 0;
    this.inspectCameraBlend += (targetInspect - this.inspectCameraBlend) * Math.min(1, rawDt * 6.5);
    const ib = this.inspectCameraBlend;
    if (ib > 0.002) {
      const heroS = this.to3dX(state.player.x);
      const heroLat = this.to3dZ(state.player.z);
      const heroY = this.to3dY(state.player.y);
      const dNorm = Math.max(0, Math.min(1, (this.inspectDistance - 3.8) / (19.5 - 3.8)));
      const targetCamY = heroY + 1.55 + dNorm * 3.85;
      const targetLookY = heroY + 1.12 + dNorm * 0.73;
      camCenterX += (heroS - camCenterX) * ib;
      camY += (targetCamY - camY) * ib;
      camZ += (this.inspectDistance + heroLat - camZ) * ib;
      lookY += (targetLookY - lookY) * ib;
      lookZ += (heroLat - lookZ) * ib;
    }

    // Neutral Studio Lighting vs Gameplay Lighting toggle (never alters gameplay outside F8!)
    const useNeutralStudio = this.inspectCameraMode && this.inspectLighting === 'neutral';
    this.hemiLight.intensity = useNeutralStudio ? 0.12 : this.baseHemiIntensity;
    this.sunLight.intensity = useNeutralStudio ? 0.25 : this.baseSunIntensity;
    this.rimLight.intensity = useNeutralStudio ? 0.1 : this.baseRimIntensity;
    this.studioHemiLight.intensity = useNeutralStudio ? 0.92 : 0;
    this.studioKeyLight.intensity = useNeutralStudio ? 1.85 : 0;
    this.studioFillLight.intensity = useNeutralStudio ? 0.72 : 0;

    const sx3 = state.shakeX * WORLD_SCALE;
    const sy3 = -state.shakeY * WORLD_SCALE;
    const camFrame = this.stagePath.sample(camCenterX, this.tmpPathSample);
    this.lastCameraS = camCenterX;
    this.lastCameraYaw = camFrame.yaw;

    const camWorldX = camFrame.x + camFrame.rx * camZ + camFrame.tx * sx3;
    const camWorldZ = camFrame.z + camFrame.rz * camZ + camFrame.tz * sx3;
    const lookWorldX = camFrame.x + camFrame.rx * lookZ + camFrame.tx * (sx3 * 0.4);
    const lookWorldZ = camFrame.z + camFrame.rz * lookZ + camFrame.tz * (sx3 * 0.4);

    this.camera.position.set(camWorldX, camY + sy3, camWorldZ);
    this.camera.lookAt(lookWorldX, lookY + sy3 * 0.4, lookWorldZ);
    this.camera.updateMatrixWorld();

    // Keep sky backdrop seamlessly aligned with camera heading around stage bends!
    if (this.skyBackdropGroup && !this.stagePath.isStraight) {
      this.skyBackdropGroup.position.set(camFrame.x, 0, camFrame.z);
      this.skyBackdropGroup.rotation.y = camFrame.yaw;
    }

    if (this.tiltShiftPass) {
      const blurSuppress = Math.min(0.92, 0.58 * sb + 0.88 * ib);
      this.tiltShiftPass.uniforms.uBlurStrength.value =
        (this.isSoftwareGl ? 1.8 : 2.8) * (1 - blurSuppress);
      this.tiltShiftPass.uniforms.uVignette.value = (0.28 + punch * 0.16) * (1 - 0.65 * ib);
    }

    const activeShopIdx = state.indoorShopIndex ?? -1;
    for (let idx = 0; idx < this.campBuildingCutaways.length; idx++) {
      const entry = this.campBuildingCutaways[idx];
      const cut = idx === activeShopIdx ? sb : 0;
      for (const item of entry.mats) {
        const nextOpacity = Math.max(0.04, item.baseOpacity * (1 - cut * 0.94));
        const shouldBeTransparent = item.baseOpacity < 0.99 || cut > 0.02;
        if (item.mat.transparent !== shouldBeTransparent) {
          item.mat.transparent = shouldBeTransparent;
          item.mat.needsUpdate = true;
        }
        item.mat.opacity = nextOpacity;
        item.mat.depthWrite = nextOpacity > 0.55;
      }
      for (const sm of entry.snowMeshes) {
        sm.visible = this.weather === 'snow' && cut < 0.25;
      }
    }

    // Keep DirectionalLight shadow frustum centered around active diorama view (follows bends!)
    this.sunLight.position.set(
      camFrame.x + this.atm.sunDir[0],
      this.atm.sunDir[1],
      camFrame.z + this.atm.sunDir[2]
    );
    this.sunLight.target.position.set(camFrame.x, 0, camFrame.z);
    this.sunLight.target.updateMatrixWorld();

    // 2. Flicker Torches + Soft Halo Billboards & Assign Nearest 4 Torches to Active PointLight Pool
    for (let i = 0; i < this.torchAnchors.length; i++) {
      const a = this.torchAnchors[i];
      const f = 0.85 + Math.sin(t * 11.5 + a.phase) * 0.16 + Math.sin(t * 23 + a.phase * 2) * 0.08;
      a.flameMesh.scale.set(f, f * 1.25, f);
      const halo = this.torchHaloMeshes[i];
      if (halo) {
        const hs = 1.28 + Math.sin(t * 9.5 + a.phase) * 0.18;
        halo.scale.set(hs, hs, 1);
      }
    }

    // Gentle breeze sway on hanging faction archway banners + Custom GLSL Sky, Fluid & Puddle Shaders
    for (let i = 0; i < this.bannerMeshes.length; i++) {
      this.bannerMeshes[i].rotation.x = Math.sin(t * 2.1 + i * 1.3) * 0.06 + 0.03;
    }
    if (this.skyShaderMat) {
      this.skyShaderMat.uniforms.uTime.value = t;
      this.skyShaderMat.uniforms.uCamOffset.value = camCenterX;
    }
    if (this.puddleShaderMat) {
      this.puddleShaderMat.uniforms.uTime.value = t;
    }
    if (this.fluidMesh && this.fluidShaderMat) {
      this.fluidMesh.position.y = -0.22 + Math.sin(t * 1.6) * 0.03;
      this.fluidShaderMat.uniforms.uTime.value = t;
    }

    // Pick closest torch anchors up to the profile's point-light budget.
    const torchBudget = Math.min(this.torchLights.length, this.performanceResolution.config.torchLights);
    let assigned = 0;
    for (let i = 0; i < this.torchAnchors.length && assigned < torchBudget; i++) {
      const a = this.torchAnchors[i];
      if (Math.hypot(a.x - camFrame.x, a.z - camFrame.z) < 18) {
        const pl = this.torchLights[assigned];
        pl.position.set(a.x, a.y, a.z + 0.5);
        pl.intensity = 2.4 + Math.sin(t * 12 + a.phase) * 0.45;
        assigned++;
      }
    }
    for (let j = assigned; j < this.torchLights.length; j++) {
      this.torchLights[j].intensity = 0;
    }

    // Pulse inlaid glowing magical courtyard runes + breathe volumetric god-rays, sky clouds & fireflies
    for (let i = 0; i < this.runeMeshes.length; i++) {
      const r = this.runeMeshes[i];
      r.rotation.z = t * 0.18 * (i % 2 === 0 ? 1 : -1);
    }
    for (let i = 0; i < this.lightShafts.length; i++) {
      const ls = this.lightShafts[i];
      ls.mat.opacity = 0.48 + Math.sin(t * 0.85 + ls.phase) * 0.18;
      ls.mesh.position.x = ls.baseX + Math.sin(t * 0.45 + ls.phase) * 0.28;
    }
    if (this.cloudRibbon) {
      this.cloudRibbon.tex.offset.x = (t * 0.0045 + camCenterX * 0.004) % 1;
    }
    if (this.starPoints) {
      const sm = this.starPoints.material as THREE.PointsMaterial;
      sm.opacity = 0.58 + Math.sin(t * 1.4) * 0.16;
    }
    if (this.fireflyPoints && this.fireflyPositions) {
      const fireflyCount = Math.max(
        1,
        Math.round(this.fireflySeeds.length * this.performanceResolution.config.particleDensity)
      );
      for (let i = 0; i < fireflyCount; i++) {
        const s = this.fireflySeeds[i];
        const idx = i * 3;
        this.fireflyPositions[idx] = s.x + Math.sin(t * s.speed + s.phase) * 0.55;
        this.fireflyPositions[idx + 1] = s.y + Math.sin(t * (s.speed * 1.35) + s.phase * 1.7) * 0.34;
        this.fireflyPositions[idx + 2] = s.z + Math.cos(t * (s.speed * 0.8) + s.phase) * 0.38;
      }
      this.fireflyPoints.geometry.attributes.position.needsUpdate = true;
    }

    // 2b. Animate Wind-Swaying Trees, Meadow Grass & 3-Layer Parallax Drifting Fog
    const windBoost = this.weather === 'rain' ? 1.55 : this.weather === 'snow' ? 1.25 : 1.0;
    const vegetationStride = this.performanceResolution.config.vegetationAnimationStride;
    const updateVegetation = this.performanceFrameCount % vegetationStride === 0;
    if (updateVegetation) this.updateForestSway(t, windBoost);
    if (updateVegetation && this.grassInst && this.grassSeeds.length > 0) {
      if (this.grassSelected.length === 0) this.applyVegetationDensity();
      const heroW = this.simToWorld(state.player.x, state.player.y, state.player.z, this.tmpPathPos2);
      const heroMoveBoost = state.player.action === 'dash' ? 1.0 : state.player.action === 'run' ? 0.65 : 0.2;
      for (let dst = 0; dst < this.grassSelected.length; dst++) {
        const gs = this.grassSeeds[this.grassSelected[dst]];
        const gustWave = Math.sin(t * 2.5 * windBoost + gs.x * 0.52 + gs.phase * 0.35);
        // Art Pass II (Section 9): Disturbed vegetation bends away from hero footsteps & dashes!
        const dxG = gs.x - heroW.x;
        const dzG = gs.z - heroW.z;
        const d2G = dxG * dxG + dzG * dzG;
        let rustleZ = 0;
        let rustleX = 0;
        if (d2G < 3.6 && state.player.grounded) {
          const push = (1 - Math.sqrt(d2G) / 1.9) * (0.55 + heroMoveBoost * 0.55);
          rustleZ = (dxG >= 0 ? -1 : 1) * push;
          rustleX = (dzG >= 0 ? 1 : -1) * push * 0.6;
        }
        this.grassDummy.position.set(gs.x, gs.y, gs.z);
        this.grassDummy.rotation.set(
          Math.cos(t * 1.9 + gs.phase) * 0.09 * windBoost + rustleX,
          gs.phase,
          gustWave * 0.25 * windBoost + rustleZ
        );
        this.grassDummy.scale.setScalar(gs.scale);
        this.grassDummy.updateMatrix();
        this.grassInst.setMatrixAt(dst, this.grassDummy.matrix);
      }
      this.grassInst.count = this.grassSelected.length;
      this.grassInst.instanceMatrix.needsUpdate = true;
    }
    for (let i = 0; i < this.fogRibbons.length; i++) {
      const r = this.fogRibbons[i];
      r.tex.offset.x = (t * r.windSpeed + camCenterX * r.parallax * 0.025) % 1;
    }

    // 3. Animate 3D Floating Snowflakes / Mist / Embers / Breeze + Slanted Rain Streaks & Splash Ripples
    const ambientActive = Math.max(
      1,
      Math.round(this.ambientCount * this.performanceResolution.config.particleDensity)
    );
    for (let i = 0; i < ambientActive; i++) {
      const idx = i * 3;
      const ph = this.ambientPhases[i];
      const spawnNearCam = (yVal: number) => {
        const ds = (Math.random() - 0.5) * 30;
        const dLat = -7 + Math.random() * 12;
        this.ambientPositions[idx] = camFrame.x + camFrame.tx * ds + camFrame.rx * dLat;
        this.ambientPositions[idx + 1] = yVal;
        this.ambientPositions[idx + 2] = camFrame.z + camFrame.tz * ds + camFrame.rz * dLat;
      };
      if (this.weather === 'snow') {
        this.ambientPositions[idx] += Math.sin(t * 1.4 + ph) * 0.016 - 0.012;
        this.ambientPositions[idx + 1] -= 0.036 + (i % 5) * 0.004;
        if (this.ambientPositions[idx + 1] < 0.05) spawnNearCam(8.6 + Math.random() * 1.8);
      } else if (this.weather === 'rain') {
        this.ambientPositions[idx] -= 0.08;
        this.ambientPositions[idx + 1] -= 0.28;
        if (this.ambientPositions[idx + 1] < 0) spawnNearCam(8.5 + Math.random() * 2);
      } else if (this.weather === 'embers') {
        this.ambientPositions[idx] += Math.sin(t * 2.4 + ph) * 0.014;
        this.ambientPositions[idx + 1] += 0.024;
        if (this.ambientPositions[idx + 1] > 8.8) spawnNearCam(0.15);
      } else {
        this.ambientPositions[idx] += Math.sin(t * 0.9 + ph) * 0.011;
        this.ambientPositions[idx + 1] += 0.008;
        if (this.ambientPositions[idx + 1] > 8.5) spawnNearCam(0.2);
      }
      if (
        Math.hypot(this.ambientPositions[idx] - camFrame.x, this.ambientPositions[idx + 2] - camFrame.z) > 22
      ) {
        spawnNearCam(this.ambientPositions[idx + 1]);
      }
    }
    this.ambientPoints.geometry.attributes.position.needsUpdate = true;

    if (this.weather === 'rain') {
      const rainActive = Math.max(
        1,
        Math.round(this.rainDrops.length * this.performanceResolution.config.rainDensity)
      );
      this.rainInst.count = rainActive;
      for (let i = 0; i < rainActive; i++) {
        const d = this.rainDrops[i];
        d.x -= rawDt * 2.5;
        d.y -= d.spd * rawDt;
        if (d.y < 0 || Math.hypot(d.x - camFrame.x, d.z - camFrame.z) > 20) {
          d.y = 8.6 + Math.random() * 2.4;
          const ds = (Math.random() - 0.5) * 30;
          const dLat = -5 + Math.random() * 10;
          d.x = camFrame.x + camFrame.tx * ds + camFrame.rx * dLat;
          d.z = camFrame.z + camFrame.tz * ds + camFrame.rz * dLat;
        }
        this.rainDummy.position.set(d.x, d.y, d.z);
        this.rainDummy.rotation.set(0, camFrame.yaw, -0.18);
        this.rainDummy.updateMatrix();
        this.rainInst.setMatrixAt(i, this.rainDummy.matrix);
      }
      this.rainInst.instanceMatrix.needsUpdate = true;

      const splashActive = Math.max(
        1,
        Math.round(this.rainSplashPool.length * this.performanceResolution.config.rainDensity)
      );
      for (let i = 0; i < this.rainSplashPool.length; i++) {
        const sp = this.rainSplashPool[i];
        sp.mesh.visible = i < splashActive;
        if (!sp.mesh.visible) continue;
        const cycle = (t * 2.2 + sp.phase) % 1;
        const sc = 0.4 + cycle * 2.3;
        sp.mesh.position.set(
          camFrame.x + camFrame.tx * sp.xOffset + camFrame.rx * sp.z,
          0.032,
          camFrame.z + camFrame.tz * sp.xOffset + camFrame.rz * sp.z
        );
        sp.mesh.scale.set(sc, sc, 1);
        sp.mat.opacity = (1 - cycle) * 0.48;
      }
    }

    // 4. Update Hero Crisp 96x88 Sprite Mesh & Articulated Rigs in full 3D Curvilinear Courtyard Coordinates!
    // In Inspection Studio Mode (F8), optional animation preview uses a cloned visual-only copy — NEVER alters gameplay!
    const livePlayer = state.player;
    let p = livePlayer;
    let inspectYawOverride: number | null = null;
    if (this.inspectCameraMode) {
      const combatPreview = !['idle','live','run'].includes(this.inspectPreviewAnim);
      this.inspectPreviewClock += rawDt * (this.slowCombat && combatPreview ? .3 : 1);
      if (this.inspectAutoRotate) {
        this.inspectRotationDeg = ((this.inspectRotationDeg + rawDt * 42 + 180) % 360) - 180;
      }
      inspectYawOverride = (this.inspectRotationDeg * Math.PI) / 180;
      if (this.inspectPreviewAnim !== 'live') {
        const clk = this.inspectPreviewClock;
        const preview: PlayerEntity = { ...livePlayer, grounded: true, vy: 0, vz: 0 };
        if (this.inspectPreviewAnim === 'idle') {
          preview.action = 'idle';
          preview.vx = 0;
          preview.animTime = clk;
          preview.actionTimer = 0;
          preview.actionDuration = 0;
        } else if (this.inspectPreviewAnim === 'run') {
          preview.action = 'run';
          preview.vx = 230 * livePlayer.facing;
          preview.animTime = clk;
          preview.actionTimer = 0;
          preview.actionDuration = 0;
        } else {
          const sequence: [PlayerEntity['action'], number][] =
            this.inspectPreviewAnim === 'attack' ? [['attack1',.18],['attack2',.19],['attack3',.24]] :
            this.inspectPreviewAnim === 'dodge' ? [['dash',.17]] :
            this.inspectPreviewAnim === 'heavy1' ? [['heavy1',.25]] :
            this.inspectPreviewAnim === 'heavy2' ? [['heavy2',.30]] : [['heavyFinisher',.34]];
          let elapsed = clk % (sequence.reduce((sum,step)=>sum+step[1],0)+.24);
          preview.action = 'idle';
          preview.actionTimer = preview.actionDuration = preview.vx = 0;
          preview.animTime = clk;
          for (const [move,duration] of sequence) {
            if (elapsed < duration) {
              preview.action = move;
              preview.actionDuration = duration;
              preview.actionTimer = this.alinaMode === 'foundry' ? elapsed : duration-elapsed;
              preview.vx = move === 'dash' ? 340*livePlayer.facing : 0;
              break;
            }
            elapsed -= duration;
          }
        }
        p = preview;
      }
    }
    const ps = this.to3dX(p.x);
    const py3 = this.to3dY(p.y);
    const pLat = this.to3dZ(p.z);
    const pFrame = this.stagePath.sample(ps);
    const pWorld = this.pathPos(ps, py3, pLat, this.tmpPathPos);
    const px3 = pWorld.x;
    const pz3 = pWorld.z;
    const frame = this.resolveHeroFrame(p);
    const heroTex =
      p.hero === 'alina' && this.alinaMode === 'hdSprite'
        ? getAlinaHighDetailTexture(frame, state.heroAuraColor)
        : getHeroSpriteTexture(p.hero, frame, state.heroAuraColor);
    if (this.heroMat.map !== heroTex) {
      this.heroMat.map = heroTex;
      this.heroMat.emissiveMap = heroTex;
      this.heroMat.needsUpdate = true;
    }
    const blinkHide =
      p.invulnTimer > 0 &&
      p.action !== 'dash' &&
      p.action !== 'bellCast' &&
      p.action !== 'ultCast' &&
      Math.floor(t * 20) % 2 === 0;
    const armed = this.stage.theme !== 'camp';
    const wantHeroGlb = p.hero !== 'alina' || !armed;
    const heroGlbSpec = wantHeroGlb ? resolveHeroFoundrySpec(p.hero, armed) : null;
    if (
      heroGlbSpec &&
      !this.heroFoundryInstances.has(heroGlbSpec.id) &&
      !this.heroFoundryLoading.has(heroGlbSpec.id) &&
      !this.heroActorLoadFailed.has(heroGlbSpec.id)
    ) {
      const specId = heroGlbSpec.id;
      const acceptHeroLoaded = (loaded: NonNullable<Awaited<ReturnType<FoundryActorLoader['loadSpec']>>>) => {
        if (this.disposed) {
          disposeFoundryActorInstance(loaded.root);
          return;
        }
        const glb = loaded.root;
        glb.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.castShadow = this.shadowsEnabled();
            obj.receiveShadow = this.shadowsEnabled();
          }
        });
        const rawBox = new THREE.Box3().setFromObject(glb);
        const rawH = Math.max(0.25, rawBox.max.y - rawBox.min.y);
        const normScale = 1.92 / rawH;
        glb.scale.setScalar(normScale);
        const scaledBox = new THREE.Box3().setFromObject(glb);
        let mixer: THREE.AnimationMixer | undefined;
        let actions: Map<string, THREE.AnimationAction> | undefined;
        let activeClip: string | undefined;
        if (loaded.animations.length > 0) {
          mixer = new THREE.AnimationMixer(glb);
          actions = new Map<string, THREE.AnimationAction>();
          for (const clip of loaded.animations) {
            const key = clip.name.toLowerCase();
            const act = mixer.clipAction(clip);
            if (
              key === 'hurt' ||
              key === 'attack' ||
              key === 'slash' ||
              key === 'combo' ||
              key === 'cinderlunge' ||
              key === 'shieldbreakerslam' ||
              key === 'volleyofredgap' ||
              key === 'emberbarrage' ||
              key === 'bellcast' ||
              key === 'bellring' ||
              key === 'ringbell' ||
              key === 'windup' ||
              key === 'dash'
            ) {
              act.setLoop(THREE.LoopOnce, 1);
              act.clampWhenFinished = true;
            } else {
              act.setLoop(THREE.LoopRepeat, Infinity);
            }
            actions.set(key, act);
          }
          const idleAct = actions.get('idle') ?? actions.values().next().value;
          if (idleAct) {
            idleAct.play();
            activeClip = actions.has('idle') ? 'idle' : loaded.animations[0].name.toLowerCase();
          }
        }
        glb.visible = false;
        this.scene.add(glb);
        this.heroFoundryInstances.set(specId, {
          root: glb,
          baseY: -scaledBox.min.y,
          mixer,
          actions,
          activeClip,
          materials: loaded.materials,
        });
      };

      // Cached template from a previous area: bind before this frame renders.
      const cachedHero = this.foundryActorLoader.instantiateCached(heroGlbSpec);
      if (cachedHero) {
        acceptHeroLoaded(cachedHero);
      } else if (this.foundryActorLoader.getLoadState(heroGlbSpec) === 'failed') {
        this.heroActorLoadFailed.add(specId);
      } else {
        this.heroFoundryLoading.add(specId);
        void this.foundryActorLoader.loadSpec(heroGlbSpec).then((loaded) => {
          this.heroFoundryLoading.delete(specId);
          if (!loaded) {
            // Only a real failure may reveal the sprite fallback.
            this.heroActorLoadFailed.add(specId);
            return;
          }
          acceptHeroLoaded(loaded);
        });
      }
    }
    const activeHeroGlb =
      heroGlbSpec && this.heroFoundryInstances.has(heroGlbSpec.id)
        ? this.heroFoundryInstances.get(heroGlbSpec.id)!
        : null;
    for (const [hid, inst] of this.heroFoundryInstances.entries()) {
      inst.root.visible = Boolean(activeHeroGlb && hid === heroGlbSpec?.id) && !blinkHide;
    }
    const mixerDt = state.simulationFrozen ? 0 : rawDt;
    if (activeHeroGlb) {
      activeHeroGlb.root.position.set(px3, py3 + activeHeroGlb.baseY, pz3);
      activeHeroGlb.root.rotation.set(0, pFrame.yaw + (p.facing >= 0 ? Math.PI * 0.5 : -Math.PI * 0.5), 0);
      if (activeHeroGlb.mixer && activeHeroGlb.actions && activeHeroGlb.actions.size > 0) {
        let semState: SemanticAnimState = 'idle';
        if (p.action === 'hurt') {
          semState = 'hurt';
        } else if (p.action === 'bellCast') {
          // Dedicated BellCast clip when the GLB ships one; resolver falls
          // back to the signature skill, so today this is unchanged.
          semState = 'bellCast';
        } else if (p.action === 'skill' || p.action === 'aoeCast' || p.action === 'ultCast') {
          semState = 'signatureSkill';
        } else if (p.action === 'heavy1' || p.action === 'heavy2' || p.action === 'heavyFinisher' || p.action === 'plunge' || p.action === 'launcher') {
          semState = 'combo';
        } else if (
          p.action === 'attack1' ||
          p.action === 'attack2' ||
          p.action === 'attack3' ||
          p.action === 'dashAttack' ||
          p.action === 'counterStrike' ||
          p.action === 'airAttack'
        ) {
          semState = 'attack';
        } else if (p.action === 'dash') {
          semState = 'dash';
        } else if (Math.hypot(p.vx || 0, p.vz || 0) > 16) {
          semState = 'run';
        } else if (state.counterReady && p.grounded && p.action === 'idle') {
          // No player guard button exists; the Bell-Step counter window is
          // the hero's defensive stance, so it holds the Guard clip (loop)
          // until the riposte, movement, or expiry. Animation only.
          semState = 'guard';
        }
        const availableClips = Array.from(activeHeroGlb.actions.keys());
        const resolved = resolveFoundryAnimationClip(semState, availableClips, FOUNDRY_HERO_ANIM_PROFILE);
        const desired = resolved?.clipName ?? 'idle';
        if (desired !== activeHeroGlb.activeClip) {
          const prev = activeHeroGlb.activeClip ? activeHeroGlb.actions.get(activeHeroGlb.activeClip) : undefined;
          const next = activeHeroGlb.actions.get(desired);
          if (next) {
            prev?.fadeOut(resolved?.fadeOutSec ?? 0.1);
            next.reset().fadeIn(resolved?.fadeInSec ?? 0.1).play();
            activeHeroGlb.activeClip = desired;
            activeHeroGlb.activeResolved = resolved;
            activeHeroGlb.lastPhase = 0;
          }
        }
        activeHeroGlb.mixer.update(mixerDt);
        // Presentation-only animation event markers driving cosmetic foley cues (strictly frozen at mixerDt=0)
        if (mixerDt > 0 && activeHeroGlb.activeResolved && activeHeroGlb.activeClip) {
          const act = activeHeroGlb.actions.get(activeHeroGlb.activeClip);
          const dur = act?.getClip().duration ?? 0;
          if (act && dur > 0.01) {
            const normPhase = ((act.time % dur) + dur) % dur / dur;
            const prevP = activeHeroGlb.lastPhase ?? 0;
            if (normPhase > prevP) {
              const markers = collectCrossedAnimMarkers(activeHeroGlb.activeResolved, prevP, normPhase);
              for (const m of markers) {
                if (m.kind === 'footstep') {
                  sound.playFootstep(this.stage.theme === 'camp' ? 'grass' : 'stone', false);
                } else if (m.kind === 'swingWhoosh') {
                  sound.playSwing(false);
                }
              }
            }
            activeHeroGlb.lastPhase = normPhase;
          }
        }
      }
    }

    const useVoxelAlina =
      this.alinaMode === 'voxel' && p.hero === 'alina' && Boolean(this.alinaVoxelRig) && !activeHeroGlb;
    const useHybridAlina =
      this.alinaMode === 'hybrid' && p.hero === 'alina' && Boolean(this.alinaHybridRig) && !activeHeroGlb;
    const useFoundry = this.alinaMode === 'foundry' && p.hero === 'alina' && !!this.foundry?.ready && !activeHeroGlb;
    if (this.foundry) this.foundry.counterReady = Boolean(state.counterReady);
    if (this.foundry) this.foundry.root.visible = useFoundry && !blinkHide;
    const useAlina3d = useFoundry || useVoxelAlina || useHybridAlina || Boolean(activeHeroGlb);
    const activeRig = useFoundry ? this.foundry : useHybridAlina
      ? this.alinaHybridRig
      : useVoxelAlina
        ? this.alinaVoxelRig
        : null;

    const heroGlbLoading = Boolean(
      heroGlbSpec &&
        !activeHeroGlb &&
        !this.heroActorLoadFailed.has(heroGlbSpec.id) &&
        this.foundryActorLoader.getLoadState(heroGlbSpec) !== 'failed'
    );
    const foundryAlinaLoading = Boolean(
      armed &&
        p.hero === 'alina' &&
        this.alinaMode === 'foundry' &&
        this.foundry?.loadState === 'loading' &&
        !activeHeroGlb
    );
    // No old-model flash: while a known 3D hero is loading, show only the
    // shadow/base ring (the loading veil) — never the legacy sprite. The
    // sprite returns only if loading actually fails, or in classic modes.
    this.heroMesh.visible =
      !blinkHide && !useAlina3d && !heroGlbLoading && !foundryAlinaLoading;
    if (this.alinaVoxelRig) this.alinaVoxelRig.root.visible = !blinkHide && useVoxelAlina;
    if (this.alinaHybridRig) this.alinaHybridRig.root.visible = !blinkHide && useHybridAlina;

    const footX = px3 + pFrame.rx * 0.06;
    const footZ = pz3 + pFrame.rz * 0.06;
    let debugLeftFootY = py3;
    let debugRightFootY = py3;

    if (activeRig) {
      if (state.heroEquipment) {
        activeRig.applyEquipment(state.heroEquipment);
      }
      // Compact scalar CharacterSurfaceState updated from authoritative EnvironmentalState!
      if (state.envState) {
        const cell = state.envState.getCell(p.x, p.z);
        activeRig.updateSurfaceState(
          {
            moisture: cell ? cell.moisture : state.envState.getAmbientMoisture(),
            soot: cell ? cell.scorch : 0,
            snow: cell ? cell.snow : state.envState.getAmbientSnow(),
            dirt: p.grounded && Math.abs(p.vx) > 40 ? 0.35 : 0.08,
          },
          rawDt
        );
      }
      activeRig.root.position.set(footX, py3, footZ);
      const animEvents = activeRig.update(p, t, pFrame.yaw, mixerDt, inspectYawOverride);
      const rigScale = activeRig.getVisualScale();
      debugLeftFootY = py3 + animEvents.leftSoleLocalY * rigScale;
      debugRightFootY = py3 + animEvents.rightSoleLocalY * rigScale;
      // Volume IV (Section 7) & Vertical Slice: Footstep & landing physical grounding effects + stone audio foley!
      if (animEvents.footstep || animEvents.landed) {
        sound.playFootstep(this.stage.theme === 'camp' ? 'grass' : 'stone', animEvents.landed);
      }
      if (this.voxelDestruction && (animEvents.footstep || animEvents.landed)) {
        const str = animEvents.landed ? 2.8 + animEvents.landStrength * 1.8 : 1.7;
        const rad = animEvents.landed ? 1.8 : 1.05;
        this.voxelDestruction.disturbDebrisNear(
          pWorld,
          rad,
          { x: pFrame.tx * p.facing, z: pFrame.tz * p.facing },
          str
        );
      }
    }

    // Pass III (Section 3): Movement, dashing, and landing disturb nearby loose settled debris!
    if (
      this.voxelDestruction &&
      p.grounded &&
      (Math.abs(p.vx) > 45 || Math.abs(p.vz || 0) > 35 || p.action === 'dash' || this.heroLandTimer > 0.08)
    ) {
      const kickR = p.action === 'dash' ? 1.9 : this.heroLandTimer > 0.08 ? 1.6 : 1.1;
      const kickStr = p.action === 'dash' ? 3.8 : this.heroLandTimer > 0.08 ? 3.0 : 2.1;
      this.voxelDestruction.disturbDebrisNear(
        pWorld,
        kickR,
        { x: pFrame.tx * p.facing, z: pFrame.tz * p.facing },
        kickStr
      );
    }
    // Volume IV-B (P0): Consistent sole-contact ground baseline across Classic (A), Hi-Detail (B), Voxel (C) & Hybrid (D)!
    // Classic 96x88 sprite boot soles sit 6px (6.8%) above bottom edge -> center at +1.14m;
    // Hi-Detail 128x112 sprite boot soles sit flush at bottom row (y=111/112) -> center at +1.32m.
    const spriteFootCenterY = p.hero === 'alina' && this.alinaMode === 'hdSprite' ? 1.32 : 1.14;
    const anchorOffsetX = 0.22 * p.facing;
    this.heroMesh.position.set(
      px3 + pFrame.tx * anchorOffsetX + pFrame.rx * 0.06,
      py3 + spriteFootCenterY,
      pz3 + pFrame.tz * anchorOffsetX + pFrame.rz * 0.06
    );
    this.heroMesh.rotation.order = 'YXZ';
    this.heroMesh.rotation.y =
      inspectYawOverride !== null
        ? pFrame.yaw + inspectYawOverride - Math.PI * 0.5
        : pFrame.yaw + (p.facing < 0 ? Math.PI : 0);

    // Detect landing transition & decay weighted landing squash-and-stretch
    if (p.grounded && !this.heroWasGrounded) {
      this.heroLandStrength = Math.min(1, Math.max(0.28, Math.abs(this.heroLastAirVy) / 680));
      this.heroLandTimer = 0.14;
    } else if (!p.grounded) {
      this.heroLastAirVy = Math.max(this.heroLastAirVy, Math.abs(p.vy));
    } else {
      this.heroLastAirVy = 0;
    }
    this.heroWasGrounded = p.grounded;
    if (this.heroLandTimer > 0) {
      this.heroLandTimer = Math.max(0, this.heroLandTimer - rawDt);
    }

    // Per-hero motion signature (Alina agile, Sareth coiled scout, Garren heavy knight, Vespera airy caster)
    const poseProfile =
      p.hero === 'garren'
        ? { weight: 1.28, lunge: 0.26, recoil: 0.14, tiltScale: 1.0, floatLift: 0 }
        : p.hero === 'sareth'
          ? { weight: 0.9, lunge: 0.16, recoil: 0.26, tiltScale: 0.85, floatLift: 0 }
          : p.hero === 'vespera'
            ? { weight: 0.72, lunge: 0.14, recoil: 0.14, tiltScale: 0.78, floatLift: 0.16 }
            : { weight: 1.0, lunge: 0.24, recoil: 0.16, tiltScale: 1.05, floatLift: 0 };

    const stride = p.grounded && p.action === 'run' ? Math.sin(p.animTime * Math.PI * 13 / 3) : 0;
    const idleBreath = p.grounded && p.action === 'idle' ? Math.sin(t * 2.6) * 0.014 : 0;
    const airborneStretch = !p.grounded ? Math.min(0.085, Math.abs(p.vy) / 7600) : 0;
    const landNorm = this.heroLandTimer / 0.14;
    const landSquash =
      this.heroLandTimer > 0
        ? Math.sin(landNorm * Math.PI) * 0.135 * this.heroLandStrength * poseProfile.weight
        : 0;

    let poseStretch = 0;
    let poseShiftX = 0;
    let poseShiftY = 0;
    let poseTiltZ = 0;

    const isAttackPose =
      p.action === 'attack1' ||
      p.action === 'attack2' ||
      p.action === 'attack3' ||
      p.action === 'heavy1' ||
      p.action === 'heavy2' ||
      p.action === 'heavyFinisher' ||
      p.action === 'dashAttack' ||
      p.action === 'counterStrike' ||
      p.action === 'launcher' ||
      p.action === 'airAttack' ||
      p.action === 'plunge' ||
      p.action === 'skill' ||
      p.action === 'aoeCast' ||
      p.action === 'ultCast' ||
      p.action === 'bellCast';

    if (isAttackPose && p.actionDuration > 0.01) {
      const phase = Math.max(0, Math.min(1, 1 - p.actionTimer / p.actionDuration));
      const isHeavy =
        p.action === 'attack3' ||
        p.action === 'heavy1' ||
        p.action === 'heavy2' ||
        p.action === 'heavyFinisher' ||
        p.action === 'counterStrike' ||
        p.action === 'skill' ||
        p.action === 'aoeCast' ||
        p.action === 'ultCast' ||
        p.action === 'bellCast';
      const power = isHeavy ? 1.28 : 1.0;

      if (phase < 0.24) {
        // Anticipation: coil back & compress (or levitate for Vespera / launcher)
        const u = Math.sin((phase / 0.24) * Math.PI * 0.5);
        poseStretch = -0.068 * u * poseProfile.weight * (isHeavy ? 1.15 : 0.9);
        poseShiftX = -poseProfile.recoil * u * power * p.facing;
        poseShiftY = poseProfile.floatLift * u * power;
        poseTiltZ = 0.095 * u * poseProfile.tiltScale;
      } else if (phase < 0.56) {
        // Contact: crisp lunge forward, dynamic stretch, weapon follow-through tilt
        const u = Math.sin(((phase - 0.24) / 0.32) * Math.PI);
        const dir = p.hero === 'sareth' && !isHeavy ? -0.45 : 1;
        poseStretch = 0.088 * u * power;
        poseShiftX = poseProfile.lunge * dir * u * power * p.facing;
        poseShiftY = (p.action === 'launcher' ? 0.2 : poseProfile.floatLift * 0.65) * u;
        poseTiltZ = -0.115 * dir * u * poseProfile.tiltScale * power;
      } else {
        // Recovery: smooth settle back to neutral stance
        const u = 1 - (phase - 0.56) / 0.44;
        const ease = u * u;
        poseStretch = -0.025 * ease;
        poseShiftX = poseProfile.lunge * 0.28 * ease * p.facing;
        poseTiltZ = -0.032 * ease * poseProfile.tiltScale;
      }
    } else if (p.action === 'dash') {
      poseStretch = 0.04;
      poseTiltZ = -0.11 * poseProfile.tiltScale;
    } else if (p.action === 'hurt') {
      poseStretch = -0.065;
      poseShiftX = -0.16 * p.facing;
      poseTiltZ = 0.14;
    } else if (p.action === 'run' && p.grounded) {
      poseTiltZ = -0.035;
    }

    const totalStretch = airborneStretch + poseStretch + stride * 0.025 + idleBreath - landSquash;
    const scaleX = 2.88 * (1 - totalStretch * 0.58);
    const scaleY = 2.64 * (1 + totalStretch);
    this.heroMesh.scale.set(scaleX, scaleY, 1);
    this.heroMesh.position.x += pFrame.tx * poseShiftX;
    this.heroMesh.position.z += pFrame.tz * poseShiftX;
    this.heroMesh.position.y += spriteFootCenterY * totalStretch + poseShiftY;
    this.heroMesh.rotation.z = poseTiltZ;

    // Subtle atmospheric Z-depth tint: cooler shaded tone near rear ruin arches (Z=-142), warmer sunlit tone near front parapet (Z=+142)
    const zNorm = Math.max(-1, Math.min(1, (p.z || 0) / 142));
    this.heroMat.color.setRGB(
      0.775 + zNorm * 0.065,
      0.76 + zNorm * 0.045,
      0.745 - zNorm * 0.015
    );

    // Compute exact landing floor Y underneath hero's (X, Z) — snaps up onto elevated balcony when in rear/mid Z-lane (Z <= 24)!
    let landingFloorY = 0;
    if ((p.z || 0) <= 24) {
      for (let i = 0; i < this.platforms.length; i++) {
        const plat = this.platforms[i];
        if (p.x >= plat.x - 10 && p.x <= plat.x + plat.w + 10 && p.y <= plat.y + 8) {
          const platTop3d = this.to3dY(plat.y);
          if (platTop3d > landingFloorY) landingFloorY = platTop3d;
        }
      }
    }
    // Volume IV-B (P0): Seat contact shadow & tactical ring tightly at ground plane (+0.018m / +0.021m)
    // so they rest cleanly under boot soles without clipping upward through ankles!
    const heroShadowY = landingFloorY + 0.018;
    const airGap3d = Math.max(0, py3 - landingFloorY);
    const heroShadowScale = p.grounded ? 1.18 : Math.max(0.45, 1.08 - airGap3d * 0.14);
    this.heroShadowMesh.position.set(footX, heroShadowY, footZ);
    this.heroShadowMesh.scale.set(heroShadowScale, heroShadowScale * 0.52, 1);

    // Vertical Slice: Update Cave / Building-Integrated Arch X-Ray Cutaways & Depth-Fail Hero Silhouette!
    // Only render the depth-fail silhouette when Alina is actually behind an active X-ray occluder;
    // otherwise THREE.GreaterDepth passes against Alina's OWN front geometry and paints a yellow capsule over her!
    let insideXRayOccluder = false;
    for (let oi = 0; oi < this.xrayOccluders.length; oi++) {
      const occ = this.xrayOccluders[oi];
      const inside =
        ps >= occ.sMin &&
        ps <= occ.sMax &&
        py3 >= occ.yMin &&
        py3 <= occ.yMax &&
        (p.z || 0) <= occ.zThreshold;
      if (inside) insideXRayOccluder = true;
      const targetOp = inside ? 0.16 : occ.baseOpacity;
      occ.currentOpacity += (targetOp - occ.currentOpacity) * Math.min(1, rawDt * 10);
      occ.mat.opacity = occ.currentOpacity;
      occ.mat.depthWrite = occ.currentOpacity > 0.85;
    }
    if (this.heroXRayMesh && this.heroXRayMat) {
      this.heroXRayMesh.visible = !blinkHide && insideXRayOccluder;
      this.heroXRayMesh.position.set(footX, py3 + 0.92, footZ);
      this.heroXRayMat.color.set(state.heroAuraColor || '#5eead4');
    }

    if (this.inspectGroundDisc) {
      const showDisc = this.inspectCameraMode && this.inspectLighting === 'neutral';
      this.inspectGroundDisc.visible = showDisc;
      if (showDisc) {
        this.inspectGroundDisc.position.set(footX, landingFloorY + 0.012, footZ);
      }
    }

    // Update optional F7 Character Grounding Debug Overlay
    if (this.groundingDebug) {
      this.tmpPathPos2.set(footX, py3, footZ);
      this.groundingDebug.update({
        simPos: pWorld,
        modelOrigin: this.tmpPathPos2,
        groundY: landingFloorY,
        leftFootY: debugLeftFootY,
        rightFootY: debugRightFootY,
        sideVec: { x: pFrame.tx, z: pFrame.tz },
      });
    }

    // Update 0.8m Tactical Brasswright Base Ring + Courtyard Depth Crosshair + Airborne Plumb Line!
    this.heroBaseRingMat.color.set(state.heroAuraColor);
    this.heroBaseRingMat.opacity = p.grounded ? 0.64 : 0.8;
    this.heroBaseRingMesh.position.set(footX, landingFloorY + 0.021, footZ);
    const ringPulse = 1.62 + Math.sin(t * 4.2) * 0.05;
    this.heroBaseRingMesh.scale.set(ringPulse, ringPulse * 0.82, 1);
    this.heroBaseRingMesh.rotation.z = t * 0.45;

    this.heroDepthRailMat.color.set(state.heroAuraColor);
    this.heroDepthRailMesh.position.set(pFrame.x, 0.024, pFrame.z);
    this.heroDepthRailMesh.rotation.order = 'YXZ';
    this.heroDepthRailMesh.rotation.y = pFrame.yaw;
    this.heroDepthRailMesh.rotation.x = -Math.PI / 2;

    this.heroLaneStripMat.color.set(state.heroAuraColor);
    this.heroLaneStripMesh.position.set(footX, landingFloorY + 0.042, footZ);
    this.heroLaneStripMesh.rotation.order = 'YXZ';
    this.heroLaneStripMesh.rotation.y = pFrame.yaw;
    this.heroLaneStripMesh.rotation.x = -Math.PI / 2;

    if (airGap3d > 0.14) {
      this.heroPlumbMesh.visible = true;
      this.heroPlumbMat.color.set(state.heroAuraColor);
      this.heroPlumbMesh.position.set(footX, landingFloorY + airGap3d * 0.5 + 0.05, footZ);
      this.heroPlumbMesh.rotation.y = pFrame.yaw;
      this.heroPlumbMesh.scale.set(0.055, airGap3d, 1);
    } else {
      this.heroPlumbMesh.visible = false;
    }

    const activeSpecialAura =
      p.action === 'skill' ||
      p.action === 'aoeCast' ||
      p.action === 'ultCast' ||
      p.action === 'linkEntry' ||
      p.action === 'bellCast';
    this.heroAuraMesh.visible = activeSpecialAura;
    this.heroAuraMat.color.set(state.heroAuraColor);
    this.heroAuraMat.opacity = activeSpecialAura ? 0.38 : 0;
    this.heroAuraMesh.position.set(px3 - pFrame.rx * 0.08, py3 + 1.15, pz3 - pFrame.rz * 0.08);
    this.heroAuraMesh.rotation.y = pFrame.yaw;
    this.heroGroundLight.position.set(px3 + pFrame.rx * 0.95, py3 + 0.12, pz3 + pFrame.rz * 0.95);
    this.heroGroundLight.color.set(0xffe4b5);

    // 4b. Artificial Bell 3D Harmonic Courtyard Shockwave & Dynamic Flash Light
    if (state.bellShockwave) {
      const bw = state.bellShockwave;
      const bwWorld = this.simToWorld(bw.x, bw.y, bw.z ?? 0, this.tmpPathPos2);
      const bx3 = bwWorld.x;
      const by3 = Math.max(0.05, bwWorld.y + 0.05);
      const bz3 = bwWorld.z;
      const radius = 1.6 + bw.progress * 17.5;
      const fade = Math.max(0, 1 - bw.progress);
      this.bellWaveMesh.visible = true;
      this.bellWaveMat.uniforms.uProgress.value = bw.progress;
      this.bellWaveMat.uniforms.uTime.value = t;
      this.bellWaveMat.uniforms.uColor.value.set(bw.color);
      this.bellWaveMat.uniforms.uGlowColor.value.set(bw.glowColor);
      this.bellWaveMat.uniforms.uOpacity.value = fade * 0.96;
      this.bellWaveMesh.position.set(bx3, by3, bz3);
      this.bellWaveMesh.scale.set(radius, radius, 1);
      this.bellWaveMesh.rotation.z = bw.progress * 1.8;

      // Rising 3D cast-bronze acoustic resonance ring accompanying the shattering bell
      this.bellHaloRingMesh.visible = true;
      this.bellHaloRingMat.color.set(bw.glowColor);
      this.bellHaloRingMat.opacity = fade * 0.85;
      const ringRadius = 0.9 + bw.progress * 10.5;
      this.bellHaloRingMesh.position.set(bx3, by3 + 0.55 + bw.progress * 2.1, bz3);
      this.bellHaloRingMesh.scale.set(ringRadius, ringRadius, 1 + bw.progress * 0.8);

      this.bellFlashLight.position.set(bx3, by3 + 2.4, bz3 + 2.0);
      this.bellFlashLight.color.set(bw.color);
      this.bellFlashLight.intensity = fade * 18.0;

      // Phase D & Art Pass II: Bell shockwave reverberates against destructible pillars & stamps scorch mark!
      if (this.voxelDestruction && bw.progress > 0.08 && bw.progress < 0.35) {
        this.voxelDestruction.applyAreaImpact(
          bwWorld,
          4.2,
          { x: 0, y: 3.4, z: 1.5 },
          t,
          0.35
        );
        if (t - this.lastScorchTime > 0.6) {
          this.lastScorchTime = t;
          this.voxelDestruction.addScorchMark(bwWorld, 1.45, Math.max(0, bwWorld.y));
        }
      }
    } else {
      this.bellWaveMesh.visible = false;
      this.bellHaloRingMesh.visible = false;
      this.bellFlashLight.intensity = 0;
    }

    // 4c. Custom 3D Persistent Hero AOE Courtyard Zones (Crucible, Rain of Thorns, Vaelor Bastion, Hellfire Vortex)
    this.syncPoolCount(this.aoePool, state.aoeZones.length, () => {
      const group = new THREE.Group();
      const discMat = new THREE.MeshBasicMaterial({
        map: this.textures.runeMap,
        color: 0xf97316,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const discMesh = new THREE.Mesh(this.unitPlaneGeo, discMat);
      discMesh.rotation.x = -Math.PI / 2;
      discMesh.position.y = 0.05;

      const wallMat = new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.28,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const wallMesh = new THREE.Mesh(this.aoeWallGeo, wallMat);
      wallMesh.position.y = 0.55;

      group.add(discMesh, wallMesh);
      this.scene.add(group);
      return { group, discMesh, discMat, wallMesh, wallMat };
    });
    for (let i = 0; i < this.aoePool.length; i++) {
      const slot = this.aoePool[i];
      if (i < state.aoeZones.length) {
        const z = state.aoeZones[i];
        const fade = Math.min(1, z.life / 0.55);
        const r3d = z.radius * WORLD_SCALE;
        const zp = this.simToWorld(z.x, z.y, z.z, this.tmpPathPos2);
        slot.group.visible = true;
        slot.group.position.set(zp.x, Math.max(0, zp.y), zp.z);
        if (this.voxelDestruction && z.life > 0.15) {
          this.voxelDestruction.applyAreaImpact(zp, Math.min(3.2, r3d), { x: 0, y: 2.8, z: 1.2 }, t, 0.45);
          if ((z.hero === 'alina' || z.hero === 'vespera') && t - this.lastScorchTime > 0.85) {
            this.lastScorchTime = t;
            this.voxelDestruction.addScorchMark(zp, Math.min(1.5, r3d * 0.55), Math.max(0, zp.y));
          }
        }
        slot.discMat.color.set(z.color);
        slot.discMat.opacity = 0.78 * fade;
        slot.discMesh.scale.set(r3d * 2, r3d * 2, 1);
        const spinSpeed = z.hero === 'vespera' ? -3.8 : z.hero === 'alina' ? 1.8 : 0.85;
        slot.discMesh.rotation.z = t * spinSpeed;

        slot.wallMat.color.set(z.secondaryColor);
        slot.wallMat.opacity = (0.24 + Math.sin(t * 7 + z.id) * 0.07) * fade;
        const wallH = z.hero === 'vespera' ? 1.7 : z.hero === 'garren' ? 1.2 : 0.85;
        slot.wallMesh.scale.set(r3d, wallH, r3d);
        slot.wallMesh.position.y = wallH * 0.5;
      } else {
        slot.group.visible = false;
      }
    }

    // 4d. Signature 3D Hero Ultimate Pillars & Sovereign Light Swords!
    this.syncPoolCount(this.ultPool, state.ultimateStrikes.length, () => {
      const group = new THREE.Group();
      const pillarMat = new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const pillarMesh = new THREE.Mesh(this.ultPillarGeo, pillarMat);
      pillarMesh.position.y = 5.4;

      const coreMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const coreMesh = new THREE.Mesh(this.ultPillarGeo, coreMat);
      coreMesh.position.y = 5.4;
      coreMesh.scale.set(0.42, 1, 0.42);

      const swordMat = new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const swordMesh = new THREE.Mesh(this.ultSwordGeo, swordMat);
      swordMesh.position.y = 4.2;

      group.add(pillarMesh, coreMesh, swordMesh);
      this.scene.add(group);
      return { group, pillarMesh, pillarMat, coreMesh, coreMat, swordMesh, swordMat };
    });
    for (let i = 0; i < this.ultPool.length; i++) {
      const slot = this.ultPool[i];
      if (i < state.ultimateStrikes.length) {
        const u = state.ultimateStrikes[i];
        const ratio = Math.max(0, u.life / u.maxLife);
        const up = this.simToWorld(u.x, u.y, u.z, this.tmpPathPos2);
        slot.group.visible = true;
        slot.group.position.set(up.x, Math.max(0, up.y), up.z);
        slot.pillarMat.color.set(u.color);
        slot.pillarMat.opacity = ratio * 0.62;
        const wScale = (1.35 - ratio * 0.35) * (u.kind === 'solarPillar' ? 1.5 : 1.1);
        slot.pillarMesh.scale.set(wScale, 1, wScale);
        slot.pillarMesh.rotation.y = t * 5;

        slot.coreMat.color.set(u.secondaryColor);
        slot.coreMat.opacity = ratio * 0.9;
        slot.coreMesh.scale.set(wScale * 0.45, 1, wScale * 0.45);

        slot.swordMesh.visible = u.kind === 'judgmentSword';
        if (u.kind === 'judgmentSword') {
          slot.swordMat.color.set(u.secondaryColor);
          slot.swordMat.opacity = Math.min(1, ratio * 1.25);
          slot.swordMesh.position.y = 3.8 + (1 - Math.min(1, (1 - ratio) * 4)) * 5.0;
        }
      } else {
        slot.group.visible = false;
      }
    }

    // 5. Update Afterimages
    this.syncPoolCount(this.afterimagePool, state.afterimages.length, () => {
      const mat = new THREE.MeshBasicMaterial({
        map: heroTex,
        transparent: true,
        opacity: 0.4,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.unitPlaneGeo, mat);
      this.scene.add(mesh);
      return { mesh, mat };
    });
    for (let i = 0; i < this.afterimagePool.length; i++) {
      const slot = this.afterimagePool[i];
      if (i < state.afterimages.length) {
        const img = state.afterimages[i];
        slot.mesh.visible = true;
        const aTex = getHeroSpriteTexture(img.hero, 'dash', img.tint);
        if (slot.mat.map !== aTex) {
          slot.mat.map = aTex;
          slot.mat.needsUpdate = true;
        }
        slot.mat.color.set(img.tint);
        slot.mat.opacity = img.alpha * 0.48;
        const imgS = this.to3dX(img.x);
        const imgF = this.stagePath.sample(imgS);
        const imgP = this.pathPos(imgS, this.to3dY(img.y) + 1.24, this.to3dZ(img.z ?? 0) + 0.02);
        slot.mesh.position.set(
          imgP.x + imgF.tx * 0.22 * img.facing,
          imgP.y,
          imgP.z + imgF.tz * 0.22 * img.facing
        );
        slot.mesh.rotation.y = imgF.yaw + (img.facing < 0 ? Math.PI : 0);
        slot.mesh.scale.set(2.88, 2.64, 1);
      } else {
        slot.mesh.visible = false;
      }
    }

    // 6. Update Enemies (Crisp 64x64 & 92x86 Multi-Frame Pixel Billboards + Grounded Contact Shadows!)
    const activeEnemyIds = new Set<number>();
    for (const e of state.enemies) {
      if (e.state === 'dead') continue;
      activeEnemyIds.add(e.id);
      const frameIdx = Math.floor(e.animTime * 7) % 4;
      const eTex = getEnemySpriteTexture(e.kind, frameIdx, e.state === 'windup', Boolean(e.shielded));
      let entry = this.enemyMeshes.get(e.id);
      if (!entry) {
        const mat = new THREE.MeshStandardMaterial({
          map: eTex,
          color: new THREE.Color(0xc8c3bc),
          emissiveMap: eTex,
          emissive: new THREE.Color(0xffffff),
          emissiveIntensity: 0.04,
          envMapIntensity: 0.02,
          alphaTest: 0.45,
          side: THREE.DoubleSide,
          roughness: 0.98,
          metalness: 0.0,
        });
        const mesh = new THREE.Mesh(this.unitPlaneGeo, mat);
        mesh.castShadow = this.shadowsEnabled();
        mesh.receiveShadow = false;
        const shadow = new THREE.Mesh(this.shadowDiscGeo, this.shadowDiscMat);
        shadow.rotation.x = -Math.PI / 2;
        const ringMat = new THREE.MeshBasicMaterial({
          map: this.textures.baseRingMap,
          color: 0xfbbf24,
          transparent: true,
          opacity: 0.45,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const ring = new THREE.Mesh(this.unitPlaneGeo, ringMat);
        ring.rotation.x = -Math.PI / 2;
        this.scene.add(mesh, shadow, ring);
        const stageBossSpec =
          e.isBoss ? resolveEnemyFoundrySpec(e.kind, true, this.stage.id, e.name, e.isBoss) : null;
        let foundryRig: FoundryEnemy | undefined;
        if (!stageBossSpec && (e.kind === 'brigand' || e.kind === 'bossBrigand')) {
          foundryRig = new FoundryEnemy(e.isBoss, Boolean(e.isElite), this.shadowsEnabled());
          this.scene.add(foundryRig.root);
        }
        entry = { mesh, mat, shadow, ring, ringMat, foundryRig };
        this.enemyMeshes.set(e.id, entry);
        // Creature/boss GLB: cached templates bind synchronously on area
        // entry; while a template is loading the sprite stays hidden (only
        // shadow/ring show), and it returns only on a real load failure.
        if (!foundryRig) {
          const actorSpec =
            stageBossSpec ?? resolveEnemyFoundrySpec(e.kind, true, this.stage.id, e.name, e.isBoss);
          if (actorSpec) {
            entry.actorSpecId = actorSpec.id;
            entry.actorLoadState = 'loading';
            const capturedEntry = entry;
            const capturedId = e.id;
            const targetHeight = (e.isBoss ? 2.8 : 1.92) * (e.isElite ? 1.14 : 1.0);
            const acceptEnemyLoaded = (
              loaded: NonNullable<Awaited<ReturnType<FoundryActorLoader['loadSpec']>>>
            ) => {
              if (this.disposed || this.enemyMeshes.get(capturedId) !== capturedEntry) {
                disposeFoundryActorInstance(loaded.root);
                return;
              }
              const glb = loaded.root;
              glb.traverse((obj) => {
                if (obj instanceof THREE.Mesh) {
                  obj.castShadow = this.shadowsEnabled();
                  obj.receiveShadow = this.shadowsEnabled();
                }
              });
              const rawBox = new THREE.Box3().setFromObject(glb);
              const rawH = Math.max(0.25, rawBox.max.y - rawBox.min.y);
              const normScale = targetHeight / rawH;
              glb.scale.setScalar(normScale);
              const scaledBox = new THREE.Box3().setFromObject(glb);
              capturedEntry.foundryGlbBaseY = -scaledBox.min.y;
              capturedEntry.foundryGlb = glb;
              capturedEntry.foundryMats = loaded.materials;
              if (loaded.animations.length > 0) {
                const mixer = new THREE.AnimationMixer(glb);
                const actions = new Map<string, THREE.AnimationAction>();
                for (const clip of loaded.animations) {
                  const key = clip.name.toLowerCase();
                  const action = mixer.clipAction(clip);
                  if (key === 'hurt' || key === 'attack' || key === 'volley' || key === 'shockwave' || key === 'windup') {
                    action.setLoop(THREE.LoopOnce, 1);
                    action.clampWhenFinished = true;
                  } else {
                    action.setLoop(THREE.LoopRepeat, Infinity);
                  }
                  actions.set(key, action);
                }
                const idleAction = actions.get('idle') ?? actions.values().next().value;
                if (idleAction) {
                  idleAction.play();
                  capturedEntry.foundryActiveClip = actions.has('idle')
                    ? 'idle'
                    : loaded.animations[0].name.toLowerCase();
                }
                capturedEntry.foundryMixer = mixer;
                capturedEntry.foundryActions = actions;
              }
              capturedEntry.actorLoadState = 'ready';
              this.scene.add(glb);
            };
            const cachedEnemy = this.foundryActorLoader.instantiateCached(actorSpec);
            if (cachedEnemy) {
              acceptEnemyLoaded(cachedEnemy);
            } else if (this.foundryActorLoader.getLoadState(actorSpec) === 'failed') {
              entry.actorLoadState = 'failed';
            } else {
              void this.foundryActorLoader.loadSpec(actorSpec).then((loaded) => {
                if (!loaded) {
                  if (this.enemyMeshes.get(capturedId) === capturedEntry) {
                    capturedEntry.actorLoadState = 'failed';
                  }
                  return;
                }
                acceptEnemyLoaded(loaded);
              });
            }
          } else {
            entry.actorLoadState = 'failed';
          }
        }
      }

      if (entry.mat.map !== eTex) {
        entry.mat.map = eTex;
        entry.mat.emissiveMap = eTex;
        entry.mat.needsUpdate = true;
      }
      if (e.hitFlash > 0) {
        entry.mat.emissive.setHex(0xffffff);
        entry.mat.emissiveIntensity = 1.85;
      } else if (e.slowTimer > 0) {
        entry.mat.emissive.setHex(0x38bdf8);
        entry.mat.emissiveIntensity = 0.85;
      } else if (e.burnTimer > 0) {
        entry.mat.emissive.setHex(0xf97316);
        entry.mat.emissiveIntensity = 0.85;
      } else if (e.isElite) {
        entry.mat.emissive.setHex(0xfbbf24);
        entry.mat.emissiveIntensity = 0.55;
      } else if (e.kind === 'wisp' || e.kind === 'wraith') {
        entry.mat.emissive.setHex(e.kind === 'wraith' ? 0xc084fc : 0x5eead4);
        entry.mat.emissiveIntensity = 0.92;
      } else {
        entry.mat.emissive.setHex(0xffffff);
        entry.mat.emissiveIntensity = 0.04;
      }

      const es = this.to3dX(e.x);
      const eFrame = this.stagePath.sample(es);
      const ey3 = this.to3dY(e.y);
      const ePos = this.pathPos(es, ey3, this.to3dZ(e.z), this.tmpPathPos2);
      const ex3 = ePos.x;
      const ez3 = ePos.z;
      const ezNorm = Math.max(-1, Math.min(1, (e.z || 0) / 142));
      entry.mat.color.setRGB(
        0.77 + ezNorm * 0.065,
        0.755 + ezNorm * 0.045,
        0.74 - ezNorm * 0.015
      );
      const eliteMult = e.isElite ? 1.14 : 1.0;
      const sizeH = (e.isBoss ? 3.38 : 2.24) * eliteMult;
      const sizeW = (e.isBoss ? 3.66 : 2.24) * eliteMult;
      const use3dEnemy = Boolean(entry.foundryRig?.ready || entry.foundryGlb);
      const enemyModelLoading = Boolean(
        !use3dEnemy &&
          (entry.foundryRig?.loadState === 'loading' || entry.actorLoadState === 'loading')
      );
      entry.mesh.position.set(ex3, ey3 + sizeH * 0.48, ez3);
      entry.mesh.rotation.y = eFrame.yaw + (e.facing < 0 ? Math.PI : 0);
      entry.mesh.scale.set(sizeW, sizeH, 1);
      // Shadow/ring remain as the loading veil; the old sprite does not flash.
      entry.mesh.visible = !use3dEnemy && !enemyModelLoading;

      if (entry.foundryRig) {
        entry.foundryRig.root.visible = Boolean(entry.foundryRig.ready);
        if (entry.foundryRig.ready) {
          entry.foundryRig.root.position.set(ex3, ey3, ez3);
          entry.foundryRig.update(e, eFrame.yaw, mixerDt, t);
        }
      } else if (entry.foundryGlb) {
        const moving = Math.hypot(e.vx || 0, e.vz || 0) > 12;
        if (entry.foundryMats && entry.foundryMats.length > 0) {
          for (const gm of entry.foundryMats) {
            if (e.hitFlash > 0) {
              gm.emissive.setHex(0xffffff);
              gm.emissiveIntensity = 1.4;
            } else if (e.state === 'windup') {
              gm.emissive.setHex(e.telegraphKind === 'crimson' ? 0xef4444 : 0xfbbf24);
              gm.emissiveIntensity = 0.65;
            } else if (e.burnTimer > 0) {
              gm.emissive.setHex(0xf97316);
              gm.emissiveIntensity = 0.52;
            } else if (e.slowTimer > 0) {
              gm.emissive.setHex(0x38bdf8);
              gm.emissiveIntensity = 0.48;
            } else if (e.isElite) {
              gm.emissive.setHex(0xd97706);
              gm.emissiveIntensity = 0.16;
            } else {
              // Subtle cool rim-sheen floor keeps dark-armored characters crisp against shadowed voxel walls
              const baseHex = Number(gm.userData.__baseEmissiveHex ?? 0);
              const baseInt = Number(gm.userData.__baseEmissiveIntensity ?? 0);
              if (baseInt > 0.01) {
                gm.emissive.setHex(baseHex);
                gm.emissiveIntensity = baseInt;
              } else {
                gm.emissive.setHex(this.stage.theme === 'kiln' ? 0x45281c : 0x1e293b);
                gm.emissiveIntensity = 0.065;
              }
            }
          }
        }
        if (entry.foundryMixer && entry.foundryActions && entry.foundryActions.size > 0) {
          let desiredClip = 'idle';
          if (e.hitFlash > 0 || e.state === 'hurt') {
            desiredClip = entry.foundryActions.has('hurt') ? 'hurt' : 'idle';
          } else if (e.state === 'windup') {
            desiredClip = entry.foundryActions.has('windup') ? 'windup' : 'idle';
          } else if (e.state === 'attack') {
            const eventClip = e.lastAttackAnim;
            if (eventClip && entry.foundryActions.has(eventClip)) {
              desiredClip = eventClip;
            } else {
              desiredClip = entry.foundryActions.has('attack') ? 'attack' : 'idle';
            }
          } else if (e.shielded && !moving && entry.foundryActions.has('guard')) {
            // Shielded enemies are in guard stance; plays once a creature
            // GLB ships a Guard clip (none do yet — falls through to idle).
            desiredClip = 'guard';
          } else if (moving && entry.foundryActions.has('walk')) {
            desiredClip = 'walk';
          }
          if (desiredClip !== entry.foundryActiveClip) {
            const prev = entry.foundryActiveClip
              ? entry.foundryActions.get(entry.foundryActiveClip)
              : undefined;
            const next = entry.foundryActions.get(desiredClip);
            if (next) {
              prev?.fadeOut(0.12);
              next.reset().fadeIn(0.12).play();
              entry.foundryActiveClip = desiredClip;
            }
          }
          entry.foundryMixer.update(mixerDt);
          entry.foundryGlb.visible = true;
          entry.foundryGlb.position.set(ex3, ey3 + (entry.foundryGlbBaseY ?? 0), ez3);
          entry.foundryGlb.rotation.set(0, eFrame.yaw + (e.facing >= 0 ? Math.PI * 0.5 : -Math.PI * 0.5), 0);
        } else {
          const bob = moving
            ? Math.abs(Math.sin(e.animTime * 9.5)) * 0.08
            : Math.sin(t * 2.4 + e.id) * 0.025;
          const lean = e.state === 'windup' ? -0.14 : e.state === 'attack' ? 0.16 : 0;
          entry.foundryGlb.visible = true;
          entry.foundryGlb.position.set(ex3, ey3 + (entry.foundryGlbBaseY ?? 0) + bob, ez3);
          entry.foundryGlb.rotation.set(0, eFrame.yaw + (e.facing >= 0 ? Math.PI * 0.5 : -Math.PI * 0.5), lean);
        }
      }

      // Volume IV-B (P0): Resolve enemy ground/platform elevation identically to player grounding!
      let enemyFloorY = 0;
      if ((e.z || 0) <= 24) {
        for (let pi = 0; pi < this.platforms.length; pi++) {
          const plat = this.platforms[pi];
          if (e.x >= plat.x - 10 && e.x <= plat.x + plat.w + 10 && e.y <= plat.y + 8) {
            const platTop3d = this.to3dY(plat.y);
            if (platTop3d > enemyFloorY) enemyFloorY = platTop3d;
          }
        }
      }
      const enemyAirGap = Math.max(0, ey3 - enemyFloorY);
      const sScale = Math.max(0.4, (e.isBoss ? 1.8 : e.isElite ? 1.25 : 1.05) - enemyAirGap * 0.12);
      const enemyShadowY = enemyFloorY + 0.018;
      entry.shadow.position.set(ex3, enemyShadowY, ez3);
      entry.shadow.scale.set(sScale, sScale * 0.5, 1);
      entry.shadow.visible = true;

      // Enemy Z-Plane Alignment Ring: lights up warm strike-ready gold/crimson when aligned in Z with the player!
      const zDiff = Math.abs((e.z || 0) - (p.z || 0));
      const inStrikeLane = zDiff <= (e.isBoss ? 64 : 46);
      entry.ringMat.color.setHex(
        inStrikeLane ? (e.state === 'windup' ? 0xef4444 : 0xfbbf24) : 0x64748b
      );
      entry.ringMat.opacity = inStrikeLane ? 0.72 : 0.2;
      const rSize = (e.isBoss ? 2.4 : e.isElite ? 1.65 : 1.38);
      entry.ring.position.set(ex3, enemyShadowY + 0.006, ez3);
      entry.ring.scale.set(rSize, rSize * 0.8, 1);
      entry.ring.rotation.z = -t * 0.35 + e.id;
      entry.ring.visible = true;
    }
    for (const [id, entry] of this.enemyMeshes.entries()) {
      if (!activeEnemyIds.has(id)) {
        entry.foundryRig?.dispose();
        if (entry.foundryMixer) {
          entry.foundryMixer.stopAllAction();
          if (entry.foundryGlb) entry.foundryMixer.uncacheRoot(entry.foundryGlb);
        }
        if (entry.foundryGlb) {
          disposeFoundryActorInstance(entry.foundryGlb);
          this.scene.remove(entry.foundryGlb);
        }
        this.scene.remove(entry.mesh, entry.shadow, entry.ring);
        entry.mat.dispose();
        entry.ringMat.dispose();
        this.enemyMeshes.delete(id);
      }
    }

    // 7. Update 3D Props (Chests, Relics, Bell Caches, Campfires, Ore, Voxel Destructible Crates, Diegetic Entrances/Exits)
    for (const prop of state.props) {
      const vis = this.getOrCreatePropVisual(prop);
      if (prop.kind === 'crate') {
        const dInst = this.voxelDestruction?.getByPropId(prop.id);
        const prevHp = this.propLastHp.get(prop.id) ?? prop.hp;
        if (dInst && this.voxelDestruction) {
          if (prop.opened && !this.propShattered.has(prop.id)) {
            this.propShattered.add(prop.id);
            this.voxelDestruction.shatterAll(
              dInst,
              { x: pFrame.tx * p.facing * 2.6, y: 3.4, z: pFrame.tz * p.facing * 2.6 + 0.8 },
              22
            );
          } else if (!prop.opened && prop.hp < prevHp) {
            const impactPos = this.simToWorld(
              prop.x - p.facing * 12,
              prop.y - 24,
              prop.z ?? -32,
              this.tmpPathPos2
            );
            this.voxelDestruction.applyImpact(
              dInst,
              impactPos,
              0.42,
              { x: pFrame.tx * p.facing * 2.4, y: 2.8, z: pFrame.tz * p.facing * 2.4 + 0.6 },
              12,
              t
            );
          }
        }
        this.propLastHp.set(prop.id, prop.hp);
        vis.group.visible = !prop.opened;
      } else if (
        prop.kind === 'ore' ||
        prop.kind === 'herb' ||
        prop.kind === 'relic' ||
        prop.kind === 'bellCache' ||
        prop.kind === 'sideQuestKey'
      ) {
        vis.group.visible = !prop.opened;
      } else {
        vis.group.visible = true;
      }
      if (prop.kind === 'secretDoor') {
        if (vis.lidMesh) {
          // Smoothly retract concealed masonry slab downward into the threshold when opened
          const targetY = prop.opened ? -1.85 : 0.08;
          vis.lidMesh.position.y += (targetY - vis.lidMesh.position.y) * Math.min(1, rawDt * 6.5);
          vis.lidMesh.visible = vis.lidMesh.position.y > -1.72;
        }
        if (vis.glowMesh) {
          const mat = vis.glowMesh.material as THREE.MeshBasicMaterial;
          // Subtle warm interior hearth draft when sealed; warmer inviting glow once opened!
          const pulse = Math.sin(t * 2.4 + prop.id) * 0.05;
          mat.opacity = prop.opened ? 0.34 + pulse : 0.14 + pulse * 0.6;
        }
      }
      if (prop.kind === 'sideQuestKey' && vis.glowMesh) {
        vis.glowMesh.rotation.y = t * 2.6;
        vis.glowMesh.position.y = 0.96 + Math.sin(t * 4.2) * 0.14;
      }
      if (prop.kind === 'loreTablet' && vis.glowMesh) {
        vis.glowMesh.rotation.y = t * 1.8;
        vis.glowMesh.position.y = 2.16 + Math.sin(t * 3.0 + prop.glowPhase) * 0.1;
        vis.glowMesh.scale.setScalar(prop.opened ? 0.65 : 1.0);
      }
      if (prop.kind === 'reagentPickup' && vis.glowMesh) {
        vis.group.visible = !prop.opened;
        vis.glowMesh.rotation.y = t * 2.1 + prop.id;
        vis.glowMesh.position.y = 0.42 + Math.sin(t * 3.4 + prop.id) * 0.08;
      }
      if (prop.kind === 'resonanceTarget' && vis.glowMesh instanceof THREE.Mesh) {
        const sev = prop.damageSeverity ?? (prop.materialState === 'fractured' || prop.opened ? 'destroyed' : 'intact');
        const resQ = Math.round((prop.residueIntensity ?? 0) * 4);
        const debQ = Math.round((prop.debrisIntensity ?? 0) * 4);
        const seamQ = Math.round((prop.seamIntensity ?? (prop.resonanceSeam ? 1 : 0)) * 4);
        const vegStage = prop.vegetationStage ?? 'healthy';
        const showSeam = Boolean(prop.resonanceSeam && (prop.seamIntensity ?? 1) > 0.08);
        const sig = `${sev}:${prop.localImpactX ?? 0}:${prop.localImpactY ?? 0}:${prop.localImpactDir ?? 1}:${showSeam ? 1 : 0}:${resQ}:${debQ}:${seamQ}:${vegStage}`;
        if (this.damageSigByPropId.get(prop.id) !== sig) {
          this.damageSigByPropId.set(prop.id, sig);
          let dg = this.damageGroupByPropId.get(prop.id);
          if (!dg) {
            dg = new THREE.Group();
            dg.name = `DamageArt_${prop.targetId ?? prop.id}`;
            this.damageGroupByPropId.set(prop.id, dg);
            // Attach to world scene (NOT scaled `vis.group`) so settled splinters,
            // rubble piles, and broken posts are never flattened on destruction!
            this.scene.add(dg);
          }
          dg.position.copy(vis.group.position);
          dg.rotation.y = vis.group.rotation.y;
          // Restore placeholder visibility for intact or procedural fallback; hide ONLY once authored GLB swaps in.
          vis.glowMesh.visible = true;
          this.damageArtwork.populate(dg, {
            materialId: prop.materialId ?? 4,
            severity: sev,
            seed: prop.scarSeed ?? prop.id,
            localImpactX: prop.localImpactX,
            localImpactY: prop.localImpactY,
            localImpactDir: prop.localImpactDir,
            resonanceSeam: showSeam,
            debrisIntensity: prop.debrisIntensity,
            residueIntensity: prop.residueIntensity,
          });
          // Progressively swap in approved authored Foundry GLB (Art Pass I Timber/Stone + Art Pass II Crystal/Iron/Bronze/Vegetation)
          if (this.useAuthoredDamage) {
            const matId = prop.materialId ?? 4;
            let structSpec = null;
            let debrisSpec = null;
            if (sev !== 'intact' && (matId === 1 || matId === 4)) {
              structSpec = resolveStructuralVariant(matId, sev);
              debrisSpec =
                sev === 'destroyed' && (prop.debrisIntensity ?? 1) > 0.02
                  ? resolveDebrisVariant(matId, prop.scarSeed ?? prop.id)
                  : null;
            } else if (matId === 11 && (vegStage === 'desiccated' || vegStage === 'flattened' || vegStage === 'disturbed')) {
              // Vegetation resolves from authoritative environmental stage, NOT structural damage!
              structSpec = resolveArtPassIIVariant(
                11,
                vegStage === 'desiccated' ? 'severe' : 'moderate'
              );
            } else if (sev !== 'intact' && (matId === 5 || matId === 6 || matId === 13)) {
              // Iron (5) and Bronze (6) remain strictly separate materials; Crystal (13) uses chipped/fractured.
              structSpec = resolveArtPassIIVariant(matId, sev);
            }
            const capturedSig = sig;
            const capturedPropId = prop.id;
            const targetGroup = dg;
            const placeholderMesh = vis.glowMesh;
            if (structSpec) {
              void Promise.all([
                this.foundryDamageLoader.loadParsedVariant(structSpec),
                debrisSpec ? this.foundryDamageLoader.loadParsedVariant(debrisSpec) : Promise.resolve(null),
              ]).then(([structMesh, debrisMesh]) => {
                if (!structMesh || this.damageSigByPropId.get(capturedPropId) !== capturedSig) return;
                placeholderMesh.visible = false;
                targetGroup.clear();
                targetGroup.add(structMesh);
                if (debrisMesh) targetGroup.add(debrisMesh);
              });
            }
          }
        } else {
          const dg = this.damageGroupByPropId.get(prop.id);
          if (dg) {
            dg.position.copy(vis.group.position);
            dg.rotation.y = vis.group.rotation.y;
          }
        }
        const rMat = vis.glowMesh.material as THREE.MeshStandardMaterial;
        const isTimber = prop.materialId === 4;
        const isStone = prop.materialId === 1;
        const isBronze = prop.materialId === 6;
        const isVeg = prop.materialId === 11;
        const isCrystal = prop.materialId === 13;
        if (isVeg) {
          if (vegStage === 'desiccated' || vegStage === 'flattened') {
            vis.group.scale.set(1.06, 0.72, 1.06);
            rMat.color.setHex(0xb45309);
            rMat.emissiveIntensity = 0.08;
          } else if (vegStage === 'disturbed') {
            vis.group.scale.set(1.03, 0.84, 1.03);
            rMat.color.setHex(0x84cc16);
            rMat.emissiveIntensity = 0.04;
          } else if (vegStage === 'recovering') {
            vis.group.scale.set(1.01, 0.92, 1.01);
            rMat.color.setHex(0x4ade80);
            rMat.emissiveIntensity = 0.02;
          } else {
            vis.group.scale.set(1, 1, 1);
            rMat.color.setHex(0x22c55e);
            rMat.emissiveIntensity = 0.02;
          }
        } else if (prop.materialState === 'fractured' || prop.opened) {
          vis.group.scale.set(1.08, 0.18, 1.08);
          rMat.color.setHex(0x64748b);
          rMat.emissiveIntensity = 0;
        } else if (prop.materialState === 'conducting') {
          vis.group.scale.set(1.04, 1.04, 1.04);
          rMat.color.setHex(0x93c5fd);
          rMat.emissive.setHex(0x3b82f6);
          rMat.emissiveIntensity = 0.42 + Math.sin(t * 9.0 + prop.id) * 0.18 + (prop.hitFlash > 0 ? 0.5 : 0);
        } else if (prop.materialState === 'amplifying') {
          vis.group.scale.set(1.06, 1.06, 1.06);
          rMat.color.setHex(0xfde68a);
          rMat.emissive.setHex(0xf59e0b);
          rMat.emissiveIntensity = 0.46 + Math.sin(t * 7.5 + prop.id) * 0.16;
        } else if (prop.materialState === 'desiccated') {
          vis.group.scale.set(0.92, 0.9, 0.92);
          rMat.color.setHex(0x9c7f41);
          rMat.emissive.setHex(0xb45309);
          rMat.emissiveIntensity = 0.14;
        } else if (prop.materialState === 'charged') {
          vis.group.scale.set(1.08, 1.08, 1.08);
          vis.glowMesh.rotation.y = t * 2.4;
          rMat.color.setHex(0x7dd3fc);
          rMat.emissive.setHex(0x22d3ee);
          rMat.emissiveIntensity = 0.65 + Math.sin(t * 6.0 + prop.id) * 0.22;
        } else if (prop.materialState === 'brittle') {
          vis.group.scale.set(1, 1, 1);
          rMat.color.setHex(isStone ? 0xcbd5e1 : 0xbde7f5);
          rMat.emissive.setHex(isStone ? 0xf59e0b : 0x38bdf8);
          rMat.emissiveIntensity = 0.28 + Math.sin(t * 5.2 + prop.id) * 0.1 + (prop.hitFlash > 0 ? 0.55 : 0);
        } else {
          const sev = prop.damageSeverity ?? 'intact';
          const tiltSign = ((prop.scarSeed ?? prop.id) % 2 === 0 ? 1 : -1);
          const sevTilt =
            sev === 'minor' ? 0.03 * tiltSign : sev === 'moderate' ? 0.08 * tiltSign : sev === 'severe' ? 0.14 * tiltSign : 0;
          const sevScaleY =
            sev === 'minor' ? 0.98 : sev === 'moderate' ? 0.93 : sev === 'severe' ? 0.84 : 1.0;
          vis.group.scale.set(1, sevScaleY, 1);
          vis.group.rotation.z = sevTilt;
          if (isCrystal) vis.glowMesh.rotation.y = t * 0.9;
          const defaultIron = prop.transmutable === false ? 0x373c44 : 0x526072;
          const baseHex = isTimber
            ? 0x7b5230
            : isStone
              ? 0x6f6c63
              : isBronze
                ? 0xb8863b
                : isVeg
                  ? 0x3b7a3d
                  : isCrystal
                    ? 0x38bdf8
                    : defaultIron;
          // Progressive matte Battle Scars (no permanent glowing effect after expiry!)
          const scarHex =
            sev === 'severe'
              ? isTimber ? 0x4b311e : 0x4a4842
              : sev === 'moderate'
                ? isTimber ? 0x5f3e24 : 0x5b5850
                : prop.resonanceSeam
                  ? isTimber ? 0x8d8980 : 0x858a90
                  : baseHex;
          rMat.color.setHex(scarHex);
          rMat.emissiveIntensity = isCrystal ? 0.22 : prop.hitFlash > 0 ? 0.45 : 0;
        }
      }
      if (prop.kind === 'tollBell' && vis.pivotGroup) {
        const strikeAmp = prop.hitFlash > 0 ? Math.min(0.62, prop.hitFlash * 0.28) : 0.04;
        const freq = prop.hitFlash > 0 ? 11.5 : 2.1;
        vis.pivotGroup.rotation.z = Math.sin(t * freq + prop.id) * strikeAmp;
        if (vis.glowMesh && vis.glowMesh instanceof THREE.Mesh) {
          const bMat = vis.glowMesh.material as THREE.MeshStandardMaterial;
          bMat.emissiveIntensity = prop.hitFlash > 0 ? 0.85 : 0.22 + Math.sin(t * 2.6) * 0.08;
        }
      }
      if (prop.kind === 'chest' && vis.lidMesh) {
        vis.lidMesh.rotation.x = prop.opened ? -1.1 : 0;
        vis.lidMesh.position.y = prop.opened ? 0.68 : 0.56;
        vis.lidMesh.position.z = prop.opened ? -0.26 : 0;
      }
      if ((prop.kind === 'relic' || prop.kind === 'bellCache') && vis.glowMesh) {
        vis.glowMesh.rotation.y = t * 2.4;
        vis.glowMesh.position.y = 1.0 + Math.sin(t * 3.8) * 0.14;
      }
      if ((prop.kind === 'campfire' || prop.kind === 'campHearth' || prop.kind === 'forgeStation') && vis.glowMesh) {
        const sc = 0.85 + Math.sin(t * 14 + prop.id) * 0.16;
        vis.glowMesh.scale.set(sc, sc * 1.15, sc);
      }
      if (prop.kind === 'bellKiln' && vis.glowMesh) {
        vis.glowMesh.rotation.y = t * 2.2;
        vis.glowMesh.position.y = 1.08 + Math.sin(t * 3.4) * 0.1;
      }
      if (prop.kind === 'outpostBoard' && vis.glowMesh) {
        vis.glowMesh.rotation.y = t * 1.8;
      }
      if (prop.kind === 'trainingDummy' && vis.pivotGroup) {
        const wob = prop.wobbleTimer ?? 0;
        vis.pivotGroup.rotation.z =
          wob > 0 ? Math.sin(wob * 28) * Math.min(0.45, wob * 0.65) : Math.sin(t * 1.2) * 0.015;
      }
    }

    // 7b. Update 2.5D Salvage Camp NPCs & Resting Party Companions
    const activeNpcIds = new Set<string>();
    for (const npc of state.campNpcs ?? []) {
      activeNpcIds.add(npc.id);
      let entry = this.npcMeshes.get(npc.id);
      const tex = npc.isHero
        ? getHeroSpriteTexture(
            npc.kind as HeroId,
            (['idle0', 'idle1', 'idle2', 'idle3'] as HeroFrameKey[])[
              Math.floor(t * 3.4 + npc.x * 0.01) % 4
            ],
            '#d9a441'
          )
        : getNpcSpriteTexture(
            npc.kind as CampNpcKind,
            Math.floor(t * 2.4 + npc.x * 0.01) % 2
          );
      if (!entry) {
        const mat = new THREE.MeshStandardMaterial({
          map: tex,
          color: new THREE.Color(0xc8c3bc),
          emissiveMap: tex,
          emissive: new THREE.Color(0xffffff),
          emissiveIntensity: 0.04,
          envMapIntensity: 0.02,
          alphaTest: 0.45,
          side: THREE.DoubleSide,
          roughness: 0.98,
          metalness: 0.0,
        });
        const mesh = new THREE.Mesh(this.unitPlaneGeo, mat);
        mesh.castShadow = this.shadowsEnabled();
        const shadow = new THREE.Mesh(this.shadowDiscGeo, this.shadowDiscMat);
        shadow.rotation.x = -Math.PI / 2;
        this.scene.add(mesh, shadow);
        entry = { mesh, mat, shadow };
        this.npcMeshes.set(npc.id, entry);
      } else if (entry.mat.map !== tex) {
        entry.mat.map = tex;
        entry.mat.emissiveMap = tex;
        entry.mat.needsUpdate = true;
      }

      const nx3 = this.to3dX(npc.x);
      const ny3 = this.to3dY(npc.y);
      const nz3 = this.to3dZ(npc.z);
      const isIndoorNpc = npc.z < -180;
      entry.mat.emissiveIntensity = isIndoorNpc ? 0.12 : 0.04;
      if (npc.isHero) {
        entry.mesh.scale.set(2.88, 2.64, 1);
        entry.mesh.position.set(nx3 + 0.18 * npc.facing, ny3 + 1.24, nz3 + 0.04);
      } else {
        entry.mesh.scale.set(2.4, 2.28, 1);
        entry.mesh.position.set(nx3 + 0.12 * npc.facing, ny3 + 1.12, nz3 + 0.04);
      }
      entry.mesh.rotation.y = npc.facing < 0 ? Math.PI : 0;
      entry.shadow.position.set(nx3, Math.max(0.04, ny3 + 0.04), nz3);
      entry.shadow.scale.set(0.95, 0.48, 1);
    }
    for (const [id, entry] of this.npcMeshes.entries()) {
      if (!activeNpcIds.has(id)) {
        this.scene.remove(entry.mesh, entry.shadow);
        entry.mat.dispose();
        this.npcMeshes.delete(id);
      }
    }

    // 8. Update Projectiles (Glowing Arrows, Crossbow Bolts, Echo Bells & Embers!)
    this.syncPoolCount(this.projPool, state.projectiles.length, () => {
      const mat = new THREE.MeshBasicMaterial({ color: 0x86efac });
      const mesh = new THREE.Mesh(this.projArrowGeo, mat);
      this.scene.add(mesh);
      return { mesh, mat };
    });
    for (let i = 0; i < this.projPool.length; i++) {
      const slot = this.projPool[i];
      if (i < state.projectiles.length) {
        const pr = state.projectiles[i];
        slot.mesh.visible = true;
        const isLinear = pr.kind === 'arrow' || pr.kind === 'bolt';
        slot.mesh.geometry = isLinear ? this.projArrowGeo : this.projOrbGeo;
        slot.mat.color.set(pr.color);
      const prS = this.to3dX(pr.x);
      const prFrame = this.stagePath.sample(prS);
      const prPos = this.pathPos(prS, this.to3dY(pr.y), this.to3dZ(pr.z ?? 0) + 0.12, this.tmpPathPos2);
      slot.mesh.position.set(prPos.x, prPos.y, prPos.z);
      if (isLinear) {
        slot.mesh.rotation.order = 'YXZ';
        slot.mesh.rotation.set(0, prFrame.yaw, Math.atan2(-pr.vy, pr.vx));
        slot.mesh.scale.set(pr.kind === 'bolt' ? 1.45 : 1.25, 1.0, 1.0);
      } else {
        slot.mesh.rotation.set(t * 6, t * 8, 0);
        const sc = Math.max(0.75, pr.radius / 9.5);
        slot.mesh.scale.set(sc, sc, sc);
      }
      } else {
        slot.mesh.visible = false;
      }
    }

    // 9. Update Salvage Orbs
    this.syncPoolCount(this.orbPool, state.orbs.length, () => {
      const mat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      this.scene.add(mesh);
      return { mesh, mat };
    });
    for (let i = 0; i < this.orbPool.length; i++) {
      const slot = this.orbPool[i];
      if (i < state.orbs.length) {
        const orb = state.orbs[i];
        slot.mesh.visible = true;
        slot.mat.color.setHex(orb.hue === 'amber' ? 0xfbbf24 : orb.hue === 'silver' ? 0x5eead4 : 0xfb7185);
        const orbPos = this.simToWorld(orb.x, orb.y, orb.z ?? 0, this.tmpPathPos2, 0, 0.1);
        slot.mesh.position.set(orbPos.x, orbPos.y, orbPos.z);
        slot.mesh.rotation.y = t * 5 + orb.id;
        slot.mesh.scale.setScalar(1.35);
      } else {
        slot.mesh.visible = false;
      }
    }

    // 10. Update Ground Loot Drops (gear sprite and rarity beam)
    this.syncPoolCount(this.lootPool, state.groundLoot.length, () => {
      const group = new THREE.Group();
      const icon = new THREE.Sprite(new THREE.SpriteMaterial({ alphaTest: 0.4 }));
      icon.position.y = 0.51;
      icon.scale.set(1.05, 1.05, 1);
      const beamMat = new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const beam = new THREE.Mesh(this.lootBeamGeo, beamMat);
      beam.position.y = 1.4;
      group.add(icon, beam);
      this.scene.add(group);
      return { group, icon, beamMat };
    });
    for (let i = 0; i < this.lootPool.length; i++) {
      const slot = this.lootPool[i];
      if (i < state.groundLoot.length) {
        const drop = state.groundLoot[i];
        const style = RARITY_COLORS[drop.item.rarity];
        slot.group.visible = true;
        const key = drop.item.slot + drop.item.rarity;
        let texture = this.lootTextures.get(key);
        if (!texture) {
          const canvas = document.createElement('canvas');
          drawGearArt(canvas, drop.item.slot, drop.item.rarity);
          texture = new THREE.CanvasTexture(canvas);
          texture.magFilter = THREE.NearestFilter;
          texture.colorSpace = THREE.SRGBColorSpace;
          this.lootTextures.set(key, texture);
        }
        if (slot.icon.material.map !== texture) {
          slot.icon.material.map = texture;
          slot.icon.material.needsUpdate = true;
        }
        slot.beamMat.color.set(style.beam);
        const dropPos = this.simToWorld(
          drop.x,
          drop.y,
          drop.z ?? 0,
          this.tmpPathPos2,
          Math.sin(t * 4.5 + drop.id) * 0.08,
          0.14
        );
        slot.group.position.set(dropPos.x, dropPos.y, dropPos.z);
        slot.group.rotation.y = t * 1.4;
      } else {
        slot.group.visible = false;
      }
    }

    // 11. Update Combat Particles (Sparks, Embers, Dust)
    this.syncPoolCount(this.particlePool, state.particles.length, () => {
      const mat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.9 });
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      this.scene.add(mesh);
      return { mesh, mat };
    });
    for (let i = 0; i < this.particlePool.length; i++) {
      const slot = this.particlePool[i];
      if (i < state.particles.length) {
        const pt = state.particles[i];
        slot.mesh.visible = true;
        slot.mat.color.set(pt.color);
        slot.mat.opacity = Math.max(0, Math.min(1, pt.life / pt.maxLife));
        const ptPos = this.simToWorld(pt.x, pt.y, pt.z ?? 0, this.tmpPathPos2, 0, 0.16);
        slot.mesh.position.set(ptPos.x, ptPos.y, ptPos.z);
        if (pt.kind === 'shard') {
          slot.mesh.rotation.set(pt.rot || 0, (pt.rot || 0) * 1.4, pt.rot || 0);
          slot.mesh.scale.set(pt.size * 0.26, pt.size * 0.14, pt.size * 0.2);
        } else {
          const s =
            pt.kind === 'ring' || pt.kind === 'bellWave'
              ? (1 - pt.life / pt.maxLife) * (pt.kind === 'bellWave' ? 4.6 : 2.4) + 0.5
              : pt.size * 0.18;
          slot.mesh.scale.setScalar(s);
        }
      } else {
        slot.mesh.visible = false;
      }
    }

    // 11b. Pass III: Consume Authoritative EnvironmentalState (weather + moisture + impacts) & step destruction pool
    if (state.envState) {
      const simWeather = state.envState.getWeather();
      if (simWeather !== this.weather) {
        this.setWeather(simWeather);
      }
      const envMoisture = state.envState.getAmbientMoisture();
      this.volumetricBenchmarkRenderer?.setWeatherMoisture(envMoisture);
      this.voxelDestruction?.setWeatherMoisture(envMoisture);
      const envStats = state.envState.getStats();
      this.lastEnvStats.activeCells = envStats.activeCells;
      this.lastEnvStats.scorchedCells = envStats.scorchedCells;

      const impacts = state.envState.drainImpacts();
      if (this.voxelDestruction && impacts.length > 0) {
        for (const imp of impacts) {
          const wp = this.simToWorld(imp.simX, imp.simY, imp.simZ, this.tmpPathPos2);
          if (imp.kind === 'fire' || imp.kind === 'bell') {
            this.voxelDestruction.addScorchMark(wp, Math.min(1.6, imp.radiusPx * WORLD_SCALE * 0.4), Math.max(0, wp.y));
          }
          this.voxelDestruction.applyAreaImpact(
            wp,
            Math.max(1.4, imp.radiusPx * WORLD_SCALE * 0.75),
            { x: imp.impulseX, y: imp.impulseY, z: imp.impulseZ },
            t,
            0.22
          );
        }
      }
    }

    if (this.voxelDestruction) {
      for (let i = 0; i < state.slashArcs.length; i++) {
        const arc = state.slashArcs[i];
        if (arc.life > arc.maxLife * 0.6) {
          const arcPos = this.simToWorld(arc.x, arc.y, arc.z ?? 0, this.tmpPathPos2);
          const radius = Math.max(1.3, (arc.radiusX * WORLD_SCALE) * 0.95);
          this.voxelDestruction.applyAreaImpact(
            arcPos,
            radius,
            { x: pFrame.tx * arc.facing * 2.8, y: 2.9, z: pFrame.tz * arc.facing * 2.8 + 1.0 },
            t,
            0.22
          );
        }
      }
      this.voxelDestruction.update(rawDt);
    }

    // 12. Render 3D WebGL Scene. Post profile decides composer vs direct:
    // Potato/Low skip bloom + tilt-shift entirely; Balanced is bloom-only;
    // High is the full authored chain.
    this.performanceFrameCount += 1;
    const nowPerf = performance.now();
    if (this.lastFramePerfMs > 0) {
      const dtMs = nowPerf - this.lastFramePerfMs;
      if (dtMs > 0.5 && dtMs < 250) {
        this.perfFrameSamples.push(dtMs);
        if (this.perfFrameSamples.length > 120) this.perfFrameSamples.shift();
      }
    }
    this.lastFramePerfMs = nowPerf;
    this.evaluateAutoStepDown(nowPerf);

    this.renderer.info.reset();
    if (
      this.composer &&
      !this.isSoftwareGl &&
      this.performanceResolution.config.postProcessing !== 'off'
    ) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
    this.lastRenderCalls = this.renderer.info.render.calls;
    this.lastRenderTriangles = this.renderer.info.render.triangles;

    if (this.benchmarkRecorder && this.benchmarkRecorder.isRecording() && this.lastFramePerfMs > 0) {
      const sampleMs = this.perfFrameSamples.length > 0 ? this.perfFrameSamples[this.perfFrameSamples.length - 1] : 0;
      const perfMem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
      const heapUsedMb = perfMem ? perfMem.usedJSHeapSize / (1024 * 1024) : null;
      this.benchmarkRecorder.sample({
        frameMs: sampleMs,
        drawCalls: this.lastRenderCalls,
        triangles: this.lastRenderTriangles,
        geometries: this.renderer.info.memory.geometries,
        textures: this.renderer.info.memory.textures,
        heapUsedMb,
      });
    }

    // 13. Render Crisp Unblurred 2D Overlay (Aiming Reticle, Slash Arcs, Enemy HP, Loot Labels, Damage Numbers)
    this.render2dOverlay(state);
  }

  /**
   * Project Volumetric — Art Pass II Full Mossbound Tollhouse Benchmark Composition.
   *
   * Replaces repetitive primitive archways across the ENTIRE curved Tollhouse corridor
   * using the 27-asset Architectural & Environmental Storytelling Library organized into
   * 5 distinct handcrafted landmarks, plus 4 localized destructible pillars and live
   * Alina Approach A (Hi-Bit Sprite) vs Approach C (Voxel Rig) comparison (`F10`).
   */
  /**
   * Lazy stage landmark + Meshy world-prop dressing for every stage.
   * Previously landmark loading lived inside the Tollhouse volumetric benchmark,
   * so non-Tollhouse landmarks never loaded in their own stages (fixed 2026-12-23).
   */
  private loadWorldDressing(len: number) {
    // Project Foundry Art Pass III: lazy stage-specific static landmark placed ON the bending stagePath!
    void this.foundryLandmarkLoader.loadForStage(this.stage.id).then((loaded) => {
      if (!loaded || this.disposed) return;
      if (this.activeLandmarkGroup) this.scene.remove(this.activeLandmarkGroup);
      const { spec, scene: g } = loaded;
      const s = len * spec.worldXFraction;
      const f = this.stagePath.sample(s);
      const wp = this.pathPos(s, 0, spec.worldZ);
      const rawBox = new THREE.Box3().setFromObject(g);
      const baseY = Number.isFinite(rawBox.min.y) ? -rawBox.min.y * spec.scale : 0;
      g.name = `Landmark_${spec.assetId}`;
      g.position.set(wp.x, baseY, wp.z);
      g.rotation.y = f.yaw + spec.rotationY;
      g.scale.setScalar(spec.scale);
      this.activeLandmarkGroup = g;
      this.scene.add(g);
    });
    // Meshy world-item dressing (camp props / vegetation), presentation only.
    void this.foundryPropLoader.loadForStage(this.stage.id).then((loaded) => {
      if (this.disposed || loaded.length === 0) return;
      if (this.activeWorldPropGroup) this.scene.remove(this.activeWorldPropGroup);
      const group = new THREE.Group();
      group.name = 'WorldPropDressing';
      for (const { spec, scene: g } of loaded) {
        const s = len * spec.worldXFraction;
        const f = this.stagePath.sample(s);
        const wp = this.pathPos(s, 0, spec.worldZ);
        const rawBox = new THREE.Box3().setFromObject(g);
        const baseY = Number.isFinite(rawBox.min.y) ? -rawBox.min.y * spec.scale : 0;
        g.name = `WorldProp_${spec.assetId}`;
        g.position.set(wp.x, baseY, wp.z);
        g.rotation.y = f.yaw + spec.rotationY;
        g.scale.setScalar(spec.scale);
        group.add(g);
      }
      this.activeWorldPropGroup = group;
      this.scene.add(group);
    });

  }

  private buildTollhouseVolumetricBenchmark() {
    const lib = getTollhouseVoxelLibrary();
    const arch = getTollhouseArchitectureKit();
    const story = getTollhouseStoryProps();
    const vr = new VoxelRenderer('MossboundVolumetricBenchmark');
    const cast = this.shadowsEnabled();
    const recv = this.shadowsEnabled();
    const len = this.worldLen3d;

    const placeOnPath = (
      asset: typeof lib.stoneWall,
      s: number,
      y: number,
      lat: number,
      localRotY = 0,
      scale = 1,
      castS = cast,
      recvS = recv
    ): VoxelPlacement => {
      const f = this.stagePath.sample(s);
      const wp = this.pathPos(s, y, lat);
      return {
        asset,
        position: [wp.x, wp.y, wp.z],
        rotationY: f.yaw + localRotY,
        scale,
        castShadow: castS,
        receiveShadow: recvS,
      };
    };

    const placements: VoxelPlacement[] = [];

    // 1. Non-repeating Rear Ruin Elevation with organic vista breaks (reduces repetitive arch/pillar cadence!)
    const secretAlcoveS = len * 0.45;
    const rearSequence = [
      // Landmark I: Broken Outer Tollgate (tight guard cluster opening to sunlit vista!)
      { s: 4.0, asset: arch.walls[0], lat: -4.2, rot: 0 },
      { s: 10.6, asset: arch.intactArches[0], lat: -4.1, rot: 0 },
      { s: 17.4, asset: arch.constructedGuardWall, lat: -4.2, rot: 0 },
      // Scenic vista gap 22..29m framing distant layered alpine silhouettes!
      // Landmark II: Overturned Caravan Bend (+28° curve)
      { s: 29.8, asset: arch.damagedWalls[3], lat: -4.2, rot: 0 },
      { s: 36.8, asset: arch.intactArches[1], lat: -4.1, rot: 0 },
      { s: 43.2, asset: arch.walls[3], lat: -4.2, rot: 0 },
      // Landmark III: Sunken Viaduct & Watchman's Stand (-22° counter-bend, irregular ruin spacing)
      { s: 57.6, asset: arch.brokenArches[1], lat: -4.15, rot: 0 },
      { s: 65.2, asset: arch.damagedWalls[0], lat: -4.2, rot: 0 },
      // Open overgrown valley view 69..75m
      { s: 76.2, asset: arch.brokenArches[2], lat: -4.1, rot: 0 },
      // Landmark IV: Inner Toll-Master's Courtyard (+20° approach to road-straddling Exit Gatehouse)
      { s: 83.4, asset: arch.constructedGuardWall, lat: -4.2, rot: Math.PI },
      { s: 91.2, asset: arch.intactArches[2], lat: -4.1, rot: 0 },
      { s: 98.4, asset: arch.damagedWalls[1], lat: -4.2, rot: 0 },
      { s: 108.4, asset: arch.damagedWalls[2], lat: -4.2, rot: 0 },
    ];

    for (const item of rearSequence) {
      if (item.s > len - 7.5) continue;
      if (Math.abs(item.s - secretAlcoveS) < 3.4) continue; // Keep concealed postern door flush & unblocked!
      placements.push(placeOnPath(item.asset, item.s, 0, item.lat, item.rot));
    }

    // Flank the concealed ground-level secret postern door (~45% len) tightly with stepped & overgrown stone walls
    if (secretAlcoveS > 12 && secretAlcoveS < len - 12) {
      placements.push(placeOnPath(arch.walls[4], secretAlcoveS - 3.9, 0, -4.1, 0));
      placements.push(placeOnPath(arch.walls[5], secretAlcoveS + 3.9, 0, -4.1, Math.PI));
    }

    // 2. Irregularly Grouped Architectural Pillars (avoids mechanical picket-fence rhythm)
    const pillarSpots = [
      { s: 7.1, asset: arch.pillars[2], rot: 0.2 },
      { s: 14.5, asset: arch.pillars[0], rot: 0 },
      { s: 33.0, asset: arch.pillars[1], rot: 0 },
      { s: 47.2, asset: arch.pillars[2], rot: 2.1 },
      { s: 61.5, asset: arch.pillars[3], rot: 0.7 },
      { s: 87.2, asset: arch.pillars[0], rot: 0 },
      { s: 102.4, asset: arch.pillars[2], rot: 1.6 },
    ];
    for (const ps of pillarSpots) {
      if (ps.s < len - 7 && Math.abs(ps.s - secretAlcoveS) > 3.2) {
        placements.push(placeOnPath(ps.asset, ps.s, 0, -3.25, ps.rot));
      }
    }

    // 3. 5 Environmental Storytelling Vignettes (unmistakably an abandoned Aressian tollhouse!)
    // Landmark I: Outer Tollgate (broken toll barrier, halted merchant cart, carved edict relief, cracked bronze chime)
    placements.push(placeOnPath(story.tollBarrier, 5.4, 0, -2.75, 0.14));
    placements.push(placeOnPath(lib.abandonedCart, 8.2, 0, -2.95, 0.22));
    placements.push(placeOnPath(arch.carvedRelief, 12.2, 0.25, -3.55, 0));
    placements.push(placeOnPath(lib.bronzeArtifact, 14.9, 0, -2.95, -0.18));
    placements.push(placeOnPath(story.barrelSackCluster, 18.8, 0, -3.05, 0.4));

    // Landmark II: Overturned Caravan Bend (crooked Silvervein signpost, coin scales & trade ledger desk, cargo spill)
    if (len > 48) {
      placements.push(placeOnPath(story.damagedSignpost, 26.8, 0, -2.9, -0.15));
      placements.push(placeOnPath(story.coinScalesDesk, 36.8, 0, -3.15, 0.08));
      placements.push(placeOnPath(story.barrelSackCluster, 39.2, 0, -2.95, -0.55));
      placements.push(placeOnPath(lib.abandonedCart, 44.5, 0, -3.0, 2.85));
    }

    // Landmark III: Sunken Viaduct & Watchman's Stand (worn stone stairs, discarded halberd & cleft buckler)
    if (len > 74) {
      placements.push(placeOnPath(arch.stairs, 59.5, 0, -3.45, 0));
      placements.push(placeOnPath(story.discardedGear, 65.2, 0, -2.95, -0.25));
      placements.push(placeOnPath(arch.collapsedSection, 72.8, 0, -3.35, 0.2));
    }

    // Landmark IV: Inner Toll Courtyard before Gatehouse (second broken barrier, trade desk, relief, rubble)
    if (len > 96) {
      placements.push(placeOnPath(story.tollBarrier, 84.8, 0, -2.85, -0.18));
      placements.push(placeOnPath(story.barrelSackCluster, 92.4, 0, -3.0, 1.1));
      placements.push(placeOnPath(arch.collapsedSection, 100.8, 0, -3.4, -0.35));
    }

    // 4. Non-Uniform Masonry Threshold Slabs & Drainage Culverts (breaks up repetitive floor cadence!)
    const floorOffsets = [5.4, 13.0, 22.8, 32.2, 41.0, 54.6, 66.8, 79.4, 90.2, 102.6];
    for (let fi = 0; fi < floorOffsets.length; fi++) {
      const fs = floorOffsets[fi];
      if (fs >= len - 8) continue;
      const floorAsset = fi % 3 === 1 ? arch.drainageCulvert : arch.floors[fi % arch.floors.length];
      placements.push(placeOnPath(floorAsset, fs, -0.05, -2.35, (fi % 2) * Math.PI, 1, false, recv));
    }

    // 5. Rubble Clusters + Biome-Aware Vegetation (ferns, wildflowers, fallen mossy branches, low foreground framing)
    for (let rs = 2.6, ri = 0; rs < len - 7; rs += 11.4, ri++) {
      if (Math.abs(rs - secretAlcoveS) < 3.0) continue;
      placements.push(placeOnPath(lib.rubblePile, rs, 0, -3.35, (ri * 1.45) % 6.28));
    }
    for (let vs = 4.6, vi = 0; vs < len - 6; vs += 5.4, vi++) {
      const vegAsset =
        vi % 3 === 0 ? story.wildflowerFern : vi % 3 === 1 ? lib.mossCluster : story.fallenBranch;
      placements.push(placeOnPath(vegAsset, vs, 0, -3.28, (vi * 1.1) % 6.28, 1, false, recv));
      // Low foreground framing accents along the front stone retaining parapet (strictly below combat height!)
      if (vi % 2 === 0) {
        const fgAsset = vi % 4 === 0 ? story.wildflowerFern : lib.mossCluster;
        placements.push(placeOnPath(fgAsset, vs + 1.5, -0.18, 3.68, (vi * 1.9) % 6.28, 0.78, false, recv));
      }
    }

    vr.populate(placements);
    this.scene.add(vr.root);
    this.volumetricBenchmarkRenderer = vr;

    // Phase D: Register 4 localized destructible fractured limestone cover pillars along the curved Tollhouse
    if (!this.voxelDestruction) {
      this.voxelDestruction = new VoxelDestructionSystem(cast);
      this.scene.add(this.voxelDestruction.root);
    }
    for (const spec of [
      { id: 'tollhouse_dpillar_1', s: 9.4, lat: -2.25, rot: 0.3 },
      { id: 'tollhouse_dpillar_2', s: 17.6, lat: -2.2, rot: 1.7 },
      { id: 'tollhouse_dpillar_3', s: 33.8, lat: -2.25, rot: 2.5 },
      { id: 'tollhouse_dpillar_4', s: 68.4, lat: -2.2, rot: 0.9 },
    ]) {
      if (spec.s > len - 8) continue;
      const f = this.stagePath.sample(spec.s);
      const wp = this.pathPos(spec.s, 0, spec.lat);
      this.voxelDestruction.addDestructible({
        id: spec.id,
        template: lib.destructiblePillar,
        position: [wp.x, wp.y, wp.z],
        rotationY: f.yaw + spec.rot,
        castShadow: cast,
        receiveShadow: recv,
        groundY: 0,
      });
    }

    // Project Foundry (Phase 6): Coexisting Blender Architecture & Vegetation Benchmarks
    this.loadTollhouseFoundryBenchmarks(len, cast, recv);
    this.volumetricBenchmarkAvailable = true;
    this.setVolumetricBenchmark(resolveInitialVolumetricEnabled(), false);

    if (typeof window !== 'undefined') {
      (window as unknown as Record<string, unknown>).__VOLUMETRIC_DEBUG__ = {
        getTelemetry: () => this.getBenchmarkTelemetry(),
        setEnabled: (enabled: boolean) => this.setVolumetricBenchmark(enabled, true),
        toggle: () => this.setVolumetricBenchmark(!this.volumetricBenchmarkEnabled, true),
        cycleAlinaMode: () => this.cycleAlinaComparisonMode(),
        setAlinaMode: (m: CharacterRenderMode) => this.setAlinaComparisonMode(m),
        toggleInspectCamera: () => this.toggleInspectCamera(),
        benchmark: {
          start: (scenario?: string) => this.startBenchmarkRecording(scenario),
          stop: () => this.benchmarkRecorder?.stop() ?? null,
          clear: () => this.benchmarkRecorder?.clear(),
          getReport: () => this.benchmarkRecorder?.buildReport() ?? null,
          exportJson: () => this.benchmarkRecorder?.exportJson() ?? '{}',
          exportCsv: () => this.benchmarkRecorder?.exportCsv() ?? '',
        },
        updateInspectStudio: (patch: {
          active?: boolean;
          distance?: number;
          rotationDeg?: number;
          autoRotate?: boolean;
          lighting?: 'gameplay' | 'neutral';
          slowCombat?: boolean; previewAnim?: 'live' | 'idle' | 'run' | 'attack' | 'heavy1' | 'heavy2' | 'heavyFinisher' | 'dodge';
        }) => this.updateInspectStudio(patch),
        toggleGroundingDebug: () => this.toggleGroundingDebug(),
      };
    }
  }

  /**
   * Volume IV (Section 11): Controlled Volume III rollout to Ruin II (Twilight Watchtower).
   * Uses Watchtower-appropriate iron-braced pillars, arrow-slit rampart walls & fractured cover pillars
   * along Watchtower's distinct cliffside bend without copying Tollhouse's mossy forest palette.
   */
  private applyVoxelThemePalette(root: THREE.Object3D, theme: StageConfig['theme']) {
    const tintHex =
      theme === 'abbey'
        ? 0xd6e6e8
        : theme === 'kiln' || theme === 'scar'
          ? 0xe8d0bc
          : theme === 'granary'
            ? 0xe0e8d8
            : theme === 'caveApproach'
              ? 0xc8d2de
              : theme === 'watchtower'
                ? 0xdbe2eb
                : 0xffffff;
    const tint = new THREE.Color(tintHex);
    const seen = new Set<THREE.Material>();
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m instanceof THREE.MeshStandardMaterial && !seen.has(m)) {
            seen.add(m);
            if (m.userData.__baseVoxelColorHex === undefined) {
              m.userData.__baseVoxelColorHex = m.color.getHex();
            }
            m.color.setHex(Number(m.userData.__baseVoxelColorHex)).multiply(tint);
          }
        }
      }
    });
  }

  private buildStageVolumetricRollout(theme: StageConfig['theme']) {
    const lib = getTollhouseVoxelLibrary();
    const arch = getTollhouseArchitectureKit();
    const story = getTollhouseStoryProps();
    const vr = new VoxelRenderer(`${theme}VolumetricRollout`);
    const cast = this.shadowsEnabled();
    const recv = this.shadowsEnabled();
    const len = this.worldLen3d;

    const placeOnPath = (
      asset: typeof lib.stoneWall,
      s: number,
      y: number,
      lat: number,
      localRotY = 0,
      scale = 1
    ): VoxelPlacement => {
      const f = this.stagePath.sample(s);
      const wp = this.pathPos(s, y, lat);
      return {
        asset,
        position: [wp.x, wp.y, wp.z],
        rotationY: f.yaw + localRotY,
        scale,
        castShadow: cast,
        receiveShadow: recv,
      };
    };

    const stride =
      theme === 'abbey'
        ? 13.0
        : theme === 'kiln'
          ? 14.0
          : theme === 'granary'
            ? 15.0
            : theme === 'caveApproach'
              ? 16.5
              : 14.5;
    const rearLat = theme === 'caveApproach' ? -4.95 : -4.45;
    const placements: VoxelPlacement[] = [];

    // Deterministic theme-specific voxel rhythm along the curvilinear stagePath
    for (let s = 6.5, idx = 0; s < len - 10; s += stride, idx++) {
      // Leave organic vista breaks every 5th bay (stronger on caveApproach for Alderbrook silhouette)
      if (theme === 'caveApproach' && idx % 4 === 2) continue;

      if (theme === 'granary') {
        const wall = idx % 3 === 0 ? arch.walls[1] : idx % 3 === 1 ? arch.damagedWalls[1] : arch.walls[4];
        placements.push(placeOnPath(wall, s, 0, rearLat, 0));
        placements.push(placeOnPath(arch.pillars[idx % arch.pillars.length], s + 4.4, 0, -3.4, idx * 0.45));
        if (idx % 2 === 0) {
          placements.push(placeOnPath(story.barrelSackCluster, s + 2.1, 0, -2.55, idx * 0.7));
        }
      } else if (theme === 'abbey') {
        const wall = idx % 2 === 0 ? arch.walls[0] : arch.damagedWalls[0];
        placements.push(placeOnPath(wall, s, 0, rearLat, 0, 1.08));
        placements.push(placeOnPath(arch.pillars[2], s + 4.2, 0, -3.25, idx * 0.35, 1.12));
        if (idx % 2 === 1) {
          placements.push(placeOnPath(arch.drainageCulvert, s + 2.4, -0.05, -2.45, 0));
        }
      } else if (theme === 'kiln') {
        const wall = idx % 3 === 0 ? arch.walls[3] : idx % 3 === 1 ? arch.damagedWalls[2 % arch.damagedWalls.length] : arch.walls[5];
        placements.push(placeOnPath(wall, s, 0, rearLat, 0, 1.05));
        placements.push(placeOnPath(arch.pillars[3], s + 5.0, 0, -3.3, idx * 0.5, 1.08));
        if (idx % 3 === 0) {
          placements.push(placeOnPath(story.discardedGear, s + 1.8, 0, -2.6, idx * 0.4));
        }
      } else if (theme === 'caveApproach') {
        const wall = idx % 2 === 0 ? arch.damagedWalls[0] : arch.walls[4];
        placements.push(placeOnPath(wall, s, 0, rearLat, 0, 1.06));
        placements.push(placeOnPath(arch.pillars[1], s + 5.4, 0, -3.85, idx * 0.6));
        if (idx % 2 === 0) {
          placements.push(placeOnPath(story.fallenBranch, s + 2.6, 0, -2.9, idx * 0.9));
        }
        if (idx % 3 === 1) {
          placements.push(placeOnPath(story.wildflowerFern, s + 3.2, 0, -2.4, idx * 0.5));
        }
      } else {
        // watchtower default cadence
        const wall = idx % 3 === 0 ? arch.walls[2] : idx % 3 === 1 ? arch.damagedWalls[0] : arch.walls[5];
        placements.push(placeOnPath(wall, s, 0, rearLat, 0));
        placements.push(placeOnPath(arch.pillars[3], s + 4.8, 0, -3.35, idx * 0.6));
        if (idx % 2 === 0) {
          placements.push(placeOnPath(arch.drainageCulvert, s + 2.5, -0.05, -2.4, 0));
        }
      }
    }

    // Audit step 1 vista gap: drop rollout walls/pillars/props whose center
    // falls within 7 m of the stage landmark so the GLB reads unobstructed.
    // Destructible pillars (added below) are explicitly not filtered.
    const landmarkSpec = getLandmarkForStage(this.stage.id);
    const vistaPlacements = landmarkSpec
      ? placements.filter((p) => {
          const lp = this.pathPos(len * landmarkSpec.worldXFraction, 0, rearLat);
          const dx = p.position[0] - lp.x;
          const dz = p.position[2] - lp.z;
          return dx * dx + dz * dz > 49;
        })
      : placements;

    if (vistaPlacements.length > 0) {
      vr.populate(vistaPlacements);
      this.applyVoxelThemePalette(vr.root, theme);
      this.scene.add(vr.root);
      this.volumetricBenchmarkRenderer = vr;
    }

    if (!this.voxelDestruction) {
      this.voxelDestruction = new VoxelDestructionSystem(cast);
      this.scene.add(this.voxelDestruction.root);
    }
    const pillarStops = theme === 'abbey' ? [12.0, 30.0, 50.0, 68.0] : [11.5, 28.0, 52.0];
    for (const s of pillarStops) {
      if (s > len - 10) continue;
      const f = this.stagePath.sample(s);
      const wp = this.pathPos(s, 0, -2.25);
      this.voxelDestruction.addDestructible({
        id: `${theme}_dpillar_${s}`,
        template: lib.destructiblePillar,
        position: [wp.x, wp.y, wp.z],
        rotationY: f.yaw,
        castShadow: cast,
        receiveShadow: recv,
        groundY: 0,
      });
    }
    this.volumetricBenchmarkAvailable = true;
    this.volumetricBenchmarkEnabled = true;
  }

  /**
   * Project Foundry (Phase 6): Loads reusable Blender-authored Architecture (`tollhouse_waystone_arch`)
   * and Vegetation (`mossbound_cypress_pine`) via cached `FoundryAssetRegistry` to coexist cleanly
   * alongside the Mossbound Tollhouse voxel world and voxel destruction system.
   */
  private loadTollhouseFoundryBenchmarks(len: number, cast: boolean, recv: boolean) {
    const group = new THREE.Group();
    group.name = 'MossboundFoundryBenchmarks';
    this.scene.add(group);
    this.foundryEnvGroup = group;

    const archPlacements = [
      { s: 23.6, lat: -4.05, rot: 0, scale: 1.0 },
      { s: 71.0, lat: -4.05, rot: 0.08, scale: 1.0 },
    ];
    for (const ap of archPlacements) {
      if (ap.s > len - 9) continue;
      void foundryAssetRegistry
        .instantiateWithFallback(
          'tollhouse_waystone_arch',
          () => {
            const fb = new THREE.Mesh(
              new THREE.BoxGeometry(2.2, 3.1, 0.5),
              new THREE.MeshStandardMaterial({ color: 0x8a857b, roughness: 0.9 })
            );
            fb.position.y = 1.55;
            return fb;
          },
          { castShadow: cast, receiveShadow: recv, skinned: false }
        )
        .then((inst) => {
          if (this.disposed) {
            inst.release();
            return;
          }
          const f = this.stagePath.sample(ap.s);
          const wp = this.pathPos(ap.s, 0, ap.lat);
          inst.scene.position.set(wp.x, 0, wp.z);
          inst.scene.rotation.y = f.yaw + ap.rot;
          inst.scene.scale.setScalar(ap.scale);
          group.add(inst.scene);
          this.foundryEnvInstances.push(inst);
        });
    }

    const pinePlacements = [
      { s: 12.2, lat: -6.2, rot: 0.4, scale: 1.04 },
      { s: 26.4, lat: -6.6, rot: 1.7, scale: 1.15 },
      { s: 41.2, lat: -6.1, rot: 2.9, scale: 0.96 },
      { s: 55.4, lat: -6.8, rot: 0.9, scale: 1.12 },
      { s: 74.2, lat: -6.3, rot: 2.2, scale: 1.02 },
      { s: 94.0, lat: -6.5, rot: 1.1, scale: 1.08 },
    ];
    for (const pp of pinePlacements) {
      if (pp.s > len - 6) continue;
      void foundryAssetRegistry
        .instantiateWithFallback(
          'mossbound_cypress_pine',
          () => {
            const fb = new THREE.Mesh(
              new THREE.ConeGeometry(1.1, 4.2, 7),
              new THREE.MeshStandardMaterial({ color: 0x3b6e39, roughness: 0.88 })
            );
            fb.position.y = 2.1;
            return fb;
          },
          { castShadow: cast, receiveShadow: recv, skinned: false }
        )
        .then((inst) => {
          if (this.disposed) {
            inst.release();
            return;
          }
          const f = this.stagePath.sample(pp.s);
          const wp = this.pathPos(pp.s, -0.22, pp.lat);
          inst.scene.position.set(wp.x, -0.22, wp.z);
          inst.scene.rotation.y = f.yaw + pp.rot;
          inst.scene.scale.setScalar(pp.scale);
          group.add(inst.scene);
          this.foundryEnvInstances.push(inst);
        });
    }
  }

  public setAlinaComparisonMode(mode: CharacterRenderMode): CharacterRenderMode {
    this.alinaMode = mode;
    if (this.alinaVoxelRig) this.alinaVoxelRig.root.visible = mode === 'voxel';
    if (this.alinaHybridRig) this.alinaHybridRig.root.visible = mode === 'hybrid';
    if (this.foundry) this.foundry.root.visible = mode === 'foundry' && this.foundry.ready;
    return this.alinaMode;
  }

  public cycleAlinaComparisonMode(): CharacterRenderMode {
    const order: CharacterRenderMode[] = ['classic', 'hdSprite', 'voxel', 'hybrid', 'foundry'];
    const nextIdx = (order.indexOf(this.alinaMode) + 1) % order.length;
    return this.setAlinaComparisonMode(order[nextIdx]);
  }

  public toggleGroundingDebug(): boolean {
    if (!this.groundingDebug) return false;
    const next = !this.groundingDebug.isVisible();
    this.groundingDebug.setVisible(next);
    return next;
  }

  public toggleInspectCamera(): boolean {
    this.inspectCameraMode = !this.inspectCameraMode;
    if (!this.inspectCameraMode) {
      this.inspectLighting = 'gameplay';
      this.inspectPreviewAnim = 'live';
      this.inspectAutoRotate = false;
    }
    return this.inspectCameraMode;
  }

  public updateInspectStudio(patch: {
    active?: boolean;
    distance?: number;
    rotationDeg?: number;
    autoRotate?: boolean;
    lighting?: 'gameplay' | 'neutral';
    slowCombat?: boolean; previewAnim?: 'live' | 'idle' | 'run' | 'attack' | 'heavy1' | 'heavy2' | 'heavyFinisher' | 'dodge';
  }) {
    if (patch.active !== undefined) {
      this.inspectCameraMode = patch.active;
      if (!patch.active) {
        this.inspectLighting = 'gameplay';
        this.inspectPreviewAnim = 'live';
        this.inspectAutoRotate = false;
      }
    }
    if (patch.distance !== undefined) {
      this.inspectDistance = Math.max(3.8, Math.min(19.5, patch.distance));
    }
    if (patch.rotationDeg !== undefined) {
      this.inspectRotationDeg = Math.max(-180, Math.min(180, patch.rotationDeg));
    }
    if (patch.autoRotate !== undefined) {
      this.inspectAutoRotate = patch.autoRotate;
    }
    if (patch.lighting !== undefined) {
      this.inspectLighting = patch.lighting;
    }
    if (patch.slowCombat !== undefined) this.slowCombat = patch.slowCombat;
    if (patch.previewAnim !== undefined) {
      this.inspectPreviewAnim = patch.previewAnim;
      this.inspectPreviewClock = 0;
    }
  }

  public attachBenchmarkRecorder(recorder: BenchmarkRecorder) {
    this.benchmarkRecorder = recorder;
    try {
      const gl = this.renderer.getContext();
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      const webglRenderer = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : 'WebGL';
      const webglVendor = dbg ? String(gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) || '') : '';
      const nav = typeof navigator !== 'undefined' ? (navigator as unknown as { hardwareConcurrency?: number; deviceMemory?: number; userAgent?: string; platform?: string }) : {};
      recorder.setEnvironment({
        userAgent: nav.userAgent ?? 'unknown',
        platform: nav.platform ?? 'unknown',
        hardwareConcurrency: nav.hardwareConcurrency ?? null,
        deviceMemoryGb: nav.deviceMemory ?? null,
        webglRenderer,
        webglVendor,
        resolution: `${this.viewW}x${this.viewH}`,
        devicePixelRatio: this.renderer.getPixelRatio(),
        volumetricEnabled: this.volumetricBenchmarkEnabled,
        alinaMode: this.alinaMode,
      });
    } catch {
      // Ignore WebGL debug extension restriction
    }
  }

  public startBenchmarkRecording(scenario?: string) {
    if (!this.benchmarkRecorder) return;
    this.attachBenchmarkRecorder(this.benchmarkRecorder);
    this.benchmarkRecorder.start(scenario);
  }

  public isVolumetricBenchmarkAvailable(): boolean {
    return this.volumetricBenchmarkAvailable;
  }

  public isVolumetricBenchmarkEnabled(): boolean {
    return this.volumetricBenchmarkEnabled;
  }

  public setVolumetricBenchmark(enabled: boolean, persist = true): boolean {
    if (!this.volumetricBenchmarkAvailable) return false;
    this.volumetricBenchmarkEnabled = enabled;
    if (this.volumetricBenchmarkRenderer) {
      this.volumetricBenchmarkRenderer.setVisible(enabled);
    }
    if (this.foundryEnvGroup) {
      this.foundryEnvGroup.visible = enabled;
    }
    if (this.voxelDestruction) {
      this.voxelDestruction.setEnvironmentalVisible(enabled);
    }
    if (this.classicBenchmarkGroup) {
      this.classicBenchmarkGroup.visible = !enabled;
    }
    if (persist) {
      persistVolumetricEnabled(enabled);
    }
    return enabled;
  }

  public getBenchmarkTelemetry() {
    // Playtest telemetry is available in every stage; volumetric-specific
    // controls are gated separately via volumetricAvailable.
    const samples = this.perfFrameSamples;
    let medianMs = 0;
    let p95Ms = 0;
    let fps = 0;
    if (samples.length > 0) {
      const sorted = [...samples].sort((a, b) => a - b);
      medianMs = sorted[Math.floor(sorted.length * 0.5)];
      p95Ms = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
      fps = medianMs > 0 ? Math.round(1000 / medianMs) : 0;
    }
    const vStats = this.volumetricBenchmarkRenderer?.getStats();
    const dStats = this.voxelDestruction?.getStats();
    const cStats = this.alinaMode === 'foundry' && this.foundry?.ready ? this.foundry.getStats() :
      this.alinaMode === 'hybrid'
        ? this.alinaHybridRig?.getStats()
        : this.alinaMode === 'voxel'
          ? this.alinaVoxelRig?.getStats()
          : { triangleCount: 2, meshCount: 1, lastAnimUpdateMs: 0 };
    return {
      available: true,
      volumetricAvailable: this.volumetricBenchmarkAvailable,
      enabled: this.volumetricBenchmarkEnabled,
      fps,
      medianMs: Math.round(medianMs * 10) / 10,
      p95Ms: Math.round(p95Ms * 10) / 10,
      drawCalls: this.lastRenderCalls,
      triangles: this.lastRenderTriangles,
      geometries: this.renderer.info.memory.geometries,
      textures: this.renderer.info.memory.textures,
      voxelCount: this.volumetricBenchmarkEnabled ? (vStats?.totalSolidVoxels ?? 0) : 0,
      voxelDrawCalls: this.volumetricBenchmarkEnabled ? (vStats?.totalDrawCalls ?? 0) : 0,
      voxelMeshMs: vStats?.totalMeshBuildMs ?? 0,
      carvedVoxels: dStats?.totalCarvedVoxels ?? 0,
      activeDebris: dStats?.activeDebris ?? 0,
      settledDebris: dStats?.settledDebris ?? 0,
      maxDebrisCap: dStats?.maxDebrisCap ?? VoxelDestructionSystem.MAX_DEBRIS_VOXELS,
      pathBendDeg: Math.round((this.lastCameraYaw * 180) / Math.PI),
      alinaMode: this.alinaMode,
      inspectCamera: this.inspectCameraMode,
      inspectDistance: Math.round(this.inspectDistance * 10) / 10,
      inspectRotationDeg: Math.round(this.inspectRotationDeg),
      inspectAutoRotate: this.inspectAutoRotate,
      inspectLighting: this.inspectLighting,
      slowCombat: this.slowCombat,
      inspectPreviewAnim: this.inspectPreviewAnim,
      groundingDebug: this.groundingDebug?.isVisible() ?? false,
      charTris: cStats?.triangleCount ?? 0,
      charMeshes: cStats?.meshCount ?? 0,
      charAnimMs: cStats?.lastAnimUpdateMs ?? 0,
      charTexRes: this.alinaMode === 'hybrid' ? (this.alinaHybridRig?.getTextureAtlasStats().resolution ?? 256) : undefined,
      envActiveCells: this.lastEnvStats.activeCells,
      envScorchedCells: this.lastEnvStats.scorchedCells,
      sparkBursts: dStats?.sparkBurstCount ?? 0,
      performanceSetting: this.performanceResolution.setting,
      performanceProfile: this.performanceResolution.resolved,
      performanceReason: this.performanceResolution.reason,
      pixelRatio: this.renderer.getPixelRatio(),
      shadowMapSize: this.performanceResolution.config.shadowMapSize,
      postProcessing: this.performanceResolution.config.postProcessing,
      benchRecording: this.benchmarkRecorder?.isRecording() ?? false,
      benchScenario: this.benchmarkRecorder?.getActiveScenario() ?? 'Outdoor idle',
      benchSamples: this.benchmarkRecorder?.getSampleCount() ?? 0,
      benchSavedCount: this.benchmarkRecorder?.getResults().length ?? 0,
    };
  }

  private syncPoolCount<T>(pool: T[], needed: number, createFn: () => T) {
    while (pool.length < needed) {
      pool.push(createFn());
    }
  }

  private render2dOverlay(state: Hd2dRenderState) {
    const ctx = this.overlayCtx;
    const vw = this.viewW;
    const vh = this.viewH;
    ctx.clearRect(0, 0, vw, vh);

    // 0. Cinematic Hero Ultimate Screen Flash & Bell-Step Perfect Dodge Pulse
    if (state.ultFlash && state.ultFlash.alpha > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = state.ultFlash.color;
      ctx.globalAlpha = state.ultFlash.alpha;
      ctx.fillRect(0, 0, vw, vh);
      ctx.restore();
    }
    if (state.perfectDodgeFlash && state.perfectDodgeFlash.alpha > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const cx = vw * 0.5;
      const cy = vh * 0.5;
      const grad = ctx.createRadialGradient(cx, cy, Math.min(vw, vh) * 0.36, cx, cy, Math.max(vw, vh) * 0.58);
      grad.addColorStop(0, 'rgba(56, 189, 248, 0)');
      grad.addColorStop(0.68, `rgba(56, 189, 248, ${(state.perfectDodgeFlash.alpha * 0.45).toFixed(3)})`);
      grad.addColorStop(1, `rgba(253, 224, 71, ${(state.perfectDodgeFlash.alpha * 0.85).toFixed(3)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, vw, vh);
      ctx.restore();
    }

    for (const z of state.aoeZones) {
      if (z.hero === 'sareth') {
        const center = this.projectSimToOverlay(z.x, z.y, z.z);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = '#86efac';
        ctx.lineWidth = 2;
        for (let k = 0; k < 8; k++) {
          const phase = ((state.worldTime * 3.8 + k * 0.37) % 1);
          const ox = Math.sin(k * 2.3 + z.id) * z.radius * 0.65;
          const sy = center.y - 240 + phase * 245;
          ctx.globalAlpha = (1 - Math.abs(phase - 0.5) * 1.4) * Math.min(1, z.life);
          ctx.beginPath();
          ctx.moveTo(center.x + ox - 8, sy - 26);
          ctx.lineTo(center.x + ox, sy);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // 1. Live Aiming Reticle & Trajectory Line for Sareth & Vespera
    if (state.aimOverlay) {
      const o = this.projectSimToOverlay(
        state.aimOverlay.originX,
        state.aimOverlay.originY,
        state.aimOverlay.originZ ?? 0,
        0,
        0.08
      );
      const tgt = this.projectSimToOverlay(
        state.aimOverlay.targetX,
        state.aimOverlay.targetY,
        state.aimOverlay.targetZ ?? 0,
        0,
        0.08
      );
      drawHd2dAimReticle(ctx, o.x, o.y, tgt.x, tgt.y, state.aimOverlay.color, state.worldTime);
    }

    // 2. Projected Multi-Ribbon Weapon Trails
    for (const arc of state.slashArcs) {
      const sp = this.projectSimToOverlay(arc.x, arc.y, arc.z ?? 0, 0, 0.14);
      drawPixelSlashArc(ctx, { ...arc, x: sp.x, y: sp.y });
    }

    // 2b. Artificial Bell Shatter Harmonic Rings & Fracturing Pixel Bell Overlay
    if (state.bellShockwave) {
      const bw = state.bellShockwave;
      const center = this.projectSimToOverlay(bw.x, bw.y - 68, bw.z ?? 0, 0, 0.22);
      const fade = Math.max(0, 1 - bw.progress);

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let ring = 0; ring < 3; ring++) {
        const rp = Math.max(0, bw.progress - ring * 0.1);
        if (rp <= 0) continue;
        const rad = 28 + rp * 420;
        ctx.strokeStyle = ring === 0 ? '#ffffff' : bw.color;
        ctx.globalAlpha = fade * (ring === 0 ? 0.85 : 0.55);
        ctx.lineWidth = Math.max(1.5, (7 - ring * 2) * fade);
        ctx.beginPath();
        ctx.ellipse(center.x, center.y + 36, rad, rad * 0.46, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Render the fracturing pixel-art Artificial Bell splitting apart in the first 55% of the toll!
      if (bw.progress < 0.62) {
        const bellCan = getBellSpriteCanvas(bw.bellId, true);
        const split = Math.max(0, (bw.progress - 0.18) * 58);
        const bellAlpha = Math.max(0, 1 - bw.progress / 0.62);
        ctx.globalCompositeOperation = 'source-over';
        ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = bellAlpha;

        // Left fractured half
        ctx.save();
        ctx.translate(center.x - split, center.y - 26 - split * 0.3);
        ctx.rotate(-split * 0.025);
        ctx.drawImage(bellCan, 0, 0, 16, 32, -32, -32, 32, 64);
        ctx.restore();

        // Right fractured half
        ctx.save();
        ctx.translate(center.x + split, center.y - 26 - split * 0.25);
        ctx.rotate(split * 0.028);
        ctx.drawImage(bellCan, 16, 0, 16, 32, 0, -32, 32, 64);
        ctx.restore();
      }
      ctx.restore();
    }

    // 3. Enemy Windup Telegraphs, Sniper Sightlines, Shield/Elite Badges & Injured HP Bars
    for (const e of state.enemies) {
      if (e.state === 'dead') continue;
      const eliteMult = e.isElite ? 1.14 : 1.0;
      const h3d = (e.isBoss ? 3.35 : 2.22) * eliteMult;
      const head = this.projectSimToOverlay(e.x, e.y, e.z, h3d + 0.14, 0);
      if (head.x < -80 || head.x > vw + 80) continue;

      if (e.state === 'windup') {
        const blink = Math.floor(state.worldTime * 16) % 2 === 0;
        const isCrimson = e.telegraphKind === 'crimson';
        ctx.save();
        ctx.textAlign = 'center';
        ctx.font = 'bold 12px "JetBrains Mono", monospace';
        const badgeLabel = isCrimson ? '▲ DODGE!' : '◆ COUNTER';
        const badgeW = isCrimson ? 78 : 88;
        ctx.fillStyle = isCrimson ? 'rgba(127, 29, 29, 0.92)' : 'rgba(113, 63, 18, 0.92)';
        ctx.fillRect(Math.round(head.x - badgeW / 2), Math.round(head.y - 38), badgeW, 18);
        ctx.strokeStyle = isCrimson
          ? blink
            ? '#fca5a5'
            : '#ef4444'
          : blink
            ? '#fef08a'
            : '#f59e0b';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(Math.round(head.x - badgeW / 2), Math.round(head.y - 38), badgeW, 18);
        ctx.fillStyle = isCrimson ? '#fee2e2' : '#fef3c7';
        ctx.fillText(badgeLabel, head.x, Math.round(head.y - 25));

        const showSightline =
          e.kind === 'crossbowman' ||
          e.kind === 'collegiumAcolyte' ||
          e.kind === 'wisp' ||
          e.kind === 'wraith';
        if (showSightline) {
          const originPt = this.projectSimToOverlay(e.x, e.y - 46, e.z);
          const aimX = e.aimLockX ?? state.player.x;
          const aimY = e.aimLockY ?? state.player.y - 48;
          const aimZ = e.aimLockZ ?? e.z;
          const targetPt = this.projectSimToOverlay(aimX, aimY, aimZ);
          ctx.strokeStyle = isCrimson
            ? blink
              ? 'rgba(248, 113, 113, 0.82)'
              : 'rgba(220, 38, 38, 0.55)'
            : blink
              ? 'rgba(253, 224, 71, 0.8)'
              : 'rgba(245, 158, 11, 0.45)';
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.moveTo(originPt.x, originPt.y);
          ctx.lineTo(targetPt.x, targetPt.y);
          ctx.stroke();
          ctx.setLineDash([]);

          // Ground lane marker showing the exact locked Z plane of the incoming shot
          const groundPt = this.projectSimToOverlay(aimX, HD2D_GROUND_Y, aimZ, 0.03, 0);
          ctx.strokeStyle = isCrimson ? 'rgba(248, 113, 113, 0.75)' : 'rgba(251, 191, 36, 0.75)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.ellipse(groundPt.x, groundPt.y, 16, 7, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      if (!e.isBoss && (e.hp < e.maxHp || e.isElite || e.shielded) && e.hp > 0) {
        const bw = e.isElite ? 66 : 56;
        const bx = Math.round(head.x - bw / 2);
        const by = Math.round(head.y - 10);
        ctx.fillStyle = 'rgba(14, 10, 8, 0.9)';
        ctx.fillRect(bx - 1, by - 1, bw + 2, 7);
        const ratio = Math.max(0, e.hp / e.maxHp);
        ctx.fillStyle = e.slowTimer > 0 ? '#38bdf8' : e.isElite ? '#fbbf24' : ratio > 0.35 ? '#dc2626' : '#f97316';
        ctx.fillRect(bx, by, Math.max(2, Math.round(bw * ratio)), 5);

        if (e.maxPosture && e.maxPosture > 0) {
          const pRatio = Math.max(0, (e.posture ?? 0) / e.maxPosture);
          ctx.fillStyle = 'rgba(14, 10, 8, 0.9)';
          ctx.fillRect(bx - 1, by + 7, bw + 2, 4);
          ctx.fillStyle = e.brokenTimer && e.brokenTimer > 0 ? '#fef08a' : '#f59e0b';
          ctx.fillRect(bx, by + 8, Math.max(0, Math.round(bw * pRatio)), 2);
        }

        if (e.shielded || e.isElite || (e.brokenTimer && e.brokenTimer > 0)) {
          ctx.save();
          ctx.font = 'bold 10px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          const isBrk = Boolean(e.brokenTimer && e.brokenTimer > 0);
          ctx.fillStyle = isBrk ? '#fde047' : e.shielded ? '#93c5fd' : '#fde047';
          const tag = isBrk
            ? 'STAGGER 1.45×'
            : e.shielded && e.isElite
              ? '★ GUARD'
              : e.shielded
                ? 'GUARD'
                : '★ ELITE';
          ctx.fillText(tag, head.x, by - 4);
          ctx.restore();
        }
      }
    }

    // 4. Ground Loot Rarity Badges + Contextual Label De-Overlapping (Pass III Section 10)
    const placedLabels: Array<{ x: number; y: number; w: number; h: number }> = [];
    const resolveLabelY = (cx: number, rawY: number, w: number, h: number): number => {
      let y = rawY;
      for (let attempt = 0; attempt < 4; attempt++) {
        const overlaps = placedLabels.some(
          (r) => Math.abs(cx - r.x) < (w + r.w) * 0.5 + 4 && Math.abs(y - r.y) < (h + r.h) * 0.5 + 3
        );
        if (!overlaps) break;
        y -= h + 4;
      }
      placedLabels.push({ x: cx, y, w, h });
      return y;
    };

    for (const drop of state.groundLoot) {
      const near = Math.abs(drop.x - state.player.x) < 180;
      if (!near && drop.item.rarity !== 'Epic' && drop.item.rarity !== 'Relic') continue;
      const style = RARITY_COLORS[drop.item.rarity];
      const sp = this.projectSimToOverlay(drop.x, drop.y, drop.z ?? 0, 1.15, 0.15);
      ctx.save();
      ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      const tw = Math.ceil(ctx.measureText(drop.item.name).width) + 14;
      const ly = resolveLabelY(sp.x, sp.y - 3, tw, 22);
      ctx.fillStyle = 'rgba(16, 12, 9, 0.9)';
      ctx.fillRect(Math.round(sp.x - tw / 2), Math.round(ly - 11), tw, 22);
      ctx.strokeStyle = style.border;
      ctx.lineWidth = 1;
      ctx.strokeRect(Math.round(sp.x - tw / 2), Math.round(ly - 11), tw, 22);
      ctx.fillStyle = style.text;
      ctx.fillText(drop.item.name, sp.x, Math.round(ly + 4));
      ctx.restore();
    }

    // 4b. Camp NPC & Workshop Station Overhead Signs (shown when nearby to prevent overlapping clutter!)
    for (const npc of state.campNpcs ?? []) {
      const dist = Math.hypot(npc.x - state.player.x, (npc.z - state.player.z) * 1.15);
      const isClose = dist < (npc.z < -180 ? 255 : 195);
      if (!isClose) continue;
      const sp = this.projectToOverlay(
        this.to3dX(npc.x),
        this.to3dY(npc.y) + 2.48,
        this.to3dZ(npc.z) + 0.05
      );
      if (sp.x < -80 || sp.x > vw + 80) continue;
      ctx.save();
      ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      const tag = npc.role ? `${npc.name} · ${npc.role}` : npc.name;
      const tw = Math.ceil(ctx.measureText(tag).width) + 14;
      ctx.fillStyle = 'rgba(14, 11, 8, 0.88)';
      ctx.fillRect(Math.round(sp.x - tw / 2), Math.round(sp.y - 12), tw, 18);
      ctx.strokeStyle = npc.isHero ? '#5eead4' : '#f59e0b';
      ctx.lineWidth = 1;
      ctx.strokeRect(Math.round(sp.x - tw / 2), Math.round(sp.y - 12), tw, 18);
      ctx.fillStyle = npc.isHero ? '#a7f3d0' : '#fef3c7';
      ctx.fillText(tag, sp.x, Math.round(sp.y + 1));
      ctx.restore();
    }
    for (const prop of state.props) {
      if (!prop.label) continue;
      const dist = Math.hypot(prop.x - state.player.x, ((prop.z ?? 0) - state.player.z) * 1.15);
      // Concealed secret doors stay genuinely hidden until the player spots the stone seam and steps close!
      const maxRange = prop.kind === 'secretDoor' && !prop.opened ? 132 : 220;
      if (dist > maxRange) continue;
      const sp = this.projectSimToOverlay(prop.x, prop.y, prop.z ?? 0, 2.25, 0);
      if (sp.x < -80 || sp.x > vw + 80) continue;
      const fadeAlpha = Math.max(0.25, Math.min(1, 1 - (dist - maxRange * 0.58) / (maxRange * 0.42)));
      ctx.save();
      ctx.globalAlpha = fadeAlpha;
      ctx.font = '600 11px "Cinzel", serif';
      ctx.textAlign = 'center';
      const tw = Math.ceil(ctx.measureText(prop.label).width) + 16;
      const ly = resolveLabelY(sp.x, sp.y - 3, tw, 18);
      ctx.fillStyle = dist < 135 ? 'rgba(42, 24, 9, 0.92)' : 'rgba(14, 11, 8, 0.78)';
      ctx.fillRect(Math.round(sp.x - tw / 2), Math.round(ly - 9), tw, 18);
      ctx.strokeStyle = dist < 135 ? '#fbbf24' : '#57534e';
      ctx.lineWidth = dist < 135 ? 1.5 : 1;
      ctx.strokeRect(Math.round(sp.x - tw / 2), Math.round(ly - 9), tw, 18);
      ctx.fillStyle = dist < 135 ? '#fde68a' : '#d6d3d1';
      ctx.fillText(prop.label, sp.x, Math.round(ly + 4));
      ctx.restore();
    }

    // 5. Floating Damage / Crit / XP Numbers
    for (const fn of state.floatingNumbers) {
      const sp = this.projectSimToOverlay(fn.x, fn.y, fn.z ?? 0, 0, 0.2);
      drawPixelFloatingNumber(ctx, { ...fn, x: sp.x, y: sp.y });
    }
  }

  public dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.resizeObserver?.disconnect();
    if (this.profileChangeHandler) {
      window.removeEventListener(PERFORMANCE_PROFILE_EVENT, this.profileChangeHandler);
      this.profileChangeHandler = null;
    }
    this.foregroundDepth?.disposeTrio();
    this.foregroundDepth = null;

    this.textures.cobbleMap.dispose();
    this.textures.cobbleBump.dispose();
    this.textures.cobbleRoughness.dispose();
    if (this.cloudRibbon) this.cloudRibbon.tex.dispose();
    this.textures.masonryMap.dispose();
    this.textures.masonryBump.dispose();
    this.textures.groundMap.dispose();
    this.textures.runeMap.dispose();
    this.textures.baseRingMap.dispose();
    if (this.buildingTextures) {
      this.buildingTextures.plasterMap.dispose();
      this.buildingTextures.plasterBump.dispose();
      this.buildingTextures.brickMap.dispose();
      this.buildingTextures.brickBump.dispose();
      this.buildingTextures.woodPlankMap.dispose();
      this.buildingTextures.woodPlankBump.dispose();
      this.buildingTextures.roofShingleMap.dispose();
      this.buildingTextures.roofShingleBump.dispose();
      this.buildingTextures.stoneWallMap.dispose();
      this.buildingTextures.stoneWallBump.dispose();
    }
    this.softGlowTex.dispose();
    this.skyTex.dispose();
    this.rayTex.dispose();
    this.fogBaseTex.dispose();
    this.snowField.dispose();
    for (const r of this.fogRibbons) r.tex.dispose();
    for (const n of this.npcMeshes.values()) n.mat.dispose();

    this.unitPlaneGeo.dispose();
    this.shadowDiscGeo.dispose();
    this.shadowDiscMat.dispose();
    this.projArrowGeo.dispose();
    this.projOrbGeo.dispose();
    this.particleGeo.dispose();
    for (const texture of this.lootTextures.values()) texture.dispose();
    this.lootBeamGeo.dispose();
    this.aoeWallGeo.dispose();
    this.ultPillarGeo.dispose();
    this.ultSwordGeo.dispose();

    for (const g of this.disposableGeos) g.dispose();
    this.wildlife.dispose();
    this.volumetricBenchmarkRenderer?.dispose();
    this.volumetricBenchmarkRenderer = null;
    this.platformVoxelRenderer?.dispose();
    this.platformVoxelRenderer = null;
    for (const inst of this.foundryEnvInstances) inst.release();
    this.foundryEnvInstances = [];
    this.foundryEnvGroup?.removeFromParent();
    this.foundryEnvGroup = null;
    this.voxelDestruction?.dispose();
    this.voxelDestruction = null;
    this.alinaVoxelRig?.dispose();
    this.alinaVoxelRig = null;
    for (const dg of this.damageGroupByPropId.values()) {
      dg.removeFromParent();
    }
    this.damageArtwork.dispose();
    this.damageSigByPropId.clear();
    this.damageGroupByPropId.clear();
    this.foundryDamageLoader.dispose();
    if (this.activeLandmarkGroup) {
      this.scene.remove(this.activeLandmarkGroup);
      this.activeLandmarkGroup = null;
    }
    this.foundryLandmarkLoader.dispose();
    if (this.activeWorldPropGroup) { this.scene.remove(this.activeWorldPropGroup); this.activeWorldPropGroup = null; }
    this.foundryPropLoader.dispose();
    if (this.kitRender) { this.kitRender.disposeGlbs(); this.scene.remove(this.kitRender.group); this.kitRender = null; }
    for (const entry of this.enemyMeshes.values()) {
      if (entry.foundryMixer) {
        entry.foundryMixer.stopAllAction();
        if (entry.foundryGlb) entry.foundryMixer.uncacheRoot(entry.foundryGlb);
      }
      if (entry.foundryGlb) disposeFoundryActorInstance(entry.foundryGlb);
    }
    for (const inst of this.heroFoundryInstances.values()) {
      if (inst.mixer) {
        inst.mixer.stopAllAction();
        inst.mixer.uncacheRoot(inst.root);
      }
      disposeFoundryActorInstance(inst.root);
      this.scene.remove(inst.root);
    }
    this.heroFoundryInstances.clear();
    this.heroFoundryLoading.clear();
    // Deliberately do NOT dispose the shared actor template cache or the
    // retained registry rigs: the next area binds them synchronously, which
    // is what stops the old sprite flashing on transitions.
    this.foundry?.dispose();
    foundryAssetRegistry.disposeUnused();
    this.alinaHybridRig?.dispose();
    this.alinaHybridRig = null;
    this.groundingDebug?.dispose();
    this.groundingDebug = null;
    if (this.diegeticVoxelMats) {
      for (const m of Object.values(this.diegeticVoxelMats)) m.dispose();
      this.diegeticVoxelMats = null;
    }
    for (const m of this.disposableMats) m.dispose();

    this.heroMat.dispose();
    this.heroAuraMat.dispose();
    this.heroBaseRingMat.dispose();
    this.heroDepthRailMat.dispose();
    this.heroLaneStripMat.dispose();
    this.heroPlumbMat.dispose();
    this.bellWaveMat.dispose();

    for (const e of this.enemyMeshes.values()) {
      e.foundryRig?.dispose();
      e.mat.dispose();
      e.ringMat.dispose();
    }
    for (const a of this.afterimagePool) a.mat.dispose();
    for (const p of this.projPool) p.mat.dispose();
    for (const o of this.orbPool) o.mat.dispose();
    for (const l of this.lootPool) {
      l.icon.material.dispose();
      l.beamMat.dispose();
    }
    for (const z of this.aoePool) {
      z.discMat.dispose();
      z.wallMat.dispose();
    }
    for (const u of this.ultPool) {
      u.pillarMat.dispose();
      u.coreMat.dispose();
      u.swordMat.dispose();
    }
    for (const pt of this.particlePool) pt.mat.dispose();

    this.envRenderTarget?.dispose();
    this.pmremGenerator?.dispose();
    this.composer?.dispose();
    this.renderer.dispose();
    this.mountEl.innerHTML = '';
  }
}
