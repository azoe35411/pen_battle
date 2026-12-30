import * as THREE from 'three';
import {
  DESK_DEPTH,
  DESK_THICKNESS,
  DESK_WIDTH,
  FLOOR_Y,
  getTeamColorHex,
  PenSpec,
  Team,
} from './types';
import { TechTextureBundle } from './textures';

function makeClipGeometry(length: number, width: number, thickness: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(0, thickness * 2.2);
  shape.lineTo(length * 0.14, thickness * 2.75);
  shape.lineTo(length * 0.9, thickness * 2.25);
  shape.lineTo(length, thickness * 0.65);
  shape.lineTo(length * 0.95, 0);
  shape.lineTo(length * 0.85, thickness * 1.45);
  shape.lineTo(length * 0.18, thickness * 1.85);
  shape.lineTo(length * 0.08, 0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: thickness * 0.25,
    bevelSize: thickness * 0.2,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -width / 2);
  return geo;
}

function addRubberRing(
  group: THREE.Group,
  x: number,
  radius: number,
  tube: number,
  mat: THREE.Material,
): void {
  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 12, 24), mat);
  ring.rotation.y = Math.PI / 2;
  ring.position.x = x;
  group.add(ring);
}

/**
 * Adds custom or preset rubber grip O-rings / full elastomer grip sleeve visually
 * matched to the exact compound friction collision shapes in physics.ts.
 */
function addCustomRubberOverlay(
  group: THREE.Group,
  spec: PenSpec,
  rubberMat: THREE.Material,
  rubberTrimRingMat: THREE.Material,
): void {
  const r = spec.radius;
  const len = spec.length;
  if (spec.rubberFullSleeve) {
    const sleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 1.09, r * 1.09, len * 0.44, 24),
      rubberMat,
    );
    sleeve.rotation.z = -Math.PI / 2;
    sleeve.position.x = len * 0.04;
    group.add(sleeve);
    for (let i = 0; i < 4; i++) {
      addRubberRing(group, len * (-0.12 + i * 0.105), r * 1.13, 0.028, rubberTrimRingMat);
    }
  } else if (spec.rubberRingCount > 0) {
    const count = spec.rubberRingCount;
    const span = Math.min(len * 0.48, count * 0.16);
    const startX = count === 2 ? len * 0.18 : -span * 0.2 + len * 0.06;
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const x = startX + (t - 0.5) * span;
      addRubberRing(group, x, r * 1.08, 0.026, rubberTrimRingMat);
    }
  }
}

/**
 * Creates a detailed composite 3D tech pen from a resolved PenSpec (supports all 6 presets + custom pens!).
 */
export function buildPenMesh(
  spec: PenSpec,
  team: Team,
  textures: TechTextureBundle,
): THREE.Group {
  const group = new THREE.Group();
  group.name = `pen_${spec.type}_${team}`;

  const isCustom = spec.type === 'custom';
  const bodyColor =
    team === 'p1' || isCustom || team === 'ffa0'
      ? spec.colorP1
      : team === 'p2'
        ? spec.colorP2
        : 0x1d2533;
  const accentHex = isCustom
    ? spec.accentColorP1
    : team === 'p1'
      ? spec.accentColorP1
      : team === 'p2'
        ? spec.accentColorP2
        : getTeamColorHex(team);

  const r = spec.radius;
  const len = spec.length;
  const base = spec.visualBase;

  const metalAccentMat = new THREE.MeshStandardMaterial({
    color: 0xc8d2de,
    roughness: 0.2,
    metalness: 0.94,
  });
  const glowBandMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 0.92,
    roughness: 0.26,
    metalness: 0.22,
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: spec.rubberColor,
    bumpMap: textures.rubberBumpMap,
    bumpScale: 0.018,
    roughness: 0.95,
    metalness: 0.0,
  });
  const rubberTrimRingMat = new THREE.MeshStandardMaterial({
    color: 0x2c3442,
    roughness: 0.92,
    metalness: 0.02,
  });
  const darkCoreMat = new THREE.MeshStandardMaterial({
    color: 0x10141a,
    roughness: 0.45,
    metalness: 0.55,
  });

  if (base === 'ballpoint') {
    const barrelMat = new THREE.MeshPhysicalMaterial({
      color: bodyColor,
      roughness: 0.22,
      metalness: 0.72,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
    });
    const upper = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.98, r * 1.0, len * 0.54, 24),
      barrelMat,
    );
    upper.rotation.z = -Math.PI / 2;
    upper.position.x = -len * 0.13;
    group.add(upper);

    const statusBand = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 1.03, r * 1.03, 0.055, 24),
      glowBandMat,
    );
    statusBand.rotation.z = -Math.PI / 2;
    statusBand.position.x = len * 0.14;
    group.add(statusBand);

    const grip = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.94, r * 0.99, len * 0.22, 20),
      metalAccentMat,
    );
    grip.rotation.z = -Math.PI / 2;
    grip.position.x = len * 0.28;
    group.add(grip);

    const cone = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.24, r * 0.94, len * 0.16, 20),
      metalAccentMat,
    );
    cone.rotation.z = -Math.PI / 2;
    cone.position.x = len * 0.455;
    group.add(cone);

    const tip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.01, r * 0.2, 0.1, 14),
      darkCoreMat,
    );
    tip.rotation.z = -Math.PI / 2;
    tip.position.x = len * 0.54;
    group.add(tip);

    const tailRing = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.92, r * 1.02, 0.14, 20),
      metalAccentMat,
    );
    tailRing.rotation.z = -Math.PI / 2;
    tailRing.position.x = -len * 0.44;
    group.add(tailRing);

    const plunger = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.56, r * 0.62, 0.18, 16),
      glowBandMat,
    );
    plunger.rotation.z = -Math.PI / 2;
    plunger.position.x = -len * 0.53;
    group.add(plunger);
  } else if (base === 'fountain') {
    const lacquerMat = new THREE.MeshPhysicalMaterial({
      color: bodyColor,
      roughness: 0.18,
      metalness: 0.65,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    });
    const trimMetal = new THREE.MeshPhysicalMaterial({
      color: team === 'p2' && !isCustom ? 0xdcb886 : 0xd2dce6,
      roughness: 0.2,
      metalness: 0.96,
      clearcoat: 0.35,
    });
    const pts = [
      new THREE.Vector2(0.0, -len * 0.5),
      new THREE.Vector2(r * 0.68, -len * 0.46),
      new THREE.Vector2(r * 0.96, -len * 0.34),
      new THREE.Vector2(r * 1.05, -len * 0.05),
      new THREE.Vector2(r * 1.05, len * 0.12),
      new THREE.Vector2(r * 0.95, len * 0.15),
      new THREE.Vector2(0.0, len * 0.15),
    ];
    const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), lacquerMat);
    body.rotation.z = -Math.PI / 2;
    group.add(body);

    for (const bx of [-len * 0.37, len * 0.12]) {
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(r * 1.075, r * 1.075, 0.048, 24),
        glowBandMat,
      );
      band.rotation.z = -Math.PI / 2;
      band.position.x = bx;
      group.add(band);
    }

    const finial = new THREE.Mesh(new THREE.SphereGeometry(r * 0.58, 16, 12), trimMetal);
    finial.scale.set(0.55, 1, 1);
    finial.position.x = -len * 0.5;
    group.add(finial);

    const grip = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.72, r * 0.92, len * 0.24, 20),
      rubberMat,
    );
    grip.rotation.z = -Math.PI / 2;
    grip.position.x = len * 0.26;
    group.add(grip);

    const nibShape = new THREE.Shape();
    nibShape.moveTo(0, -r * 0.44);
    nibShape.lineTo(len * 0.12, -r * 0.52);
    nibShape.lineTo(len * 0.24, -r * 0.2);
    nibShape.lineTo(len * 0.3, 0);
    nibShape.lineTo(len * 0.24, r * 0.2);
    nibShape.lineTo(len * 0.12, r * 0.52);
    nibShape.lineTo(0, r * 0.44);
    nibShape.closePath();

    const nib = new THREE.Mesh(
      new THREE.ExtrudeGeometry(nibShape, {
        depth: 0.032,
        bevelEnabled: true,
        bevelSize: 0.008,
        bevelThickness: 0.008,
        bevelSegments: 2,
      }),
      trimMetal,
    );
    nib.rotation.x = Math.PI / 2;
    nib.position.set(len * 0.34, 0.018, 0);
    group.add(nib);
  } else if (base === 'pencil') {
    const carbonMat = new THREE.MeshPhysicalMaterial({
      map: textures.carbonMap,
      color: isCustom ? new THREE.Color(bodyColor).lerp(new THREE.Color(0xffffff), 0.38) : 0xdbeafe,
      roughness: 0.36,
      metalness: 0.38,
      clearcoat: 0.6,
      flatShading: true,
    });
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 1.08, r * 1.08, len * 0.68, 6),
      carbonMat,
    );
    shaft.rotation.z = -Math.PI / 2;
    shaft.position.x = -len * 0.02;
    group.add(shaft);

    const grip = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 1.05, r * 1.05, len * 0.22, 18),
      metalAccentMat,
    );
    grip.rotation.z = -Math.PI / 2;
    grip.position.x = len * 0.26;
    group.add(grip);

    const ind = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 1.12, r * 1.12, 0.05, 6),
      glowBandMat,
    );
    ind.rotation.z = -Math.PI / 2;
    ind.position.x = -len * 0.32;
    group.add(ind);

    const cone = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.22, r * 1.02, len * 0.13, 16),
      metalAccentMat,
    );
    cone.rotation.z = -Math.PI / 2;
    cone.position.x = len * 0.43;
    group.add(cone);

    const pipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.022, 0.12, 10),
      metalAccentMat,
    );
    pipe.rotation.z = -Math.PI / 2;
    pipe.position.x = len * 0.53;
    group.add(pipe);

    const ferrule = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 1.08, r * 1.08, len * 0.11, 20),
      metalAccentMat,
    );
    ferrule.rotation.z = -Math.PI / 2;
    ferrule.position.x = -len * 0.42;
    group.add(ferrule);

    const eraser = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.96, r * 0.96, len * 0.09, 18),
      rubberTrimRingMat,
    );
    eraser.rotation.z = -Math.PI / 2;
    eraser.position.x = -len * 0.51;
    group.add(eraser);
  } else if (base === 'stylus') {
    const titaniumMat = new THREE.MeshPhysicalMaterial({
      color: bodyColor,
      roughness: 0.28,
      metalness: 0.85,
      clearcoat: 0.3,
    });
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.94, r * 0.94, len * 0.84, 24),
      titaniumMat,
    );
    core.rotation.z = -Math.PI / 2;
    group.add(core);

    for (const gx of [-len * 0.18, len * 0.28]) {
      const collar = new THREE.Mesh(
        new THREE.CylinderGeometry(r * 1.06, r * 1.06, 0.04, 24),
        glowBandMat,
      );
      collar.rotation.z = -Math.PI / 2;
      collar.position.x = gx;
      group.add(collar);
    }

    const hexRing = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 1.24, r * 1.24, 0.14, 6),
      metalAccentMat,
    );
    hexRing.rotation.z = -Math.PI / 2;
    hexRing.position.x = -len * 0.34;
    group.add(hexRing);

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(r * 0.96, 18, 12),
      rubberTrimRingMat,
    );
    dome.position.x = -len * 0.45;
    group.add(dome);

    const tipCone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, r * 0.9, len * 0.16, 20),
      metalAccentMat,
    );
    tipCone.rotation.z = -Math.PI / 2;
    tipCone.position.x = len * 0.47;
    group.add(tipCone);
  } else if (base === 'marker') {
    const polyMat = new THREE.MeshPhysicalMaterial({
      color: bodyColor,
      roughness: 0.34,
      metalness: 0.24,
      clearcoat: 0.55,
    });
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 1.0, r * 1.0, len * 0.66, 24),
      polyMat,
    );
    barrel.rotation.z = -Math.PI / 2;
    group.add(barrel);

    const midStripe = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 1.03, r * 1.03, 0.08, 24),
      glowBandMat,
    );
    midStripe.rotation.z = -Math.PI / 2;
    group.add(midStripe);

    const capF = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.66, r * 0.98, len * 0.18, 20),
      metalAccentMat,
    );
    capF.rotation.z = -Math.PI / 2;
    capF.position.x = len * 0.42;
    group.add(capF);

    const capB = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.98, r * 0.68, len * 0.16, 20),
      metalAccentMat,
    );
    capB.rotation.z = -Math.PI / 2;
    capB.position.x = -len * 0.41;
    group.add(capB);

    const tipCap = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.48, r * 0.62, 0.09, 18),
      glowBandMat,
    );
    tipCap.rotation.z = -Math.PI / 2;
    tipCap.position.x = len * 0.52;
    group.add(tipCap);

    if (!isCustom) {
      // Preset marker twin wide bumper bands
      for (const bx of [-len * 0.18, len * 0.18]) {
        const band = new THREE.Mesh(
          new THREE.CylinderGeometry(r * 1.11, r * 1.11, 0.26, 24),
          rubberMat,
        );
        band.rotation.z = -Math.PI / 2;
        band.position.x = bx;
        group.add(band);
      }
    }
  } else {
    const alloyMat = new THREE.MeshPhysicalMaterial({
      color: bodyColor,
      roughness: 0.2,
      metalness: 0.88,
      clearcoat: 0.72,
    });
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.98, r * 0.98, len * 0.72, 20),
      alloyMat,
    );
    barrel.rotation.z = -Math.PI / 2;
    barrel.position.x = -len * 0.04;
    group.add(barrel);

    const cone = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.34, r * 0.92, len * 0.14, 18),
      metalAccentMat,
    );
    cone.rotation.z = -Math.PI / 2;
    cone.position.x = len * 0.39;
    group.add(cone);

    const needle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.02, 0.16, 12),
      glowBandMat,
    );
    needle.rotation.z = -Math.PI / 2;
    needle.position.x = len * 0.51;
    group.add(needle);

    const plug = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.72, r * 0.9, 0.16, 16),
      glowBandMat,
    );
    plug.rotation.z = -Math.PI / 2;
    plug.position.x = -len * 0.45;
    group.add(plug);
  }

  // Add visible rubber grip rings / full elastomer sleeve matching physics shapes
  if (isCustom || base !== 'marker') {
    addCustomRubberOverlay(group, spec, rubberMat, rubberTrimRingMat);
  } else {
    addRubberRing(group, -len * 0.18 - 0.11, r * 1.13, 0.026, rubberTrimRingMat);
    addRubberRing(group, -len * 0.18 + 0.11, r * 1.13, 0.026, rubberTrimRingMat);
    addRubberRing(group, len * 0.18 - 0.11, r * 1.13, 0.026, rubberTrimRingMat);
    addRubberRing(group, len * 0.18 + 0.11, r * 1.13, 0.026, rubberTrimRingMat);
  }

  // Optional CNC titanium pocket clip
  if (spec.hasClip) {
    const clip = new THREE.Mesh(
      makeClipGeometry(len * 0.33, r * 0.46, 0.03),
      metalAccentMat,
    );
    clip.position.set(-len * 0.39, r * 0.92, 0);
    group.add(clip);
  }

  group.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });

  return group;
}

export function buildTechDeskEnvironment(
  textures: TechTextureBundle,
): { group: THREE.Group; topMaterial: THREE.MeshStandardMaterial } {
  const env = new THREE.Group();
  env.name = 'tech_arena_environment';

  const edgeMat = new THREE.MeshStandardMaterial({
    map: textures.deskEdgeMap,
    roughness: 0.4,
    metalness: 0.78,
  });
  const topMaterial = new THREE.MeshStandardMaterial({
    map: textures.deskTopMaps.standard,
    roughnessMap: textures.deskTopRoughness,
    bumpMap: textures.deskTopBump,
    bumpScale: 0.01,
    roughness: 0.42,
    metalness: 0.24,
  });
  const underMat = new THREE.MeshStandardMaterial({
    color: 0x0b0f17,
    roughness: 0.75,
    metalness: 0.4,
  });

  const tabletop = new THREE.Mesh(
    new THREE.BoxGeometry(DESK_WIDTH, DESK_THICKNESS, DESK_DEPTH),
    [edgeMat, edgeMat, topMaterial, underMat, edgeMat, edgeMat],
  );
  tabletop.position.set(0, -DESK_THICKNESS / 2, 0);
  tabletop.receiveShadow = true;
  tabletop.castShadow = true;
  env.add(tabletop);

  const stripFront = new THREE.Mesh(
    new THREE.BoxGeometry(DESK_WIDTH - 1.2, 0.06, 0.05),
    new THREE.MeshBasicMaterial({ color: 0x22d3ee }),
  );
  stripFront.position.set(0, -DESK_THICKNESS * 0.32, DESK_DEPTH / 2 + 0.015);
  env.add(stripFront);

  const stripBack = new THREE.Mesh(
    new THREE.BoxGeometry(DESK_WIDTH - 1.2, 0.06, 0.05),
    new THREE.MeshBasicMaterial({ color: 0xf97316 }),
  );
  stripBack.position.set(0, -DESK_THICKNESS * 0.32, -DESK_DEPTH / 2 - 0.015);
  env.add(stripBack);

  const sideRailMat = new THREE.MeshBasicMaterial({ color: 0x475569 });
  for (const sx of [-1, 1]) {
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.045, DESK_DEPTH - 1.2),
      sideRailMat,
    );
    rail.position.set(sx * (DESK_WIDTH / 2 + 0.015), -DESK_THICKNESS * 0.32, 0);
    env.add(rail);
  }

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x161d29,
    roughness: 0.42,
    metalness: 0.8,
  });
  const apron = new THREE.Mesh(
    new THREE.BoxGeometry(DESK_WIDTH - 1.2, 0.65, DESK_DEPTH - 1.2),
    frameMat,
  );
  apron.position.set(0, -DESK_THICKNESS - 0.325, 0);
  apron.castShadow = true;
  apron.receiveShadow = true;
  env.add(apron);

  const legMat = new THREE.MeshStandardMaterial({
    color: 0x242e3e,
    roughness: 0.34,
    metalness: 0.86,
  });
  const legHeight = Math.abs(FLOOR_Y) - DESK_THICKNESS;
  const lx = DESK_WIDTH / 2 - 1.1;
  const lz = DESK_DEPTH / 2 - 1.0;
  for (const [cx, cz] of [
    [-lx, -lz],
    [lx, -lz],
    [-lx, lz],
    [lx, lz],
  ] as [number, number][]) {
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.24, legHeight, 12),
      legMat,
    );
    leg.position.set(cx, -DESK_THICKNESS - legHeight / 2, cz);
    leg.castShadow = true;
    env.add(leg);
  }

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(110, 110),
    new THREE.MeshStandardMaterial({
      map: textures.floorMap,
      roughness: 0.65,
      metalness: 0.3,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = FLOOR_Y;
  floor.receiveShadow = true;
  env.add(floor);

  return { group: env, topMaterial };
}

export function buildTurnHaloMesh(radius: number, color: number): THREE.Mesh {
  const geo = new THREE.RingGeometry(radius * 0.78, radius, 40);
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.68,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.016;
  return mesh;
}
