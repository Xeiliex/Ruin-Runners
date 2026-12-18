import * as THREE from 'three';

interface Bird {
  root: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
}

export class AmbientWildlife {
  readonly group = new THREE.Group();
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];
  private birds: Bird[] = [];
  private lizards: THREE.Group[] = [];
  private insects: THREE.Points;
  private insectPositions: Float32Array;

  constructor(private readonly length: number, indoors: boolean) {
    this.group.name = 'ambient-wildlife';
    const birdMaterial = this.material(0x252d37);
    const bodyGeo = this.geometry(new THREE.SphereGeometry(1, 6, 4));
    const wingGeo = this.geometry(new THREE.BufferGeometry());
    wingGeo.setAttribute('position', new THREE.Float32BufferAttribute([
      0, 0, .12, .44, 0, .03, .66, 0, -.12, 0, 0, -.13,
    ], 3));
    wingGeo.setIndex([0, 1, 3, 1, 2, 3]);
    wingGeo.computeVertexNormals();

    for (let i = 0; i < (indoors ? 0 : 4); i++) {
      const root = new THREE.Group();
      root.name = 'ambient-bird';
      const body = new THREE.Mesh(bodyGeo, birdMaterial);
      body.scale.set(.085, .07, .25);
      const leftWing = new THREE.Mesh(wingGeo, birdMaterial);
      const rightWing = new THREE.Mesh(wingGeo, birdMaterial);
      leftWing.scale.x = -1;
      root.add(body, leftWing, rightWing);
      this.group.add(root);
      this.birds.push({ root, leftWing, rightWing });
    }

    const lizardMaterial = this.material(0x536247);
    const tailGeo = this.geometry(new THREE.ConeGeometry(.065, .34, 5));
    const legGeo = this.geometry(new THREE.BoxGeometry(.19, .035, .045));
    for (let i = 0; i < Math.max(2, Math.min(6, Math.floor(length / 9))); i++) {
      const lizard = new THREE.Group();
      lizard.name = 'ambient-lizard';
      const body = new THREE.Mesh(bodyGeo, lizardMaterial);
      body.scale.set(.088, .057, .19);
      body.position.y = .08;
      const head = new THREE.Mesh(bodyGeo, lizardMaterial);
      head.scale.set(.065, .046, .086);
      head.position.set(0, .092, .20);
      const tail = new THREE.Mesh(tailGeo, lizardMaterial);
      tail.rotation.x = -Math.PI / 2;
      tail.position.set(0, .07, -.29);
      lizard.add(body, head, tail);
      for (const z of [-.10, .10]) {
        const legs = new THREE.Mesh(legGeo, lizardMaterial);
        legs.position.set(0, .047, z);
        legs.rotation.y = z > 0 ? .28 : -.28;
        lizard.add(legs);
      }
      this.group.add(lizard);
      this.lizards.push(lizard);
    }

    this.insectPositions = new Float32Array((indoors ? 8 : 16) * 3);
    const insectsGeo = this.geometry(new THREE.BufferGeometry());
    insectsGeo.setAttribute('position', new THREE.BufferAttribute(this.insectPositions, 3).setUsage(THREE.DynamicDrawUsage));
    const insectsMat = new THREE.PointsMaterial({ color: 0xd8c48c, size: .038, transparent: true, opacity: .74, depthWrite: false });
    this.materials.push(insectsMat);
    this.insects = new THREE.Points(insectsGeo, insectsMat);
    this.insects.name = 'ambient-insects';
    this.insects.frustumCulled = false;
    this.group.add(this.insects);
  }

  addVine(parent: THREE.Object3D, x: number, y: number, z: number, length: number, color: THREE.ColorRepresentation) {
    const points = Array.from({ length: 8 }, (_, i) => {
      const t = i / 7;
      return new THREE.Vector3(Math.sin(i * 1.14 + x) * (.10 + .12 * t), -length * t, t * .065);
    });
    const vine = new THREE.Group();
    vine.name = 'hanging-vine';
    vine.position.set(x, y, z);
    const stem = this.geometry(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 12, .024, 4, false));
    const tint = new THREE.Color(color).multiplyScalar(.84);
    vine.add(new THREE.Mesh(stem, this.material(tint)));
    const leaves = this.geometry(new THREE.CircleGeometry(.13, 5));
    const leafMat = this.material(new THREE.Color(color).multiplyScalar(1.15));
    const cluster = new THREE.InstancedMesh(leaves, leafMat, points.length);
    const pose = new THREE.Object3D();
    points.forEach((point, index) => {
      const side = index % 2 ? -1 : 1;
      pose.position.copy(point);
      pose.position.x += side * .085;
      pose.scale.set(.85, 1.42, 1);
      pose.rotation.set(.2, side * .55, side * .72);
      pose.updateMatrix();
      cluster.setMatrixAt(index, pose.matrix);
    });
    vine.add(cluster);
    parent.add(vine);
  }

  update(time: number, indoors: boolean) {
    this.group.visible = !indoors;
    if (indoors) return;
    this.birds.forEach(({ root, leftWing, rightWing }, i) => {
      const phase = time * (.16 + i * .009) + i * 1.55;
      root.position.set(this.length * (.5 + .42 * Math.cos(phase)), 6.8 + i * .42 + .28 * Math.sin(phase * 3), -7 + Math.sin(phase) * 1.9);
      root.rotation.y = Math.atan2(-this.length * .42 * Math.sin(phase), 1.9 * Math.cos(phase));
      const flap = Math.sin(time * 9 + i * .9) * .62;
      leftWing.rotation.z = -flap;
      rightWing.rotation.z = flap;
    });
    this.lizards.forEach((lizard, i) => {
      const cycle = (time * .21 + i * .37) % 1;
      const phase = Math.floor(time * .21 + i * .37);
      const direction = phase % 2 ? -1 : 1;
      const scurry = Math.min(1, cycle * 3);
      const offset = direction > 0 ? scurry : 1 - scurry;
      lizard.position.set((i + .6) * this.length / (this.lizards.length + .4) + offset * .95, .035, i % 2 ? 2.2 : -2.15);
      lizard.rotation.y = direction * Math.PI / 2 + Math.sin(time * 26) * (cycle < 1 / 3 ? .065 : 0);
    });
    for (let i = 0; i < this.insectPositions.length / 3; i++) {
      const phase = time * (1.2 + i % 4 * .2) + i * 2.37;
      this.insectPositions[i * 3] = this.length * ((i + .75) / (this.insectPositions.length / 3 + .5)) + Math.cos(phase) * .52;
      this.insectPositions[i * 3 + 1] = .20 + (i % 3) * .23 + .13 * Math.sin(phase * 1.4);
      this.insectPositions[i * 3 + 2] = (i % 2 ? 2.15 : -2.1) + Math.sin(phase) * .38;
    }
    this.insects.geometry.attributes.position.needsUpdate = true;
  }

  dispose() {
    this.geometries.forEach(geometry => geometry.dispose());
    this.materials.forEach(material => material.dispose());
  }

  private geometry<T extends THREE.BufferGeometry>(geometry: T): T {
    this.geometries.push(geometry);
    return geometry;
  }

  private material(color: THREE.ColorRepresentation) {
    const material = new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: 1 });
    this.materials.push(material);
    return material;
  }
}
