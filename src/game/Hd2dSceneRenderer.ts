import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { RARITY_COLORS } from './data';
import { drawGearArt } from './gearArt';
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
  indoorBlend?: number;
  indoorFocusX?: number;
  indoorShopIndex?: number;
  cameraZoomPunch?: number;
  cameraFocusX?: number;
  cameraFocusZ?: number;
}

// ==================== SOFTWARE WEBGL DETECTION & PACING ====================
function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '') : '';
    const isSoft = /SwiftShader|llvmpipe|Software|Mesa OffScreen|Basic Render/i.test(rendererStr);
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    return isSoft;
  } catch {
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

      // Atmospheric Secret-of-Mana color grading: rich shadows, vibrant sunlit highlights
      float luma = dot(col.rgb, vec3(0.299, 0.587, 0.114));
      vec3 graded = mix(col.rgb * uTintShadow, col.rgb * uTintWarm, smoothstep(0.18, 0.78, luma));
      // Gentle vibrance boost
      float maxC = max(graded.r, max(graded.g, graded.b));
      float minC = min(graded.r, min(graded.g, graded.b));
      float sat = maxC - minC;
      graded = mix(vec3(luma), graded, 1.14 - sat * 0.12);
      // Gentle S-curve contrast
      graded = mix(graded, graded * graded * (3.0 - 2.0 * graded), 0.18);

      // Subtle diorama edge vignette
      vec2 centered = (vUv - 0.5) * vec2(1.12, 1.0);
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

  private renderer: THREE.WebGLRenderer;
  private overlayCanvas: HTMLCanvasElement;
  private overlayCtx: CanvasRenderingContext2D;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private tiltShiftPass: ShaderPass | null = null;
  private pmremGenerator: THREE.PMREMGenerator;
  private envRenderTarget: THREE.WebGLRenderTarget;

  private sunLight: THREE.DirectionalLight;
  private torchLights: THREE.PointLight[] = [];
  private torchAnchors: TorchAnchor[] = [];
  private torchHaloMeshes: THREE.Mesh[] = [];
  private runeMeshes: THREE.Mesh[] = [];
  private bannerMeshes: THREE.Mesh[] = [];
  private fluidMesh: THREE.Mesh | null = null;
  private fluidMat: THREE.MeshStandardMaterial | null = null;
  private textures: ThemeTextureSet;
  private buildingTextures: BuildingTextureSet | null = null;
  private campBuildingCutaways: {
    mats: { mat: THREE.MeshStandardMaterial; baseOpacity: number }[];
    snowMeshes: THREE.Mesh[];
  }[] = [];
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
  private swayingTrees: {
    group: THREE.Group;
    phase: number;
    amp: number;
  }[] = [];
  private grassInst: THREE.InstancedMesh | null = null;
  private grassSeeds: { x: number; y: number; z: number; scale: number; phase: number }[] = [];
  private grassDummy = new THREE.Object3D();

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
  private bellWaveMat: THREE.MeshBasicMaterial;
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
    this.weather = this.atm.defaultWeather;
    this.isSoftwareGl = detectSoftwareWebGL();

    // 1. Mount WebGL Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    if (!this.isSoftwareGl) {
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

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

    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envRenderTarget = this.pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    this.scene.environmentIntensity = 0.2;

    // 4. Tilted Isometric-Style Diorama Camera (16:9 widescreen, exact 1120px sim span at z = 0)
    this.camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.5, 160);
    this.camera.position.set(10.8, 5.4, 19.5);
    this.camera.lookAt(10.8, 1.85, 0);

    // 5. PBR Environment Textures
    const maxAniso = this.isSoftwareGl
      ? 1
      : Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.textures = createThemeTextureSet(stage.theme, maxAniso);
    this.softGlowTex = createSoftGlowTexture();
    this.skyTex = createSkyBackdropTexture(this.atm);
    this.rayTex = createLightShaftTexture(this.atm.rayColor);
    this.fogBaseTex = createFogRibbonTexture();
    this.snowField = new SnowField(worldLength);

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

    // 7. Balanced Linear HDR Lighting & Dynamic Shadow Frustum (keeps diffuse surfaces below bloom threshold!)
    const hemi = new THREE.HemisphereLight(
      this.atm.hemiSky,
      this.atm.hemiGround,
      this.atm.hemiIntensity * 0.72
    );
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight(this.atm.sunColor, this.atm.sunIntensity * 0.68);
    this.sunLight.position.set(this.atm.sunDir[0], this.atm.sunDir[1], this.atm.sunDir[2]);
    if (!this.isSoftwareGl) {
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(2048, 2048);
      this.sunLight.shadow.camera.near = 2;
      this.sunLight.shadow.camera.far = 65;
      this.sunLight.shadow.camera.left = -22;
      this.sunLight.shadow.camera.right = 22;
      this.sunLight.shadow.camera.top = 15;
      this.sunLight.shadow.camera.bottom = -12;
      this.sunLight.shadow.bias = -0.0005;
      this.sunLight.shadow.normalBias = 0.025;
    }
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Pool of 4 warm flickering torch PointLights (dynamically assigned to nearest torches)
    for (let i = 0; i < 4; i++) {
      const pl = new THREE.PointLight(this.atm.torchColor, 2.2, 13, 1.6);
      pl.position.set(0, 2.4, -2.5);
      this.scene.add(pl);
      this.torchLights.push(pl);
    }

    // Hero subtle ground-contact bounce light (low near boots so it never blows out pixels!) + Bell flash light
    this.heroGroundLight = new THREE.PointLight(0xfbbf24, 0.25, 4.0, 1.8);
    this.scene.add(this.heroGroundLight);

    this.bellFlashLight = new THREE.PointLight(0x38bdf8, 0, 22, 1.4);
    this.scene.add(this.bellFlashLight);

    // 8. Build the 3D Textured Low-Poly HD-2D Living Nature & Diorama Environment
    this.wildlife = new AmbientWildlife(
      this.worldLen3d,
      this.atm.isIndoor,
      this.stage.theme,
      this.isSoftwareGl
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
    this.heroMesh.castShadow = !this.isSoftwareGl;
    this.heroMesh.receiveShadow = false;
    this.scene.add(this.heroMesh);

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

    // 3D Ground Harmonic Shockwave Disc for Shattering Artificial Bells
    this.bellWaveMat = new THREE.MeshBasicMaterial({
      map: this.textures.runeMap,
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.bellWaveMesh = new THREE.Mesh(this.unitPlaneGeo, this.bellWaveMat);
    this.bellWaveMesh.rotation.x = -Math.PI / 2;
    this.bellWaveMesh.visible = false;
    this.scene.add(this.bellWaveMesh);

    // 11. Post-Processing: UnrealBloomPass + Tilt-Shift Miniature DOF + OutputPass (GPU only)
    this.handleResize();
    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));

      const bloomPass = new UnrealBloomPass(
        new THREE.Vector2(this.viewW, this.viewH),
        0.18, // selective HDR bloom strictly above 1.35 so lit terrain, windows & pixel sprites never wash out!
        0.26,
        1.35
      );
      this.composer.addPass(bloomPass);

      this.tiltShiftPass = new ShaderPass(TiltShiftColorGradeShader);
      this.tiltShiftPass.uniforms.uResolution.value.set(this.viewW, this.viewH);
      this.tiltShiftPass.uniforms.uTintWarm.value.setRGB(...this.atm.warmTint);
      this.tiltShiftPass.uniforms.uTintShadow.value.setRGB(...this.atm.shadowTint);
      this.composer.addPass(this.tiltShiftPass);

      this.composer.addPass(new OutputPass());
    }

    // 12. Responsive ResizeObserver
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.mountEl);
    }
  }

  public isSoftwareWebGL(): boolean {
    return this.isSoftwareGl;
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

    if (this.rainInst) {
      this.rainInst.visible = isRain;
    }
    for (let i = 0; i < this.rainSplashPool.length; i++) {
      this.rainSplashPool[i].mesh.visible = isRain;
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
      this.scene.fog.density = this.atm.fogDensity * fogBoost;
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

  /**
   * Raycasts mouse pointer directly onto the active hero's Z-depth plane for pixel-accurate ranged aiming,
   * and onto the y=0 3D courtyard floor for placing 2.5D AOE zones!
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

    this.gameplayPlane.constant = -this.to3dZ(planeSimZ);
    this.raycaster.setFromCamera(this.tmpNdc, this.camera);
    const hit = this.raycaster.ray.intersectPlane(this.gameplayPlane, this.tmpHit);
    if (!hit) return null;

    return {
      x: hit.x / WORLD_SCALE,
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

    return {
      x: hit.x / WORLD_SCALE,
      z: hit.z / WORLD_SCALE,
    };
  }

  private projectToOverlay(x3d: number, y3d: number, z3d = 0): { x: number; y: number } {
    this.tmpProj.set(x3d, y3d, z3d).project(this.camera);
    return {
      x: (this.tmpProj.x * 0.5 + 0.5) * this.viewW,
      y: (-this.tmpProj.y * 0.5 + 0.5) * this.viewH,
    };
  }

  // ==================== BUILD 3D TEXTURED LOW-POLY SECRET OF MANA WORLD ====================
  private build3dEnvironment(platforms: PlatformRect[]) {
    const len = this.worldLen3d;
    const pad = 28;
    const totalW = len + pad * 2;
    const centerX = len * 0.5;
    const theme = this.stage.theme;

    const cobbleMat = new THREE.MeshStandardMaterial({
      map: this.textures.cobbleMap,
      bumpMap: this.textures.cobbleBump,
      bumpScale: 0.14,
      roughness: 0.82,
      metalness: 0.05,
    });
    const masonryMat = new THREE.MeshStandardMaterial({
      map: this.textures.masonryMap,
      bumpMap: this.textures.masonryBump,
      bumpScale: 0.16,
      roughness: 0.85,
      metalness: 0.06,
    });
    const trimStoneMat = new THREE.MeshStandardMaterial({
      color: theme === 'abbey' ? 0x5d7a78 : theme === 'kiln' ? 0x6b473a : 0x857a6b,
      roughness: 0.78,
      metalness: 0.08,
    });
    const groundMat = new THREE.MeshStandardMaterial({
      map: this.textures.groundMap,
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

    // 1. Sky Backdrop Ribbon far behind the mountains
    const skyGeo = new THREE.PlaneGeometry(totalW + 90, 48);
    const skyMat = new THREE.MeshBasicMaterial({
      map: this.skyTex,
      fog: false,
      depthWrite: false,
    });
    this.disposableGeos.push(skyGeo);
    this.disposableMats.push(skyMat);
    const skyMesh = new THREE.Mesh(skyGeo, skyMat);
    skyMesh.position.set(centerX, 15, -48);
    this.scene.add(skyMesh);

    // Glowing Moon or Dusk Sun Disc in the Sky (triggers subtle bloom!)
    if (!this.atm.isIndoor) {
      const orbGeo = new THREE.CircleGeometry(3.2, 24);
      const orbMat = new THREE.MeshBasicMaterial({
        color: this.atm.sunColor,
        fog: false,
      });
      this.disposableGeos.push(orbGeo);
      this.disposableMats.push(orbMat);
      const sunDisc = new THREE.Mesh(orbGeo, orbMat);
      sunDisc.position.set(centerX + 12, 16.5, -44);
      this.scene.add(sunDisc);
    }

    // 2. Extended Lush Surrounding Ground Plane (natural valley/forest floor, never a floating void!)
    const meadowGeo = new THREE.PlaneGeometry(totalW + 60, 86);
    this.disposableGeos.push(meadowGeo);
    const meadow = new THREE.Mesh(meadowGeo, groundMat);
    meadow.rotation.x = -Math.PI / 2;
    meadow.position.set(centerX, -0.32, -16);
    meadow.receiveShadow = !this.isSoftwareGl;
    this.scene.add(meadow);

    // 3. Textured 3D 3-Lane Architectural Courtyard Walkway (Rear Colonnade · Brass-Trimmed Center Causeway · Front Parapet)
    const walkW = len + 12;
    const walkGeo = new THREE.BoxGeometry(walkW, 0.64, 7.6);
    this.disposableGeos.push(walkGeo);
    this.textures.cobbleMap.repeat.set(Math.round(walkW / 3.2), 1.0);
    this.textures.cobbleBump.repeat.set(Math.round(walkW / 3.2), 1.0);
    const walkway = new THREE.Mesh(walkGeo, cobbleMat);
    walkway.position.set(centerX, -0.32, 0);
    walkway.receiveShadow = !this.isSoftwareGl;
    this.scene.add(walkway);

    // Carved stone curb lips along front & back edges of the courtyard
    const curbGeo = new THREE.BoxGeometry(walkW, 0.24, 0.42);
    this.disposableGeos.push(curbGeo);
    if (theme !== 'camp') {
      const backCurb = new THREE.Mesh(curbGeo, trimStoneMat);
      backCurb.position.set(centerX, 0.04, -3.75);
      backCurb.receiveShadow = !this.isSoftwareGl;
      backCurb.castShadow = !this.isSoftwareGl;
      this.scene.add(backCurb);
    }

    const frontCurb = new THREE.Mesh(curbGeo, trimStoneMat);
    frontCurb.position.set(centerX, -0.02, 3.75);
    frontCurb.receiveShadow = !this.isSoftwareGl;
    this.scene.add(frontCurb);

    // Interactive 2.5D Accumulating Snow Overlay across the entire playable courtyard
    const snowGeo = new THREE.PlaneGeometry(len, 324 * WORLD_SCALE);
    this.snowMat = new THREE.MeshBasicMaterial({
      map: this.snowField.getTexture(),
      color: 0xe2ecf7,
      transparent: true,
      depthWrite: false,
    });
    this.disposableGeos.push(snowGeo);
    this.disposableMats.push(this.snowMat);
    this.snowMesh = new THREE.Mesh(snowGeo, this.snowMat);
    this.snowMesh.rotation.x = -Math.PI / 2;
    this.snowMesh.position.set(centerX, 0.017, 0);
    this.snowMesh.visible = this.weather === 'snow';
    this.scene.add(this.snowMesh);

    const snowCapMat = new THREE.MeshStandardMaterial({
      color: 0xdbe5f0,
      roughness: 0.96,
      metalness: 0.0,
      flatShading: true,
    });
    this.disposableMats.push(snowCapMat);

    // Low Foreground Carved Stone Parapet Bollards along z = +3.76 (below knee height so combat is 100% unobstructed, giving crisp foreground parallax & front-boundary depth cues!)
    const bollardGeo = new THREE.BoxGeometry(0.36, 0.36, 0.46);
    const bollardCapGeo = new THREE.BoxGeometry(0.44, 0.09, 0.54);
    this.disposableGeos.push(bollardGeo, bollardCapGeo);
    const bollardCount = Math.max(1, Math.floor((len - 4) / 4.6));
    const bollardInst = new THREE.InstancedMesh(bollardGeo, trimStoneMat, bollardCount);
    const bollardCapInst = new THREE.InstancedMesh(bollardCapGeo, masonryMat, bollardCount);
    const bDummy = new THREE.Object3D();
    for (let i = 0; i < bollardCount; i++) {
      const bx = 2.5 + i * 4.6;
      bDummy.position.set(bx, 0.2, 3.76);
      bDummy.scale.set(1, 1, 1);
      bDummy.updateMatrix();
      bollardInst.setMatrixAt(i, bDummy.matrix);
      bDummy.position.set(bx, 0.41, 3.76);
      bDummy.updateMatrix();
      bollardCapInst.setMatrixAt(i, bDummy.matrix);
    }
    bollardInst.instanceMatrix.needsUpdate = true;
    bollardCapInst.instanceMatrix.needsUpdate = true;
    this.scene.add(bollardInst, bollardCapInst);

    // Lower retaining masonry wall dropping from courtyard front edge into the mossy foreground
    const retainGeo = new THREE.BoxGeometry(walkW, 2.2, 0.6);
    this.disposableGeos.push(retainGeo);
    const retainWall = new THREE.Mesh(retainGeo, masonryMat);
    retainWall.position.set(centerX, -1.35, 3.65);
    this.scene.add(retainWall);

    // Stage-specific glowing emerald water / magma channels beside the courtyard
    if (theme === 'abbey' || theme === 'kiln') {
      const fluidGeo = new THREE.PlaneGeometry(walkW + 24, 18);
      const fluidMat = new THREE.MeshStandardMaterial({
        color: theme === 'kiln' ? 0xea580c : 0x0f766e,
        emissive: new THREE.Color(theme === 'kiln' ? 0xf97316 : 0x14b8a6),
        emissiveIntensity: theme === 'kiln' ? 1.45 : 0.45,
        roughness: 0.2,
        metalness: 0.35,
      });
      this.disposableGeos.push(fluidGeo);
      this.disposableMats.push(fluidMat);
      const fluid = new THREE.Mesh(fluidGeo, fluidMat);
      fluid.rotation.x = -Math.PI / 2;
      fluid.position.set(centerX, -0.22, -11.5);
      this.scene.add(fluid);
      this.fluidMesh = fluid;
      this.fluidMat = fluidMat;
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
    });
    this.disposableGeos.push(runeGeo);
    this.disposableMats.push(runeMat);

    for (let rx = 7; rx < len - 5; rx += 13.5) {
      const rune = new THREE.Mesh(runeGeo, runeMat);
      rune.rotation.x = -Math.PI / 2;
      rune.position.set(rx, 0.03, -0.6 + ((rx * 13) % 3) * 0.4);
      this.scene.add(rune);
      this.runeMeshes.push(rune);
    }

    // 5. Elevated 3D Stone Platforms matching gameplay PlatformRects (composite 4-part models!)
    const corbelGeo = new THREE.BoxGeometry(0.5, 0.72, 1.3);
    this.disposableGeos.push(corbelGeo);
    for (const plat of platforms) {
      const pw = plat.w * WORLD_SCALE;
      const px = (plat.x + plat.w * 0.5) * WORLD_SCALE;
      const topY = this.to3dY(plat.y);

      const group = new THREE.Group();
      // Main carved stone slab positioned along rear/mid courtyard wall (-2.7 .. +0.4) so foreground lane is open!
      const slabGeo = new THREE.BoxGeometry(pw, 0.44, 3.0);
      this.disposableGeos.push(slabGeo);
      const slab = new THREE.Mesh(slabGeo, masonryMat);
      slab.position.set(0, -0.22, 0);
      slab.castShadow = !this.isSoftwareGl;
      slab.receiveShadow = !this.isSoftwareGl;
      group.add(slab);

      // Beveled lighter cap rim
      const capGeo = new THREE.BoxGeometry(pw + 0.16, 0.12, 3.14);
      this.disposableGeos.push(capGeo);
      const cap = new THREE.Mesh(capGeo, trimStoneMat);
      cap.position.set(0, -0.06, 0);
      cap.receiveShadow = !this.isSoftwareGl;
      group.add(cap);

      // Winter snow drift cap resting on elevated stone decks
      const platSnowGeo = new THREE.BoxGeometry(pw + 0.08, 0.09, 3.06);
      this.disposableGeos.push(platSnowGeo);
      const platSnow = new THREE.Mesh(platSnowGeo, snowCapMat);
      platSnow.position.set(0, 0.045, 0);
      platSnow.visible = this.weather === 'snow';
      platSnow.receiveShadow = !this.isSoftwareGl;
      group.add(platSnow);
      this.snowCapMeshes.push(platSnow);

      // Two stone corbel brackets supporting the ledge (+ full masonry piers under high Tier 2/3 sky-balconies!)
      for (const side of [-1, 1]) {
        const corbel = new THREE.Mesh(corbelGeo, trimStoneMat);
        corbel.position.set(side * (pw * 0.36), -0.76, -0.15);
        corbel.castShadow = !this.isSoftwareGl;
        group.add(corbel);

        if (topY > 3.2) {
          const pierH = Math.max(0.5, topY - 0.38);
          const pierGeo = new THREE.BoxGeometry(0.46, pierH, 0.52);
          this.disposableGeos.push(pierGeo);
          const pier = new THREE.Mesh(pierGeo, masonryMat);
          pier.position.set(side * (pw * 0.4), -pierH * 0.5 - 0.32, -1.15);
          pier.receiveShadow = !this.isSoftwareGl;
          group.add(pier);
        }
      }

      group.position.set(px, topY, -1.15);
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
      fpMesh.rotation.x = -Math.PI / 2;
      fpMesh.position.set(px, 0.014, -1.15);
      const feMesh = new THREE.Mesh(frontEdgeGeo, frontEdgeMat);
      feMesh.rotation.x = -Math.PI / 2;
      feMesh.position.set(px, 0.018, 0.36);
      this.scene.add(fpMesh, feMesh);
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
      const archSpacing = 9.2;
      let archIdx = 0;
      for (let ax = 3.5; ax < len - 3; ax += archSpacing) {
        const archGroup = new THREE.Group();
        const isBroken = archIdx % 3 === 1;

        // Left fluted column + plinth + capital
        const lPlinth = new THREE.Mesh(plinthGeo, trimStoneMat);
        lPlinth.position.set(-1.75, 0.24, 0);
        lPlinth.castShadow = !this.isSoftwareGl;
        lPlinth.receiveShadow = !this.isSoftwareGl;
        archGroup.add(lPlinth);

        const lCol = new THREE.Mesh(colGeo, masonryMat);
        lCol.position.set(-1.75, 2.45, 0);
        lCol.castShadow = !this.isSoftwareGl;
        lCol.receiveShadow = !this.isSoftwareGl;
        archGroup.add(lCol);

        const lCap = new THREE.Mesh(capitalGeo, trimStoneMat);
        lCap.position.set(-1.75, 4.7, 0);
        archGroup.add(lCap);

        // Right column (full or fractured ruin height)
        const rPlinth = new THREE.Mesh(plinthGeo, trimStoneMat);
        rPlinth.position.set(1.75, 0.24, 0);
        rPlinth.castShadow = !this.isSoftwareGl;
        archGroup.add(rPlinth);

        const rCol = new THREE.Mesh(colGeo, masonryMat);
        rCol.scale.y = isBroken ? 0.62 : 1.0;
        rCol.position.set(1.75, isBroken ? 1.65 : 2.45, 0);
        rCol.castShadow = !this.isSoftwareGl;
        archGroup.add(rCol);

        if (!isBroken) {
          const rCap = new THREE.Mesh(capitalGeo, trimStoneMat);
          rCap.position.set(1.75, 4.7, 0);
          archGroup.add(rCap);

          const lintel = new THREE.Mesh(lintelGeo, masonryMat);
          lintel.position.set(0, 5.1, 0);
          lintel.castShadow = !this.isSoftwareGl;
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
        const torchX = ax + 3.2;
        const torchZ = -3.1;
        const post = new THREE.Mesh(brazierPostGeo, ironMat);
        post.position.set(torchX, 0.92, torchZ);
        post.castShadow = !this.isSoftwareGl;
        this.scene.add(post);

        const bowl = new THREE.Mesh(brazierBowlGeo, ironMat);
        bowl.position.set(torchX, 1.92, torchZ);
        this.scene.add(bowl);

        const flame = new THREE.Mesh(flameGeo, flameMat);
        flame.position.set(torchX, 2.26, torchZ);
        this.scene.add(flame);

        const halo = new THREE.Mesh(this.unitPlaneGeo, haloMat);
        halo.position.set(torchX, 2.28, torchZ + 0.04);
        halo.scale.set(1.35, 1.35, 1);
        this.scene.add(halo);
        this.torchHaloMeshes.push(halo);

        this.torchAnchors.push({
          x: torchX,
          y: 2.35,
          z: torchZ,
          phase: archIdx * 1.9,
          flameMesh: flame,
        });

        archGroup.position.set(ax, 0, -4.35);
        this.scene.add(archGroup);
        archIdx++;
      }
    }

    // 7. Layered Sculpted Alpine Mountain Ranges (vertex-displaced ridges with rock & snow strata)
    this.buildAlpineMountains(len, pad, this.atm.mountainColor, this.atm.foliageColors, theme);
    const dummy = new THREE.Object3D();

    // 8. Realistic Organic Forest (Layered Alpine Conifers & Spreading Broadleaf Oaks) + Foreground/Edge Grass Clumps
    if (!this.atm.isIndoor) {
      this.buildNaturalForest(len, this.atm.foliageColors, snowCapMat, theme);
    }

    // 8b. 3-Layer Parallax Drifting Fog Ribbons (Far Horizon, Mid Ruins, Near Foreground Veil)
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
      const fGeo = new THREE.PlaneGeometry(len + 36, fs.h);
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
      fMesh.position.set(centerX, fs.y, fs.z);
      this.scene.add(fMesh);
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
      dummy.position.set(rx, isFg ? -1.45 + sc * 0.2 : sc * 0.28 - 0.25, rz);
      dummy.rotation.set(i * 0.7, i * 1.2, i * 0.4);
      dummy.scale.set(sc * 1.2, sc * 0.72, sc);
      dummy.updateMatrix();
      rockInst.setMatrixAt(i, dummy.matrix);
    }
    rockInst.instanceMatrix.needsUpdate = true;
    this.scene.add(rockInst);

    // 10. Dramatic Volumetric Diagonal God-Ray Light Shafts
    const shaftGeo = new THREE.PlaneGeometry(5.6, 16);
    const shaftMat = new THREE.MeshBasicMaterial({
      map: this.rayTex,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.disposableGeos.push(shaftGeo);
    this.disposableMats.push(shaftMat);

    for (let sx = 5; sx < len; sx += 11.5) {
      const shaft = new THREE.Mesh(shaftGeo, shaftMat);
      shaft.position.set(sx, 5.4, -2.1 + ((sx * 7) % 3) * 0.8);
      shaft.rotation.z = -0.34;
      this.scene.add(shaft);
    }

    // 11. Stage 6 Final Landmark: Composite 3D Alderbrook Hillside Cave Mouth (Before the Stillbell!)
    if (this.stage.isFinalApproach) {
      const caveX = this.to3dX(this.worldLength - 135);
      const caveGroup = new THREE.Group();

      const hillGeo = new THREE.DodecahedronGeometry(4.6, 1);
      const hillMat = new THREE.MeshStandardMaterial({
        color: 0x333c38,
        roughness: 0.94,
        flatShading: true,
      });
      const tunnelGeo = new THREE.CylinderGeometry(1.85, 2.0, 2.8, 10, 1, false, 0, Math.PI);
      const tunnelMat = new THREE.MeshBasicMaterial({ color: 0x05070b, side: THREE.DoubleSide });
      const timberGeo = new THREE.BoxGeometry(4.2, 0.34, 0.42);
      const timberMat = new THREE.MeshStandardMaterial({ color: 0x4a2f1d, roughness: 0.9 });
      this.disposableGeos.push(hillGeo, tunnelGeo, timberGeo);
      this.disposableMats.push(hillMat, tunnelMat, timberMat);

      const hillMain = new THREE.Mesh(hillGeo, hillMat);
      hillMain.scale.set(1.35, 1.05, 0.9);
      hillMain.position.set(1.2, 2.6, -2.8);
      caveGroup.add(hillMain);

      const tunnel = new THREE.Mesh(tunnelGeo, tunnelMat);
      tunnel.rotation.z = Math.PI / 2;
      tunnel.rotation.y = Math.PI / 2;
      tunnel.position.set(0.2, 1.2, -1.35);
      caveGroup.add(tunnel);

      const beam = new THREE.Mesh(timberGeo, timberMat);
      beam.position.set(0.2, 3.25, -0.8);
      caveGroup.add(beam);

      const caveFlame = new THREE.Mesh(flameGeo, flameMat);
      caveFlame.position.set(-1.6, 2.1, -0.7);
      caveGroup.add(caveFlame);
      this.torchAnchors.push({
        x: caveX - 1.6,
        y: 2.2,
        z: -0.7,
        phase: 0.5,
        flameMesh: caveFlame,
      });

      caveGroup.position.set(caveX, 0, 0);
      this.scene.add(caveGroup);
    }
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
        slope.castShadow = !this.isSoftwareGl;
        slope.receiveShadow = !this.isSoftwareGl;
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
      floor.receiveShadow = !this.isSoftwareGl;
      g.add(floor);

      const doorstep = new THREE.Mesh(stepGeo, trimStoneMat);
      doorstep.position.set(0, 0.0, depth * 0.5 + 0.18);
      doorstep.receiveShadow = !this.isSoftwareGl;
      g.add(doorstep);

      const backOuter = new THREE.Mesh(backOuterGeo, extWallMat);
      backOuter.position.set(0, height * 0.5, -depth * 0.48);
      backOuter.castShadow = !this.isSoftwareGl;
      backOuter.receiveShadow = !this.isSoftwareGl;
      g.add(backOuter);

      const backInner = new THREE.Mesh(backInnerGeo, backWallMat);
      backInner.position.set(0, height * 0.48, -depth * 0.41);
      backInner.receiveShadow = !this.isSoftwareGl;
      g.add(backInner);

      const frontZ = depth * 0.47;
      for (const side of [-1, 1]) {
        const sWall = new THREE.Mesh(sideWallGeo, extWallMat);
        sWall.position.set(side * (width * 0.48), height * 0.5, 0);
        sWall.castShadow = !this.isSoftwareGl;
        sWall.receiveShadow = !this.isSoftwareGl;
        g.add(sWall);

        // 4 structural front-wall pieces framing an actual open see-through window cutout
        const cheekCX = side * (doorHalfW + cheekW * 0.5);

        const apron = new THREE.Mesh(winApronGeo, frontWallMat);
        apron.position.set(cheekCX, winBot * 0.5, frontZ);
        apron.castShadow = !this.isSoftwareGl;
        apron.receiveShadow = !this.isSoftwareGl;
        g.add(apron);

        const header = new THREE.Mesh(winHeaderGeo, frontWallMat);
        header.position.set(cheekCX, winTop + (height - winTop) * 0.5, frontZ);
        header.castShadow = !this.isSoftwareGl;
        header.receiveShadow = !this.isSoftwareGl;
        g.add(header);

        for (const jSide of [-1, 1]) {
          const jamb = new THREE.Mesh(winJambGeo, frontWallMat);
          jamb.position.set(cheekCX + jSide * ((winW + jambW) * 0.5), winY, frontZ);
          jamb.castShadow = !this.isSoftwareGl;
          jamb.receiveShadow = !this.isSoftwareGl;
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
      frontLintel.castShadow = !this.isSoftwareGl;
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
      chimney.castShadow = !this.isSoftwareGl;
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
      anvil.castShadow = !this.isSoftwareGl;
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
      kilnBase.castShadow = !this.isSoftwareGl;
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
    const mountainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.95,
      metalness: 0.04,
      flatShading: true,
    });
    this.disposableMats.push(mountainMat);

    const rockBase = new THREE.Color(cliffColor);
    const valleyColor = new THREE.Color(foliagePalette[0]).lerp(rockBase, 0.55);
    const ridgeHighlight = rockBase.clone().offsetHSL(0, -0.05, 0.14);
    const snowColor = new THREE.Color(theme === 'kiln' ? 0x6b2718 : 0xdbe6f4);

    const layers = [
      { zCenter: -22.5, depth: 15, segX: 108, segZ: 14, maxH: 8.8, baseY: -1.6, snowMin: 0.72, seed: 1.7 },
      { zCenter: -39.0, depth: 24, segX: 140, segZ: 18, maxH: 20.5, baseY: -2.2, snowMin: 0.54, seed: 4.3 },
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
        const envelope = Math.pow(Math.sin(uZ * Math.PI), 0.78);

        // Multi-octave ridged alpine noise for craggy summits & glacial saddles
        const r1 = 1 - Math.abs(Math.sin(wx * 0.095 + layer.seed + Math.cos(vz * 0.18) * 0.8));
        const r2 = 1 - Math.abs(Math.sin(wx * 0.21 + vz * 0.27 + layer.seed * 2.1));
        const r3 = Math.sin(wx * 0.48 - vz * 0.41 + layer.seed) * 0.5 + 0.5;
        const mass = 0.62 + 0.38 * Math.sin(wx * 0.042 + layer.seed * 1.4);

        const rawH = (r1 * r1 * 0.6 + r2 * 0.28 + r3 * 0.12) * mass * envelope;
        pos.setY(i, layer.baseY + rawH * layer.maxH);
      }

      geo.computeVertexNormals();
      const norm = geo.attributes.normal as THREE.BufferAttribute;
      const colors = new Float32Array(pos.count * 3);

      for (let i = 0; i < pos.count; i++) {
        const vy = pos.getY(i) - layer.baseY;
        const ny = norm.getY(i);
        const hNorm = Math.max(0, Math.min(1, vy / (layer.maxH * 0.75)));

        if (hNorm > layer.snowMin && ny > 0.46) {
          const snowMix = Math.min(1, ((hNorm - layer.snowMin) / 0.18) * ((ny - 0.42) / 0.28));
          colTmp.copy(ridgeHighlight).lerp(snowColor, snowMix);
        } else if (ny < 0.68) {
          colTmp.copy(rockBase).lerp(ridgeHighlight, hNorm * 0.45);
        } else {
          colTmp.copy(valleyColor).lerp(rockBase, Math.min(1, hNorm * 1.25));
        }
        colors[i * 3] = colTmp.r;
        colors[i * 3 + 1] = colTmp.g;
        colors[i * 3 + 2] = colTmp.b;
      }

      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      this.disposableGeos.push(geo);

      const mtnMesh = new THREE.Mesh(geo, mountainMat);
      mtnMesh.position.set(centerX, 0, layer.zCenter);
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
    // 5 curved tapered blades fanning outward per grass clump (root-to-tip vertex color gradient)
    const blades = [
      { ox: 0.0, oz: 0.0, yaw: 0.2, lean: 0.14, h: 0.62, w: 0.06 },
      { ox: -0.07, oz: 0.05, yaw: 2.1, lean: 0.28, h: 0.52, w: 0.052 },
      { ox: 0.08, oz: 0.04, yaw: -1.1, lean: 0.26, h: 0.56, w: 0.052 },
      { ox: -0.05, oz: -0.06, yaw: 3.4, lean: 0.34, h: 0.44, w: 0.048 },
      { ox: 0.06, oz: -0.05, yaw: 5.0, lean: 0.32, h: 0.47, w: 0.048 },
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

    // 3 light-depth foliage materials per palette entry (deep underside, mid, sunlit crown)
    const foliageSets = foliagePalette.map((hex) => {
      const base = new THREE.Color(hex);
      const shadow = new THREE.MeshStandardMaterial({
        color: base.clone().offsetHSL(0.012, 0.04, -0.045),
        roughness: 0.88,
        flatShading: true,
      });
      const mid = new THREE.MeshStandardMaterial({
        color: base.clone(),
        roughness: 0.84,
        flatShading: true,
      });
      const sun = new THREE.MeshStandardMaterial({
        color: base.clone().offsetHSL(-0.015, 0.05, 0.07),
        roughness: 0.8,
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

    for (let i = 0; i < treeSpots.length; i++) {
      const s = treeSpots[i];
      const fSet = foliageSets[i % foliageSets.length];
      const treeGroup = new THREE.Group();
      treeGroup.position.set(s.x, s.yOff, s.z);
      treeGroup.scale.setScalar(s.scale);
      treeGroup.rotation.y = (i * 1.61) % (Math.PI * 2);

      if (s.isConifer) {
        const trunk = new THREE.Mesh(coniferTrunkGeo, barkMat);
        trunk.position.y = 1.92;
        trunk.rotation.z = Math.sin(i * 1.9) * 0.035;
        trunk.castShadow = !this.isSoftwareGl;
        treeGroup.add(trunk);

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
            const frond = new THREE.Mesh(pinePadGeo, boughMat);
            frond.position.set(
              Math.cos(ang) * tierRad * 0.62,
              tierY,
              Math.sin(ang) * tierRad * 0.62
            );
            frond.rotation.set(
              Math.sin(ang) * 0.38,
              -ang,
              -Math.cos(ang) * 0.38
            );
            frond.scale.set(tierRad * 1.15, 0.85, tierRad * 1.15);
            frond.castShadow = !this.isSoftwareGl;
            frond.receiveShadow = !this.isSoftwareGl;
            treeGroup.add(frond);
          }

          if (tIdx >= 2) {
            const tierSnow = new THREE.Mesh(snowPatchGeo, snowCapMat);
            tierSnow.position.set(0, tierY + 0.16, 0);
            tierSnow.scale.set(tierRad * 0.88, 0.48, tierRad * 0.88);
            tierSnow.visible = this.weather === 'snow';
            treeGroup.add(tierSnow);
            this.snowCapMeshes.push(tierSnow);
          }
        }

        const spire = new THREE.Mesh(pinePadGeo, fSet.sun);
        spire.position.set(0, 4.18, 0);
        spire.scale.set(0.55, 1.35, 0.55);
        treeGroup.add(spire);
      } else {
        const trunk = new THREE.Mesh(trunkGeo, barkMat);
        trunk.position.y = 1.34;
        trunk.rotation.z = Math.sin(i * 2.1) * 0.06;
        trunk.castShadow = !this.isSoftwareGl;
        trunk.receiveShadow = !this.isSoftwareGl;
        treeGroup.add(trunk);

        // Multi-tiered spreading broadleaf canopy
        const crownCore = new THREE.Mesh(oakLeafGeoA, fSet.sun);
        crownCore.position.set(0, 3.28, 0);
        crownCore.scale.set(1.24, 0.78, 1.18);
        crownCore.castShadow = !this.isSoftwareGl;
        treeGroup.add(crownCore);

        const crownUnder = new THREE.Mesh(oakLeafGeoB, fSet.shadow);
        crownUnder.position.set(0.18, 2.75, 0.12);
        crownUnder.scale.set(1.15, 0.65, 1.12);
        treeGroup.add(crownUnder);

        const crownSnow = new THREE.Mesh(snowPatchGeo, snowCapMat);
        crownSnow.position.set(0, 3.52, 0);
        crownSnow.scale.set(1.14, 0.58, 1.1);
        crownSnow.visible = this.weather === 'snow';
        treeGroup.add(crownSnow);
        this.snowCapMeshes.push(crownSnow);

        for (let b = 0; b < oakLimbs.length; b++) {
          const bo = oakLimbs[b];
          const limbPivot = new THREE.Group();
          limbPivot.position.set(0, bo.y, 0);
          limbPivot.rotation.y = bo.ang + (i % 3) * 0.22;

          const limb = new THREE.Mesh(boughGeo, barkMat);
          limb.position.set(0.55, 0.44, 0);
          limb.rotation.z = -bo.tilt;
          limb.castShadow = !this.isSoftwareGl;
          limbPivot.add(limb);

          const twig = new THREE.Mesh(twigGeo, barkMat);
          twig.position.set(1.02, 0.94, 0.18);
          twig.rotation.set(0.22, 0, -0.45);
          limbPivot.add(twig);

          const mainLeaf = new THREE.Mesh(b % 2 === 0 ? oakLeafGeoA : oakLeafGeoB, fSet.mid);
          mainLeaf.position.set(1.18, 0.98, 0);
          mainLeaf.scale.set(1.02 * bo.sc, 0.68 * bo.sc, 0.96 * bo.sc);
          mainLeaf.castShadow = !this.isSoftwareGl;
          mainLeaf.receiveShadow = !this.isSoftwareGl;
          limbPivot.add(mainLeaf);

          const subLeaf = new THREE.Mesh(oakLeafGeoB, b % 2 === 0 ? fSet.sun : fSet.mid);
          subLeaf.position.set(1.42, 1.24, 0.34);
          subLeaf.scale.set(0.76 * bo.sc, 0.56 * bo.sc, 0.76 * bo.sc);
          limbPivot.add(subLeaf);

          const bSnow = new THREE.Mesh(snowPatchGeo, snowCapMat);
          bSnow.position.set(1.18, 1.22, 0);
          bSnow.scale.set(0.84 * bo.sc, 0.46 * bo.sc, 0.8 * bo.sc);
          bSnow.visible = this.weather === 'snow';
          limbPivot.add(bSnow);
          this.snowCapMeshes.push(bSnow);

          treeGroup.add(limbPivot);
        }
      }

      this.scene.add(treeGroup);
      this.swayingTrees.push({
        group: treeGroup,
        phase: s.x * 0.42 + i * 0.71,
        amp: 0.028 + (i % 4) * 0.009,
      });
    }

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

    // 1. Rear stone verge grass (strictly outside camp shop doorways so interiors stay wooden-clean!)
    const campShopXs = theme === 'camp' ? [340, 800, 1260, 1720].map((v) => this.to3dX(v)) : [];
    for (let gx = -2; gx < len + 2; gx += 0.62) {
      if (campShopXs.some((cx) => Math.abs(gx - cx) < 2.95)) continue;
      this.grassSeeds.push({
        x: gx + Math.sin(gx * 5.1) * 0.16,
        y: 0.0,
        z: -3.96 - Math.abs(Math.sin(gx * 2.3)) * 0.36,
        scale: 0.8 + (Math.abs(Math.floor(gx * 11)) % 5) * 0.14,
        phase: gx * 0.9,
      });
    }
    // 2. Dense Foreground Meadow Edge immediately outside the stone curb (never inside the cobble road!)
    for (let gx = -2; gx < len + 2; gx += 0.52) {
      this.grassSeeds.push({
        x: gx + Math.cos(gx * 4.3) * 0.15,
        y: -0.04,
        z: 4.02 + Math.abs(Math.sin(gx * 3.1)) * 0.45,
        scale: 0.88 + (Math.abs(Math.floor(gx * 7)) % 4) * 0.16,
        phase: gx * 0.85 + 0.7,
      });
    }
    // 3. Rich Soft Near-Camera Foreground Meadow Carpet sweeping across the lower viewport frame
    for (let gx = -3; gx < len + 3; gx += 0.58) {
      this.grassSeeds.push({
        x: gx + Math.sin(gx * 2.9) * 0.2,
        y: -0.22 - Math.abs(Math.cos(gx * 1.8)) * 0.24,
        z: 4.55 + Math.abs(Math.sin(gx * 1.7)) * 1.35,
        scale: 1.32 + (Math.abs(Math.floor(gx * 5)) % 4) * 0.2,
        phase: gx * 0.9 + 1.8,
      });
    }

    if (this.grassSeeds.length > 0) {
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

    if (prop.kind === 'chest') {
      const baseGeo = new THREE.BoxGeometry(0.95, 0.46, 0.62);
      const lidGeo = new THREE.BoxGeometry(1.0, 0.24, 0.66);
      const strapGeo = new THREE.BoxGeometry(0.12, 0.48, 0.66);
      this.disposableGeos.push(baseGeo, lidGeo, strapGeo);

      const base = new THREE.Mesh(baseGeo, woodMat);
      base.position.y = 0.23;
      base.castShadow = !this.isSoftwareGl;
      group.add(base);

      const lid = new THREE.Mesh(lidGeo, woodMat);
      lid.position.y = 0.56;
      lid.castShadow = !this.isSoftwareGl;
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
      rock.castShadow = !this.isSoftwareGl;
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
      const boxGeo = new THREE.BoxGeometry(0.76, 0.72, 0.72);
      this.disposableGeos.push(boxGeo);
      const crate = new THREE.Mesh(boxGeo, woodMat);
      crate.position.y = 0.36;
      crate.castShadow = !this.isSoftwareGl;
      group.add(crate);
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
      coffer.castShadow = !this.isSoftwareGl;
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
      hearth.castShadow = !this.isSoftwareGl;
      hearth.receiveShadow = !this.isSoftwareGl;
      group.add(hearth);

      const chimney = new THREE.Mesh(pipeGeo, anvilMat);
      chimney.position.set(-0.68, 1.48, -0.35);
      chimney.castShadow = !this.isSoftwareGl;
      group.add(chimney);

      const anvilBase = new THREE.Mesh(anvilBodyGeo, anvilMat);
      anvilBase.position.set(0.55, 0.46, 0.14);
      anvilBase.castShadow = !this.isSoftwareGl;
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
      base.castShadow = !this.isSoftwareGl;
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
      cauldron.castShadow = !this.isSoftwareGl;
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
        post.castShadow = !this.isSoftwareGl;
        group.add(post);
      }
      const board = new THREE.Mesh(boardGeo, woodMat);
      board.position.y = 1.32;
      board.castShadow = !this.isSoftwareGl;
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
      base.receiveShadow = !this.isSoftwareGl;
      group.add(base);

      const pivot = new THREE.Group();
      pivot.position.y = 0.16;

      const pole = new THREE.Mesh(pegGeo, woodMat);
      pole.position.y = 0.82;
      pole.castShadow = !this.isSoftwareGl;
      pivot.add(pole);

      const arms = new THREE.Mesh(crossGeo, woodMat);
      arms.position.y = 1.24;
      pivot.add(arms);

      const sack = new THREE.Mesh(sackGeo, sackMat);
      sack.position.y = 1.12;
      sack.castShadow = !this.isSoftwareGl;
      pivot.add(sack);

      const helm = new THREE.Mesh(helmGeo, ironMat);
      helm.position.y = 1.72;
      helm.castShadow = !this.isSoftwareGl;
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
        post.castShadow = !this.isSoftwareGl;
        group.add(post);
      }
      const topBeam = new THREE.Mesh(lintelGeo, woodMat);
      topBeam.position.set(0, 2.98, -0.2);
      topBeam.castShadow = !this.isSoftwareGl;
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
      // Carved Sealed Vault Gate with glowing teal-amber lock sigil
      const pillarGeo = new THREE.BoxGeometry(0.38, 2.25, 0.44);
      const lintelGeo = new THREE.BoxGeometry(2.1, 0.34, 0.48);
      const doorGeo = new THREE.BoxGeometry(1.38, 1.95, 0.14);
      const lockGeo = new THREE.OctahedronGeometry(0.24, 0);
      const ironDoorMat = new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.52,
        metalness: 0.65,
      });
      const lockMat = new THREE.MeshStandardMaterial({
        color: 0x5eead4,
        emissive: new THREE.Color(0x0d9488),
        emissiveIntensity: 0.78,
        roughness: 0.25,
      });
      this.disposableGeos.push(pillarGeo, lintelGeo, doorGeo, lockGeo);
      this.disposableMats.push(ironDoorMat, lockMat);

      for (const side of [-1, 1]) {
        const pil = new THREE.Mesh(pillarGeo, stoneMat);
        pil.position.set(side * 0.85, 1.12, -0.1);
        group.add(pil);
      }
      const lintel = new THREE.Mesh(lintelGeo, brassMat);
      lintel.position.set(0, 2.32, -0.08);
      group.add(lintel);

      const gate = new THREE.Mesh(doorGeo, ironDoorMat);
      gate.position.set(0, 0.98, -0.14);
      group.add(gate);
      visual.lidMesh = gate;

      const lockRune = new THREE.Mesh(lockGeo, lockMat);
      lockRune.position.set(0, 1.08, 0.02);
      group.add(lockRune);
      visual.glowMesh = lockRune;
    } else {
      // Exit Portal Archway or Cave Mouth Marker Beacon
      const pillarGeo = new THREE.BoxGeometry(0.45, 2.8, 0.55);
      const archTopGeo = new THREE.BoxGeometry(2.4, 0.45, 0.6);
      const portalGlowGeo = new THREE.PlaneGeometry(1.5, 2.3);
      const portalGlowMat = new THREE.MeshBasicMaterial({
        color: prop.kind === 'caveMouth' ? 0xfbbf24 : 0x5eead4,
        transparent: true,
        opacity: 0.62,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      this.disposableGeos.push(pillarGeo, archTopGeo, portalGlowGeo);
      this.disposableMats.push(portalGlowMat);

      if (prop.kind === 'portal') {
        const lp = new THREE.Mesh(pillarGeo, stoneMat);
        lp.position.set(-0.95, 1.4, -0.35);
        const rp = new THREE.Mesh(pillarGeo, stoneMat);
        rp.position.set(0.95, 1.4, -0.35);
        const top = new THREE.Mesh(archTopGeo, brassMat);
        top.position.set(0, 2.9, -0.35);
        group.add(lp, rp, top);
      }
      const glow = new THREE.Mesh(portalGlowGeo, portalGlowMat);
      glow.position.set(0, 1.35, -0.25);
      group.add(glow);
      visual.glowMesh = glow;
    }

    group.position.set(this.to3dX(prop.x), this.to3dY(prop.y), this.to3dZ(prop.z ?? -32));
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

    const sx3 = state.shakeX * WORLD_SCALE;
    const sy3 = -state.shakeY * WORLD_SCALE;
    this.camera.position.set(camCenterX + sx3, camY + sy3, camZ);
    this.camera.lookAt(camCenterX + sx3 * 0.4, lookY + sy3 * 0.4, lookZ);
    this.camera.updateMatrixWorld();

    if (this.tiltShiftPass) {
      this.tiltShiftPass.uniforms.uBlurStrength.value =
        (this.isSoftwareGl ? 1.8 : 2.8) * (1 - 0.58 * sb);
      this.tiltShiftPass.uniforms.uVignette.value = 0.28 + punch * 0.16;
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

    // Keep DirectionalLight shadow frustum centered around active diorama view
    this.sunLight.position.set(
      camCenterX + this.atm.sunDir[0],
      this.atm.sunDir[1],
      this.atm.sunDir[2]
    );
    this.sunLight.target.position.set(camCenterX, 0, 0);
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

    // Gentle breeze sway on hanging faction archway banners + Abbey/Kiln fluid shimmer
    for (let i = 0; i < this.bannerMeshes.length; i++) {
      this.bannerMeshes[i].rotation.x = Math.sin(t * 2.1 + i * 1.3) * 0.06 + 0.03;
    }
    if (this.fluidMesh && this.fluidMat) {
      this.fluidMesh.position.y = -0.22 + Math.sin(t * 1.6) * 0.03;
      const baseIntensity = this.stage.theme === 'kiln' ? 1.45 : 0.45;
      this.fluidMat.emissiveIntensity = baseIntensity + Math.sin(t * 2.4) * 0.15;
    }

    // Pick up to 4 closest torch anchors to camCenterX without allocating arrays
    let assigned = 0;
    for (let i = 0; i < this.torchAnchors.length && assigned < this.torchLights.length; i++) {
      const a = this.torchAnchors[i];
      if (Math.abs(a.x - camCenterX) < 16) {
        const pl = this.torchLights[assigned];
        pl.position.set(a.x, a.y, a.z + 0.5);
        pl.intensity = 2.2 + Math.sin(t * 12 + a.phase) * 0.4;
        assigned++;
      }
    }
    for (let j = assigned; j < this.torchLights.length; j++) {
      this.torchLights[j].intensity = 0;
    }

    // Pulse inlaid glowing magical courtyard runes
    for (let i = 0; i < this.runeMeshes.length; i++) {
      const r = this.runeMeshes[i];
      r.rotation.z = t * 0.18 * (i % 2 === 0 ? 1 : -1);
    }

    // 2b. Animate Wind-Swaying Trees, Meadow Grass & 3-Layer Parallax Drifting Fog
    const windBoost = this.weather === 'rain' ? 1.55 : this.weather === 'snow' ? 1.25 : 1.0;
    for (let i = 0; i < this.swayingTrees.length; i++) {
      const tr = this.swayingTrees[i];
      tr.group.rotation.z = Math.sin(t * 1.45 * windBoost + tr.phase) * tr.amp * windBoost;
      tr.group.rotation.x = Math.cos(t * 1.05 + tr.phase * 0.7) * tr.amp * 0.5;
    }
    if (this.grassInst && this.grassSeeds.length > 0) {
      for (let i = 0; i < this.grassSeeds.length; i++) {
        const gs = this.grassSeeds[i];
        const gustWave = Math.sin(t * 2.5 * windBoost + gs.x * 0.52 + gs.phase * 0.35);
        this.grassDummy.position.set(gs.x, gs.y, gs.z);
        this.grassDummy.rotation.set(
          Math.cos(t * 1.9 + gs.phase) * 0.09 * windBoost,
          gs.phase,
          gustWave * 0.25 * windBoost
        );
        this.grassDummy.scale.setScalar(gs.scale);
        this.grassDummy.updateMatrix();
        this.grassInst.setMatrixAt(i, this.grassDummy.matrix);
      }
      this.grassInst.instanceMatrix.needsUpdate = true;
    }
    for (let i = 0; i < this.fogRibbons.length; i++) {
      const r = this.fogRibbons[i];
      r.tex.offset.x = (t * r.windSpeed + camCenterX * r.parallax * 0.025) % 1;
    }

    // 3. Animate 3D Floating Snowflakes / Mist / Embers / Breeze + Slanted Rain Streaks & Splash Ripples
    for (let i = 0; i < this.ambientCount; i++) {
      const idx = i * 3;
      const ph = this.ambientPhases[i];
      if (this.weather === 'snow') {
        this.ambientPositions[idx] += Math.sin(t * 1.4 + ph) * 0.016 - 0.012;
        this.ambientPositions[idx + 1] -= 0.036 + (i % 5) * 0.004;
        if (this.ambientPositions[idx + 1] < 0.05) {
          this.ambientPositions[idx] = camCenterX + (Math.random() - 0.5) * 30;
          this.ambientPositions[idx + 1] = 8.6 + Math.random() * 1.8;
        }
      } else if (this.weather === 'rain') {
        this.ambientPositions[idx] -= 0.08;
        this.ambientPositions[idx + 1] -= 0.28;
        if (this.ambientPositions[idx + 1] < 0) {
          this.ambientPositions[idx] = camCenterX + (Math.random() - 0.5) * 32;
          this.ambientPositions[idx + 1] = 8.5 + Math.random() * 2;
        }
      } else if (this.weather === 'embers') {
        this.ambientPositions[idx] += Math.sin(t * 2.4 + ph) * 0.014;
        this.ambientPositions[idx + 1] += 0.024;
        if (this.ambientPositions[idx + 1] > 8.8) {
          this.ambientPositions[idx] = camCenterX + (Math.random() - 0.5) * 30;
          this.ambientPositions[idx + 1] = 0.15;
        }
      } else {
        this.ambientPositions[idx] += Math.sin(t * 0.9 + ph) * 0.011;
        this.ambientPositions[idx + 1] += 0.008;
        if (this.ambientPositions[idx + 1] > 8.5) {
          this.ambientPositions[idx] = camCenterX + (Math.random() - 0.5) * 30;
          this.ambientPositions[idx + 1] = 0.2;
        }
      }
      if (Math.abs(this.ambientPositions[idx] - camCenterX) > 18) {
        this.ambientPositions[idx] = camCenterX + (Math.random() - 0.5) * 30;
      }
    }
    this.ambientPoints.geometry.attributes.position.needsUpdate = true;

    if (this.weather === 'rain') {
      for (let i = 0; i < this.rainDrops.length; i++) {
        const d = this.rainDrops[i];
        d.x -= rawDt * 2.5;
        d.y -= d.spd * rawDt;
        if (d.y < 0 || Math.abs(d.x - camCenterX) > 17) {
          d.y = 8.6 + Math.random() * 2.4;
          d.x = camCenterX + (Math.random() - 0.5) * 30;
        }
        this.rainDummy.position.set(d.x, d.y, d.z);
        this.rainDummy.rotation.set(0, 0, -0.18);
        this.rainDummy.updateMatrix();
        this.rainInst.setMatrixAt(i, this.rainDummy.matrix);
      }
      this.rainInst.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < this.rainSplashPool.length; i++) {
        const sp = this.rainSplashPool[i];
        const cycle = (t * 2.2 + sp.phase) % 1;
        const sc = 0.4 + cycle * 2.3;
        sp.mesh.position.set(camCenterX + sp.xOffset, 0.032, sp.z);
        sp.mesh.scale.set(sc, sc, 1);
        sp.mat.opacity = (1 - cycle) * 0.48;
      }
    }

    // 4. Update Hero Crisp 80x72 Sprite Mesh in full 3D (X, Y, Z) Courtyard Coordinates!
    const p = state.player;
    const px3 = this.to3dX(p.x);
    const py3 = this.to3dY(p.y);
    const pz3 = this.to3dZ(p.z);
    const frame = this.resolveHeroFrame(p);
    const heroTex = getHeroSpriteTexture(p.hero, frame, state.heroAuraColor);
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
    this.heroMesh.visible = !blinkHide;
    const anchorOffsetX = 0.22 * p.facing;
    this.heroMesh.position.set(px3 + anchorOffsetX, py3 + 1.24, pz3 + 0.06);
    this.heroMesh.rotation.y = p.facing < 0 ? Math.PI : 0;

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
    this.heroMesh.position.x += poseShiftX;
    this.heroMesh.position.y += 1.24 * totalStretch + poseShiftY;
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
    const heroShadowY = landingFloorY + 0.04;
    const airGap3d = Math.max(0, py3 - landingFloorY);
    const heroShadowScale = p.grounded ? 1.22 : Math.max(0.45, 1.12 - airGap3d * 0.14);
    this.heroShadowMesh.position.set(px3, heroShadowY, pz3 + 0.06);
    this.heroShadowMesh.scale.set(heroShadowScale, heroShadowScale * 0.52, 1);

    // Update 0.8m Tactical Brasswright Base Ring + Courtyard Depth Crosshair + Airborne Plumb Line!
    this.heroBaseRingMat.color.set(state.heroAuraColor);
    this.heroBaseRingMat.opacity = p.grounded ? 0.68 : 0.82;
    this.heroBaseRingMesh.position.set(px3, landingFloorY + 0.046, pz3 + 0.06);
    const ringPulse = 1.62 + Math.sin(t * 4.2) * 0.05;
    this.heroBaseRingMesh.scale.set(ringPulse, ringPulse * 0.82, 1);
    this.heroBaseRingMesh.rotation.z = t * 0.45;

    this.heroDepthRailMat.color.set(state.heroAuraColor);
    this.heroDepthRailMesh.position.set(px3, 0.024, 0);
    this.heroLaneStripMat.color.set(state.heroAuraColor);
    this.heroLaneStripMesh.position.set(px3, landingFloorY + 0.042, pz3 + 0.06);

    if (airGap3d > 0.14) {
      this.heroPlumbMesh.visible = true;
      this.heroPlumbMat.color.set(state.heroAuraColor);
      this.heroPlumbMesh.position.set(px3, landingFloorY + airGap3d * 0.5 + 0.05, pz3 + 0.06);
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
    this.heroAuraMesh.position.set(px3, py3 + 1.15, pz3 - 0.08);
    this.heroGroundLight.position.set(px3, py3 + 0.28, pz3 + 0.35);
    this.heroGroundLight.color.set(0xfbbf24);

    // 4b. Artificial Bell 3D Harmonic Courtyard Shockwave & Dynamic Flash Light
    if (state.bellShockwave) {
      const bw = state.bellShockwave;
      const bx3 = this.to3dX(bw.x);
      const by3 = Math.max(0.05, this.to3dY(bw.y) + 0.05);
      const bz3 = this.to3dZ(bw.z ?? 0);
      const radius = 1.6 + bw.progress * 17.5;
      const fade = Math.max(0, 1 - bw.progress);
      this.bellWaveMesh.visible = true;
      this.bellWaveMat.color.set(bw.color);
      this.bellWaveMat.opacity = fade * 0.92;
      this.bellWaveMesh.position.set(bx3, by3, bz3);
      this.bellWaveMesh.scale.set(radius, radius, 1);
      this.bellWaveMesh.rotation.z = bw.progress * 2.4;

      this.bellFlashLight.position.set(bx3, by3 + 2.4, bz3 + 2.0);
      this.bellFlashLight.color.set(bw.color);
      this.bellFlashLight.intensity = fade * 16.0;
    } else {
      this.bellWaveMesh.visible = false;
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
        slot.group.visible = true;
        slot.group.position.set(this.to3dX(z.x), Math.max(0, this.to3dY(z.y)), this.to3dZ(z.z));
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
        slot.group.visible = true;
        slot.group.position.set(this.to3dX(u.x), Math.max(0, this.to3dY(u.y)), this.to3dZ(u.z));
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
        slot.mesh.position.set(
          this.to3dX(img.x) + 0.22 * img.facing,
          this.to3dY(img.y) + 1.24,
          this.to3dZ(img.z ?? 0) + 0.02
        );
        slot.mesh.rotation.y = img.facing < 0 ? Math.PI : 0;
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
        mesh.castShadow = !this.isSoftwareGl;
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
        entry = { mesh, mat, shadow, ring, ringMat };
        this.enemyMeshes.set(e.id, entry);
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

      const ex3 = this.to3dX(e.x);
      const ey3 = this.to3dY(e.y);
      const ez3 = this.to3dZ(e.z);
      const ezNorm = Math.max(-1, Math.min(1, (e.z || 0) / 142));
      entry.mat.color.setRGB(
        0.77 + ezNorm * 0.065,
        0.755 + ezNorm * 0.045,
        0.74 - ezNorm * 0.015
      );
      const eliteMult = e.isElite ? 1.14 : 1.0;
      const sizeH = (e.isBoss ? 3.38 : 2.24) * eliteMult;
      const sizeW = (e.isBoss ? 3.66 : 2.24) * eliteMult;
      entry.mesh.position.set(ex3, ey3 + sizeH * 0.47, ez3);
      entry.mesh.rotation.y = e.facing < 0 ? Math.PI : 0;
      entry.mesh.scale.set(sizeW, sizeH, 1);
      entry.mesh.visible = true;

      const sScale = Math.max(0.4, (e.isBoss ? 1.8 : e.isElite ? 1.25 : 1.05) - ey3 * 0.12);
      const enemyShadowY = e.grounded && ey3 > 0.1 ? ey3 + 0.04 : 0.04;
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
        this.scene.remove(entry.mesh, entry.shadow, entry.ring);
        entry.mat.dispose();
        entry.ringMat.dispose();
        this.enemyMeshes.delete(id);
      }
    }

    // 7. Update 3D Props (Chests, Relics, Bell Caches, Campfires, Ore, Crates, Portals)
    for (const prop of state.props) {
      const vis = this.getOrCreatePropVisual(prop);
      if (
        prop.kind === 'crate' ||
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
        if (vis.lidMesh) vis.lidMesh.visible = !prop.opened;
        if (vis.glowMesh) {
          vis.glowMesh.visible = !prop.opened;
          vis.glowMesh.rotation.y = t * 2.1;
          vis.glowMesh.position.y = 1.08 + Math.sin(t * 3.5) * 0.08;
        }
      }
      if (prop.kind === 'sideQuestKey' && vis.glowMesh) {
        vis.glowMesh.rotation.y = t * 2.6;
        vis.glowMesh.position.y = 0.96 + Math.sin(t * 4.2) * 0.14;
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
            Math.floor(t * 2.1 + npc.x * 0.01) % 2 === 0 ? 'idle0' : 'idle1',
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
        mesh.castShadow = !this.isSoftwareGl;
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
        slot.mesh.position.set(this.to3dX(pr.x), this.to3dY(pr.y), this.to3dZ(pr.z ?? 0) + 0.12);
        if (isLinear) {
          slot.mesh.rotation.set(0, 0, Math.atan2(-pr.vy, pr.vx));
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
        slot.mesh.position.set(this.to3dX(orb.x), this.to3dY(orb.y), this.to3dZ(orb.z ?? 0) + 0.1);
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
        slot.group.position.set(
          this.to3dX(drop.x),
          this.to3dY(drop.y) + Math.sin(t * 4.5 + drop.id) * 0.08,
          this.to3dZ(drop.z ?? 0) + 0.14
        );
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
        slot.mesh.position.set(this.to3dX(pt.x), this.to3dY(pt.y), this.to3dZ(pt.z ?? 0) + 0.16);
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

    // 12. Render 3D WebGL Scene (EffectComposer with Bloom + Tilt-Shift DOF on GPU, direct on Software WebGL)
    if (this.composer && !this.isSoftwareGl) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    // 13. Render Crisp Unblurred 2D Overlay (Aiming Reticle, Slash Arcs, Enemy HP, Loot Labels, Damage Numbers)
    this.render2dOverlay(state);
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
        const center = this.projectToOverlay(this.to3dX(z.x), this.to3dY(z.y), this.to3dZ(z.z));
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
      const o = this.projectToOverlay(
        this.to3dX(state.aimOverlay.originX),
        this.to3dY(state.aimOverlay.originY),
        this.to3dZ(state.aimOverlay.originZ ?? 0) + 0.08
      );
      const tgt = this.projectToOverlay(
        this.to3dX(state.aimOverlay.targetX),
        this.to3dY(state.aimOverlay.targetY),
        this.to3dZ(state.aimOverlay.targetZ ?? 0) + 0.08
      );
      drawHd2dAimReticle(ctx, o.x, o.y, tgt.x, tgt.y, state.aimOverlay.color, state.worldTime);
    }

    // 2. Projected Multi-Ribbon Weapon Trails
    for (const arc of state.slashArcs) {
      const sp = this.projectToOverlay(
        this.to3dX(arc.x),
        this.to3dY(arc.y),
        this.to3dZ(arc.z ?? 0) + 0.14
      );
      drawPixelSlashArc(ctx, { ...arc, x: sp.x, y: sp.y });
    }

    // 2b. Artificial Bell Shatter Harmonic Rings & Fracturing Pixel Bell Overlay
    if (state.bellShockwave) {
      const bw = state.bellShockwave;
      const center = this.projectToOverlay(this.to3dX(bw.x), this.to3dY(bw.y - 68), 0.22);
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
      const head = this.projectToOverlay(this.to3dX(e.x), this.to3dY(e.y) + h3d + 0.14, this.to3dZ(e.z));
      if (head.x < -80 || head.x > 1360) continue;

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
          const originPt = this.projectToOverlay(
            this.to3dX(e.x),
            this.to3dY(e.y - 46),
            this.to3dZ(e.z)
          );
          const aimX = e.aimLockX ?? state.player.x;
          const aimY = e.aimLockY ?? state.player.y - 48;
          const aimZ = e.aimLockZ ?? e.z;
          const targetPt = this.projectToOverlay(
            this.to3dX(aimX),
            this.to3dY(aimY),
            this.to3dZ(aimZ)
          );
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
          const groundPt = this.projectToOverlay(
            this.to3dX(aimX),
            this.to3dY(HD2D_GROUND_Y) + 0.03,
            this.to3dZ(aimZ)
          );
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

    // 4. Ground Loot Rarity Badges
    for (const drop of state.groundLoot) {
      const near = Math.abs(drop.x - state.player.x) < 180;
      if (!near && drop.item.rarity !== 'Epic' && drop.item.rarity !== 'Relic') continue;
      const style = RARITY_COLORS[drop.item.rarity];
      const sp = this.projectToOverlay(this.to3dX(drop.x), this.to3dY(drop.y) + 1.15, this.to3dZ(drop.z ?? 0) + 0.15);
      ctx.save();
      ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      const tw = Math.ceil(ctx.measureText(drop.item.name).width) + 14;
      ctx.fillStyle = 'rgba(16, 12, 9, 0.9)';
      ctx.fillRect(Math.round(sp.x - tw / 2), Math.round(sp.y - 14), tw, 22);
      ctx.strokeStyle = style.border;
      ctx.lineWidth = 1;
      ctx.strokeRect(Math.round(sp.x - tw / 2), Math.round(sp.y - 14), tw, 22);
      ctx.fillStyle = style.text;
      ctx.fillText(drop.item.name, sp.x, Math.round(sp.y + 1));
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
      if (dist > 240) continue;
      const sp = this.projectToOverlay(
        this.to3dX(prop.x),
        this.to3dY(prop.y) + 2.25,
        this.to3dZ(prop.z ?? 0)
      );
      if (sp.x < -80 || sp.x > vw + 80) continue;
      ctx.save();
      ctx.font = '600 11px "Cinzel", serif';
      ctx.textAlign = 'center';
      const tw = Math.ceil(ctx.measureText(prop.label).width) + 16;
      ctx.fillStyle = dist < 145 ? 'rgba(42, 24, 9, 0.92)' : 'rgba(14, 11, 8, 0.78)';
      ctx.fillRect(Math.round(sp.x - tw / 2), Math.round(sp.y - 12), tw, 18);
      ctx.strokeStyle = dist < 145 ? '#fbbf24' : '#57534e';
      ctx.lineWidth = dist < 145 ? 1.5 : 1;
      ctx.strokeRect(Math.round(sp.x - tw / 2), Math.round(sp.y - 12), tw, 18);
      ctx.fillStyle = dist < 145 ? '#fde68a' : '#d6d3d1';
      ctx.fillText(prop.label, sp.x, Math.round(sp.y + 1));
      ctx.restore();
    }

    // 5. Floating Damage / Crit / XP Numbers
    for (const fn of state.floatingNumbers) {
      const sp = this.projectToOverlay(this.to3dX(fn.x), this.to3dY(fn.y), this.to3dZ(fn.z ?? 0) + 0.2);
      drawPixelFloatingNumber(ctx, { ...fn, x: sp.x, y: sp.y });
    }
  }

  public dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.resizeObserver?.disconnect();

    this.textures.cobbleMap.dispose();
    this.textures.cobbleBump.dispose();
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
    for (const m of this.disposableMats) m.dispose();

    this.heroMat.dispose();
    this.heroAuraMat.dispose();
    this.heroBaseRingMat.dispose();
    this.heroDepthRailMat.dispose();
    this.heroLaneStripMat.dispose();
    this.heroPlumbMat.dispose();
    this.bellWaveMat.dispose();

    for (const e of this.enemyMeshes.values()) {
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

    this.envRenderTarget.dispose();
    this.pmremGenerator.dispose();
    this.composer?.dispose();
    this.renderer.dispose();
    this.mountEl.innerHTML = '';
  }
}
