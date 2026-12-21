import * as THREE from 'three';
import type { PlatformRect } from '../types';
import type { StagePathCurve } from './StagePathCurve';

/**
 * PROJECT KEYSTONE — PHASE I
 * Shared Architectural Assembly Definition & Builder for Elevated Traversal Surfaces.
 *
 * Replaces isolated box platforms with structure-first ruin compositions while preserving
 * exact `PlatformRect` collision dimensions, landing elevations (`topY`), and Z-lane depth.
 */

export type ArchitecturalArchetype =
  | 'merchantUpperFloor'
  | 'stoneArcadeGallery'
  | 'timberLoadingDeck';

export interface ArchitecturalAssemblySpec {
  id: string;
  archetype: ArchitecturalArchetype;
  platform: PlatformRect;
  deck: {
    material: 'weatheredTimber' | 'dressedAshlar' | 'plankedOak';
    thickness: number;
    lipOverhang: number;
    surfaceColor: number;
    edgeColor: number;
  };
  supports: {
    kind: 'timberPosts' | 'arcadePiers' | 'masonryButtresses';
    count: number;
    braceStyle: 'diagonalStruts' | 'archVoussoirs' | 'none';
  };
  foundation: {
    plinthHeight: number;
    contactAoOpacity: number;
  };
  rearWall: {
    style: 'halfTimberBroken' | 'ashlarColonnade' | 'bondedStone';
    brokenRoofline: boolean;
    openingStyle: 'shutteredWindow' | 'vaultedArch' | 'cargoDoor';
  };
  cutaway: {
    hasFrontFacade: boolean;
    zThreshold: number;
    minOpacity: number;
  };
  dressing: {
    props: readonly ('crates' | 'rubble' | 'vines' | 'lantern' | 'hoistBeam' | 'collapsedJoists')[];
    foliageDensity: number;
  };
}

export interface KeystoneBenchmarkResult {
  group: THREE.Group;
  cutawayMat: THREE.MeshStandardMaterial | null;
  snowCaps: THREE.Mesh[];
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
}

/**
 * Selects the three Project Keystone Phase I benchmark compositions inside Mossbound Tollhouse.
 * Returns `null` for non-benchmark platforms so scope stays focused for artistic review.
 */
export function resolveTollhouseKeystoneSpec(
  theme: string,
  plat: PlatformRect,
  index: number
): ArchitecturalAssemblySpec | null {
  if (theme !== 'tollhouse') return null;

  if (index === 0) {
    return {
      id: `keystone_merchant_floor_${index}`,
      archetype: 'merchantUpperFloor',
      platform: plat,
      deck: {
        material: 'weatheredTimber',
        thickness: 0.24,
        lipOverhang: 0.14,
        surfaceColor: 0x5c4632,
        edgeColor: 0x8f7154,
      },
      supports: {
        kind: 'masonryButtresses',
        count: 2,
        braceStyle: 'diagonalStruts',
      },
      foundation: { plinthHeight: 0.34, contactAoOpacity: 0.34 },
      rearWall: {
        style: 'halfTimberBroken',
        brokenRoofline: true,
        openingStyle: 'shutteredWindow',
      },
      cutaway: { hasFrontFacade: true, zThreshold: 12, minOpacity: 0.16 },
      dressing: { props: ['collapsedJoists', 'rubble', 'vines', 'lantern'], foliageDensity: 0.85 },
    };
  }

  if (index === 3) {
    return {
      id: `keystone_stone_arcade_${index}`,
      archetype: 'stoneArcadeGallery',
      platform: plat,
      deck: {
        material: 'dressedAshlar',
        thickness: 0.3,
        lipOverhang: 0.18,
        surfaceColor: 0x7b7265,
        edgeColor: 0xa69c8a,
      },
      supports: {
        kind: 'arcadePiers',
        count: 3,
        braceStyle: 'archVoussoirs',
      },
      foundation: { plinthHeight: 0.38, contactAoOpacity: 0.32 },
      rearWall: {
        style: 'ashlarColonnade',
        brokenRoofline: false,
        openingStyle: 'vaultedArch',
      },
      cutaway: { hasFrontFacade: true, zThreshold: 12, minOpacity: 0.16 },
      dressing: { props: ['vines', 'lantern', 'rubble'], foliageDensity: 0.65 },
    };
  }

  if (index === 6) {
    return {
      id: `keystone_loading_deck_${index}`,
      archetype: 'timberLoadingDeck',
      platform: plat,
      deck: {
        material: 'plankedOak',
        thickness: 0.2,
        lipOverhang: 0.12,
        surfaceColor: 0x694d33,
        edgeColor: 0x9c764e,
      },
      supports: {
        kind: 'timberPosts',
        count: 3,
        braceStyle: 'diagonalStruts',
      },
      foundation: { plinthHeight: 0.24, contactAoOpacity: 0.28 },
      rearWall: {
        style: 'bondedStone',
        brokenRoofline: true,
        openingStyle: 'cargoDoor',
      },
      cutaway: { hasFrontFacade: false, zThreshold: 12, minOpacity: 0.2 },
      dressing: { props: ['hoistBeam', 'crates', 'lantern', 'vines'], foliageDensity: 0.45 },
    };
  }

  return null;
}

/**
 * Helper to place a child mesh aligned directly to the curved `StagePathCurve` at `(s, y, lat)`
 * so supports, foundations, and wall bays never drift off curved roads at their endpoints.
 */
function placeOnPath(
  obj: THREE.Object3D,
  stagePath: StagePathCurve,
  s: number,
  y: number,
  lat: number,
  rotYOffset = 0
) {
  const frame = stagePath.sample(s);
  obj.position.set(frame.x + frame.rx * lat, y, frame.z + frame.rz * lat);
  obj.rotation.y = frame.yaw + rotYOffset;
}

/**
 * Builds one of the three materially distinct Mossbound Tollhouse architectural assemblies.
 * Every visible pier, plinth, joist, wall bay, and cutaway facade is attached along `stagePath`.
 */
export function buildKeystoneAssembly(
  spec: ArchitecturalAssemblySpec,
  stagePath: StagePathCurve,
  opts: {
    worldScale: number;
    topY: number;
    masonryMat: THREE.MeshStandardMaterial;
    trimStoneMat: THREE.MeshStandardMaterial;
    snowCapMat: THREE.MeshStandardMaterial;
    isSnowing: boolean;
    castShadow: boolean;
    receiveShadow: boolean;
  }
): KeystoneBenchmarkResult {
  const { worldScale, topY, masonryMat, trimStoneMat, snowCapMat, isSnowing, castShadow, receiveShadow } = opts;
  const group = new THREE.Group();
  group.name = spec.id;

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const snowCaps: THREE.Mesh[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const pw = spec.platform.w * worldScale;
  const sCenter = (spec.platform.x + spec.platform.w * 0.5) * worldScale;
  const sMin = sCenter - pw * 0.5;
  const sMax = sCenter + pw * 0.5;
  const deckLatCenter = -1.15;
  const deckLatMin = deckLatCenter - 1.5;
  const deckLatMax = deckLatCenter + 1.5;
  const deckDepth = deckLatMax - deckLatMin;

  // Distinct construction materials per archetype
  const deckMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: spec.deck.surfaceColor,
      roughness: spec.deck.material === 'dressedAshlar' ? 0.84 : 0.9,
      metalness: 0.04,
    })
  );
  const edgeTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: spec.deck.edgeColor,
      roughness: 0.78,
      metalness: 0.05,
    })
  );
  const darkTimberMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b2a1d,
      roughness: 0.92,
      metalness: 0.03,
    })
  );
  const plasterMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xa69882,
      roughness: 0.95,
      metalness: 0.0,
    })
  );
  const mossMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4b6339,
      roughness: 0.96,
      metalness: 0.0,
      flatShading: true,
    })
  );
  const ironMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2b2d34,
      roughness: 0.45,
      metalness: 0.78,
    })
  );
  const recessMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x141218,
      roughness: 0.98,
    })
  );
  const aoMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x05070a,
      transparent: true,
      opacity: spec.foundation.contactAoOpacity,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  // 1. Curved traversal deck (matches exact PlatformRect collision width & topY!)
  const deckGeo = trackGeo(
    stagePath.buildCurvedStripGeometry({
      sStart: sMin,
      sEnd: sMax,
      latMin: deckLatMin,
      latMax: deckLatMax,
      yTop: topY,
      yBottom: topY - spec.deck.thickness,
      segmentLen: 1.2,
      uvRepeatS: 1 / 2.2,
      uvRepeatLat: 1.0,
    })
  );
  const deckMesh = new THREE.Mesh(deckGeo, deckMat);
  deckMesh.castShadow = castShadow;
  deckMesh.receiveShadow = receiveShadow;
  group.add(deckMesh);

  // Natural readable front nosing edge trim (replaces bright artificial neon glow!)
  const nosingGeo = trackGeo(
    stagePath.buildCurvedStripGeometry({
      sStart: sMin - 0.08,
      sEnd: sMax + 0.08,
      latMin: deckLatMax - 0.22,
      latMax: deckLatMax + spec.deck.lipOverhang,
      yTop: topY + 0.022,
      yBottom: topY - 0.14,
      segmentLen: 1.2,
      uvRepeatS: 1 / 2.0,
    })
  );
  const nosingMesh = new THREE.Mesh(nosingGeo, edgeTrimMat);
  nosingMesh.receiveShadow = receiveShadow;
  group.add(nosingMesh);

  // Optional snow drift cap hugging the curved deck
  const snowGeo = trackGeo(
    stagePath.buildCurvedStripGeometry({
      sStart: sMin,
      sEnd: sMax,
      latMin: deckLatMin + 0.05,
      latMax: deckLatMax - 0.05,
      yTop: topY + 0.06,
      yBottom: topY + 0.008,
      segmentLen: 1.25,
    })
  );
  const snowMesh = new THREE.Mesh(snowGeo, snowCapMat);
  snowMesh.visible = isSnowing;
  snowMesh.receiveShadow = receiveShadow;
  group.add(snowMesh);
  snowCaps.push(snowMesh);

  // Localized curved contact AO shadow beneath the entire structure footprint
  const aoGeo = trackGeo(
    stagePath.buildCurvedStripGeometry({
      sStart: sMin - 0.45,
      sEnd: sMax + 0.45,
      latMin: deckLatMin - 0.4,
      latMax: deckLatMax + 0.35,
      yTop: 0.012,
      segmentLen: 1.25,
    })
  );
  const aoMesh = new THREE.Mesh(aoGeo, aoMat);
  group.add(aoMesh);

  let cutawayMat: THREE.MeshStandardMaterial | null = null;

  // 2. Archetype-specific structural compositions (each attachment sampled directly on StagePathCurve!)
  if (spec.archetype === 'merchantUpperFloor') {
    // --- BENCHMARK 1: Collapsed Merchant Building with Surviving Upper Floor ---
    const colH = Math.max(0.6, topY - spec.deck.thickness);
    const postGeo = trackGeo(new THREE.BoxGeometry(0.46, colH, 0.56));
    const plinthGeo = trackGeo(new THREE.BoxGeometry(0.76, spec.foundation.plinthHeight, 0.84));

    // Grounded corner stone foundations & broken masonry piers at real attachment points
    const supportOffsets = [-pw * 0.44, pw * 0.44];
    for (const sOff of supportOffsets) {
      const s = sCenter + sOff;
      const plinth = new THREE.Mesh(plinthGeo, trimStoneMat);
      placeOnPath(plinth, stagePath, s, spec.foundation.plinthHeight * 0.5, deckLatMin + 0.34);
      plinth.receiveShadow = receiveShadow;
      group.add(plinth);

      const pier = new THREE.Mesh(postGeo, masonryMat);
      placeOnPath(pier, stagePath, s, colH * 0.5, deckLatMin + 0.34);
      pier.castShadow = castShadow;
      pier.receiveShadow = receiveShadow;
      group.add(pier);
    }

    // Exposed cracked timber floor joists under the surviving upper floor
    const joistGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.2, deckDepth + 0.22));
    const joistCount = Math.max(4, Math.floor(pw / 1.15));
    for (let i = 0; i < joistCount; i++) {
      const s = sMin + 0.45 + ((pw - 0.9) * i) / Math.max(1, joistCount - 1);
      const joist = new THREE.Mesh(joistGeo, darkTimberMat);
      placeOnPath(joist, stagePath, s, topY - spec.deck.thickness - 0.08, deckLatCenter);
      joist.castShadow = castShadow;
      group.add(joist);
    }

    // Rear lower stone story + upper half-timber plaster wall with jagged collapsed roof silhouette
    const lowerWallH = topY;
    const rearLat = deckLatMin - 0.24;
    const bayCount = 3;
    const bayW = (pw + 0.4) / bayCount;
    for (let bi = 0; bi < bayCount; bi++) {
      const sBay = sMin - 0.2 + bayW * (bi + 0.5);
      const lowerGeo = trackGeo(new THREE.BoxGeometry(bayW + 0.04, lowerWallH, 0.44));
      const lowerMesh = new THREE.Mesh(lowerGeo, masonryMat);
      placeOnPath(lowerMesh, stagePath, sBay, lowerWallH * 0.5, rearLat);
      lowerMesh.receiveShadow = receiveShadow;
      group.add(lowerMesh);

      // Broken upper plaster facade (left tallest, center medium, right collapsed stub)
      const upperH = bi === 0 ? 2.65 : bi === 1 ? 2.05 : 0.95;
      const upperGeo = trackGeo(new THREE.BoxGeometry(bayW + 0.02, upperH, 0.34));
      const upperMesh = new THREE.Mesh(upperGeo, plasterMat);
      placeOnPath(upperMesh, stagePath, sBay, topY + upperH * 0.5, rearLat);
      upperMesh.receiveShadow = receiveShadow;
      group.add(upperMesh);

      // Half-timber vertical & diagonal framing beams
      const studGeo = trackGeo(new THREE.BoxGeometry(0.14, upperH + 0.08, 0.4));
      const stud = new THREE.Mesh(studGeo, darkTimberMat);
      placeOnPath(stud, stagePath, sBay - bayW * 0.46, topY + upperH * 0.5, rearLat + 0.03);
      group.add(stud);
    }

    // Shuttered upper merchant window (dark interior recess + oak frame + open shutter)
    const winGeo = trackGeo(new THREE.BoxGeometry(0.92, 1.12, 0.12));
    const winMesh = new THREE.Mesh(winGeo, recessMat);
    placeOnPath(winMesh, stagePath, sCenter - pw * 0.16, topY + 1.18, rearLat + 0.18);
    group.add(winMesh);

    const frameGeo = trackGeo(new THREE.BoxGeometry(1.08, 0.12, 0.24));
    const sill = new THREE.Mesh(frameGeo, darkTimberMat);
    placeOnPath(sill, stagePath, sCenter - pw * 0.16, topY + 0.58, rearLat + 0.22);
    const lintel = new THREE.Mesh(frameGeo, darkTimberMat);
    placeOnPath(lintel, stagePath, sCenter - pw * 0.16, topY + 1.78, rearLat + 0.22);
    group.add(sill, lintel);

    // Collapsed masonry rubble & moss cushions at base right corner
    const rubbleGeo = trackGeo(new THREE.DodecahedronGeometry(0.32, 0));
    const mossGeo = trackGeo(new THREE.BoxGeometry(0.95, 0.14, 0.42));
    for (let r = 0; r < 5; r++) {
      const rock = new THREE.Mesh(rubbleGeo, r % 2 === 0 ? masonryMat : trimStoneMat);
      const sc = 0.72 + (r % 3) * 0.28;
      rock.scale.set(sc * 1.2, sc * 0.75, sc);
      placeOnPath(rock, stagePath, sMax - 0.55 - r * 0.42, 0.16 * sc, deckLatMin + 0.55 + (r % 2) * 0.36);
      rock.rotation.z = r * 0.7;
      rock.receiveShadow = receiveShadow;
      group.add(rock);
    }
    const mossLedge = new THREE.Mesh(mossGeo, mossMat);
    placeOnPath(mossLedge, stagePath, sMin + 0.85, topY + 0.04, deckLatMin + 0.22);
    group.add(mossLedge);

    // Front corner X-Ray cutaway beam & posts so Alina stays visible underneath
    cutawayMat = trackMat(masonryMat.clone());
    cutawayMat.transparent = true;
    cutawayMat.opacity = 1.0;
    const beamGeo = trackGeo(
      stagePath.buildCurvedStripGeometry({
        sStart: sMin - 0.06,
        sEnd: sMax + 0.06,
        latMin: deckLatMax - 0.34,
        latMax: deckLatMax + 0.04,
        yTop: topY - spec.deck.thickness,
        yBottom: topY - spec.deck.thickness - 0.34,
        segmentLen: 1.2,
      })
    );
    const frontBeam = new THREE.Mesh(beamGeo, cutawayMat);
    group.add(frontBeam);

    const frontPostGeo = trackGeo(new THREE.BoxGeometry(0.32, colH, 0.34));
    for (const sOff of supportOffsets) {
      const fPost = new THREE.Mesh(frontPostGeo, cutawayMat);
      placeOnPath(fPost, stagePath, sCenter + sOff, colH * 0.5, deckLatMax - 0.16);
      group.add(fPost);
    }
  } else if (spec.archetype === 'stoneArcadeGallery') {
    // --- BENCHMARK 2: Stone Arcade with Traversable Upper Gallery ---
    const colH = Math.max(0.6, topY - spec.deck.thickness);
    const pierGeo = trackGeo(new THREE.BoxGeometry(0.56, colH, 0.62));
    const plinthGeo = trackGeo(new THREE.BoxGeometry(0.84, spec.foundation.plinthHeight, 0.9));
    const capGeo = trackGeo(new THREE.BoxGeometry(0.76, 0.18, 0.82));
    const archKeyGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.42, 0.48));
    const archSpandrelGeo = trackGeo(new THREE.BoxGeometry(1.1, 0.36, 0.42));
    const rearLat = deckLatMin - 0.22;

    // 3 evenly spaced grounded stone piers aligned individually to StagePathCurve
    const pierCount = 3;
    for (let i = 0; i < pierCount; i++) {
      const frac = i / (pierCount - 1) - 0.5;
      const s = sCenter + frac * (pw - 0.72);
      for (const lat of [deckLatMin + 0.28]) {
        const plinth = new THREE.Mesh(plinthGeo, trimStoneMat);
        placeOnPath(plinth, stagePath, s, spec.foundation.plinthHeight * 0.5, lat);
        plinth.receiveShadow = receiveShadow;
        group.add(plinth);

        const pier = new THREE.Mesh(pierGeo, masonryMat);
        placeOnPath(pier, stagePath, s, colH * 0.5, lat);
        pier.castShadow = castShadow;
        pier.receiveShadow = receiveShadow;
        group.add(pier);

        const pCap = new THREE.Mesh(capGeo, trimStoneMat);
        placeOnPath(pCap, stagePath, s, colH - 0.08, lat);
        group.add(pCap);
      }
    }

    // Rear colonnade wall with 2 deep vaulted arched gallery openings
    const rearFullH = topY + 2.55;
    const rearSegW = (pw + 0.5) / 2;
    for (let bi = 0; bi < 2; bi++) {
      const sBay = sMin - 0.25 + rearSegW * (bi + 0.5);
      const backGeo = trackGeo(new THREE.BoxGeometry(rearSegW + 0.04, rearFullH, 0.46));
      const backWall = new THREE.Mesh(backGeo, masonryMat);
      placeOnPath(backWall, stagePath, sBay, rearFullH * 0.5, rearLat);
      backWall.receiveShadow = receiveShadow;
      group.add(backWall);

      // Vaulted dark gallery archway recess on the upper deck level
      const archRecessGeo = trackGeo(new THREE.BoxGeometry(Math.min(1.65, rearSegW * 0.58), 1.62, 0.14));
      const archRecess = new THREE.Mesh(archRecessGeo, recessMat);
      placeOnPath(archRecess, stagePath, sBay, topY + 0.85, rearLat + 0.22);
      group.add(archRecess);

      // Carved stone keystone & springer arch band above each gallery opening
      const keystone = new THREE.Mesh(archKeyGeo, edgeTrimMat);
      placeOnPath(keystone, stagePath, sBay, topY + 1.82, rearLat + 0.22);
      group.add(keystone);

      const spandrel = new THREE.Mesh(archSpandrelGeo, trimStoneMat);
      placeOnPath(spandrel, stagePath, sBay, topY + 1.72, rearLat + 0.18);
      group.add(spandrel);
    }

    // Continuous curved stone cornice along the top of the arcade gallery
    const corniceGeo = trackGeo(
      stagePath.buildCurvedStripGeometry({
        sStart: sMin - 0.34,
        sEnd: sMax + 0.34,
        latMin: rearLat - 0.28,
        latMax: rearLat + 0.36,
        yTop: rearFullH + 0.14,
        yBottom: rearFullH - 0.12,
        segmentLen: 1.25,
      })
    );
    const cornice = new THREE.Mesh(corniceGeo, trimStoneMat);
    group.add(cornice);

    // Subtle hanging moss draped from the cornice edge
    const mossDrapeGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.65, 0.18));
    for (let m = 0; m < 4; m++) {
      const s = sMin + 0.7 + ((pw - 1.4) * m) / 3;
      const drape = new THREE.Mesh(mossDrapeGeo, mossMat);
      placeOnPath(drape, stagePath, s, rearFullH - 0.32 - (m % 2) * 0.18, rearLat + 0.34);
      group.add(drape);
    }

    // Front X-Ray cutaway arcade header & piers
    cutawayMat = trackMat(masonryMat.clone());
    cutawayMat.transparent = true;
    cutawayMat.opacity = 1.0;
    const fArchGeo = trackGeo(
      stagePath.buildCurvedStripGeometry({
        sStart: sMin - 0.08,
        sEnd: sMax + 0.08,
        latMin: deckLatMax - 0.36,
        latMax: deckLatMax + 0.06,
        yTop: topY - spec.deck.thickness,
        yBottom: topY - spec.deck.thickness - 0.42,
        segmentLen: 1.2,
      })
    );
    group.add(new THREE.Mesh(fArchGeo, cutawayMat));

    for (let i = 0; i < pierCount; i++) {
      const frac = i / (pierCount - 1) - 0.5;
      const s = sCenter + frac * (pw - 0.72);
      const fPier = new THREE.Mesh(pierGeo, cutawayMat);
      placeOnPath(fPier, stagePath, s, colH * 0.5, deckLatMax - 0.16);
      group.add(fPier);
    }
  } else {
    // --- BENCHMARK 3: Timber Loading Deck Attached to Existing Stone Structure ---
    const postH = Math.max(0.6, topY - spec.deck.thickness);
    const postGeo = trackGeo(new THREE.BoxGeometry(0.28, postH, 0.28));
    const footGeo = trackGeo(new THREE.BoxGeometry(0.46, spec.foundation.plinthHeight, 0.46));
    const strutGeo = trackGeo(new THREE.BoxGeometry(0.16, 1.15, 0.18));
    const strapGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.08, 0.32));
    const rearLat = deckLatMin - 0.24;

    // 3 heavy oak timber bents with stone pad footings, iron collar straps & diagonal knee braces
    const bentCount = 3;
    for (let i = 0; i < bentCount; i++) {
      const frac = i / (bentCount - 1) - 0.5;
      const s = sCenter + frac * (pw - 0.78);
      for (const lat of [deckLatMin + 0.3, deckLatMax - 0.2]) {
        const foot = new THREE.Mesh(footGeo, trimStoneMat);
        placeOnPath(foot, stagePath, s, spec.foundation.plinthHeight * 0.5, lat);
        foot.receiveShadow = receiveShadow;
        group.add(foot);

        const post = new THREE.Mesh(postGeo, darkTimberMat);
        placeOnPath(post, stagePath, s, postH * 0.5, lat);
        post.castShadow = castShadow;
        post.receiveShadow = receiveShadow;
        group.add(post);

        const strap = new THREE.Mesh(strapGeo, ironMat);
        placeOnPath(strap, stagePath, s, postH - 0.2, lat);
        group.add(strap);
      }

      // Cross-bearer beam spanning from rear stone wall out to front timber post
      const bearerGeo = trackGeo(new THREE.BoxGeometry(0.26, 0.24, deckDepth + 0.24));
      const bearer = new THREE.Mesh(bearerGeo, darkTimberMat);
      placeOnPath(bearer, stagePath, s, topY - spec.deck.thickness - 0.12, deckLatCenter);
      group.add(bearer);

      // Diagonal timber knee-brace on outer bents for authentic load transfer
      if (i !== 1) {
        const strut = new THREE.Mesh(strutGeo, darkTimberMat);
        placeOnPath(strut, stagePath, s + (i === 0 ? 0.34 : -0.34), postH - 0.42, deckLatMax - 0.2);
        strut.rotation.z = i === 0 ? -0.68 : 0.68;
        group.add(strut);
      }
    }

    // Rear bonded stone toll-warehouse wall with recessed arched cargo doorway
    const wallH = topY + 2.75;
    const wallGeo = trackGeo(
      stagePath.buildCurvedStripGeometry({
        sStart: sMin - 0.35,
        sEnd: sMax + 0.35,
        latMin: rearLat - 0.26,
        latMax: rearLat + 0.22,
        yTop: wallH,
        yBottom: 0,
        segmentLen: 1.25,
      })
    );
    const wallMesh = new THREE.Mesh(wallGeo, masonryMat);
    wallMesh.receiveShadow = receiveShadow;
    group.add(wallMesh);

    const doorGeo = trackGeo(new THREE.BoxGeometry(1.48, 1.82, 0.16));
    const doorMesh = new THREE.Mesh(doorGeo, recessMat);
    placeOnPath(doorMesh, stagePath, sCenter, topY + 0.91, rearLat + 0.24);
    group.add(doorMesh);

    // Timber gantry hoist beam projecting above the cargo door + iron pulley hook
    const hoistGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.24, 1.75));
    const hoist = new THREE.Mesh(hoistGeo, darkTimberMat);
    placeOnPath(hoist, stagePath, sCenter, topY + 2.38, rearLat + 0.92);
    hoist.castShadow = castShadow;
    group.add(hoist);

    const ropeGeo = trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 1.05, 6));
    const rope = new THREE.Mesh(ropeGeo, edgeTrimMat);
    placeOnPath(rope, stagePath, sCenter, topY + 1.8, rearLat + 1.56);
    group.add(rope);

    // Stacked freight crates tucked tightly against the rear curb (clear of walkable deck lane!)
    const crateGeo = trackGeo(new THREE.BoxGeometry(0.68, 0.56, 0.56));
    for (const cOff of [-pw * 0.34, -pw * 0.23, pw * 0.34]) {
      const crate = new THREE.Mesh(crateGeo, edgeTrimMat);
      placeOnPath(crate, stagePath, sCenter + cOff, topY + 0.28, deckLatMin + 0.34);
      crate.rotation.y += cOff > 0 ? -0.14 : 0.1;
      crate.castShadow = castShadow;
      crate.receiveShadow = receiveShadow;
      group.add(crate);
    }
  }

  // Warm iron-bracketed lantern sconce (shared readable focal accent, no neon glow)
  const sconceGeo = trackGeo(new THREE.OctahedronGeometry(0.13, 0));
  const sconceMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xfcd34d }));
  const sconce = new THREE.Mesh(sconceGeo, sconceMat);
  placeOnPath(sconce, stagePath, sCenter + pw * 0.24, topY + 1.48, deckLatMin - 0.02);
  group.add(sconce);

  return { group, cutawayMat, snowCaps, geometries: geos, materials: mats };
}
