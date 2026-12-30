import * as THREE from 'three';
import type { StageTheme, WeatherKind } from './types';

interface Bird {
  root: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
}

interface BiomeWildlifeProfile {
  birdColor: number;
  birdCount: number;
  lizardColor: number;
  lizardMax: number;
  insectColor: number;
  insectCount: number;
  insectSize: number;
}

const BIOME_PROFILES: Record<StageTheme, BiomeWildlifeProfile> = {
  camp: {
    birdColor: 0x252d37,
    birdCount: 4,
    lizardColor: 0x536247,
    lizardMax: 6,
    insectColor: 0xd8c48c,
    insectCount: 18,
    insectSize: 0.042,
  },
  tollhouse: {
    birdColor: 0x2a333f,
    birdCount: 4,
    lizardColor: 0x4f683f,
    lizardMax: 6,
    insectColor: 0xe6d294,
    insectCount: 18,
    insectSize: 0.042,
  },
  granary: {
    birdColor: 0x2a2420,
    birdCount: 0,
    lizardColor: 0x6b604e,
    lizardMax: 3,
    insectColor: 0xfdba74,
    insectCount: 12,
    insectSize: 0.036,
  },
  watchtower: {
    birdColor: 0x1e2538,
    birdCount: 5,
    lizardColor: 0x58606d,
    lizardMax: 4,
    insectColor: 0xbfdbfe,
    insectCount: 10,
    insectSize: 0.034,
  },
  abbey: {
    birdColor: 0x1f363a,
    birdCount: 3,
    lizardColor: 0x3b6359,
    lizardMax: 5,
    insectColor: 0x5eead4,
    insectCount: 24,
    insectSize: 0.048,
  },
  kiln: {
    birdColor: 0x2b1d18,
    birdCount: 0,
    lizardColor: 0x4c3f38,
    lizardMax: 2,
    insectColor: 0xfb923c,
    insectCount: 16,
    insectSize: 0.04,
  },
  scar: {
    birdColor: 0x241a16,
    birdCount: 2,
    lizardColor: 0x55483c,
    lizardMax: 4,
    insectColor: 0xf59e0b,
    insectCount: 14,
    insectSize: 0.04,
  },
  caveApproach: {
    birdColor: 0x1c2230,
    birdCount: 4,
    lizardColor: 0x525866,
    lizardMax: 3,
    insectColor: 0xe2e8f0,
    insectCount: 12,
    insectSize: 0.034,
  },
};

export class AmbientWildlife {
  readonly group = new THREE.Group();
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];
  private birds: Bird[] = [];
  private lizards: THREE.Group[] = [];
  private vines: { group: THREE.Group; phase: number }[] = [];
  private insects: THREE.Points;
  private insectsMat: THREE.PointsMaterial;
  private insectPositions: Float32Array;
  private profile: BiomeWildlifeProfile;
  private density = 1;

  constructor(
    private readonly length: number,
    indoors: boolean,
    theme: StageTheme = 'camp',
    density: number | boolean = 1
  ) {
    this.group.name = 'ambient-wildlife';
    this.profile = BIOME_PROFILES[theme] ?? BIOME_PROFILES.camp;
    // Build the full set once; profile density thins visibility live so
    // switching Low -> High in pause restores wildlife without a rebuild.
    const densityMult = 1.0;
    this.density = typeof density === 'boolean' ? (density ? 0.5 : 1) : Math.max(0.05, Math.min(1, density));

    const birdMaterial = this.material(this.profile.birdColor);
    const bodyGeo = this.geometry(new THREE.SphereGeometry(1, 6, 4));
    const wingGeo = this.geometry(new THREE.BufferGeometry());
    wingGeo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([0, 0, 0.12, 0.44, 0, 0.03, 0.66, 0, -0.12, 0, 0, -0.13], 3)
    );
    wingGeo.setIndex([0, 1, 3, 1, 2, 3]);
    wingGeo.computeVertexNormals();

    const birdTotal = indoors ? 0 : Math.max(0, Math.round(this.profile.birdCount * densityMult));
    for (let i = 0; i < birdTotal; i++) {
      const root = new THREE.Group();
      root.name = 'ambient-bird';
      const body = new THREE.Mesh(bodyGeo, birdMaterial);
      body.scale.set(0.085, 0.07, 0.25);
      const leftWing = new THREE.Mesh(wingGeo, birdMaterial);
      const rightWing = new THREE.Mesh(wingGeo, birdMaterial);
      leftWing.scale.x = -1;
      root.add(body, leftWing, rightWing);
      this.group.add(root);
      this.birds.push({ root, leftWing, rightWing });
    }

    const lizardMaterial = this.material(this.profile.lizardColor);
    const tailGeo = this.geometry(new THREE.ConeGeometry(0.065, 0.34, 5));
    const legGeo = this.geometry(new THREE.BoxGeometry(0.19, 0.035, 0.045));
    const lizardTotal = Math.max(
      1,
      Math.min(Math.round(this.profile.lizardMax * densityMult), Math.floor(length / 9))
    );
    for (let i = 0; i < lizardTotal; i++) {
      const lizard = new THREE.Group();
      lizard.name = 'ambient-lizard';
      const body = new THREE.Mesh(bodyGeo, lizardMaterial);
      body.scale.set(0.088, 0.057, 0.19);
      body.position.y = 0.08;
      const head = new THREE.Mesh(bodyGeo, lizardMaterial);
      head.scale.set(0.065, 0.046, 0.086);
      head.position.set(0, 0.092, 0.2);
      const tail = new THREE.Mesh(tailGeo, lizardMaterial);
      tail.rotation.x = -Math.PI / 2;
      tail.position.set(0, 0.07, -0.29);
      lizard.add(body, head, tail);
      for (const z of [-0.1, 0.1]) {
        const legs = new THREE.Mesh(legGeo, lizardMaterial);
        legs.position.set(0, 0.047, z);
        legs.rotation.y = z > 0 ? 0.28 : -0.28;
        lizard.add(legs);
      }
      this.group.add(lizard);
      this.lizards.push(lizard);
    }

    const insectCount = Math.max(4, Math.round(this.profile.insectCount * densityMult));
    this.insectPositions = new Float32Array(insectCount * 3);
    const insectsGeo = this.geometry(new THREE.BufferGeometry());
    insectsGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(this.insectPositions, 3).setUsage(THREE.DynamicDrawUsage)
    );
    this.insectsMat = new THREE.PointsMaterial({
      color: this.profile.insectColor,
      size: this.profile.insectSize,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    this.materials.push(this.insectsMat);
    this.insects = new THREE.Points(insectsGeo, this.insectsMat);
    this.insects.name = 'ambient-insects';
    this.insects.frustumCulled = false;
    this.group.add(this.insects);
    this.setDensity(this.density);
  }

  public setDensity(density: number) {
    this.density = Math.max(0.05, Math.min(1, density));
    const birdVisible = Math.ceil(this.birds.length * this.density);
    this.birds.forEach((bird, i) => { bird.root.visible = i < birdVisible; });
    const lizardVisible = Math.ceil(this.lizards.length * this.density);
    this.lizards.forEach((lizard, i) => { lizard.visible = i < lizardVisible; });
    const insectFull = this.insectPositions.length / 3;
    this.insects.geometry.setDrawRange(0, Math.max(1, Math.round(insectFull * this.density)));
  }

  addVine(
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    length: number,
    color: THREE.ColorRepresentation
  ) {
    const points = Array.from({ length: 8 }, (_, i) => {
      const t = i / 7;
      return new THREE.Vector3(Math.sin(i * 1.14 + x) * (0.1 + 0.12 * t), -length * t, t * 0.065);
    });
    const vine = new THREE.Group();
    vine.name = 'hanging-vine';
    vine.position.set(x, y, z);
    const stem = this.geometry(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 12, 0.024, 4, false)
    );
    const tint = new THREE.Color(color).multiplyScalar(0.84);
    vine.add(new THREE.Mesh(stem, this.material(tint)));
    const leaves = this.geometry(new THREE.CircleGeometry(0.13, 5));
    const leafMat = this.material(new THREE.Color(color).multiplyScalar(1.15));
    const cluster = new THREE.InstancedMesh(leaves, leafMat, points.length);
    const pose = new THREE.Object3D();
    points.forEach((point, index) => {
      const side = index % 2 ? -1 : 1;
      pose.position.copy(point);
      pose.position.x += side * 0.085;
      pose.scale.set(0.85, 1.42, 1);
      pose.rotation.set(0.2, side * 0.55, side * 0.72);
      pose.updateMatrix();
      cluster.setMatrixAt(index, pose.matrix);
    });
    vine.add(cluster);
    parent.add(vine);
    this.vines.push({ group: vine, phase: x * 0.7 + z * 0.4 });
  }

  update(time: number, indoors: boolean, weather: WeatherKind = 'breeze') {
    this.group.visible = !indoors;
    if (indoors) return;

    const showBirds = weather === 'breeze' || weather === 'mist';
    const showLizards = weather === 'breeze' || weather === 'mist' || weather === 'embers';
    const windMult = weather === 'rain' ? 1.65 : weather === 'snow' ? 1.25 : weather === 'mist' ? 0.65 : 1.0;

    // Gentle wind sway on hanging ruin/camp vines
    for (let i = 0; i < this.vines.length; i++) {
      const v = this.vines[i];
      v.group.rotation.z = Math.sin(time * 1.4 * windMult + v.phase) * 0.055 * windMult;
    }

    const birdVisible = Math.ceil(this.birds.length * this.density);
    this.birds.forEach(({ root, leftWing, rightWing }, i) => {
      root.visible = showBirds && i < birdVisible;
      if (!root.visible) return;
      const phase = time * (0.16 + i * 0.009) + i * 1.55;
      root.position.set(
        this.length * (0.5 + 0.42 * Math.cos(phase)),
        6.8 + i * 0.42 + 0.28 * Math.sin(phase * 3),
        -7 + Math.sin(phase) * 1.9
      );
      root.rotation.y = Math.atan2(-this.length * 0.42 * Math.sin(phase), 1.9 * Math.cos(phase));
      const flap = Math.sin(time * 9 + i * 0.9) * 0.62;
      leftWing.rotation.z = -flap;
      rightWing.rotation.z = flap;
    });

    const lizardVisible = Math.ceil(this.lizards.length * this.density);
    this.lizards.forEach((lizard, i) => {
      lizard.visible = showLizards && i < lizardVisible;
      if (!lizard.visible) return;
      const cycle = (time * 0.21 + i * 0.37) % 1;
      const phase = Math.floor(time * 0.21 + i * 0.37);
      const direction = phase % 2 ? -1 : 1;
      const scurry = Math.min(1, cycle * 3);
      const offset = direction > 0 ? scurry : 1 - scurry;
      lizard.position.set(
        ((i + 0.6) * this.length) / (this.lizards.length + 0.4) + offset * 0.95,
        0.035,
        i % 2 ? 2.2 : -2.15
      );
      lizard.rotation.y =
        (direction * Math.PI) / 2 + Math.sin(time * 26) * (cycle < 1 / 3 ? 0.065 : 0);
    });

    // Weather-tuned insect/firefly visibility & drift
    const targetOpacity =
      weather === 'snow' ? 0.22 : weather === 'rain' ? 0.25 : weather === 'mist' ? 0.92 : 0.78;
    this.insectsMat.opacity = targetOpacity;
    const fullCount = this.insectPositions.length / 3;
    const count = Math.max(1, Math.round(fullCount * this.density));
    for (let i = 0; i < count; i++) {
      const phase = time * (1.2 + (i % 4) * 0.2) + i * 2.37;
      this.insectPositions[i * 3] =
        (this.length * (i + 0.75)) / (fullCount + 0.5) + Math.cos(phase) * 0.52;
      this.insectPositions[i * 3 + 1] =
        0.2 + (i % 3) * 0.23 + 0.13 * Math.sin(phase * 1.4) + (weather === 'embers' ? 0.18 : 0);
      this.insectPositions[i * 3 + 2] = (i % 2 ? 2.15 : -2.1) + Math.sin(phase) * 0.38;
    }
    this.insects.geometry.attributes.position.needsUpdate = true;
  }

  dispose() {
    this.geometries.forEach((geometry) => geometry.dispose());
    this.materials.forEach((material) => material.dispose());
  }

  private geometry<T extends THREE.BufferGeometry>(geometry: T): T {
    this.geometries.push(geometry);
    return geometry;
  }

  private material(color: THREE.ColorRepresentation) {
    const material = new THREE.MeshStandardMaterial({
      color,
      side: THREE.DoubleSide,
      roughness: 1,
    });
    this.materials.push(material);
    return material;
  }
}
