import * as THREE from 'three';

/**
 * Volume IV-B (P0) — Optional Character Grounding Debug Visualization (`F7`).
 *
 * Displays live visual proof of consistent ground-contact alignment across all
 * rendering modes (A: Classic, B: Hi-Detail, C: Voxel, D: Hybrid):
 * - Cyan sphere      : Authoritative simulation position `(simX, simY, simZ)`
 * - Green ring       : Resolved ground/platform elevation plane `landingFloorY`
 * - Wireframe cyl    : Authoritative collision bounds
 * - Magenta ring     : Active 3D model root origin
 * - Yellow spheres   : Exact computed left & right foot sole contact points
 */
export class CharacterGroundingDebug {
  public readonly root: THREE.Group;
  private readonly simMarker: THREE.Mesh;
  private readonly originMarker: THREE.Mesh;
  private readonly groundRing: THREE.Mesh;
  private readonly collisionWire: THREE.LineSegments;
  private readonly leftFootMarker: THREE.Mesh;
  private readonly rightFootMarker: THREE.Mesh;
  private readonly disposables: Array<{ dispose: () => void }> = [];

  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'CharacterGroundingDebugRoot';
    this.root.visible = false;

    const sphereGeo = new THREE.SphereGeometry(0.08, 10, 8);
    const footGeo = new THREE.SphereGeometry(0.065, 8, 6);
    const ringGeo = new THREE.RingGeometry(0.45, 0.56, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const originGeo = new THREE.RingGeometry(0.22, 0.3, 18);
    originGeo.rotateX(-Math.PI / 2);
    const colCylGeo = new THREE.CylinderGeometry(0.42, 0.42, 1.95, 12, 1, true);
    const colEdges = new THREE.EdgesGeometry(colCylGeo);
    colCylGeo.dispose();

    const simMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, depthTest: false });
    const originMat = new THREE.MeshBasicMaterial({ color: 0xe879f9, side: THREE.DoubleSide, depthTest: false });
    const groundMat = new THREE.MeshBasicMaterial({ color: 0x4ade80, side: THREE.DoubleSide, depthTest: false });
    const footMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, depthTest: false });
    const wireMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65 });

    this.disposables.push(
      sphereGeo, footGeo, ringGeo, originGeo, colEdges,
      simMat, originMat, groundMat, footMat, wireMat
    );

    this.simMarker = new THREE.Mesh(sphereGeo, simMat);
    this.originMarker = new THREE.Mesh(originGeo, originMat);
    this.groundRing = new THREE.Mesh(ringGeo, groundMat);
    this.collisionWire = new THREE.LineSegments(colEdges, wireMat);
    this.leftFootMarker = new THREE.Mesh(footGeo, footMat);
    this.rightFootMarker = new THREE.Mesh(footGeo, footMat);

    for (const obj of [
      this.simMarker,
      this.originMarker,
      this.groundRing,
      this.collisionWire,
      this.leftFootMarker,
      this.rightFootMarker,
    ]) {
      obj.renderOrder = 999;
      this.root.add(obj);
    }
  }

  public setVisible(visible: boolean) {
    this.root.visible = visible;
  }

  public isVisible(): boolean {
    return this.root.visible;
  }

  public update(opts: {
    simPos: THREE.Vector3;
    modelOrigin: THREE.Vector3;
    groundY: number;
    leftFootY: number;
    rightFootY: number;
    sideVec: { x: number; z: number };
  }) {
    if (!this.root.visible) return;
    this.simMarker.position.copy(opts.simPos);
    this.originMarker.position.set(opts.modelOrigin.x, opts.modelOrigin.y + 0.015, opts.modelOrigin.z);
    this.groundRing.position.set(opts.simPos.x, opts.groundY + 0.01, opts.simPos.z);
    this.collisionWire.position.set(opts.simPos.x, opts.simPos.y + 0.975, opts.simPos.z);

    this.leftFootMarker.position.set(
      opts.modelOrigin.x - opts.sideVec.x * 0.18,
      opts.leftFootY,
      opts.modelOrigin.z - opts.sideVec.z * 0.18
    );
    this.rightFootMarker.position.set(
      opts.modelOrigin.x + opts.sideVec.x * 0.18,
      opts.rightFootY,
      opts.modelOrigin.z + opts.sideVec.z * 0.18
    );
  }

  public dispose() {
    for (const d of this.disposables) d.dispose();
  }
}
