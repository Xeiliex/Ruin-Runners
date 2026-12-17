import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { RARITY_COLORS } from './data';
import {
  createThemeTextureSet,
  getEnemySpriteTexture,
  getHeroSpriteTexture,
  type ThemeTextureSet,
} from './Hd2dTextures';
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
  EnemyEntity,
  FloatingNumber,
  GroundLootDrop,
  HeroAoeZone,
  Particle,
  PlatformRect,
  PlayerEntity,
  ProjectileEntity,
  SalvageOrb,
  SlashArc,
  StageConfig,
  StageTheme,
  UltimateStrikeVisual,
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
  floatingNumbers: FloatingNumber[];
  afterimages: Afterimage[];
  aimOverlay: Hd2dAimOverlay | null;
  bellShockwave: Hd2dBellShockwave | null;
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
  warmTint: [number, number, number];
  shadowTint: [number, number, number];
}

const THEME_ATMOSPHERES: Record<StageTheme, ThemeAtmosphere> = {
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
}

// ==================== MAIN HD-2D THREE.JS DIORAMA RENDERER ====================
export class Hd2dSceneRenderer {
  private mountEl: HTMLElement;
  private stage: StageConfig;
  private platforms: PlatformRect[];
  private worldLength: number;
  private worldLen3d: number;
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
  private runeMeshes: THREE.Mesh[] = [];
  private textures: ThemeTextureSet;
  private softGlowTex: THREE.CanvasTexture;
  private skyTex: THREE.CanvasTexture;
  private rayTex: THREE.CanvasTexture;

  // Ambient 3D floating dust / embers / rain
  private ambientPoints: THREE.Points;
  private ambientPositions: Float32Array;
  private ambientPhases: Float32Array;
  private ambientCount: number;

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
  private propVisuals = new Map<number, PropVisual>();
  private afterimagePool: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
  private projPool: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
  private orbPool: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
  private lootPool: {
    group: THREE.Group;
    chestMat: THREE.MeshStandardMaterial;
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
  private lootBoxGeo: THREE.BoxGeometry;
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
    this.isSoftwareGl = detectSoftwareWebGL();

    // 1. Mount WebGL Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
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
    this.scene.environmentIntensity = 0.45;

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
    this.lootBoxGeo = new THREE.BoxGeometry(0.56, 0.42, 0.4);
    this.lootBeamGeo = new THREE.CylinderGeometry(0.08, 0.24, 2.8, 8, 1, true);
    this.aoeWallGeo = new THREE.CylinderGeometry(1, 1, 1.05, 24, 1, true);
    this.ultPillarGeo = new THREE.CylinderGeometry(0.85, 1.15, 11.5, 16, 1, true);
    this.ultSwordGeo = new THREE.BoxGeometry(0.75, 8.5, 0.18);

    // 7. Dramatic Lighting & Dynamic Shadow Frustum
    const hemi = new THREE.HemisphereLight(
      this.atm.hemiSky,
      this.atm.hemiGround,
      this.atm.hemiIntensity
    );
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight(this.atm.sunColor, this.atm.sunIntensity);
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
      const pl = new THREE.PointLight(this.atm.torchColor, 4.8, 14, 1.5);
      pl.position.set(0, 2.4, -2.5);
      this.scene.add(pl);
      this.torchLights.push(pl);
    }

    // Hero subtle ground-contact bounce light (low near boots so it never blows out chest pixels!) + Bell flash light
    this.heroGroundLight = new THREE.PointLight(0xfbbf24, 0.55, 4.5, 1.8);
    this.scene.add(this.heroGroundLight);

    this.bellFlashLight = new THREE.PointLight(0x38bdf8, 0, 22, 1.4);
    this.scene.add(this.bellFlashLight);

    // 8. Build the 3D Textured Low-Poly Secret of Mana Environment
    this.build3dEnvironment(platforms);

    // 9. Build Ambient Floating 3D Dust Motes / Embers / Rain
    this.ambientCount = this.atm.isRain ? 260 : 140;
    this.ambientPositions = new Float32Array(this.ambientCount * 3);
    this.ambientPhases = new Float32Array(this.ambientCount);
    for (let i = 0; i < this.ambientCount; i++) {
      this.ambientPositions[i * 3] = (Math.random() - 0.5) * 32;
      this.ambientPositions[i * 3 + 1] = 0.3 + Math.random() * 8.5;
      this.ambientPositions[i * 3 + 2] = -6 + Math.random() * 11;
      this.ambientPhases[i] = Math.random() * Math.PI * 2;
    }
    const ptsGeo = new THREE.BufferGeometry();
    ptsGeo.setAttribute('position', new THREE.BufferAttribute(this.ambientPositions, 3));
    this.disposableGeos.push(ptsGeo);
    const ptsMat = new THREE.PointsMaterial({
      color: this.atm.particleColor,
      map: this.softGlowTex,
      size: this.atm.isRain ? 0.16 : 0.24,
      transparent: true,
      opacity: this.atm.isRain ? 0.65 : 0.8,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.disposableMats.push(ptsMat);
    this.ambientPoints = new THREE.Points(ptsGeo, ptsMat);
    this.ambientPoints.frustumCulled = false;
    this.scene.add(this.ambientPoints);

    // 10. Create Hero Crisp HD-2D 96x88 Sprite Mesh (balanced albedo so bloom never washes out pixel art!)
    const initialHeroTex = getHeroSpriteTexture('alina', 'idle0', '#fbbf24');
    this.heroMat = new THREE.MeshStandardMaterial({
      map: initialHeroTex,
      color: new THREE.Color(0xc8c3bc),
      emissiveMap: initialHeroTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.08,
      envMapIntensity: 0.12,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      roughness: 0.95,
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
        0.32, // selective HDR bloom on torches, runes, AOE & Ult pillars — never smearing pixel art!
        0.38,
        0.88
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

  private handleResize() {
    if (this.disposed) return;
    const rect = this.mountEl.getBoundingClientRect();
    const w = Math.max(320, Math.round(rect.width || 1280));
    const h = Math.max(180, Math.round(rect.height || 720));
    this.viewW = w;
    this.viewH = h;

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
      x: (this.tmpProj.x * 0.5 + 0.5) * 1280,
      y: (-this.tmpProj.y * 0.5 + 0.5) * 720,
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
    const backCurb = new THREE.Mesh(curbGeo, trimStoneMat);
    backCurb.position.set(centerX, 0.04, -3.75);
    backCurb.receiveShadow = !this.isSoftwareGl;
    backCurb.castShadow = !this.isSoftwareGl;
    this.scene.add(backCurb);

    const frontCurb = new THREE.Mesh(curbGeo, trimStoneMat);
    frontCurb.position.set(centerX, -0.02, 3.75);
    frontCurb.receiveShadow = !this.isSoftwareGl;
    this.scene.add(frontCurb);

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

      // Two stone corbel brackets supporting the ledge
      for (const side of [-1, 1]) {
        const corbel = new THREE.Mesh(corbelGeo, trimStoneMat);
        corbel.position.set(side * (pw * 0.36), -0.76, -0.15);
        corbel.castShadow = !this.isSoftwareGl;
        group.add(corbel);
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
    const bannerMat = new THREE.MeshStandardMaterial({
      color: theme === 'watchtower' ? 0x991b1b : theme === 'abbey' ? 0x0f766e : 0x92400e,
      side: THREE.DoubleSide,
      roughness: 0.85,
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
    this.disposableMats.push(bannerMat);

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
          banner.position.set(0, 3.7, 0.58);
          archGroup.add(banner);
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

    // 7. Distant Low-Poly Mountains / Cliff Ridges framing the Horizon
    const mtnGeo = new THREE.ConeGeometry(8.5, 13.5, 5);
    this.disposableGeos.push(mtnGeo);
    const mtnCount = Math.ceil((totalW + 20) / 11);
    const mtnInst = new THREE.InstancedMesh(mtnGeo, cliffMat, mtnCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < mtnCount; i++) {
      const mx = -pad - 8 + i * 11 + ((i * 7) % 4);
      const scaleH = 0.72 + ((i * 19) % 10) * 0.08;
      const scaleR = 0.85 + ((i * 13) % 7) * 0.1;
      dummy.position.set(mx, (13.5 * scaleH) * 0.42 - 1.2, -26 - ((i * 5) % 9));
      dummy.rotation.set(0, (i * 1.1) % Math.PI, 0);
      dummy.scale.set(scaleR, scaleH, scaleR * 0.8);
      dummy.updateMatrix();
      mtnInst.setMatrixAt(i, dummy.matrix);
    }
    mtnInst.instanceMatrix.needsUpdate = true;
    this.scene.add(mtnInst);

    // 8. Secret-of-Mana Lush Multi-Tiered Low-Poly Trees (InstancedMesh with color & scale variance!)
    // Placed behind the ruins + low sunken shrubs in the very foreground so sightline to combat is 100% clear!
    const treeSpots: { x: number; yOff: number; z: number; scale: number; tint: number }[] = [];
    const foliagePalette = this.atm.foliageColors;
    // Background lush forest rows
    for (let tx = -12; tx < len + 16; tx += 3.1) {
      const jitter = Math.sin(tx * 1.7) * 1.1;
      const z = -6.4 - Math.abs(Math.cos(tx * 0.85)) * 11.5;
      treeSpots.push({
        x: tx + jitter,
        yOff: -0.25,
        z,
        scale: 0.85 + (Math.abs(Math.floor(tx * 7)) % 7) * 0.08,
        tint: foliagePalette[Math.abs(Math.floor(tx * 3)) % foliagePalette.length],
      });
    }
    // Low foreground sunken canopy tips below the retaining wall (blurred by tilt-shift, never obscuring gameplay!)
    for (let tx = -4; tx < len + 10; tx += 9.5) {
      treeSpots.push({
        x: tx + Math.sin(tx * 2.1) * 1.6,
        yOff: -2.45,
        z: 5.8 + (Math.abs(Math.floor(tx)) % 3) * 0.7,
        scale: 0.55 + (Math.abs(Math.floor(tx * 5)) % 4) * 0.06,
        tint: foliagePalette[Math.abs(Math.floor(tx)) % foliagePalette.length],
      });
    }

    if (!this.atm.isIndoor && treeSpots.length > 0) {
      const trunkGeo = new THREE.CylinderGeometry(0.18, 0.3, 2.2, 6);
      const canopyLowGeo = new THREE.ConeGeometry(1.55, 2.4, 7);
      const canopyHighGeo = new THREE.ConeGeometry(1.15, 2.0, 7);
      const trunkMat = new THREE.MeshStandardMaterial({
        color: 0x543824,
        roughness: 0.92,
        flatShading: true,
      });
      const canopyMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.84,
        flatShading: true,
      });
      this.disposableGeos.push(trunkGeo, canopyLowGeo, canopyHighGeo);
      this.disposableMats.push(trunkMat, canopyMat);

      const n = treeSpots.length;
      const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, n);
      const lowInst = new THREE.InstancedMesh(canopyLowGeo, canopyMat, n);
      const highInst = new THREE.InstancedMesh(canopyHighGeo, canopyMat, n);
      if (!this.isSoftwareGl) {
        trunkInst.castShadow = true;
        lowInst.castShadow = true;
        highInst.castShadow = true;
        lowInst.receiveShadow = true;
      }

      const colorTmp = new THREE.Color();
      for (let i = 0; i < n; i++) {
        const s = treeSpots[i];
        const sc = s.scale;
        dummy.rotation.set(0, (i * 1.37) % (Math.PI * 2), 0);

        dummy.position.set(s.x, 1.0 * sc + s.yOff, s.z);
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        trunkInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(s.x, 2.45 * sc + s.yOff, s.z);
        dummy.updateMatrix();
        lowInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(s.x, 3.65 * sc + s.yOff, s.z);
        dummy.updateMatrix();
        highInst.setMatrixAt(i, dummy.matrix);

        colorTmp.setHex(s.tint);
        lowInst.setColorAt(i, colorTmp);
        colorTmp.offsetHSL(0.015, 0.04, 0.06);
        highInst.setColorAt(i, colorTmp);
      }
      trunkInst.instanceMatrix.needsUpdate = true;
      lowInst.instanceMatrix.needsUpdate = true;
      highInst.instanceMatrix.needsUpdate = true;
      if (lowInst.instanceColor) lowInst.instanceColor.needsUpdate = true;
      if (highInst.instanceColor) highInst.instanceColor.needsUpdate = true;
      this.scene.add(trunkInst, lowInst, highInst);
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

    // 1. Update Tilted Diorama Camera (exact 1120px sim span centered on cameraX + 560!)
    const camCenterX = this.to3dX(state.cameraX + CAMERA_VIEW_W * 0.5);
    const sx3 = state.shakeX * WORLD_SCALE;
    const sy3 = -state.shakeY * WORLD_SCALE;
    this.camera.position.set(camCenterX + sx3, 5.4 + sy3, 19.5);
    this.camera.lookAt(camCenterX + sx3 * 0.4, 1.85 + sy3 * 0.4, 0);
    this.camera.updateMatrixWorld();

    // Keep DirectionalLight shadow frustum centered around active diorama view
    this.sunLight.position.set(
      camCenterX + this.atm.sunDir[0],
      this.atm.sunDir[1],
      this.atm.sunDir[2]
    );
    this.sunLight.target.position.set(camCenterX, 0, 0);
    this.sunLight.target.updateMatrixWorld();

    // 2. Flicker Torches & Assign Nearest 4 Torches to Active PointLight Pool
    for (let i = 0; i < this.torchAnchors.length; i++) {
      const a = this.torchAnchors[i];
      const f = 0.85 + Math.sin(t * 11.5 + a.phase) * 0.16 + Math.sin(t * 23 + a.phase * 2) * 0.08;
      a.flameMesh.scale.set(f, f * 1.25, f);
    }

    // Pick up to 4 closest torch anchors to camCenterX without allocating arrays
    let assigned = 0;
    for (let i = 0; i < this.torchAnchors.length && assigned < this.torchLights.length; i++) {
      const a = this.torchAnchors[i];
      if (Math.abs(a.x - camCenterX) < 16) {
        const pl = this.torchLights[assigned];
        pl.position.set(a.x, a.y, a.z + 0.5);
        pl.intensity = 4.5 + Math.sin(t * 12 + a.phase) * 1.1;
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

    // 3. Animate 3D Floating Dust Motes / Embers / Rain around camera
    for (let i = 0; i < this.ambientCount; i++) {
      const idx = i * 3;
      const ph = this.ambientPhases[i];
      if (this.atm.isRain) {
        this.ambientPositions[idx] -= 0.06;
        this.ambientPositions[idx + 1] -= 0.34;
        if (this.ambientPositions[idx + 1] < 0) {
          this.ambientPositions[idx] = camCenterX + (Math.random() - 0.5) * 32;
          this.ambientPositions[idx + 1] = 8.5 + Math.random() * 2;
        }
      } else {
        this.ambientPositions[idx] += Math.sin(t * 0.9 + ph) * 0.008;
        this.ambientPositions[idx + 1] += 0.009;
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
    this.heroMesh.scale.set(2.88, 2.64, 1);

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
          emissiveIntensity: 0.08,
          envMapIntensity: 0.12,
          alphaTest: 0.45,
          side: THREE.DoubleSide,
          roughness: 0.95,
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
        entry.mat.emissiveIntensity = 0.08;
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
        prop.kind === 'bellCache'
      ) {
        vis.group.visible = !prop.opened;
      } else {
        vis.group.visible = true;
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
      if (prop.kind === 'campfire' && vis.glowMesh) {
        const sc = 0.85 + Math.sin(t * 14) * 0.16;
        vis.glowMesh.scale.set(sc, sc * 1.15, sc);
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

    // 10. Update Ground Loot Drops (3D Satchel + Glowing Volumetric Rarity Pillar!)
    this.syncPoolCount(this.lootPool, state.groundLoot.length, () => {
      const group = new THREE.Group();
      const chestMat = new THREE.MeshStandardMaterial({
        color: 0xd9a441,
        roughness: 0.4,
        metalness: 0.5,
      });
      const beamMat = new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const box = new THREE.Mesh(this.lootBoxGeo, chestMat);
      box.position.y = 0.24;
      const beam = new THREE.Mesh(this.lootBeamGeo, beamMat);
      beam.position.y = 1.4;
      group.add(box, beam);
      this.scene.add(group);
      return { group, chestMat, beamMat };
    });
    for (let i = 0; i < this.lootPool.length; i++) {
      const slot = this.lootPool[i];
      if (i < state.groundLoot.length) {
        const drop = state.groundLoot[i];
        const style = RARITY_COLORS[drop.item.rarity];
        slot.group.visible = true;
        slot.chestMat.color.set(style.text);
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
    ctx.clearRect(0, 0, 1280, 720);

    // 0. Cinematic Hero Ultimate Screen Flash & Sareth Rain-of-Thorns / Vortex 2D Streaks
    if (state.ultFlash && state.ultFlash.alpha > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = state.ultFlash.color;
      ctx.globalAlpha = state.ultFlash.alpha;
      ctx.fillRect(0, 0, 1280, 720);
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
        ctx.save();
        ctx.fillStyle = blink ? '#fef08a' : '#ef4444';
        ctx.font = 'bold 22px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(e.kind === 'bellCultist' ? '♪!' : '!', head.x, head.y - 14);

        if (e.kind === 'crossbowman') {
          const chest = this.projectToOverlay(this.to3dX(e.x), this.to3dY(e.y - 44), 0.1);
          const pChest = this.projectToOverlay(
            this.to3dX(state.player.x),
            this.to3dY(state.player.y - 48),
            0.1
          );
          ctx.strokeStyle = blink ? 'rgba(239, 68, 68, 0.72)' : 'rgba(254, 240, 138, 0.45)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.moveTo(chest.x, chest.y);
          ctx.lineTo(pChest.x, pChest.y);
          ctx.stroke();
          ctx.setLineDash([]);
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

        if (e.shielded || e.isElite) {
          ctx.save();
          ctx.font = 'bold 10px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = e.shielded ? '#93c5fd' : '#fde047';
          const tag = e.shielded && e.isElite ? '★ GUARD' : e.shielded ? 'GUARD' : '★ ELITE';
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
    this.softGlowTex.dispose();
    this.skyTex.dispose();
    this.rayTex.dispose();

    this.unitPlaneGeo.dispose();
    this.shadowDiscGeo.dispose();
    this.shadowDiscMat.dispose();
    this.projArrowGeo.dispose();
    this.projOrbGeo.dispose();
    this.particleGeo.dispose();
    this.lootBoxGeo.dispose();
    this.lootBeamGeo.dispose();
    this.aoeWallGeo.dispose();
    this.ultPillarGeo.dispose();
    this.ultSwordGeo.dispose();

    for (const g of this.disposableGeos) g.dispose();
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
      l.chestMat.dispose();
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
