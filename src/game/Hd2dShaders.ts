import * as THREE from 'three';

/**
 * Custom GLSL Shaders for Ruin-Runners of Aressia's HD-2D Diorama Renderer:
 * 1. Atmospheric Sky Shader (3-stop gradient + volumetric backlit FBM clouds + sun/moon Mie corona + twinkling stars)
 * 2. Fluid / Puddle / Magma Surface Shader (animated FBM ripples, glowing caustics, raindrop rings & Fresnel shimmer)
 * 3. Harmonic Bell Resonance Shockwave Shader (5-fold "Five to Hold Two" acoustic interference waves)
 */

export function createAtmosphericSkyMaterial(opts: {
  topColor: string;
  midColor: string;
  horColor: string;
  sunColor: number;
  starStrength: number;
  cloudOpacity: number;
  isIndoor: boolean;
}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uCamOffset: { value: 0 },
      uTopColor: { value: new THREE.Color(opts.topColor) },
      uMidColor: { value: new THREE.Color(opts.midColor) },
      uHorColor: { value: new THREE.Color(opts.horColor) },
      uSunColor: { value: new THREE.Color(opts.sunColor) },
      uStarStrength: { value: opts.starStrength },
      uCloudOpacity: { value: opts.cloudOpacity },
      uIsIndoor: { value: opts.isIndoor ? 1.0 : 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uCamOffset;
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorColor;
      uniform vec3 uSunColor;
      uniform float uStarStrength;
      uniform float uCloudOpacity;
      uniform float uIsIndoor;
      varying vec2 vUv;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float valueNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float amp = 0.5;
        for (int i = 0; i < 4; i++) {
          v += amp * valueNoise(p);
          p = p * 2.04 + vec2(17.1, 9.2);
          amp *= 0.5;
        }
        return v;
      }

      void main() {
        float y = clamp(vUv.y, 0.0, 1.0);
        // Smooth 3-stop atmospheric horizon gradient
        vec3 sky = mix(uHorColor, uMidColor, smoothstep(0.08, 0.52, y));
        sky = mix(sky, uTopColor, smoothstep(0.45, 0.96, y));

        if (uIsIndoor < 0.5) {
          // Sun / Moon position gently drifts with camera parallax
          vec2 sunUv = vec2(0.56 + uCamOffset * 0.0018, 0.58);
          vec2 delta = (vUv - sunUv) * vec2(3.6, 1.0);
          float dSun = length(delta);

          // Atmospheric Mie glow + warm horizon bloom
          float corona = exp(-dSun * 4.2) * 0.42 + exp(-dSun * 14.0) * 0.65;
          float disc = smoothstep(0.072, 0.056, dSun);
          sky += uSunColor * corona * 0.65;
          sky = mix(sky, uSunColor * 1.18, disc * 0.85);

          // Twinkling upper-atmosphere stars for twilight & storm stages
          if (uStarStrength > 0.01 && y > 0.44) {
            vec2 starGrid = vec2(vUv.x * 180.0 + uCamOffset * 0.12, vUv.y * 55.0);
            vec2 cell = floor(starGrid);
            vec2 f = fract(starGrid) - 0.5;
            float rnd = hash21(cell);
            if (rnd > 0.965) {
              float dist = length(f);
              float twinkle = 0.58 + 0.42 * sin(uTime * (2.2 + rnd * 4.0) + rnd * 40.0);
              float star = smoothstep(0.24, 0.02, dist) * twinkle * smoothstep(0.44, 0.72, y);
              sky += vec3(0.88, 0.94, 1.0) * star * uStarStrength;
            }
          }

          // Volumetric backlit drifting FBM clouds
          if (uCloudOpacity > 0.01 && y > 0.24 && y < 0.92) {
            vec2 cUv1 = vec2(vUv.x * 11.5 + uTime * 0.014 + uCamOffset * 0.008, vUv.y * 4.2);
            vec2 cUv2 = vec2(vUv.x * 21.0 - uTime * 0.009 + uCamOffset * 0.012, vUv.y * 7.5 + 3.1);
            float n1 = fbm(cUv1);
            float n2 = fbm(cUv2);
            float cloud = smoothstep(0.44, 0.78, n1 * 0.72 + n2 * 0.28);
            float bandMask = smoothstep(0.24, 0.42, y) * smoothstep(0.92, 0.68, y);
            // Silver/gold backlit rim near the sun/moon
            float rimLight = exp(-dSun * 3.2) * 0.65 + 0.18;
            vec3 cloudShade = mix(uMidColor * 0.82, uSunColor * 1.08, rimLight);
            sky = mix(sky, cloudShade, cloud * bandMask * uCloudOpacity);
          }
        } else {
          // Subtle vaulted subterranean depth haze
          float mist = fbm(vec2(vUv.x * 10.0 + uTime * 0.02, vUv.y * 4.0));
          sky += uHorColor * mist * 0.14;
        }

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });
}

export function createFluidSurfaceMaterial(opts: {
  deepColor: number;
  shallowColor: number;
  glowColor: number;
  isMagma: boolean;
  opacity?: number;
  rainRipples?: boolean;
}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: (opts.opacity ?? 1.0) < 0.99,
    depthWrite: (opts.opacity ?? 1.0) >= 0.99,
    uniforms: {
      uTime: { value: 0 },
      uDeepColor: { value: new THREE.Color(opts.deepColor) },
      uShallowColor: { value: new THREE.Color(opts.shallowColor) },
      uGlowColor: { value: new THREE.Color(opts.glowColor) },
      uIsMagma: { value: opts.isMagma ? 1.0 : 0.0 },
      uOpacity: { value: opts.opacity ?? 1.0 },
      uRainRipples: { value: opts.rainRipples ? 1.0 : 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uGlowColor;
      uniform float uIsMagma;
      uniform float uOpacity;
      uniform float uRainRipples;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      float hash21(vec2 p) {
        p = fract(p * vec2(234.34, 435.345));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec2 p = vWorldPos.xz * (uIsMagma > 0.5 ? 0.55 : 0.85);
        float w1 = noise(p + vec2(uTime * 0.35, uTime * 0.22));
        float w2 = noise(p * 2.1 - vec2(uTime * 0.28, -uTime * 0.31));
        float wave = w1 * 0.6 + w2 * 0.4;

        vec3 col = mix(uDeepColor, uShallowColor, smoothstep(0.25, 0.8, wave));

        if (uIsMagma > 0.5) {
          // Glowing cracked molten magma veins
          float ridge = 1.0 - abs(w1 * 2.0 - 1.0);
          float vein = pow(smoothstep(0.55, 0.98, ridge * 0.75 + w2 * 0.35), 2.2);
          float pulse = 0.85 + 0.15 * sin(uTime * 2.6 + p.x);
          col = mix(col, uGlowColor * 1.45 * pulse, vein);
        } else {
          // Water caustics & glistening sky reflection highlights
          float caustic = pow(smoothstep(0.58, 0.94, w1 * w2 * 2.1), 1.8);
          col += uGlowColor * caustic * 0.55;

          // Concentric animated raindrop ripples on wet puddles
          if (uRainRipples > 0.5) {
            vec2 g = floor(vWorldPos.xz * 1.6);
            vec2 f = fract(vWorldPos.xz * 1.6) - 0.5;
            float rnd = hash21(g);
            float t = fract(uTime * 0.95 + rnd * 6.0);
            float r = length(f);
            float ring = smoothstep(0.05, 0.0, abs(r - t * 0.48)) * (1.0 - t);
            col += uGlowColor * ring * 0.58;
          }
        }

        // Soft organic puddle edge fade when rendered as transparent courtyard puddles
        float alpha = uOpacity;
        if (uOpacity < 0.99) {
          float edge = length(vUv - 0.5) * 2.0;
          float wobble = (w2 - 0.5) * 0.26;
          alpha *= smoothstep(1.0, 0.48, edge + wobble);
        }

        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

export function createBellResonanceMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uProgress: { value: 0 },
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(0x38bdf8) },
      uGlowColor: { value: new THREE.Color(0xfef08a) },
      uOpacity: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uProgress;
      uniform float uTime;
      uniform vec3 uColor;
      uniform vec3 uGlowColor;
      uniform float uOpacity;
      varying vec2 vUv;

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;

        float angle = atan(p.y, p.x);
        // Leading acoustic bronze shockwave crest + trailing harmonic overtone rings
        float crest = smoothstep(0.14, 0.0, abs(r - 0.88));
        float harmonicWaves = pow(0.5 + 0.5 * sin(r * 28.0 - uProgress * 18.0), 3.0) * smoothstep(0.95, 0.2, r);
        // Subtle 5-fold Brasswright harmonic symmetry ("Five to Hold Two")
        float fiveFold = 0.72 + 0.28 * cos(angle * 5.0 + uTime * 3.0);

        float alpha = (crest * 1.15 + harmonicWaves * 0.48 * fiveFold) * smoothstep(1.0, 0.75, r) * uOpacity;
        vec3 col = mix(uColor, uGlowColor, clamp(crest * 0.85 + (1.0 - r) * 0.25, 0.0, 1.0));
        gl_FragColor = vec4(col * 1.25, clamp(alpha, 0.0, 1.0));
      }
    `,
  });
}
