import {
  resolvePerformanceProfile,
  PERFORMANCE_PROFILES,
  type HardwareSignals,
} from './rendering/RenderQuality';

function signals(partial: Partial<HardwareSignals>): HardwareSignals {
  return {
    renderer: '',
    vendor: '',
    softwareGl: false,
    hardwareConcurrency: 8,
    deviceMemoryGb: 8,
    mobile: false,
    touch: false,
    viewportWidth: 1440,
    viewportHeight: 900,
    devicePixelRatio: 1,
    ...partial,
  };
}

const cases: Array<[string, HardwareSignals, string]> = [
  [
    'weak Core Ultra integrated graphics resolves Low',
    signals({
      renderer: 'ANGLE (Intel, Intel(R) Graphics, OpenGL 4.6)',
      hardwareConcurrency: 12,
      deviceMemoryGb: 8,
    }),
    'low',
  ],
  [
    'Core Ultra integrated Arc Graphics resolves Low, not discrete High',
    signals({
      renderer: 'ANGLE (Intel, Intel(R) Arc(TM) Graphics, OpenGL 4.6)',
      hardwareConcurrency: 14,
      deviceMemoryGb: 16,
    }),
    'low',
  ],
  [
    'Core Ultra integrated Arc 140V resolves Low',
    signals({
      renderer: 'ANGLE (Intel, Intel(R) Arc(TM) 140V GPU, OpenGL 4.6)',
      hardwareConcurrency: 8,
      deviceMemoryGb: 16,
    }),
    'low',
  ],
  [
    'discrete Arc A770 resolves High',
    signals({
      renderer: 'ANGLE (Intel, Intel(R) Arc(TM) A770 Graphics, OpenGL 4.6)',
      hardwareConcurrency: 16,
      deviceMemoryGb: 16,
    }),
    'high',
  ],
  [
    'discrete Arc B580 resolves High',
    signals({
      renderer: 'ANGLE (Intel, Intel(R) Arc(TM) B580 Graphics, OpenGL 4.6)',
      hardwareConcurrency: 16,
      deviceMemoryGb: 16,
    }),
    'high',
  ],
  [
    'M4 Pro resolves High',
    signals({
      renderer: 'ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)',
      hardwareConcurrency: 14,
      deviceMemoryGb: null,
      devicePixelRatio: 2,
    }),
    'high',
  ],
  [
    'software WebGL resolves Potato',
    signals({ renderer: 'Google SwiftShader', softwareGl: true }),
    'potato',
  ],
  [
    'unknown weak hardware resolves Potato',
    signals({ hardwareConcurrency: 4, deviceMemoryGb: 4 }),
    'potato',
  ],
  [
    'unknown ordinary desktop stays conservative Low',
    signals({ hardwareConcurrency: 8, deviceMemoryGb: 8 }),
    'low',
  ],
  [
    'strong discrete GPU resolves High on desktop',
    signals({
      renderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Direct3D11)',
      hardwareConcurrency: 16,
      deviceMemoryGb: 16,
    }),
    'high',
  ],
];

let failures = 0;
for (const [name, input, expected] of cases) {
  const result = resolvePerformanceProfile(input, 'auto');
  if (result.resolved !== expected) {
    failures += 1;
    console.error(`FAIL: ${name}: expected ${expected}, got ${result.resolved} (${result.reason})`);
  } else {
    console.log(`PASS: ${name}`);
  }
}

const order = ['potato', 'low', 'balanced', 'high'] as const;
for (let i = 1; i < order.length; i += 1) {
  const prev = PERFORMANCE_PROFILES[order[i - 1]];
  const next = PERFORMANCE_PROFILES[order[i]];
  const monotonic =
    next.maxPixelRatio >= prev.maxPixelRatio &&
    next.shadowMapSize >= prev.shadowMapSize &&
    next.forestDensity >= prev.forestDensity &&
    next.foregroundDensity >= prev.foregroundDensity &&
    next.grassDensity >= prev.grassDensity &&
    next.particleDensity >= prev.particleDensity &&
    next.torchLights >= prev.torchLights &&
    next.drawDistance >= prev.drawDistance;
  if (!monotonic) {
    failures += 1;
    console.error(`FAIL: profile costs are not monotonic from ${order[i - 1]} to ${order[i]}`);
  }
}
if (failures === 0) console.log('PASS: profile cost knobs increase monotonically');

if (failures > 0) process.exit(1);
console.log('ALL PERFORMANCE PROFILE CHECKS PASSED!');
