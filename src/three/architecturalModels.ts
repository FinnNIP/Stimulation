import * as THREE from 'three';
import { Landmark } from '../sim/types';
import { ValleyTextures } from './proceduralTextures';

export interface ArchitecturalBuildContext {
  textures: ValleyTextures;
  isSoftwareGl: boolean;
  citizenShadowMat: THREE.MeshBasicMaterial;
  citizenFaceMat: THREE.MeshStandardMaterial;
  citizenFaceMats?: THREE.MeshStandardMaterial[];
  windowMaterials: THREE.MeshStandardMaterial[];
  snowCapMeshes: THREE.Mesh[];
  lanternMaterials: THREE.MeshStandardMaterial[];
  warmHaloMaterials: THREE.MeshBasicMaterial[];
  turbineRotors: THREE.Object3D[];
  ballotBeaconMeshes: THREE.Mesh[];
  chimneyAnchors: THREE.Object3D[];
}

function addContactShadow(group: THREE.Group, radius: number, tex: THREE.CanvasTexture) {
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(radius * 2.25, radius * 2.25),
    new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      opacity: 0.48,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  group.add(shadow);
}

function addWarmGroundHalo(
  parent: THREE.Object3D,
  x: number,
  z: number,
  radius: number,
  ctx: ArchitecturalBuildContext
) {
  const mat = new THREE.MeshBasicMaterial({
    map: ctx.textures.warmHaloTex,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: 0.0,
  });
  ctx.warmHaloMaterials.push(mat);
  const disc = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), mat);
  disc.rotation.x = -Math.PI / 2;
  disc.position.set(x, 0.06, z);
  disc.renderOrder = 2;
  parent.add(disc);
}

function makeSnowCap(radius: number, height: number, y: number, ctx: ArchitecturalBuildContext) {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xf4f9ff,
    roughness: 0.78,
    metalness: 0.0,
    transparent: true,
    opacity: 0,
  });
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.45),
    mat
  );
  mesh.scale.set(1, height / Math.max(0.1, radius), 1);
  mesh.position.y = y;
  mesh.visible = false;
  ctx.snowCapMeshes.push(mesh);
  return mesh;
}

const FLOWER_BLOOM_COLORS = [0xff6b81, 0xffd166, 0xff9f43, 0xa29bfe, 0xfff5e4];

function addShutteredWindow(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  rotY: number,
  width: number,
  height: number,
  winMat: THREE.MeshStandardMaterial,
  woodMat: THREE.MeshStandardMaterial,
  shutterMat: THREE.MeshStandardMaterial,
  withFlowerBox = true,
  flowerSeed = 0
) {
  const wg = new THREE.Group();
  wg.position.set(x, y, z);
  wg.rotation.y = rotY;

  // Outer timber frame
  const frame = new THREE.Mesh(new THREE.BoxGeometry(width + 0.08, height + 0.08, 0.05), woodMat);
  wg.add(frame);

  // Warm glowing glass pane
  const pane = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.065), winMat);
  wg.add(pane);

  // Window cross mullions
  const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.028, height, 0.075), woodMat);
  const mullionH = new THREE.Mesh(new THREE.BoxGeometry(width, 0.028, 0.075), woodMat);
  wg.add(mullionV, mullionH);

  // Charming open wooden shutters on left & right
  const shutterW = width * 0.38;
  const shL = new THREE.Mesh(new THREE.BoxGeometry(shutterW, height + 0.04, 0.04), shutterMat);
  shL.position.set(-(width * 0.5 + shutterW * 0.5 + 0.03), 0, 0.02);
  shL.rotation.y = 0.2;
  const shR = new THREE.Mesh(new THREE.BoxGeometry(shutterW, height + 0.04, 0.04), shutterMat);
  shR.position.set(width * 0.5 + shutterW * 0.5 + 0.03, 0, 0.02);
  shR.rotation.y = -0.2;
  wg.add(shL, shR);

  // Colorful flower planter box under the sill
  if (withFlowerBox) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(width + 0.14, 0.11, 0.14), woodMat);
    box.position.set(0, -(height * 0.5 + 0.08), 0.07);
    wg.add(box);

    const leafMat = new THREE.MeshStandardMaterial({ color: 0x4ca657, roughness: 0.92 });
    const bloomMat = new THREE.MeshStandardMaterial({
      color: FLOWER_BLOOM_COLORS[flowerSeed % FLOWER_BLOOM_COLORS.length],
      roughness: 0.78,
    });
    for (let i = -1; i <= 1; i++) {
      const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.065, 0), leafMat);
      leaf.position.set(i * (width * 0.28), -(height * 0.5 + 0.01), 0.08);
      wg.add(leaf);
      const bloom = new THREE.Mesh(new THREE.DodecahedronGeometry(0.048, 0), bloomMat);
      bloom.position.set(i * (width * 0.28) + 0.02, -(height * 0.5 - 0.04), 0.11);
      wg.add(bloom);
    }
  }

  parent.add(wg);
}

function addFestiveBunting(
  parent: THREE.Object3D,
  start: THREE.Vector3,
  end: THREE.Vector3,
  sag: number,
  flagCount: number
) {
  const flagColors = [0xff6b6b, 0xffd166, 0x4ecdc4, 0xff9f43, 0xf78fb3, 0x7bed9f];
  const ropeMat = new THREE.MeshBasicMaterial({ color: 0x4b3b2c });

  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= flagCount + 1; i++) {
    const t = i / (flagCount + 1);
    const p = new THREE.Vector3().lerpVectors(start, end, t);
    p.y -= Math.sin(t * Math.PI) * sag;
    pts.push(p);
  }

  // Thin hanging cord
  const curve = new THREE.CatmullRomCurve3(pts);
  const rope = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.014, 4, false), ropeMat);
  parent.add(rope);

  // Cheerful colorful triangular pennants along the curve
  const flagGeo = new THREE.ConeGeometry(0.11, 0.22, 3);
  flagGeo.rotateX(Math.PI);
  for (let i = 1; i <= flagCount; i++) {
    const p = pts[i];
    const flagMat = new THREE.MeshStandardMaterial({
      color: flagColors[i % flagColors.length],
      roughness: 0.72,
      side: THREE.DoubleSide,
    });
    const flag = new THREE.Mesh(flagGeo, flagMat);
    flag.position.set(p.x, p.y - 0.11, p.z);
    const dir = new THREE.Vector3().subVectors(end, start);
    flag.rotation.y = Math.atan2(dir.x, dir.z);
    parent.add(flag);
  }
}

// Architectural pitched gable roof with real triangular gable end walls, overhanging slopes & ridge beam!
function createGableRoofGroup(
  width: number,
  depth: number,
  ridgeHeight: number,
  overhang: number,
  roofMat: THREE.Material,
  gableWallMat: THREE.Material,
  trimMat: THREE.Material
): THREE.Group {
  const rg = new THREE.Group();

  // Triangular gable wall prism (fills front & back gable triangles seamlessly)
  const triShape = new THREE.Shape();
  triShape.moveTo(-width * 0.5, 0);
  triShape.lineTo(width * 0.5, 0);
  triShape.lineTo(0, ridgeHeight);
  triShape.closePath();

  const gableGeo = new THREE.ExtrudeGeometry(triShape, {
    depth: depth,
    bevelEnabled: false,
  });
  gableGeo.translate(0, 0, -depth * 0.5);
  const gableMesh = new THREE.Mesh(gableGeo, gableWallMat);
  gableMesh.castShadow = true;
  gableMesh.receiveShadow = true;
  rg.add(gableMesh);

  // Two angled overhanging tiled roof slabs
  const halfW = width * 0.5 + overhang;
  const slopeAngle = Math.atan2(ridgeHeight, width * 0.5);
  const slopeLen = Math.hypot(halfW, ridgeHeight + overhang * (ridgeHeight / (width * 0.5))) + 0.08;
  const roofDepth = depth + overhang * 2.2;
  const slabGeo = new THREE.BoxGeometry(slopeLen, 0.13, roofDepth);

  const leftSlope = new THREE.Mesh(slabGeo, roofMat);
  leftSlope.position.set(-halfW * 0.48, ridgeHeight * 0.49 + 0.04, 0);
  leftSlope.rotation.z = slopeAngle;
  leftSlope.castShadow = true;
  leftSlope.receiveShadow = true;
  rg.add(leftSlope);

  const rightSlope = new THREE.Mesh(slabGeo, roofMat);
  rightSlope.position.set(halfW * 0.48, ridgeHeight * 0.49 + 0.04, 0);
  rightSlope.rotation.z = -slopeAngle;
  rightSlope.castShadow = true;
  rightSlope.receiveShadow = true;
  rg.add(rightSlope);

  // Wooden ridge beam along peak
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, roofDepth + 0.12), trimMat);
  ridge.position.set(0, ridgeHeight + 0.06, 0);
  rg.add(ridge);

  return rg;
}

function addArchedDoor(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  rotY: number,
  doorMat: THREE.Material,
  frameMat: THREE.Material,
  brassMat: THREE.Material
) {
  const dg = new THREE.Group();
  dg.position.set(x, y, z);
  dg.rotation.y = rotY;

  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.72, 0.09), frameMat);
  dg.add(frame);

  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.66, 0.11), doorMat);
  dg.add(panel);

  const arch = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.1, 10), frameMat);
  arch.rotation.x = Math.PI / 2;
  arch.position.y = 0.34;
  dg.add(arch);

  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), brassMat);
  knob.position.set(0.12, -0.02, 0.075);
  dg.add(knob);

  parent.add(dg);
}

export function buildLandmarkModel(
  lm: Landmark,
  ctx: ArchitecturalBuildContext
): THREE.Group {
  const group = new THREE.Group();
  group.name = `landmark-${lm.id}`;

  const plasterMat = new THREE.MeshStandardMaterial({
    map: ctx.textures.plasterTimberMap,
    color: 0xfff8eb,
    roughness: 0.9,
    metalness: 0.0,
  });
  const plainPlasterMat = new THREE.MeshStandardMaterial({
    color: 0xfbf2de,
    roughness: 0.9,
    metalness: 0.0,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    map: ctx.textures.stoneMap,
    color: 0xe6decb,
    roughness: 0.92,
    metalness: 0.02,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: ctx.textures.woodMap,
    color: 0xa66f42,
    roughness: 0.84,
    metalness: 0.02,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    map: ctx.textures.woodMap,
    color: 0x6b4428,
    roughness: 0.86,
    metalness: 0.02,
  });
  const shutterMat = new THREE.MeshStandardMaterial({
    color: 0x3b7a68,
    roughness: 0.8,
    metalness: 0.02,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xe4b54b,
    roughness: 0.3,
    metalness: 0.78,
  });
  const roofAccentMat = new THREE.MeshStandardMaterial({
    map: ctx.textures.roofTileMap,
    color: new THREE.Color(lm.color).lerp(new THREE.Color(0xffffff), 0.12),
    roughness: 0.82,
    metalness: 0.02,
  });
  const winMat = new THREE.MeshStandardMaterial({
    color: 0x89c7da,
    emissive: new THREE.Color(0xffbe55),
    emissiveIntensity: 0.12,
    roughness: 0.22,
    metalness: 0.25,
  });
  ctx.windowMaterials.push(winMat);

  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xffe9a8,
    emissive: new THREE.Color(0xffc857),
    emissiveIntensity: 0.35,
    roughness: 0.28,
    metalness: 0.05,
  });
  ctx.lanternMaterials.push(lanternMat);

  if (lm.type === 'greenhouse') {
    addContactShadow(group, 2.65, ctx.textures.contactShadow);
    addWarmGroundHalo(group, 0, 2.2, 2.0, ctx);

    // 1. Stone foundation ring + wooden rim trim
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.22, 2.38, 0.48, 18), stoneMat);
    base.position.y = 0.24;
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(2.22, 0.06, 6, 24), woodMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.48;
    group.add(rim);

    // 2. Interior raised planter beds
    const soil = new THREE.Mesh(
      new THREE.CylinderGeometry(1.85, 1.85, 0.35, 16),
      new THREE.MeshStandardMaterial({ color: 0x624632, roughness: 0.96 })
    );
    soil.position.y = 0.44;
    group.add(soil);

    // 3. Vibrant indoor botanical crops (sunflowers, tomatoes, lush leafy herbs)
    const foliageMat = new THREE.MeshStandardMaterial({ color: 0x3fa85c, roughness: 0.92 });
    const sunflowerMat = new THREE.MeshStandardMaterial({ color: 0xffcf40, roughness: 0.78 });
    const tomatoMat = new THREE.MeshStandardMaterial({ color: 0xe85042, roughness: 0.65 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 1), foliageMat);
      bush.position.set(Math.cos(a) * 0.95, 0.82, Math.sin(a) * 0.95);
      group.add(bush);
      const accent = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.16, 0),
        i % 2 === 0 ? sunflowerMat : tomatoMat
      );
      accent.position.set(Math.cos(a) * 0.95, 1.24, Math.sin(a) * 0.95);
      group.add(accent);
    }
    // Central botanical tree inside greenhouse
    const centerTree = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 1), foliageMat);
    centerTree.position.set(0, 1.15, 0);
    group.add(centerTree);

    // 4. Sparkling botanical glass dome
    const domeMat = new THREE.MeshStandardMaterial({
      color: 0xd9faf2,
      roughness: 0.16,
      metalness: 0.2,
      transparent: true,
      opacity: ctx.isSoftwareGl ? 0.34 : 0.4,
      depthWrite: false,
    });
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(2.12, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
      domeMat
    );
    dome.position.y = 0.46;
    dome.renderOrder = 3;
    group.add(dome);

    // 5. Brass structural ribs
    for (let i = 0; i < 4; i++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(2.13, 0.048, 6, 22, Math.PI), brassMat);
      rib.position.y = 0.46;
      rib.rotation.y = (i / 4) * Math.PI;
      group.add(rib);
    }

    // 6. Wooden arched entry porch + pitched mini roof + warm lantern
    const porch = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.12, 0.72), woodMat);
    porch.position.set(0, 0.58, 2.08);
    porch.castShadow = true;
    group.add(porch);

    const porchRoof = new THREE.Mesh(new THREE.ConeGeometry(0.85, 0.42, 4), roofAccentMat);
    porchRoof.position.set(0, 1.32, 2.08);
    porchRoof.rotation.y = Math.PI / 4;
    group.add(porchRoof);

    const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.76, 0.08), winMat);
    doorGlass.position.set(0, 0.52, 2.45);
    group.add(doorGlass);

    const entryLantern = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), lanternMat);
    entryLantern.position.set(0, 1.18, 2.52);
    group.add(entryLantern);

    // 7. Harvest crates outside
    const crateColors = [0xffa94d, 0x69db7c, 0xff6b6b];
    crateColors.forEach((col, i) => {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.3, 0.36), woodMat);
      crate.position.set(1.55 + i * 0.26, 0.18, 1.55 - i * 0.34);
      crate.rotation.y = i * 0.4;
      group.add(crate);
      const produce = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.16, 0),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.78 })
      );
      produce.position.set(1.55 + i * 0.26, 0.38, 1.55 - i * 0.34);
      group.add(produce);
    });

    // 8. Crown solar finial
    const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.35, 0.28, 10), brassMat);
    finial.position.y = 2.6;
    group.add(finial);

    group.add(makeSnowCap(2.14, 0.55, 2.04, ctx));
  } else if (lm.type === 'lab') {
    addContactShadow(group, 2.75, ctx.textures.contactShadow);
    addWarmGroundHalo(group, -0.2, 1.4, 2.2, ctx);

    // 1. Stepped stone plinth
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.38, 2.65), stoneMat);
    plinth.position.y = 0.19;
    plinth.receiveShadow = true;
    group.add(plinth);

    // 2. Half-timbered Solarpunk laboratory hall
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.72, 2.1), plasterMat);
    body.position.set(-0.2, 1.22, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    // 3. Overhanging iridescent sapphire solar roof with brass ribs
    const solarRoof = new THREE.Mesh(
      new THREE.BoxGeometry(3.35, 0.2, 2.55),
      new THREE.MeshStandardMaterial({
        color: 0x1d5e87,
        roughness: 0.24,
        metalness: 0.58,
      })
    );
    solarRoof.position.set(-0.2, 2.18, 0);
    solarRoof.rotation.x = 0.14;
    solarRoof.castShadow = true;
    group.add(solarRoof);

    // Brass solar framing bars
    for (const bx of [-1.2, -0.2, 0.8]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.23, 2.58), brassMat);
      bar.position.set(bx, 2.18, 0);
      bar.rotation.x = 0.14;
      group.add(bar);
    }

    // 4. Multi-sided warm glowing observatory windows (front, back, left!)
    addShutteredWindow(group, -0.2, 1.32, 1.07, 0, 1.55, 0.62, winMat, woodMat, shutterMat, true, 1);
    addShutteredWindow(group, -0.2, 1.32, -1.07, Math.PI, 1.4, 0.58, winMat, woodMat, shutterMat, true, 2);
    addShutteredWindow(group, -1.67, 1.32, 0, -Math.PI / 2, 0.9, 0.55, winMat, woodMat, shutterMat, true, 3);

    // 5. Glowing cyan-emerald solar energy storage crystals along side porch
    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0x6ef3d6,
      emissive: new THREE.Color(0x2be3b8),
      emissiveIntensity: 0.65,
      roughness: 0.2,
    });
    ctx.lanternMaterials.push(crystalMat);
    for (let c = 0; c < 2; c++) {
      const cell = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.72, 10), crystalMat);
      cell.position.set(1.42, 0.82, 0.55 - c * 0.55);
      group.add(cell);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.1, 10), brassMat);
      cap.position.set(1.42, 1.2, 0.55 - c * 0.55);
      group.add(cap);
    }

    // 6. Tall sleek wind turbine tower
    const tower = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.24, 4.4, 12),
      new THREE.MeshStandardMaterial({ color: 0xf4f7fa, roughness: 0.38, metalness: 0.22 })
    );
    tower.position.set(1.62, 2.2, -0.32);
    tower.castShadow = true;
    group.add(tower);

    // 7. Nacelle & spinning 3-blade rotor
    const rotorHub = new THREE.Group();
    rotorHub.position.set(1.62, 4.38, -0.05);
    const hubCone = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.4, 10), brassMat);
    hubCone.rotation.x = Math.PI / 2;
    rotorHub.add(hubCone);

    const bladeGeo = new THREE.BoxGeometry(0.14, 1.45, 0.045);
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0.12 });
    for (let k = 0; k < 3; k++) {
      const pivot = new THREE.Group();
      pivot.rotation.z = (k * Math.PI * 2) / 3;
      const blade = new THREE.Mesh(bladeGeo, bladeMat);
      blade.position.y = 0.78;
      blade.castShadow = true;
      pivot.add(blade);
      rotorHub.add(pivot);
    }
    group.add(rotorHub);
    ctx.turbineRotors.push(rotorHub);

    group.add(makeSnowCap(1.55, 0.35, 2.24, ctx));
  } else if (lm.type === 'plaza') {
    addContactShadow(group, 3.6, ctx.textures.contactShadow);
    addWarmGroundHalo(group, 0, 0, 3.6, ctx);

    // 1. Multi-tiered circular amphitheater plaza with warm golden mosaic ring
    const outerStep = new THREE.Mesh(new THREE.CylinderGeometry(3.45, 3.68, 0.24, 32), stoneMat);
    outerStep.position.y = 0.12;
    outerStep.receiveShadow = true;
    group.add(outerStep);

    const innerFloor = new THREE.Mesh(
      new THREE.CylinderGeometry(2.75, 2.86, 0.15, 32),
      new THREE.MeshStandardMaterial({
        map: ctx.textures.stoneMap,
        color: 0xf4e3be,
        roughness: 0.82,
      })
    );
    innerFloor.position.y = 0.29;
    innerFloor.receiveShadow = true;
    group.add(innerFloor);

    // Warm sun-gold inlaid compass circle
    const inlay = new THREE.Mesh(
      new THREE.RingGeometry(1.42, 1.62, 28),
      new THREE.MeshStandardMaterial({ color: 0xe6b44c, roughness: 0.55, metalness: 0.3 })
    );
    inlay.rotation.x = -Math.PI / 2;
    inlay.position.y = 0.375;
    group.add(inlay);

    // 2. Four carved civic timber columns with stone bases
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const cx = Math.cos(a) * 1.24;
      const cz = Math.sin(a) * 1.24;
      const colBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.24, 8), stoneMat);
      colBase.position.set(cx, 0.46, cz);
      group.add(colBase);

      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 1.98, 8), woodMat);
      col.position.set(cx, 1.48, cz);
      col.castShadow = true;
      group.add(col);
    }

    // 3. Central Democratic Ballot Box Pedestal ("Hòm Phiếu Dân Chủ")
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.6, 0.74, 8), stoneMat);
    pedestal.position.y = 0.72;
    group.add(pedestal);

    const ballotBox = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.48, 0.6), brassMat);
    ballotBox.position.y = 1.28;
    ballotBox.castShadow = true;
    group.add(ballotBox);

    // 4. Glowing civic crystal beacon floating above the Ballot Pavilion
    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0xffe484,
      emissive: new THREE.Color(0xffb830),
      emissiveIntensity: 0.9,
      roughness: 0.16,
      metalness: 0.35,
    });
    const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), beaconMat);
    beacon.position.y = 3.22;
    group.add(beacon);
    ctx.ballotBeaconMeshes.push(beacon);

    // 5. Double-tiered Solarpunk festival pagoda canopy roof
    const lowerRoof = new THREE.Mesh(new THREE.ConeGeometry(2.18, 0.68, 8), roofAccentMat);
    lowerRoof.position.y = 2.48;
    lowerRoof.castShadow = true;
    group.add(lowerRoof);

    const roofRim = new THREE.Mesh(new THREE.TorusGeometry(1.98, 0.06, 6, 16), woodMat);
    roofRim.rotation.x = Math.PI / 2;
    roofRim.position.y = 2.18;
    group.add(roofRim);

    const upperRoof = new THREE.Mesh(
      new THREE.ConeGeometry(1.18, 0.56, 8),
      new THREE.MeshStandardMaterial({
        map: ctx.textures.roofTileMap,
        color: 0xe8a838,
        roughness: 0.72,
      })
    );
    upperRoof.position.y = 2.94;
    upperRoof.castShadow = true;
    group.add(upperRoof);

    // 6. Perimeter warm streetlamps + festive colorful pennant garlands + flower planters!
    const postTops: THREE.Vector3[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const px = Math.cos(a) * 3.05;
      const pz = Math.sin(a) * 3.05;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 1.55, 6), darkWoodMat);
      post.position.set(px, 0.88, pz);
      group.add(post);

      // Lantern cap & glowing glass orb
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.14, 6), darkWoodMat);
      cap.position.set(px, 1.82, pz);
      group.add(cap);

      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), lanternMat);
      orb.position.set(px, 1.66, pz);
      group.add(orb);

      addWarmGroundHalo(group, px, pz, 1.55, ctx);
      postTops.push(new THREE.Vector3(px, 1.58, pz));

      // Lush flower planter next to every second post
      if (i % 2 === 0) {
        const fa = a + Math.PI / 6;
        const fx = Math.cos(fa) * 3.0;
        const fz = Math.sin(fa) * 3.0;
        const planter = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.28, 8), stoneMat);
        planter.position.set(fx, 0.34, fz);
        group.add(planter);
        const bush = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.3, 0),
          new THREE.MeshStandardMaterial({ color: 0x4db05b, roughness: 0.92 })
        );
        bush.position.set(fx, 0.56, fz);
        group.add(bush);
        const bloom = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.14, 0),
          new THREE.MeshStandardMaterial({
            color: FLOWER_BLOOM_COLORS[i % FLOWER_BLOOM_COLORS.length],
            roughness: 0.75,
          })
        );
        bloom.position.set(fx + 0.08, 0.72, fz - 0.05);
        group.add(bloom);
      }
    }

    // Festive pennant garlands strung all the way around the Plaza!
    for (let i = 0; i < 6; i++) {
      addFestiveBunting(group, postTops[i], postTops[(i + 1) % 6], 0.34, 5);
    }

    group.add(makeSnowCap(1.75, 0.34, 2.86, ctx));
  } else if (lm.type === 'market') {
    addContactShadow(group, 2.75, ctx.textures.contactShadow);
    addWarmGroundHalo(group, 0, 0.4, 2.6, ctx);

    // 1. Warm timber market deck with corner posts
    const deck = new THREE.Mesh(new THREE.BoxGeometry(3.75, 0.28, 2.65), woodMat);
    deck.position.y = 0.14;
    deck.receiveShadow = true;
    group.add(deck);

    // Corner string-light posts + bunting across the market
    const mPostL = new THREE.Vector3(-1.72, 2.25, 1.15);
    const mPostR = new THREE.Vector3(1.72, 2.25, 1.15);
    for (const mp of [mPostL, mPostR]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.15, 6), darkWoodMat);
      p.position.set(mp.x, 1.18, mp.z);
      group.add(p);
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), lanternMat);
      l.position.set(mp.x, mp.y + 0.05, mp.z);
      group.add(l);
    }
    addFestiveBunting(group, mPostL, mPostR, 0.32, 6);

    // 2. Two charming artisan stalls with striped fabric awnings & colorful produce
    const stallColors = [0xe05a47, 0x2ca37d];
    [-0.92, 0.92].forEach((ox, idx) => {
      const counter = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.78, 0.92), plainPlasterMat);
      counter.position.set(ox, 0.64, -0.08);
      counter.castShadow = true;
      group.add(counter);

      const counterTop = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.1, 1.02), woodMat);
      counterTop.position.set(ox, 1.06, -0.08);
      group.add(counterTop);

      for (const sx of [-0.62, 0.62]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.85, 6), darkWoodMat);
        pole.position.set(ox + sx, 1.15, -0.45);
        group.add(pole);
        const frontPole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.65, 6), darkWoodMat);
        frontPole.position.set(ox + sx, 1.05, 0.34);
        group.add(frontPole);
      }

      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(1.56, 0.14, 1.38),
        new THREE.MeshStandardMaterial({
          map: ctx.textures.awningStripeMap,
          color: stallColors[idx],
          roughness: 0.82,
        })
      );
      awning.position.set(ox, 1.98, -0.02);
      awning.rotation.x = 0.24;
      awning.castShadow = true;
      group.add(awning);

      // Colorful stacked fruit/fish produce baskets
      const itemCols = idx === 0 ? [0xff922b, 0xff6b6b, 0xffd43b] : [0x51cf66, 0x66d9e8, 0xf783ac];
      itemCols.forEach((ic, k) => {
        const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.16, 8), woodMat);
        basket.position.set(ox + (k - 1) * 0.4, 1.18, 0.05);
        group.add(basket);
        const fruit = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.15, 0),
          new THREE.MeshStandardMaterial({ color: ic, roughness: 0.72 })
        );
        fruit.position.set(ox + (k - 1) * 0.4, 1.32, 0.05);
        group.add(fruit);
      });
    });

    // Center hanging warm lantern
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), lanternMat);
    lantern.position.set(0, 1.88, 0.85);
    group.add(lantern);

    group.add(makeSnowCap(1.35, 0.28, 1.98, ctx));
  } else if (lm.type === 'home_west') {
    // =========================================================================
    // WEST HILLSIDE VILLAGE ("Làng Đồi Tây") — 3 COMPLETELY UNIQUE STORYBOOK HOMES!
    // =========================================================================
    addContactShadow(group, 3.35, ctx.textures.contactShadow);
    addWarmGroundHalo(group, 0, 0.3, 3.2, ctx);

    const terracottaMat = new THREE.MeshStandardMaterial({
      map: ctx.textures.roofTileMap,
      color: 0xd96b43,
      roughness: 0.82,
    });
    const sageRoofMat = new THREE.MeshStandardMaterial({
      map: ctx.textures.roofTileMap,
      color: 0x4b9468,
      roughness: 0.84,
    });
    const copperPatinaMat = new THREE.MeshStandardMaterial({
      color: 0x4ca696,
      roughness: 0.45,
      metalness: 0.35,
    });
    const warmCreamMat = new THREE.MeshStandardMaterial({
      map: ctx.textures.plasterTimberMap,
      color: 0xfff3dc,
      roughness: 0.88,
    });
    const peachPlasterMat = new THREE.MeshStandardMaterial({
      map: ctx.textures.plasterTimberMap,
      color: 0xfce1c6,
      roughness: 0.88,
    });
    const mossRoofMat = new THREE.MeshStandardMaterial({
      map: ctx.textures.grassMap,
      color: 0x5db85c,
      roughness: 0.94,
    });

    // --- HOUSE W1: Earth-Sheltered Living-Roof Hobbit Cottage (Round Stone & Blooming Turf Dome) ---
    {
      const h1 = new THREE.Group();
      h1.position.set(-1.38, 0, 0.55);
      h1.rotation.y = 0.42;

      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.24, 0.32, 16), stoneMat);
      plinth.position.y = 0.16;
      plinth.receiveShadow = true;
      h1.add(plinth);

      const roundWall = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 1.04, 0.92, 16), warmCreamMat);
      roundWall.position.y = 0.72;
      roundWall.castShadow = true;
      roundWall.receiveShadow = true;
      h1.add(roundWall);

      // Thick mossy living-garden dome roof with colorful rooftop wildflowers!
      const eave = new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.08, 6, 18), darkWoodMat);
      eave.rotation.x = Math.PI / 2;
      eave.position.y = 1.16;
      h1.add(eave);

      const livingRoof = new THREE.Mesh(
        new THREE.SphereGeometry(1.14, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
        mossRoofMat
      );
      livingRoof.scale.set(1.04, 0.82, 1.04);
      livingRoof.position.y = 1.1;
      livingRoof.castShadow = true;
      h1.add(livingRoof);

      // Rooftop flower clusters growing right on the grass dome!
      for (let f = 0; f < 6; f++) {
        const fa = (f / 6) * Math.PI * 2;
        const fl = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.11, 0),
          new THREE.MeshStandardMaterial({ color: FLOWER_BLOOM_COLORS[f % FLOWER_BLOOM_COLORS.length], roughness: 0.75 })
        );
        fl.position.set(Math.cos(fa) * 0.65, 1.72 + (f % 2) * 0.08, Math.sin(fa) * 0.65);
        h1.add(fl);
      }

      // Iconic round green hobbit door!
      const hobbitFrame = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.14, 16), darkWoodMat);
      hobbitFrame.rotation.x = Math.PI / 2;
      hobbitFrame.position.set(0, 0.58, 0.98);
      h1.add(hobbitFrame);
      const hobbitDoor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.33, 0.33, 0.16, 16),
        new THREE.MeshStandardMaterial({ color: 0x2e8558, roughness: 0.78 })
      );
      hobbitDoor.rotation.x = Math.PI / 2;
      hobbitDoor.position.set(0, 0.58, 0.99);
      h1.add(hobbitDoor);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), brassMat);
      knob.position.set(0, 0.58, 1.08);
      h1.add(knob);

      // Curved stone steps + warm lantern
      const step = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.54, 0.12, 10), stoneMat);
      step.position.set(0, 0.06, 1.24);
      h1.add(step);

      addShutteredWindow(h1, -0.82, 0.74, 0.54, -0.98, 0.32, 0.32, winMat, woodMat, shutterMat, true, 0);
      addShutteredWindow(h1, 0.82, 0.74, 0.54, 0.98, 0.32, 0.32, winMat, woodMat, shutterMat, true, 2);
      addShutteredWindow(h1, 0, 0.74, -0.99, Math.PI, 0.36, 0.32, winMat, woodMat, shutterMat, true, 4);

      // Whimsical crooked stone chimney
      const chim = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.19, 0.82, 8), stoneMat);
      chim.position.set(0.42, 1.88, -0.25);
      chim.rotation.z = -0.1;
      h1.add(chim);

      const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), lanternMat);
      lantern.position.set(0.45, 0.94, 0.96);
      h1.add(lantern);

      h1.add(makeSnowCap(1.06, 0.3, 1.72, ctx));
      group.add(h1);
    }

    // --- HOUSE W2: Two-Story Alpine A-Frame Chalet with Timber Balcony & Loft Dormer ---
    {
      const h2 = new THREE.Group();
      h2.position.set(1.22, 0, 0.52);
      h2.rotation.y = -0.35;

      // Ground floor stone basement
      const groundFloor = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.96, 1.56), stoneMat);
      groundFloor.position.y = 0.48;
      groundFloor.castShadow = true;
      groundFloor.receiveShadow = true;
      h2.add(groundFloor);

      // Overhanging half-timbered 2nd story
      const secondFloor = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.92, 1.7), peachPlasterMat);
      secondFloor.position.y = 1.42;
      secondFloor.castShadow = true;
      secondFloor.receiveShadow = true;
      h2.add(secondFloor);

      // Timber corner beams & floor belt
      const belt = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.1, 1.78), darkWoodMat);
      belt.position.y = 0.96;
      h2.add(belt);

      // Steeply pitched true Gable Roof (terracotta tiles!)
      const gable = createGableRoofGroup(1.96, 1.74, 1.15, 0.24, terracottaMat, peachPlasterMat, darkWoodMat);
      gable.position.y = 1.88;
      h2.add(gable);

      // Second-floor wooden balcony with posts & flower railing!
      const balFloor = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.1, 0.52), woodMat);
      balFloor.position.set(0, 1.0, 1.08);
      h2.add(balFloor);
      const balRail = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.08, 0.06), darkWoodMat);
      balRail.position.set(0, 1.38, 1.32);
      h2.add(balRail);
      for (const bx of [-0.58, -0.2, 0.2, 0.58]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.42, 0.055), darkWoodMat);
        post.position.set(bx, 1.18, 1.32);
        h2.add(post);
      }
      // Balcony support braces
      for (const bx of [-0.55, 0.55]) {
        const brace = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.98, 6), darkWoodMat);
        brace.position.set(bx, 0.49, 1.25);
        h2.add(brace);
      }

      // Arched timber front door + attic circular gable window + 4-side windows!
      addArchedDoor(h2, 0, 0.4, 0.79, 0, woodMat, darkWoodMat, brassMat);
      addShutteredWindow(h2, 0, 1.44, 0.87, 0, 0.56, 0.42, winMat, woodMat, shutterMat, true, 1);
      addShutteredWindow(h2, 0, 1.44, -0.87, Math.PI, 0.52, 0.4, winMat, woodMat, shutterMat, true, 3);
      addShutteredWindow(h2, -0.98, 1.44, 0, -Math.PI / 2, 0.48, 0.4, winMat, woodMat, shutterMat, true, 2);
      addShutteredWindow(h2, 0.98, 1.44, 0, Math.PI / 2, 0.48, 0.4, winMat, woodMat, shutterMat, true, 4);

      // Cute glowing circular loft window high in the front gable triangle!
      const loftFrame = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.035, 6, 14), darkWoodMat);
      loftFrame.position.set(0, 2.34, 0.89);
      const loftGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.04, 14), winMat);
      loftGlass.rotation.x = Math.PI / 2;
      loftGlass.position.set(0, 2.34, 0.88);
      h2.add(loftFrame, loftGlass);

      // Stacked firewood pile by side wall + tall chimney with smoke anchor
      for (let lg = 0; lg < 3; lg++) {
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.46, 6), darkWoodMat);
        log.rotation.z = Math.PI / 2;
        log.position.set(1.04, 0.1 + lg * 0.11, 0.25 - (lg % 2) * 0.08);
        h2.add(log);
      }

      const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.05, 0.3), stoneMat);
      chimney.position.set(0.55, 2.55, -0.32);
      h2.add(chimney);
      const anchor = new THREE.Object3D();
      anchor.position.set(0.55, 3.12, -0.32);
      h2.add(anchor);
      ctx.chimneyAnchors.push(anchor);

      const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), lanternMat);
      lantern.position.set(0.45, 0.86, 1.26);
      h2.add(lantern);

      h2.add(makeSnowCap(1.18, 0.32, 2.86, ctx));
      group.add(h2);
    }

    // --- HOUSE W3: Solarpunk Sunroom Tower Cottage with Copper Spire & Rooftop Wind-Spinner ---
    {
      const h3 = new THREE.Group();
      h3.position.set(-0.08, 0, -1.32);
      h3.rotation.y = 0.12;

      // Main cozy cottage wing
      const wingBase = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.26, 1.25), stoneMat);
      wingBase.position.set(-0.28, 0.13, 0);
      h3.add(wingBase);

      const wingWall = new THREE.Mesh(new THREE.BoxGeometry(1.54, 1.06, 1.16), plasterMat);
      wingWall.position.set(-0.28, 0.78, 0);
      wingWall.castShadow = true;
      wingWall.receiveShadow = true;
      h3.add(wingWall);

      const wingRoof = createGableRoofGroup(1.58, 1.2, 0.78, 0.2, sageRoofMat, plasterMat, darkWoodMat);
      wingRoof.position.set(-0.28, 1.31, 0);
      h3.add(wingRoof);

      // Attached Octagonal Stone & Glass Sunroom Turret!
      const turretBase = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.74, 1.1, 8), stoneMat);
      turretBase.position.set(0.76, 0.55, 0.15);
      turretBase.castShadow = true;
      h3.add(turretBase);

      const turretGlass = new THREE.Mesh(
        new THREE.CylinderGeometry(0.62, 0.62, 0.82, 8),
        new THREE.MeshStandardMaterial({
          color: 0xa8e6e2,
          emissive: new THREE.Color(0xffc966),
          emissiveIntensity: 0.18,
          roughness: 0.2,
          metalness: 0.25,
        })
      );
      turretGlass.position.set(0.76, 1.5, 0.15);
      h3.add(turretGlass);

      // Curved copper-patina witch-hat spire roof atop turret!
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.84, 1.18, 8), copperPatinaMat);
      spire.position.set(0.76, 2.48, 0.15);
      spire.castShadow = true;
      h3.add(spire);

      // Mini Solarpunk wind-spinner mounted on turret spire (rotates smoothly in breeze!)
      const miniHub = new THREE.Group();
      miniHub.position.set(0.76, 3.12, 0.22);
      const pin = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), brassMat);
      miniHub.add(pin);
      for (let b = 0; b < 4; b++) {
        const arm = new THREE.Group();
        arm.rotation.z = (b * Math.PI) / 2;
        const vane = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.36, 0.02), brassMat);
        vane.position.y = 0.2;
        arm.add(vane);
        miniHub.add(arm);
      }
      h3.add(miniHub);
      ctx.turbineRotors.push(miniHub);

      addArchedDoor(h3, -0.35, 0.5, 0.59, 0, woodMat, darkWoodMat, brassMat);
      addShutteredWindow(h3, -0.35, 0.84, -0.6, Math.PI, 0.44, 0.36, winMat, woodMat, shutterMat, true, 0);
      addShutteredWindow(h3, -1.07, 0.84, 0, -Math.PI / 2, 0.42, 0.36, winMat, woodMat, shutterMat, true, 3);

      const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), lanternMat);
      lantern.position.set(0.06, 0.94, 0.66);
      h3.add(lantern);

      h3.add(makeSnowCap(0.92, 0.28, 2.02, ctx));
      group.add(h3);
    }

    // Shared neighborhood flower garden arbor
    const gardenBush = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.38, 1),
      new THREE.MeshStandardMaterial({ color: 0x4ca859, roughness: 0.92 })
    );
    gardenBush.position.set(0.0, 0.26, 1.55);
    group.add(gardenBush);
  } else if (lm.type === 'home_east') {
    // =========================================================================
    // EAST RIVERSIDE HAMLET ("Xóm Ven Sông Đông") — 3 COMPLETELY UNIQUE ARTISAN HOMES!
    // =========================================================================
    addContactShadow(group, 3.35, ctx.textures.contactShadow);
    addWarmGroundHalo(group, 0, 0.3, 3.2, ctx);

    const crimsonTileMat = new THREE.MeshStandardMaterial({
      map: ctx.textures.roofTileMap,
      color: 0xc95244,
      roughness: 0.8,
    });
    const ochrePlasterMat = new THREE.MeshStandardMaterial({
      map: ctx.textures.plasterTimberMap,
      color: 0xf7dca8,
      roughness: 0.88,
    });
    const mintVillaMat = new THREE.MeshStandardMaterial({
      color: 0xe6f0e4,
      roughness: 0.88,
    });
    const cobaltTileMat = new THREE.MeshStandardMaterial({
      map: ctx.textures.roofTileMap,
      color: 0x3b6e8c,
      roughness: 0.78,
    });
    const honeyTileMat = new THREE.MeshStandardMaterial({
      map: ctx.textures.roofTileMap,
      color: 0xd98f32,
      roughness: 0.8,
    });

    // --- HOUSE E1: Riverside Stilt Teahouse with Swept Double-Tiered Roof & Veranda ---
    {
      const e1 = new THREE.Group();
      e1.position.set(-1.35, 0, 0.45);
      e1.rotation.y = 0.28;

      // Elevated wooden stilt posts + river-view timber deck
      for (const [sx, sz] of [
        [-0.86, -0.76],
        [0.86, -0.76],
        [-0.86, 0.82],
        [0.86, 0.82],
      ]) {
        const stilt = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 0.56, 6), darkWoodMat);
        stilt.position.set(sx, 0.28, sz);
        e1.add(stilt);
      }
      const deck = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.14, 1.92), woodMat);
      deck.position.set(0, 0.56, 0.04);
      deck.castShadow = true;
      deck.receiveShadow = true;
      e1.add(deck);

      // Veranda stair steps
      const steps = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.26, 0.34), woodMat);
      steps.position.set(0, 0.24, 1.08);
      e1.add(steps);

      // Main warm timber-framed teahouse room
      const room = new THREE.Mesh(new THREE.BoxGeometry(1.66, 1.08, 1.32), plainPlasterMat);
      room.position.set(0, 1.16, -0.14);
      room.castShadow = true;
      room.receiveShadow = true;
      e1.add(room);

      // Wide sweeping lower veranda eaves + graceful upper hipped-gable roof!
      const lowerEave = new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.12, 2.05), cobaltTileMat);
      lowerEave.position.set(0, 1.72, 0.02);
      lowerEave.castShadow = true;
      e1.add(lowerEave);

      const upperRoof = createGableRoofGroup(1.88, 1.54, 0.88, 0.24, cobaltTileMat, plainPlasterMat, darkWoodMat);
      upperRoof.position.set(0, 1.76, -0.1);
      e1.add(upperRoof);

      // Front porch columns + cozy tea table on veranda + hanging warm red-gold lanterns!
      for (const px of [-0.94, 0.94]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 1.12, 6), darkWoodMat);
        post.position.set(px, 1.14, 0.88);
        e1.add(post);
        const hangLantern = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), lanternMat);
        hangLantern.position.set(px, 1.52, 0.92);
        e1.add(hangLantern);
      }
      const teaTable = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.2, 10), darkWoodMat);
      teaTable.position.set(0.54, 0.72, 0.68);
      e1.add(teaTable);

      // Warm shoji-style glowing windows on all sides
      addArchedDoor(e1, -0.24, 0.96, 0.53, 0, woodMat, darkWoodMat, brassMat);
      addShutteredWindow(e1, 0.42, 1.16, 0.54, 0, 0.42, 0.48, winMat, woodMat, shutterMat, false, 0);
      addShutteredWindow(e1, 0, 1.16, -0.82, Math.PI, 0.68, 0.46, winMat, woodMat, shutterMat, true, 1);
      addShutteredWindow(e1, -0.85, 1.16, -0.14, -Math.PI / 2, 0.48, 0.44, winMat, woodMat, shutterMat, true, 2);
      addShutteredWindow(e1, 0.85, 1.16, -0.14, Math.PI / 2, 0.48, 0.44, winMat, woodMat, shutterMat, true, 3);

      e1.add(makeSnowCap(1.15, 0.3, 2.52, ctx));
      group.add(e1);
    }

    // --- HOUSE E2: Artisan Bakery Cottage with Striped Awning, Outdoor Brick Oven & Crooked Chimney ---
    {
      const e2 = new THREE.Group();
      e2.position.set(1.25, 0, 0.54);
      e2.rotation.y = -0.34;

      const base = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.28, 1.56), stoneMat);
      base.position.y = 0.14;
      e2.add(base);

      // Main ochre half-timbered bakery body
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.82, 1.24, 1.44), ochrePlasterMat);
      body.position.y = 0.88;
      body.castShadow = true;
      body.receiveShadow = true;
      e2.add(body);

      // Cross-gabled warm crimson tiled roof!
      const mainRoof = createGableRoofGroup(1.88, 1.5, 0.96, 0.22, crimsonTileMat, ochrePlasterMat, darkWoodMat);
      mainRoof.position.y = 1.5;
      e2.add(mainRoof);

      // Striped Bakery Shopfront Awning + Display Counter with Golden Bread Loaves!
      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(1.42, 0.12, 0.68),
        new THREE.MeshStandardMaterial({
          map: ctx.textures.awningStripeMap,
          color: 0xe05d44,
          roughness: 0.8,
        })
      );
      awning.position.set(0, 1.24, 0.94);
      awning.rotation.x = 0.32;
      awning.castShadow = true;
      e2.add(awning);

      const breadShelf = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.46, 0.34), woodMat);
      breadShelf.position.set(-0.36, 0.48, 0.88);
      e2.add(breadShelf);
      const loafMat = new THREE.MeshStandardMaterial({ color: 0xe09b3d, roughness: 0.78 });
      for (let b = 0; b < 3; b++) {
        const loaf = new THREE.Mesh(new THREE.SphereGeometry(0.09, 7, 6), loafMat);
        loaf.scale.set(1.3, 0.72, 0.9);
        loaf.position.set(-0.6 + b * 0.24, 0.76, 0.88);
        e2.add(loaf);
      }

      // Cozy Outdoor Stone Dome Bread Oven on the right side with glowing hearth!
      const ovenBase = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.56, 10), stoneMat);
      ovenBase.position.set(1.16, 0.28, 0.15);
      e2.add(ovenBase);
      const ovenDome = new THREE.Mesh(
        new THREE.SphereGeometry(0.42, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
        new THREE.MeshStandardMaterial({ color: 0xc26546, roughness: 0.88 })
      );
      ovenDome.position.set(1.16, 0.56, 0.15);
      e2.add(ovenDome);
      const hearthGlow = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.22, 0.14),
        new THREE.MeshStandardMaterial({
          color: 0xffa630,
          emissive: new THREE.Color(0xff6b1a),
          emissiveIntensity: 1.4,
        })
      );
      hearthGlow.position.set(1.16, 0.68, 0.52);
      e2.add(hearthGlow);

      // Tall storybook stone bakery chimney + smoke anchor
      const chim = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.25, 0.32), stoneMat);
      chim.position.set(0.65, 2.28, -0.35);
      e2.add(chim);
      const anchor = new THREE.Object3D();
      anchor.position.set(0.65, 2.95, -0.35);
      e2.add(anchor);
      ctx.chimneyAnchors.push(anchor);

      addArchedDoor(e2, 0.42, 0.58, 0.73, 0, woodMat, darkWoodMat, brassMat);
      addShutteredWindow(e2, -0.36, 0.96, 0.74, 0, 0.56, 0.36, winMat, woodMat, shutterMat, false, 0);
      addShutteredWindow(e2, 0, 0.94, -0.74, Math.PI, 0.58, 0.4, winMat, woodMat, shutterMat, true, 1);
      addShutteredWindow(e2, -0.93, 0.94, 0, -Math.PI / 2, 0.48, 0.38, winMat, woodMat, shutterMat, true, 4);

      const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), lanternMat);
      lantern.position.set(0.66, 1.02, 0.85);
      e2.add(lantern);

      e2.add(makeSnowCap(1.12, 0.3, 2.42, ctx));
      group.add(e2);
    }

    // --- HOUSE E3: Terraced Solarpunk Rooftop-Garden Villa with Vine Pergola & Solar Skylights ---
    {
      const e3 = new THREE.Group();
      e3.position.set(-0.04, 0, -1.35);
      e3.rotation.y = 0.08;

      // Ground-floor wide Mediterranean-Solarpunk block
      const lowerBlock = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.05, 1.48), mintVillaMat);
      lowerBlock.position.y = 0.52;
      lowerBlock.castShadow = true;
      lowerBlock.receiveShadow = true;
      e3.add(lowerBlock);

      // Second-level offset studio tower (asymmetrical modern Solarpunk silhouette!)
      const upperStudio = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.88, 1.24), plasterMat);
      upperStudio.position.set(-0.46, 1.48, -0.06);
      upperStudio.castShadow = true;
      upperStudio.receiveShadow = true;
      e3.add(upperStudio);

      // Slanted honey-tile mono-pitch roof with glowing blue solar glass panel!
      const monoRoof = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.14, 1.46), honeyTileMat);
      monoRoof.position.set(-0.46, 1.98, -0.06);
      monoRoof.rotation.z = -0.18;
      monoRoof.castShadow = true;
      e3.add(monoRoof);

      const solarPanel = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.05, 0.82),
        new THREE.MeshStandardMaterial({ color: 0x1d6896, roughness: 0.2, metalness: 0.6 })
      );
      solarPanel.position.set(-0.46, 2.08, -0.06);
      solarPanel.rotation.z = -0.18;
      e3.add(solarPanel);

      // Open Rooftop Garden Terrace on the right half with wooden vine Pergola & blooming trellis!
      const terraceWall = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.24, 1.44), stoneMat);
      terraceWall.position.set(0.56, 1.14, 0);
      e3.add(terraceWall);
      for (const [px, pz] of [
        [0.18, -0.58],
        [0.94, -0.58],
        [0.18, 0.58],
        [0.94, 0.58],
      ]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.84, 6), woodMat);
        p.position.set(px, 1.56, pz);
        e3.add(p);
      }
      // Pergola wooden beams + lush green hanging vine canopy!
      for (let b = -2; b <= 2; b++) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.05, 0.06), woodMat);
        beam.position.set(0.56, 1.98, b * 0.26);
        e3.add(beam);
      }
      const vineCanopy = new THREE.Mesh(
        new THREE.BoxGeometry(0.84, 0.14, 1.16),
        new THREE.MeshStandardMaterial({ color: 0x4ca858, roughness: 0.92 })
      );
      vineCanopy.position.set(0.56, 2.06, 0);
      e3.add(vineCanopy);

      // Potted citrus/flower bush on rooftop terrace
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.22, 8), crimsonTileMat);
      pot.position.set(0.62, 1.32, 0.2);
      const shrub = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.22, 0),
        new THREE.MeshStandardMaterial({ color: 0x52b85c, roughness: 0.9 })
      );
      shrub.position.set(0.62, 1.54, 0.2);
      e3.add(pot, shrub);

      addArchedDoor(e3, 0.42, 0.4, 0.76, 0, woodMat, darkWoodMat, brassMat);
      addShutteredWindow(e3, -0.46, 0.58, 0.76, 0, 0.58, 0.42, winMat, woodMat, shutterMat, true, 2);
      addShutteredWindow(e3, -0.46, 1.5, 0.58, 0, 0.52, 0.36, winMat, woodMat, shutterMat, true, 0);
      addShutteredWindow(e3, 0, 0.62, -0.76, Math.PI, 0.72, 0.42, winMat, woodMat, shutterMat, true, 3);
      addShutteredWindow(e3, -1.07, 0.62, 0, -Math.PI / 2, 0.48, 0.4, winMat, woodMat, shutterMat, true, 4);

      const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 8), lanternMat);
      lantern.position.set(0.82, 0.82, 0.82);
      e3.add(lantern);

      e3.add(makeSnowCap(1.0, 0.25, 2.1, ctx));
      group.add(e3);
    }
  } else if (lm.type === 'school') {
    // =========================================================================
    // FOREST TREEHOUSE ACADEMY ("Trường Học Rừng") — Living Ancient Blossom Tree + Octagonal Timber Pavilion!
    // =========================================================================
    addContactShadow(group, 3.05, ctx.textures.contactShadow);
    addWarmGroundHalo(group, 0, 0.9, 2.8, ctx);

    // Wide circular wooden deck veranda
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.6, 0.34, 8), woodMat);
    deck.position.y = 0.17;
    deck.receiveShadow = true;
    group.add(deck);

    // Octagonal timber-and-plaster forest classroom hall
    const hall = new THREE.Mesh(new THREE.CylinderGeometry(1.72, 1.8, 1.48, 8), plasterMat);
    hall.position.y = 1.06;
    hall.castShadow = true;
    hall.receiveShadow = true;
    group.add(hall);

    // Sweeping two-tier pagoda timber roof
    const lowerRoof = new THREE.Mesh(new THREE.ConeGeometry(2.62, 0.86, 8), roofAccentMat);
    lowerRoof.position.y = 2.12;
    lowerRoof.castShadow = true;
    group.add(lowerRoof);

    // Ancient Living Blossom Tree rising right through the center of the Schoolhouse!
    const treeTrunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.42, 3.3, 8),
      new THREE.MeshStandardMaterial({ color: 0x6b472e, roughness: 0.94 })
    );
    treeTrunk.position.y = 1.95;
    treeTrunk.castShadow = true;
    group.add(treeTrunk);

    const canopyLeafMat = new THREE.MeshStandardMaterial({ color: 0x54b862, roughness: 0.92 });
    const sakuraMat = new THREE.MeshStandardMaterial({ color: 0xffadc6, roughness: 0.84 });
    const puffs: Array<[number, number, number, number, boolean]> = [
      [0, 3.65, 0, 1.15, false],
      [-0.85, 3.35, 0.45, 0.78, true],
      [0.88, 3.4, -0.35, 0.82, false],
      [0.2, 4.18, 0.25, 0.72, true],
      [-0.4, 3.45, -0.75, 0.72, false],
    ];
    for (const [px, py, pz, pr, isPink] of puffs) {
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(pr, 1), isPink ? sakuraMat : canopyLeafMat);
      puff.position.set(px, py, pz);
      puff.castShadow = true;
      group.add(puff);
    }

    // Wrap-around porch pillars + glowing lanterns + charming brass school bell arch!
    const postTops: THREE.Vector3[] = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const px = Math.cos(a) * 2.22;
      const pz = Math.sin(a) * 2.22;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 1.48, 6), darkWoodMat);
      col.position.set(px, 1.06, pz);
      group.add(col);
      if (i % 2 === 0) {
        const l = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), lanternMat);
        l.position.set(px, 1.66, pz);
        group.add(l);
      }
      postTops.push(new THREE.Vector3(px, 1.62, pz));
    }
    addFestiveBunting(group, postTops[0], postTops[1], 0.24, 4);
    addFestiveBunting(group, postTops[1], postTops[2], 0.24, 4);

    // Front brass bell gantry & outdoor wooden reading benches!
    const bellFrame = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.1, 0.1), darkWoodMat);
    bellFrame.position.set(0, 1.72, 2.22);
    const bell = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.26, 8), brassMat);
    bell.position.set(0, 1.54, 2.22);
    group.add(bellFrame, bell);

    // Windows all around octagon
    for (let w = 1; w <= 5; w++) {
      const wa = (w / 6) * Math.PI * 2;
      addShutteredWindow(
        group,
        Math.sin(wa) * 1.76,
        1.14,
        Math.cos(wa) * 1.76,
        wa,
        0.48,
        0.48,
        winMat,
        woodMat,
        shutterMat,
        true,
        w
      );
    }
    addArchedDoor(group, 0, 0.72, 1.74, 0, woodMat, darkWoodMat, brassMat);

    group.add(makeSnowCap(1.85, 0.36, 2.38, ctx));
  } else if (lm.type === 'clinic') {
    // =========================================================================
    // HERBAL APOTHECARY CONSERVATORY ("Trạm Y Tế Thảo Mộc") — Stone Sanctuary + Vaulted Glass Herb Wing!
    // =========================================================================
    addContactShadow(group, 2.9, ctx.textures.contactShadow);
    addWarmGroundHalo(group, 0, 1.25, 2.55, ctx);

    const whiteStoneMat = new THREE.MeshStandardMaterial({
      map: ctx.textures.stoneMap,
      color: 0xf4f7f5,
      roughness: 0.86,
    });
    const tealRoofMat = new THREE.MeshStandardMaterial({
      map: ctx.textures.roofTileMap,
      color: 0x2c9487,
      roughness: 0.76,
    });
    const sanctuaryGlassMat = new THREE.MeshStandardMaterial({
      color: 0xd8faf4,
      roughness: 0.16,
      metalness: 0.2,
      transparent: true,
      opacity: ctx.isSoftwareGl ? 0.36 : 0.44,
      depthWrite: false,
    });

    // Stepped clean stone terrace
    const base = new THREE.Mesh(new THREE.BoxGeometry(3.65, 0.32, 2.5), whiteStoneMat);
    base.position.y = 0.16;
    base.receiveShadow = true;
    group.add(base);

    // Left main white-stone Apothecary Hall with steep Gable Roof
    const hall = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.54, 1.88), whiteStoneMat);
    hall.position.set(-0.58, 1.08, 0);
    hall.castShadow = true;
    hall.receiveShadow = true;
    group.add(hall);

    const clinicRoof = createGableRoofGroup(2.12, 1.94, 1.08, 0.24, tealRoofMat, whiteStoneMat, darkWoodMat);
    clinicRoof.position.set(-0.58, 1.84, 0);
    group.add(clinicRoof);

    // Right attached Vaulted Glass Medicinal Herb Conservatory Wing!
    const herbBase = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.56, 1.56), stoneMat);
    herbBase.position.set(1.06, 0.58, 0);
    group.add(herbBase);

    const herbArch = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.68, 1.52, 14, 1, false, 0, Math.PI),
      sanctuaryGlassMat
    );
    herbArch.rotation.z = Math.PI / 2;
    herbArch.rotation.y = Math.PI / 2;
    herbArch.position.set(1.06, 0.88, 0);
    herbArch.renderOrder = 3;
    group.add(herbArch);

    // Glowing medicinal lavender & mint herbs visible inside conservatory!
    const herbCols = [0x4cc99b, 0xa882f0, 0x7ae582];
    for (let h = 0; h < 3; h++) {
      const plant = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.26, 0),
        new THREE.MeshStandardMaterial({ color: herbCols[h], roughness: 0.85 })
      );
      plant.position.set(1.06, 1.04, -0.45 + h * 0.45);
      group.add(plant);
    }

    // Glowing Emerald-Teal Healing Cross Emblem mounted cleanly in the front gable!
    const crossMat = new THREE.MeshStandardMaterial({
      color: 0x3ef0d8,
      emissive: new THREE.Color(0x1fbfa8),
      emissiveIntensity: 0.85,
      roughness: 0.25,
    });
    ctx.lanternMaterials.push(crossMat);
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.54, 0.1), crossMat);
    crossV.position.set(-0.58, 2.34, 1.02);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.16, 0.1), crossMat);
    crossH.position.set(-0.58, 2.34, 1.02);
    group.add(crossV, crossH);

    // Covered arched healing porch + windows on all sides
    addArchedDoor(group, -0.58, 0.66, 0.96, 0, woodMat, darkWoodMat, brassMat);
    addShutteredWindow(group, -0.58, 1.24, -0.96, Math.PI, 0.66, 0.48, winMat, woodMat, tealRoofMat, true, 0);
    addShutteredWindow(group, -1.62, 1.18, 0, -Math.PI / 2, 0.58, 0.48, winMat, woodMat, tealRoofMat, true, 2);

    const porchLantern = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), lanternMat);
    porchLantern.position.set(-0.58, 1.66, 1.12);
    group.add(porchLantern);

    group.add(makeSnowCap(1.55, 0.34, 2.75, ctx));
  } else {
    // =========================================================================
    // CIVIC CLOCKTOWER & MEDIATION GUILDHALL ("Nhà Hòa Giải & Trật Tự")
    // Stone-Arched Civic Hall + Tall Solarpunk Beacon Clocktower + Golden Scales!
    // =========================================================================
    addContactShadow(group, 2.95, ctx.textures.contactShadow);
    addWarmGroundHalo(group, 0, 1.35, 2.65, ctx);

    const slateBlueRoof = new THREE.MeshStandardMaterial({
      map: ctx.textures.roofTileMap,
      color: 0x3f5e8c,
      roughness: 0.78,
    });

    // Grand stone foundation plinth
    const base = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.38, 2.48), stoneMat);
    base.position.y = 0.19;
    base.receiveShadow = true;
    group.add(base);

    // Main Civic Guildhall Wing (left/center)
    const hall = new THREE.Mesh(new THREE.BoxGeometry(2.25, 1.48, 1.88), plasterMat);
    hall.position.set(-0.46, 1.1, 0);
    hall.castShadow = true;
    hall.receiveShadow = true;
    group.add(hall);

    const hallRoof = createGableRoofGroup(2.3, 1.94, 0.95, 0.24, slateBlueRoof, plasterMat, darkWoodMat);
    hallRoof.position.set(-0.46, 1.84, 0);
    group.add(hallRoof);

    // Tall Iconic Stone & Timber Civic Clock/Watchtower (right corner!)
    const towerLower = new THREE.Mesh(new THREE.BoxGeometry(1.12, 2.15, 1.16), stoneMat);
    towerLower.position.set(1.06, 1.42, -0.18);
    towerLower.castShadow = true;
    towerLower.receiveShadow = true;
    group.add(towerLower);

    const towerBelfry = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.96, 1.06), warmPlasterWithTrim(ctx));
    towerBelfry.position.set(1.06, 2.92, -0.18);
    towerBelfry.castShadow = true;
    group.add(towerBelfry);

    // Glowing Golden Civic Clock Face on tower front & back!
    const clockFaceMat = new THREE.MeshStandardMaterial({
      color: 0xfff8de,
      emissive: new THREE.Color(0xffd275),
      emissiveIntensity: 0.55,
      roughness: 0.3,
    });
    ctx.lanternMaterials.push(clockFaceMat);
    for (const zSign of [1, -1]) {
      const clockRim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.045, 6, 16), brassMat);
      clockRim.position.set(1.06, 2.94, -0.18 + zSign * 0.55);
      const clockDial = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 16), clockFaceMat);
      clockDial.rotation.x = Math.PI / 2;
      clockDial.position.set(1.06, 2.94, -0.18 + zSign * 0.54);
      const handH = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.19, 0.03), darkWoodMat);
      handH.position.set(1.06, 3.01, -0.18 + zSign * 0.57);
      const handM = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.035, 0.03), darkWoodMat);
      handM.position.set(1.13, 2.94, -0.18 + zSign * 0.57);
      group.add(clockRim, clockDial, handH, handM);
    }

    // Tall Spire Cap + Golden Scales of Justice & Harmony!
    const towerRoof = new THREE.Mesh(new THREE.ConeGeometry(0.86, 1.12, 4), slateBlueRoof);
    towerRoof.position.set(1.06, 3.94, -0.18);
    towerRoof.rotation.y = Math.PI / 4;
    towerRoof.castShadow = true;
    group.add(towerRoof);

    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, 0.45, 8), brassMat);
    spire.position.set(1.06, 4.62, -0.18);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.05), brassMat);
    beam.position.set(1.06, 4.78, -0.18);
    const panL = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.09, 8), brassMat);
    panL.position.set(0.78, 4.62, -0.18);
    panL.rotation.x = Math.PI;
    const panR = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.09, 8), brassMat);
    panR.position.set(1.34, 4.62, -0.18);
    panR.rotation.x = Math.PI;
    group.add(spire, beam, panL, panR);

    // Front Porch + Arched Door + 4-sided Shuttered Windows + Civic Law Notice Board!
    addArchedDoor(group, -0.46, 0.72, 0.96, 0, woodMat, darkWoodMat, brassMat);
    addShutteredWindow(group, -0.46, 1.24, -0.96, Math.PI, 0.64, 0.48, winMat, woodMat, slateBlueRoof, true, 1);
    addShutteredWindow(group, -1.6, 1.2, 0, -Math.PI / 2, 0.56, 0.46, winMat, woodMat, slateBlueRoof, true, 3);
    addShutteredWindow(group, -1.08, 1.2, 0.96, 0, 0.4, 0.46, winMat, woodMat, slateBlueRoof, true, 0);

    // Wooden Civic Law Notice Board outside entrance
    const boardPostL = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.95, 5), darkWoodMat);
    boardPostL.position.set(0.86, 0.65, 0.92);
    const boardPostR = boardPostL.clone();
    boardPostR.position.x = 1.46;
    const boardFace = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.48, 0.06),
      new THREE.MeshStandardMaterial({ color: 0xf6ead0, roughness: 0.9 })
    );
    boardFace.position.set(1.16, 0.92, 0.92);
    group.add(boardPostL, boardPostR, boardFace);

    const porchLantern = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), lanternMat);
    porchLantern.position.set(-0.46, 1.62, 1.15);
    group.add(porchLantern);

    group.add(makeSnowCap(1.45, 0.34, 2.7, ctx));
  }

  return group;
}

function warmPlasterWithTrim(ctx: ArchitecturalBuildContext): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    map: ctx.textures.plasterTimberMap,
    color: 0xfff4de,
    roughness: 0.88,
  });
}

export interface CitizenAnimState {
  yaw: number;
  yawInit: boolean;
  stridePhase: number;
  walkWeight: number;
  glanceYaw: number;
  glancePitch: number;
  glanceTimer: number;
  crouchWeight: number;
  talkWeight: number;
  singWeight: number;
  workWeight: number;
  sleepWeight: number;
  codeWeight: number;
  phoneWeight: number;
  craftWeight: number;
  artWeight: number;
  fishWeight: number;
  gardenWeight: number;
  eatWeight: number;
  angryWeight: number;
  squash: number;
  squashVel: number;
  turnBank: number;
  idleActKind: number;
  idleActTimer: number;
  fxCooldown: number;
  lastStepSign: number;
}

export interface CitizenRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  pelvisGroup: THREE.Group;
  upperBodyGroup: THREE.Group;
  torsoMesh: THREE.Mesh;
  headGroup: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  scarf: THREE.Mesh;
  umbrella: THREE.Group;
  childCap: THREE.Group;
  youthScarf: THREE.Group;
  adultTrim: THREE.Group;
  elderGlasses: THREE.Group;
  elderCane: THREE.Group;
  laptopProp: THREE.Group;
  phoneProp: THREE.Group;
  craftToolProp: THREE.Group;
  artBrushProp: THREE.Group;
  artPaletteProp: THREE.Group;
  fishingRodProp: THREE.Group;
  fishingSceneProp: THREE.Group;
  fishingBobber: THREE.Group;
  fishingRipple: THREE.Mesh;
  fishingFish: THREE.Group;
  wateringCanProp: THREE.Group;
  guitarProp: THREE.Group;
  foodBowlProp: THREE.Group;
  spoonProp: THREE.Group;
  lanternProp: THREE.Group;
  sleepBedProp: THREE.Group;
  sleepBlanket: THREE.Mesh;
  workDeskProp: THREE.Group;
  workbenchProp: THREE.Group;
  gardenPlotProp: THREE.Group;
  easelProp: THREE.Group;
  workTableProp: THREE.Group;
  shadow: THREE.Mesh;
  selectionRing: THREE.Mesh;
  ballotMarker: THREE.Mesh;
  officialBadge: THREE.Mesh;
  emotionEffectGroup: THREE.Group;
  emotionSprite: THREE.Sprite;
  emotionHalo: THREE.Mesh;
  emotionSparks: THREE.Mesh[];
  activeOverheadEmotion: 'none' | 'angry' | 'envious' | 'greedy';
  hitProxy: THREE.Mesh;
  outfitMat: THREE.MeshStandardMaterial;
  hairMat: THREE.MeshStandardMaterial;
  baseHairHex: number;
  lastHairGrayFactor: number;
  currentScale: number;
  isElderHair: boolean;
  anim: CitizenAnimState;
}

// Warm varied storybook hair palette (no harsh uniform black helmets!)
const HAIR_PALETTE = [
  0x4b2e1e, // Warm chestnut
  0x2c221e, // Soft espresso
  0x7c4526, // Cozy auburn
  0x5e3c29, // Cocoa brown
  0x9a6534, // Honey brown
  0x353b48, // Midnight slate
];

// Shared citizen geometries & static materials to minimize GPU buffers and draw-state switches
const SHARED_CITIZEN_GEO = {
  shadow: new THREE.PlaneGeometry(1.0, 1.0),
  ring: new THREE.RingGeometry(0.46, 0.64, 24),
  thigh: new THREE.CylinderGeometry(0.076, 0.068, 0.22, 8),
  calf: new THREE.CylinderGeometry(0.066, 0.058, 0.21, 8),
  shoe: new THREE.SphereGeometry(0.082, 8, 6),
  torso: new THREE.CylinderGeometry(0.19, 0.265, 0.54, 12),
  belt: new THREE.TorusGeometry(0.225, 0.036, 6, 12),
  backpack: new THREE.BoxGeometry(0.26, 0.3, 0.14),
  upperArm: new THREE.CylinderGeometry(0.06, 0.054, 0.21, 8),
  forearm: new THREE.CylinderGeometry(0.052, 0.046, 0.2, 8),
  hand: new THREE.SphereGeometry(0.054, 6, 6),
  scarf: new THREE.TorusGeometry(0.185, 0.058, 6, 12),
  head: new THREE.SphereGeometry(0.24, 24, 18),
  ear: new THREE.SphereGeometry(0.044, 10, 8),
  hairCap: new THREE.SphereGeometry(0.252, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
  hairBack: new THREE.SphereGeometry(0.248, 16, 12, 0, Math.PI * 2, Math.PI * 0.28, Math.PI * 0.44),
  hairBangCenter: new THREE.SphereGeometry(0.095, 10, 8),
  hairSideLock: new THREE.CapsuleGeometry(0.048, 0.14, 4, 8),
  hairBun: new THREE.SphereGeometry(0.11, 12, 10),
  hatBrim: new THREE.CylinderGeometry(0.36, 0.38, 0.045, 16),
  hatCrown: new THREE.CylinderGeometry(0.21, 0.24, 0.16, 14),
  hatBand: new THREE.CylinderGeometry(0.246, 0.246, 0.05, 14),
  umbrellaHandle: new THREE.CylinderGeometry(0.02, 0.02, 0.68, 5),
  umbrellaCanopy: new THREE.ConeGeometry(0.55, 0.24, 10),
  ballot: new THREE.OctahedronGeometry(0.115, 0),
  officialCrown: new THREE.TorusGeometry(0.16, 0.032, 6, 14),
  hitProxy: new THREE.CylinderGeometry(0.58, 0.58, 1.95, 6),
  // Age-group 3D visual props
  childCapDome: new THREE.SphereGeometry(0.245, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
  childCapVisor: new THREE.CylinderGeometry(0.23, 0.24, 0.028, 14, 1, false, -Math.PI * 0.35, Math.PI * 0.7),
  youthBandanaRing: new THREE.TorusGeometry(0.185, 0.036, 8, 16),
  youthBandanaKnot: new THREE.ConeGeometry(0.068, 0.13, 6),
  adultSash: new THREE.BoxGeometry(0.065, 0.44, 0.36),
  adultBuckle: new THREE.BoxGeometry(0.08, 0.06, 0.04),
  glassesRim: new THREE.TorusGeometry(0.048, 0.009, 6, 16),
  glassesBridge: new THREE.CylinderGeometry(0.007, 0.007, 0.042, 6),
  caneShaft: new THREE.CylinderGeometry(0.017, 0.014, 0.76, 8),
  caneCrook: new THREE.TorusGeometry(0.048, 0.016, 6, 12, Math.PI),
  caneTip: new THREE.CylinderGeometry(0.016, 0.015, 0.055, 8),
  // Modern & Craft 3D activity props (Laptop, Smartphone, Hammer/Wrench, Artist Brush & Palette)
  laptopBase: new THREE.BoxGeometry(0.29, 0.018, 0.21),
  laptopKeyboard: new THREE.BoxGeometry(0.24, 0.008, 0.14),
  laptopLid: new THREE.BoxGeometry(0.29, 0.19, 0.014),
  laptopScreen: new THREE.PlaneGeometry(0.25, 0.155),
  phoneBody: new THREE.BoxGeometry(0.064, 0.125, 0.014),
  phoneScreen: new THREE.PlaneGeometry(0.054, 0.105),
  toolHandle: new THREE.CylinderGeometry(0.015, 0.018, 0.26, 7),
  toolHead: new THREE.BoxGeometry(0.11, 0.048, 0.045),
  toolCollar: new THREE.CylinderGeometry(0.022, 0.022, 0.03, 7),
  brushStick: new THREE.CylinderGeometry(0.008, 0.01, 0.22, 6),
  brushTip: new THREE.ConeGeometry(0.014, 0.042, 6),
  paletteBoard: new THREE.CylinderGeometry(0.11, 0.11, 0.014, 12),
  paletteDab: new THREE.SphereGeometry(0.018, 6, 6),
  // Floating overhead emotion aura halo & accent sparks
  emotionHalo: new THREE.RingGeometry(0.19, 0.235, 18),
  emotionSpark: new THREE.OctahedronGeometry(0.036, 0),
  // Living miniature activity props (Fishing rod/bobber/fish, Watering can, Acoustic Guitar, Food bowl/spoon, Glowing Lantern)
  fishRodShaft: new THREE.CylinderGeometry(0.007, 0.015, 0.92, 6),
  fishRodReel: new THREE.CylinderGeometry(0.028, 0.028, 0.024, 8),
  fishLine: new THREE.CylinderGeometry(0.003, 0.003, 0.62, 4),
  fishBobberTop: new THREE.SphereGeometry(0.038, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55),
  fishBobberBot: new THREE.SphereGeometry(0.036, 8, 6, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55),
  fishRipple: new THREE.RingGeometry(0.12, 0.22, 18),
  fishBody: new THREE.SphereGeometry(0.068, 8, 6),
  fishTail: new THREE.ConeGeometry(0.048, 0.09, 4),
  canBody: new THREE.CylinderGeometry(0.075, 0.088, 0.145, 10),
  canSpout: new THREE.CylinderGeometry(0.014, 0.022, 0.15, 6),
  canRose: new THREE.CylinderGeometry(0.032, 0.018, 0.024, 8),
  canHandle: new THREE.TorusGeometry(0.056, 0.012, 6, 12, Math.PI * 1.2),
  guitarBodyLow: new THREE.CylinderGeometry(0.115, 0.115, 0.056, 12),
  guitarBodyHigh: new THREE.CylinderGeometry(0.085, 0.085, 0.054, 12),
  guitarHole: new THREE.CylinderGeometry(0.036, 0.036, 0.06, 10),
  guitarNeck: new THREE.BoxGeometry(0.038, 0.27, 0.022),
  bowlOuter: new THREE.SphereGeometry(0.082, 10, 8, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52),
  bowlFill: new THREE.CircleGeometry(0.074, 10),
  spoonStem: new THREE.CylinderGeometry(0.006, 0.007, 0.16, 5),
  lanternCap: new THREE.ConeGeometry(0.072, 0.045, 8),
  lanternCore: new THREE.CylinderGeometry(0.052, 0.052, 0.11, 8),
  lanternBase: new THREE.CylinderGeometry(0.058, 0.062, 0.02, 8),
  // Grounded miniature furniture & workstations (Bed, Study Desk & Stool, Workbench, Garden Plot, Artist Easel, Work Table)
  bedFrame: new THREE.BoxGeometry(0.76, 0.14, 1.48),
  bedHeadboard: new THREE.BoxGeometry(0.8, 0.44, 0.08),
  bedFootboard: new THREE.BoxGeometry(0.78, 0.24, 0.07),
  bedMattress: new THREE.BoxGeometry(0.68, 0.14, 1.36),
  bedPillow: new THREE.BoxGeometry(0.5, 0.12, 0.28),
  bedBlanket: new THREE.BoxGeometry(0.72, 0.16, 0.88),
  stoolTop: new THREE.CylinderGeometry(0.18, 0.18, 0.05, 10),
  stoolLeg: new THREE.CylinderGeometry(0.022, 0.024, 0.26, 6),
  deskTop: new THREE.BoxGeometry(0.72, 0.055, 0.42),
  deskLeg: new THREE.BoxGeometry(0.05, 0.5, 0.05),
  benchTop: new THREE.BoxGeometry(0.78, 0.075, 0.42),
  benchTimber: new THREE.BoxGeometry(0.56, 0.08, 0.12),
  gardenFrame: new THREE.BoxGeometry(0.84, 0.18, 0.56),
  gardenSoil: new THREE.BoxGeometry(0.76, 0.14, 0.48),
  gardenSprout: new THREE.DodecahedronGeometry(0.085, 0),
  easelLeg: new THREE.BoxGeometry(0.035, 1.05, 0.035),
  easelCanvas: new THREE.BoxGeometry(0.52, 0.44, 0.035),
  crateBasket: new THREE.BoxGeometry(0.24, 0.16, 0.2),
  ledgerBook: new THREE.BoxGeometry(0.22, 0.03, 0.16),
};

const SHARED_CITIZEN_MAT = {
  pants: new THREE.MeshStandardMaterial({ color: 0x3b4d5e, roughness: 0.88 }),
  shoe: new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.85 }),
  belt: new THREE.MeshStandardMaterial({ color: 0x7c5032, roughness: 0.82 }),
  backpack: new THREE.MeshStandardMaterial({ color: 0xb67b43, roughness: 0.86 }),
  hand: new THREE.MeshStandardMaterial({ color: 0xf9d5b2, roughness: 0.68 }),
  ear: new THREE.MeshStandardMaterial({ color: 0xf7cfa8, roughness: 0.7 }),
  scarf: new THREE.MeshStandardMaterial({ color: 0xe6554d, roughness: 0.86 }),
  strawHat: new THREE.MeshStandardMaterial({ color: 0xf0cf7b, roughness: 0.88 }),
  hatBand: new THREE.MeshStandardMaterial({ color: 0x3b8a6b, roughness: 0.78 }),
  childCap: new THREE.MeshStandardMaterial({ color: 0xf2a93b, roughness: 0.78, metalness: 0.02 }),
  childCapVisor: new THREE.MeshStandardMaterial({ color: 0x2e8b57, roughness: 0.82, metalness: 0.02 }),
  youthBandana: new THREE.MeshStandardMaterial({ color: 0x2f9c95, roughness: 0.74, metalness: 0.04 }),
  adultLeather: new THREE.MeshStandardMaterial({ color: 0x6b4528, roughness: 0.76, metalness: 0.06 }),
  brassMetal: new THREE.MeshStandardMaterial({ color: 0xd9b15f, roughness: 0.24, metalness: 0.78 }),
  caneWood: new THREE.MeshStandardMaterial({ color: 0x6e472b, roughness: 0.82, metalness: 0.04 }),
  laptopChassis: new THREE.MeshStandardMaterial({ color: 0xd2dce2, roughness: 0.28, metalness: 0.72 }),
  laptopKeyMat: new THREE.MeshStandardMaterial({ color: 0x222c34, roughness: 0.72, metalness: 0.15 }),
  laptopScreenGlow: new THREE.MeshStandardMaterial({
    color: 0x163844,
    emissive: new THREE.Color(0x38d9a9),
    emissiveIntensity: 0.85,
    roughness: 0.18,
    metalness: 0.12,
  }),
  phoneChassis: new THREE.MeshStandardMaterial({ color: 0x1e2932, roughness: 0.26, metalness: 0.68 }),
  phoneScreenGlow: new THREE.MeshStandardMaterial({
    color: 0xd8f3ff,
    emissive: new THREE.Color(0x66c2ff),
    emissiveIntensity: 0.82,
    roughness: 0.16,
  }),
  steelMetal: new THREE.MeshStandardMaterial({ color: 0x9aa6b2, roughness: 0.3, metalness: 0.82 }),
  paintRed: new THREE.MeshStandardMaterial({ color: 0xe65a62, roughness: 0.55 }),
  paintGold: new THREE.MeshStandardMaterial({ color: 0xf5c044, roughness: 0.55 }),
  paintTeal: new THREE.MeshStandardMaterial({ color: 0x2f9e84, roughness: 0.55 }),
  umbrellaHandle: new THREE.MeshStandardMaterial({ color: 0x6e4f34, roughness: 0.82 }),
  umbrellaCanopy: new THREE.MeshStandardMaterial({ color: 0x2f9e66, roughness: 0.68 }),
  ballot: new THREE.MeshStandardMaterial({
    color: 0xffe074,
    emissive: new THREE.Color(0xf5a623),
    emissiveIntensity: 0.75,
    roughness: 0.22,
  }),
  officialGold: new THREE.MeshStandardMaterial({
    color: 0xffd75e,
    emissive: new THREE.Color(0xd4961a),
    emissiveIntensity: 0.45,
    roughness: 0.25,
    metalness: 0.72,
  }),
  selectionRing: new THREE.MeshBasicMaterial({
    color: 0xffd24c,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.96,
  }),
  emotionHaloAngry: new THREE.MeshBasicMaterial({
    color: 0xff4d42,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  }),
  emotionHaloEnvious: new THREE.MeshBasicMaterial({
    color: 0x4ade80,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
  }),
  emotionHaloGreedy: new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.74,
    depthWrite: false,
  }),
  emotionSparkAngry: new THREE.MeshBasicMaterial({ color: 0xff6b3d }),
  emotionSparkEnvious: new THREE.MeshBasicMaterial({ color: 0x86efac }),
  emotionSparkGreedy: new THREE.MeshBasicMaterial({ color: 0xfde047 }),
  bambooRod: new THREE.MeshStandardMaterial({ color: 0xc99c52, roughness: 0.72 }),
  fishLineMat: new THREE.MeshBasicMaterial({ color: 0xe6f6ff, transparent: true, opacity: 0.8 }),
  bobberRed: new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 }),
  bobberWhite: new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 }),
  fishSilver: new THREE.MeshStandardMaterial({ color: 0x7dd3fc, metalness: 0.65, roughness: 0.22 }),
  waterRippleMat: new THREE.MeshBasicMaterial({
    color: 0xbae6fd,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  }),
  copperCan: new THREE.MeshStandardMaterial({ color: 0x2f9e7e, metalness: 0.35, roughness: 0.42 }),
  guitarWood: new THREE.MeshStandardMaterial({ color: 0xc67c3b, roughness: 0.56 }),
  guitarDark: new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.8 }),
  ceramicBowl: new THREE.MeshStandardMaterial({ color: 0xf4ece1, roughness: 0.38 }),
  soupGold: new THREE.MeshStandardMaterial({ color: 0xf2a738, roughness: 0.32 }),
  lanternGlow: new THREE.MeshStandardMaterial({
    color: 0xfff0b3,
    emissive: new THREE.Color(0xffaa2b),
    emissiveIntensity: 1.55,
    roughness: 0.3,
  }),
  bedWood: new THREE.MeshStandardMaterial({ color: 0x8b5a34, roughness: 0.82 }),
  bedMattress: new THREE.MeshStandardMaterial({ color: 0xf7f3ea, roughness: 0.9 }),
  bedBlanket: new THREE.MeshStandardMaterial({ color: 0x4b8e78, roughness: 0.88 }),
  gardenSoilMat: new THREE.MeshStandardMaterial({ color: 0x4f3825, roughness: 0.96 }),
  gardenLeafMat: new THREE.MeshStandardMaterial({ color: 0x49a853, roughness: 0.82 }),
  canvasMat: new THREE.MeshStandardMaterial({ color: 0xfaf6ec, roughness: 0.84 }),
  timberPlankMat: new THREE.MeshStandardMaterial({ color: 0xc9965c, roughness: 0.82 }),
  hitProxy: new THREE.MeshBasicMaterial({ visible: false }),
};

type OverheadEmotionKind = 'angry' | 'envious' | 'greedy';

let cachedOverheadSpriteMats: Record<OverheadEmotionKind, THREE.SpriteMaterial> | null = null;

function createEmotionIconCanvasTexture(kind: OverheadEmotionKind): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, size, size);
  const cx = size / 2;
  const cy = size / 2;

  // Soft outer glow halo
  const glow = ctx.createRadialGradient(cx, cy, 24, cx, cy, 60);
  if (kind === 'angry') {
    glow.addColorStop(0, 'rgba(239, 68, 68, 0.62)');
    glow.addColorStop(1, 'rgba(239, 68, 68, 0)');
  } else if (kind === 'envious') {
    glow.addColorStop(0, 'rgba(34, 197, 94, 0.56)');
    glow.addColorStop(1, 'rgba(34, 197, 94, 0)');
  } else {
    glow.addColorStop(0, 'rgba(245, 158, 11, 0.6)');
    glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
  }
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, 60, 0, Math.PI * 2);
  ctx.fill();

  // Crisp medallion backing
  const bg = ctx.createRadialGradient(cx - 10, cy - 12, 8, cx, cy, 44);
  if (kind === 'angry') {
    bg.addColorStop(0, '#ef4444');
    bg.addColorStop(1, '#991b1b');
  } else if (kind === 'envious') {
    bg.addColorStop(0, '#16a34a');
    bg.addColorStop(1, '#064e3b');
  } else {
    bg.addColorStop(0, '#f59e0b');
    bg.addColorStop(1, '#92400e');
  }
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(cx, cy, 42, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineWidth = 4.5;
  ctx.strokeStyle =
    kind === 'angry' ? '#fee2e2' : kind === 'envious' ? '#bbf7d0' : '#fef08a';
  ctx.stroke();

  ctx.save();
  ctx.translate(cx, cy);
  if (kind === 'angry') {
    // Expressive iconic anger cross-vein + furrowed brow lightning
    ctx.strokeStyle = '#fff7ed';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let q = 0; q < 4; q++) {
      ctx.save();
      ctx.rotate((q * Math.PI) / 2 + Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(8, -22);
      ctx.quadraticCurveTo(6, -6, 22, -8);
      ctx.stroke();
      ctx.restore();
    }
    // Fiery inner core dot
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'envious') {
    // Sharp squinting jealous eye emblem
    ctx.fillStyle = '#ecfdf5';
    ctx.beginPath();
    ctx.moveTo(-27, 2);
    ctx.quadraticCurveTo(0, -21, 27, 2);
    ctx.quadraticCurveTo(0, 21, -27, 2);
    ctx.closePath();
    ctx.fill();

    // Vivid emerald iris + narrow pupil
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(4, 1, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#052e16';
    ctx.beginPath();
    ctx.ellipse(5, 1, 4.2, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Specular glint
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(1, -3, 2.8, 0, Math.PI * 2);
    ctx.fill();
    // Slanted suspicious brow line
    ctx.strokeStyle = '#fef9c3';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-24, -14);
    ctx.lineTo(24, -7);
    ctx.stroke();
  } else {
    // Gleaming golden Đồng Nắng coin emblem with $ / solar rays
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(0, 0, 25, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#b45309';
    ctx.stroke();

    ctx.fillStyle = '#78350f';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('$', 0, 2);

    // Subtle 4-point coin sparkle at top-right
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(20, -28);
    ctx.lineTo(22.5, -21.5);
    ctx.lineTo(29, -19);
    ctx.lineTo(22.5, -16.5);
    ctx.lineTo(20, -10);
    ctx.lineTo(17.5, -16.5);
    ctx.lineTo(11, -19);
    ctx.lineTo(17.5, -21.5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function getSharedOverheadEmotionMaterials(): {
  sprite: Record<OverheadEmotionKind, THREE.SpriteMaterial>;
  halo: Record<OverheadEmotionKind, THREE.MeshBasicMaterial>;
  spark: Record<OverheadEmotionKind, THREE.MeshBasicMaterial>;
} {
  if (!cachedOverheadSpriteMats) {
    const makeMat = (kind: OverheadEmotionKind) => {
      const tex = createEmotionIconCanvasTexture(kind);
      return new THREE.SpriteMaterial({
        map: tex || undefined,
        color: tex ? 0xffffff : kind === 'angry' ? 0xef4444 : kind === 'envious' ? 0x22c55e : 0xf59e0b,
        transparent: true,
        depthWrite: false,
        fog: false,
      });
    };
    cachedOverheadSpriteMats = {
      angry: makeMat('angry'),
      envious: makeMat('envious'),
      greedy: makeMat('greedy'),
    };
  }
  return {
    sprite: cachedOverheadSpriteMats,
    halo: {
      angry: SHARED_CITIZEN_MAT.emotionHaloAngry,
      envious: SHARED_CITIZEN_MAT.emotionHaloEnvious,
      greedy: SHARED_CITIZEN_MAT.emotionHaloGreedy,
    },
    spark: {
      angry: SHARED_CITIZEN_MAT.emotionSparkAngry,
      envious: SHARED_CITIZEN_MAT.emotionSparkEnvious,
      greedy: SHARED_CITIZEN_MAT.emotionSparkGreedy,
    },
  };
}

export function buildCitizenRig(
  citizenId: number,
  outfitHex: string,
  isElder: boolean,
  shadowMat: THREE.MeshBasicMaterial,
  faceMat: THREE.MeshStandardMaterial
): CitizenRig {
  const root = new THREE.Group();

  // Soft grounded shadow disc
  const shadow = new THREE.Mesh(SHARED_CITIZEN_GEO.shadow, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.028;
  root.add(shadow);

  // Selection ring
  const selectionRing = new THREE.Mesh(
    SHARED_CITIZEN_GEO.ring,
    SHARED_CITIZEN_MAT.selectionRing
  );
  selectionRing.rotation.x = -Math.PI / 2;
  selectionRing.position.y = 0.055;
  selectionRing.visible = false;
  root.add(selectionRing);

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Brighten outfit slightly so colors look cheerful & storybook-vibrant
  const vibrantOutfit = new THREE.Color(outfitHex).lerp(new THREE.Color(0xffffff), 0.1);
  const outfitMat = new THREE.MeshStandardMaterial({
    color: vibrantOutfit,
    roughness: 0.82,
    metalness: 0.02,
  });

  const baseHairHex = HAIR_PALETTE[citizenId % HAIR_PALETTE.length];
  const hairMat = new THREE.MeshStandardMaterial({
    color: isElder ? 0xe8edf2 : baseHairHex,
    roughness: 0.88,
  });

  // Articulated Pelvis Root (y = 0.43) for natural weight shift, stride bounce & crouching
  const pelvisGroup = new THREE.Group();
  pelvisGroup.position.y = 0.43;
  bodyGroup.add(pelvisGroup);

  // Articulated Hip -> Thigh -> Knee -> Calf -> Boot (true human joint pivots!)
  const makeLeg = (xSign: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(xSign * 0.11, 0, 0);
    const thigh = new THREE.Mesh(SHARED_CITIZEN_GEO.thigh, SHARED_CITIZEN_MAT.pants);
    thigh.position.y = -0.105;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.21;
    const calf = new THREE.Mesh(SHARED_CITIZEN_GEO.calf, SHARED_CITIZEN_MAT.pants);
    calf.position.y = -0.095;
    knee.add(calf);

    const shoe = new THREE.Mesh(SHARED_CITIZEN_GEO.shoe, SHARED_CITIZEN_MAT.shoe);
    shoe.position.set(0, -0.19, 0.032);
    shoe.scale.set(0.95, 0.72, 1.22);
    knee.add(shoe);

    hip.add(knee);
    pelvisGroup.add(hip);
    return { hip, knee };
  };
  const { hip: leftHip, knee: leftKnee } = makeLeg(-1);
  const { hip: rightHip, knee: rightKnee } = makeLeg(1);

  // Articulated Spine / Upper Body Group (pivots at waist for breathing, lean, torso twist & emotion posture!)
  const upperBodyGroup = new THREE.Group();
  upperBodyGroup.position.y = 0.02;
  pelvisGroup.add(upperBodyGroup);

  const torsoMesh = new THREE.Mesh(SHARED_CITIZEN_GEO.torso, outfitMat);
  torsoMesh.position.y = 0.24;
  torsoMesh.castShadow = true;
  upperBodyGroup.add(torsoMesh);

  const belt = new THREE.Mesh(SHARED_CITIZEN_GEO.belt, SHARED_CITIZEN_MAT.belt);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.12;
  upperBodyGroup.add(belt);

  // Cozy little satchel/backpack on back so citizens look charming from behind too!
  if (citizenId % 2 === 0) {
    const pack = new THREE.Mesh(SHARED_CITIZEN_GEO.backpack, SHARED_CITIZEN_MAT.backpack);
    pack.position.set(0, 0.26, -0.22);
    upperBodyGroup.add(pack);
  }

  // Articulated Shoulder -> Upper Arm -> Elbow -> Forearm -> Hand (expressive human gestures!)
  const makeArm = (xSign: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(xSign * 0.245, 0.45, 0);
    const upperArm = new THREE.Mesh(SHARED_CITIZEN_GEO.upperArm, outfitMat);
    upperArm.position.y = -0.095;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.y = -0.195;
    const forearm = new THREE.Mesh(SHARED_CITIZEN_GEO.forearm, outfitMat);
    forearm.position.y = -0.09;
    elbow.add(forearm);

    const hand = new THREE.Mesh(SHARED_CITIZEN_GEO.hand, SHARED_CITIZEN_MAT.hand);
    hand.position.set(0, -0.195, 0.01);
    elbow.add(hand);

    shoulder.add(elbow);
    upperBodyGroup.add(shoulder);
    return { shoulder, elbow };
  };
  const { shoulder: leftShoulder, elbow: leftElbow } = makeArm(-1);
  const { shoulder: rightShoulder, elbow: rightElbow } = makeArm(1);

  // Winter scarf
  const scarf = new THREE.Mesh(SHARED_CITIZEN_GEO.scarf, SHARED_CITIZEN_MAT.scarf);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 0.52;
  scarf.visible = false;
  upperBodyGroup.add(scarf);

  // Expressive Head Group: neck pivot atop spine + crisp high-res painterly face + cute ears + stylish hair/bangs
  const headGroup = new THREE.Group();
  headGroup.position.y = 0.74;
  upperBodyGroup.add(headGroup);

  const head = new THREE.Mesh(SHARED_CITIZEN_GEO.head, faceMat);
  // Align u=0.5 of SphereGeometry directly to +Z (forward walking direction)
  head.rotation.y = -Math.PI / 2;
  head.scale.set(0.96, 1.03, 0.98);
  head.castShadow = true;
  headGroup.add(head);

  // Delicate sculpted ears on left & right sides
  const earL = new THREE.Mesh(SHARED_CITIZEN_GEO.ear, SHARED_CITIZEN_MAT.ear);
  earL.position.set(-0.228, -0.015, 0.0);
  earL.scale.set(0.55, 0.95, 0.75);
  const earR = earL.clone();
  earR.position.x = 0.228;
  headGroup.add(earL, earR);

  // Smooth full hair crown + back volume
  const hair = new THREE.Mesh(SHARED_CITIZEN_GEO.hairCap, hairMat);
  hair.position.set(0, 0.025, -0.018);
  hair.rotation.x = 0.16;
  headGroup.add(hair);

  const hairBack = new THREE.Mesh(SHARED_CITIZEN_GEO.hairBack, hairMat);
  hairBack.position.set(0, -0.01, -0.04);
  headGroup.add(hairBack);

  // Soft forehead bangs framing the upper brow cleanly without ever blocking the eyes!
  const bangL = new THREE.Mesh(SHARED_CITIZEN_GEO.hairBangCenter, hairMat);
  bangL.scale.set(1.25, 0.62, 0.72);
  bangL.position.set(-0.085, 0.162, 0.155);
  bangL.rotation.set(0.18, -0.22, 0.24);
  const bangR = new THREE.Mesh(SHARED_CITIZEN_GEO.hairBangCenter, hairMat);
  bangR.scale.set(1.18, 0.58, 0.7);
  bangR.position.set(0.095, 0.165, 0.15);
  bangR.rotation.set(0.16, 0.24, -0.26);
  headGroup.add(bangL, bangR);

  // Varied graceful hairstyles & Solarpunk straw hat by citizenId
  const styleVariant = citizenId % 5;
  if (styleVariant === 0) {
    // Cozy Solarpunk straw sun-hat + soft side-swept bangs
    const brim = new THREE.Mesh(SHARED_CITIZEN_GEO.hatBrim, SHARED_CITIZEN_MAT.strawHat);
    brim.position.set(0, 0.185, -0.01);
    brim.rotation.x = -0.06;
    const crown = new THREE.Mesh(SHARED_CITIZEN_GEO.hatCrown, SHARED_CITIZEN_MAT.strawHat);
    crown.position.set(0, 0.26, -0.01);
    const band = new THREE.Mesh(SHARED_CITIZEN_GEO.hatBand, SHARED_CITIZEN_MAT.hatBand);
    band.position.set(0, 0.21, -0.01);
    headGroup.add(brim, crown, band);
  } else if (styleVariant === 1) {
    // Elegant high bun + delicate cheek-framing side locks
    const bun = new THREE.Mesh(SHARED_CITIZEN_GEO.hairBun, hairMat);
    bun.position.set(0, 0.255, -0.085);
    const lockL = new THREE.Mesh(SHARED_CITIZEN_GEO.hairSideLock, hairMat);
    lockL.position.set(-0.205, 0.01, 0.065);
    lockL.rotation.z = 0.12;
    const lockR = lockL.clone();
    lockR.position.x = 0.205;
    lockR.rotation.z = -0.12;
    headGroup.add(bun, lockL, lockR);
  } else if (styleVariant === 2) {
    // Charming twin puffs / side buns + sweet framing locks
    const puffL = new THREE.Mesh(SHARED_CITIZEN_GEO.hairBun, hairMat);
    puffL.scale.setScalar(0.84);
    puffL.position.set(-0.21, 0.135, -0.075);
    const puffR = puffL.clone();
    puffR.position.x = 0.21;
    const lockL = new THREE.Mesh(SHARED_CITIZEN_GEO.hairSideLock, hairMat);
    lockL.scale.set(0.85, 0.8, 0.85);
    lockL.position.set(-0.2, 0.02, 0.07);
    const lockR = lockL.clone();
    lockR.position.x = 0.2;
    headGroup.add(puffL, puffR, lockL, lockR);
  } else if (styleVariant === 3) {
    // Soft shoulder-framing bob cut
    const bobL = new THREE.Mesh(SHARED_CITIZEN_GEO.hairSideLock, hairMat);
    bobL.scale.set(1.25, 1.15, 1.2);
    bobL.position.set(-0.205, -0.025, 0.01);
    bobL.rotation.z = 0.08;
    const bobR = bobL.clone();
    bobR.position.x = 0.205;
    bobR.rotation.z = -0.08;
    const centerForehead = new THREE.Mesh(SHARED_CITIZEN_GEO.hairBangCenter, hairMat);
    centerForehead.scale.set(1.05, 0.55, 0.65);
    centerForehead.position.set(0.0, 0.172, 0.168);
    headGroup.add(bobL, bobR, centerForehead);
  } else {
    // Handsome layered swept-side hair with soft crown volume
    const crest = new THREE.Mesh(SHARED_CITIZEN_GEO.hairBangCenter, hairMat);
    crest.scale.set(1.45, 0.78, 1.15);
    crest.position.set(-0.04, 0.215, 0.06);
    crest.rotation.z = 0.18;
    headGroup.add(crest);
  }

  // Subtle golden civic laurel halo for elected village officials
  const officialBadge = new THREE.Mesh(
    SHARED_CITIZEN_GEO.officialCrown,
    SHARED_CITIZEN_MAT.officialGold
  );
  officialBadge.rotation.x = Math.PI / 2;
  officialBadge.position.set(0, 0.32, 0);
  officialBadge.visible = false;
  headGroup.add(officialBadge);

  // --- Age-Group 3D Appearance Props (dynamically toggled as citizens genuinely grow older!) ---
  // 1. Childhood playful sun cap (Trẻ em, age 4–14)
  const childCap = new THREE.Group();
  const capDome = new THREE.Mesh(SHARED_CITIZEN_GEO.childCapDome, SHARED_CITIZEN_MAT.childCap);
  capDome.position.set(0, 0.085, 0.0);
  const capVisor = new THREE.Mesh(SHARED_CITIZEN_GEO.childCapVisor, SHARED_CITIZEN_MAT.childCapVisor);
  capVisor.position.set(0, 0.12, 0.08);
  capVisor.rotation.x = 0.14;
  childCap.add(capDome, capVisor);
  childCap.visible = false;
  headGroup.add(childCap);

  // 2. Youth explorer neckerchief (Thanh niên, age 15–25)
  const youthScarf = new THREE.Group();
  const yRing = new THREE.Mesh(SHARED_CITIZEN_GEO.youthBandanaRing, SHARED_CITIZEN_MAT.youthBandana);
  yRing.rotation.x = Math.PI / 2;
  yRing.position.set(0, 0.51, 0);
  const yKnot = new THREE.Mesh(SHARED_CITIZEN_GEO.youthBandanaKnot, SHARED_CITIZEN_MAT.youthBandana);
  yKnot.position.set(0, 0.43, 0.19);
  yKnot.rotation.x = Math.PI * 0.9;
  youthScarf.add(yRing, yKnot);
  youthScarf.visible = false;
  upperBodyGroup.add(youthScarf);

  // 3. Mature Adult craft shoulder-sash & brass belt buckle (Trưởng thành, age 26–59)
  const adultTrim = new THREE.Group();
  const sash = new THREE.Mesh(SHARED_CITIZEN_GEO.adultSash, SHARED_CITIZEN_MAT.adultLeather);
  sash.position.set(0.01, 0.28, 0.0);
  sash.rotation.z = 0.52;
  const buckle = new THREE.Mesh(SHARED_CITIZEN_GEO.adultBuckle, SHARED_CITIZEN_MAT.brassMetal);
  buckle.position.set(0, 0.12, 0.205);
  adultTrim.add(sash, buckle);
  adultTrim.visible = false;
  upperBodyGroup.add(adultTrim);

  // 4. Elder round brass reading spectacles (Cao tuổi, age 60+)
  const elderGlasses = new THREE.Group();
  const lensL = new THREE.Mesh(SHARED_CITIZEN_GEO.glassesRim, SHARED_CITIZEN_MAT.brassMetal);
  lensL.position.set(-0.072, 0.022, 0.215);
  const lensR = new THREE.Mesh(SHARED_CITIZEN_GEO.glassesRim, SHARED_CITIZEN_MAT.brassMetal);
  lensR.position.set(0.072, 0.022, 0.215);
  const bridge = new THREE.Mesh(SHARED_CITIZEN_GEO.glassesBridge, SHARED_CITIZEN_MAT.brassMetal);
  bridge.rotation.z = Math.PI / 2;
  bridge.position.set(0, 0.026, 0.218);
  elderGlasses.add(lensL, lensR, bridge);
  elderGlasses.visible = isElder;
  headGroup.add(elderGlasses);

  // 5. Elder carved wooden walking cane with brass ferrule (Cao tuổi, mounted in right hand)
  const elderCane = new THREE.Group();
  elderCane.position.set(0.02, -0.2, 0.06);
  const shaft = new THREE.Mesh(SHARED_CITIZEN_GEO.caneShaft, SHARED_CITIZEN_MAT.caneWood);
  shaft.position.set(0, -0.35, 0.02);
  const crook = new THREE.Mesh(SHARED_CITIZEN_GEO.caneCrook, SHARED_CITIZEN_MAT.caneWood);
  crook.position.set(0, 0.03, -0.025);
  crook.rotation.y = Math.PI / 2;
  const tip = new THREE.Mesh(SHARED_CITIZEN_GEO.caneTip, SHARED_CITIZEN_MAT.brassMetal);
  tip.position.set(0, -0.73, 0.02);
  elderCane.add(shaft, crook, tip);
  elderCane.visible = isElder;
  rightElbow.add(elderCane);

  // --- Modern & Craft Activity 3D Props (Laptop, Smartphone, Crafting Hammer, Artist Brush & Palette) ---
  // 1. Solarpunk Eco-Laptop held in front of torso when writing code / using computer
  const laptopProp = new THREE.Group();
  laptopProp.position.set(0, 0.25, 0.34);
  const lpBase = new THREE.Mesh(SHARED_CITIZEN_GEO.laptopBase, SHARED_CITIZEN_MAT.laptopChassis);
  const lpKeys = new THREE.Mesh(SHARED_CITIZEN_GEO.laptopKeyboard, SHARED_CITIZEN_MAT.laptopKeyMat);
  lpKeys.position.set(0, 0.012, 0.01);
  const lpLidPivot = new THREE.Group();
  lpLidPivot.position.set(0, 0.008, 0.1);
  lpLidPivot.rotation.x = 0.26; // Open toward citizen's eyes
  const lpLid = new THREE.Mesh(SHARED_CITIZEN_GEO.laptopLid, SHARED_CITIZEN_MAT.laptopChassis);
  lpLid.position.set(0, 0.095, 0);
  const lpScreen = new THREE.Mesh(SHARED_CITIZEN_GEO.laptopScreen, SHARED_CITIZEN_MAT.laptopScreenGlow);
  lpScreen.position.set(0, 0.095, -0.009);
  lpScreen.rotation.y = Math.PI;
  lpLidPivot.add(lpLid, lpScreen);
  laptopProp.add(lpBase, lpKeys, lpLidPivot);
  laptopProp.visible = false;
  upperBodyGroup.add(laptopProp);

  // 2. Handheld Smartphone in right hand (glowing OLED screen facing user!)
  const phoneProp = new THREE.Group();
  phoneProp.position.set(-0.02, -0.22, 0.05);
  phoneProp.rotation.set(-0.35, -0.18, 0.08);
  const phBody = new THREE.Mesh(SHARED_CITIZEN_GEO.phoneBody, SHARED_CITIZEN_MAT.phoneChassis);
  const phScreen = new THREE.Mesh(SHARED_CITIZEN_GEO.phoneScreen, SHARED_CITIZEN_MAT.phoneScreenGlow);
  phScreen.position.set(0, 0, -0.008);
  phScreen.rotation.y = Math.PI;
  phoneProp.add(phBody, phScreen);
  phoneProp.visible = false;
  rightElbow.add(phoneProp);

  // 3. Forged Crafting Hammer / Wrench in right hand
  const craftToolProp = new THREE.Group();
  craftToolProp.position.set(0, -0.2, 0.05);
  craftToolProp.rotation.x = Math.PI * 0.48;
  const tHandle = new THREE.Mesh(SHARED_CITIZEN_GEO.toolHandle, SHARED_CITIZEN_MAT.caneWood);
  tHandle.position.y = 0.11;
  const tCollar = new THREE.Mesh(SHARED_CITIZEN_GEO.toolCollar, SHARED_CITIZEN_MAT.brassMetal);
  tCollar.position.y = 0.22;
  const tHead = new THREE.Mesh(SHARED_CITIZEN_GEO.toolHead, SHARED_CITIZEN_MAT.steelMetal);
  tHead.position.y = 0.245;
  craftToolProp.add(tHandle, tCollar, tHead);
  craftToolProp.visible = false;
  rightElbow.add(craftToolProp);

  // 4. Artist Paintbrush (right hand) & Wooden Paint Palette (left hand)
  const artBrushProp = new THREE.Group();
  artBrushProp.position.set(0, -0.2, 0.05);
  artBrushProp.rotation.x = Math.PI * 0.45;
  const bStick = new THREE.Mesh(SHARED_CITIZEN_GEO.brushStick, SHARED_CITIZEN_MAT.caneWood);
  bStick.position.y = 0.09;
  const bTip = new THREE.Mesh(SHARED_CITIZEN_GEO.brushTip, SHARED_CITIZEN_MAT.paintTeal);
  bTip.position.y = 0.21;
  artBrushProp.add(bStick, bTip);
  artBrushProp.visible = false;
  rightElbow.add(artBrushProp);

  const artPaletteProp = new THREE.Group();
  artPaletteProp.position.set(0.02, -0.21, 0.06);
  artPaletteProp.rotation.x = 0.25;
  const pBoard = new THREE.Mesh(SHARED_CITIZEN_GEO.paletteBoard, SHARED_CITIZEN_MAT.strawHat);
  const dab1 = new THREE.Mesh(SHARED_CITIZEN_GEO.paletteDab, SHARED_CITIZEN_MAT.paintRed);
  dab1.position.set(-0.045, 0.012, 0.035);
  const dab2 = new THREE.Mesh(SHARED_CITIZEN_GEO.paletteDab, SHARED_CITIZEN_MAT.paintGold);
  dab2.position.set(0.01, 0.012, 0.055);
  const dab3 = new THREE.Mesh(SHARED_CITIZEN_GEO.paletteDab, SHARED_CITIZEN_MAT.paintTeal);
  dab3.position.set(0.055, 0.012, 0.01);
  artPaletteProp.add(pBoard, dab1, dab2, dab3);
  artPaletteProp.visible = false;
  leftElbow.add(artPaletteProp);

  // 5. Living Miniature Fishing Prop: Bamboo Rod + Reel + Line (right hand) + Ripple, Bobber & Leaping Silver Fish (front!)
  const fishingRodProp = new THREE.Group();
  fishingRodProp.position.set(0.01, -0.2, 0.05);
  fishingRodProp.rotation.x = Math.PI * 0.36;
  const fShaft = new THREE.Mesh(SHARED_CITIZEN_GEO.fishRodShaft, SHARED_CITIZEN_MAT.bambooRod);
  fShaft.position.y = 0.44;
  const fReel = new THREE.Mesh(SHARED_CITIZEN_GEO.fishRodReel, SHARED_CITIZEN_MAT.brassMetal);
  fReel.position.set(0.02, 0.14, 0.02);
  fReel.rotation.z = Math.PI / 2;
  const fLine = new THREE.Mesh(SHARED_CITIZEN_GEO.fishLine, SHARED_CITIZEN_MAT.fishLineMat);
  fLine.position.set(0, 0.82, 0.22);
  fLine.rotation.x = -Math.PI * 0.32;
  fishingRodProp.add(fShaft, fReel, fLine);
  fishingRodProp.visible = false;
  rightElbow.add(fishingRodProp);

  const fishingSceneProp = new THREE.Group();
  fishingSceneProp.position.set(0, 0.04, 1.05);
  const fishingRipple = new THREE.Mesh(SHARED_CITIZEN_GEO.fishRipple, SHARED_CITIZEN_MAT.waterRippleMat);
  fishingRipple.rotation.x = -Math.PI / 2;
  fishingSceneProp.add(fishingRipple);

  const fishingBobber = new THREE.Group();
  const bTop = new THREE.Mesh(SHARED_CITIZEN_GEO.fishBobberTop, SHARED_CITIZEN_MAT.bobberRed);
  const bBot = new THREE.Mesh(SHARED_CITIZEN_GEO.fishBobberBot, SHARED_CITIZEN_MAT.bobberWhite);
  fishingBobber.add(bTop, bBot);
  fishingBobber.position.y = 0.03;
  fishingSceneProp.add(fishingBobber);

  const fishingFish = new THREE.Group();
  const fBody = new THREE.Mesh(SHARED_CITIZEN_GEO.fishBody, SHARED_CITIZEN_MAT.fishSilver);
  fBody.scale.set(0.55, 0.72, 1.55);
  const fTail = new THREE.Mesh(SHARED_CITIZEN_GEO.fishTail, SHARED_CITIZEN_MAT.fishSilver);
  fTail.position.set(0, 0, -0.11);
  fTail.rotation.x = Math.PI / 2;
  fishingFish.add(fBody, fTail);
  fishingFish.visible = false;
  fishingSceneProp.add(fishingFish);
  fishingSceneProp.visible = false;
  bodyGroup.add(fishingSceneProp);

  // 6. Copper/Solarpunk Watering Can (right hand — tilts forward to pour sparkling droplets!)
  const wateringCanProp = new THREE.Group();
  wateringCanProp.position.set(0.02, -0.22, 0.07);
  const wcBody = new THREE.Mesh(SHARED_CITIZEN_GEO.canBody, SHARED_CITIZEN_MAT.copperCan);
  const wcSpout = new THREE.Mesh(SHARED_CITIZEN_GEO.canSpout, SHARED_CITIZEN_MAT.copperCan);
  wcSpout.position.set(0, 0.01, 0.11);
  wcSpout.rotation.x = Math.PI * 0.36;
  const wcRose = new THREE.Mesh(SHARED_CITIZEN_GEO.canRose, SHARED_CITIZEN_MAT.brassMetal);
  wcRose.position.set(0, 0.045, 0.185);
  wcRose.rotation.x = Math.PI * 0.36;
  const wcHandle = new THREE.Mesh(SHARED_CITIZEN_GEO.canHandle, SHARED_CITIZEN_MAT.brassMetal);
  wcHandle.position.set(0, 0.05, -0.05);
  wcHandle.rotation.y = Math.PI / 2;
  wateringCanProp.add(wcBody, wcSpout, wcRose, wcHandle);
  wateringCanProp.visible = false;
  rightElbow.add(wateringCanProp);

  // 7. Cozy Acoustic Wooden Guitar / Lute (mounted across chest during music, singing & festivals!)
  const guitarProp = new THREE.Group();
  guitarProp.position.set(0.04, 0.24, 0.27);
  guitarProp.rotation.set(0.08, 0.06, -0.52);
  const gLow = new THREE.Mesh(SHARED_CITIZEN_GEO.guitarBodyLow, SHARED_CITIZEN_MAT.guitarWood);
  gLow.rotation.x = Math.PI / 2;
  gLow.position.set(0, -0.04, 0);
  const gHigh = new THREE.Mesh(SHARED_CITIZEN_GEO.guitarBodyHigh, SHARED_CITIZEN_MAT.guitarWood);
  gHigh.rotation.x = Math.PI / 2;
  gHigh.position.set(0, 0.08, 0);
  const gHole = new THREE.Mesh(SHARED_CITIZEN_GEO.guitarHole, SHARED_CITIZEN_MAT.guitarDark);
  gHole.rotation.x = Math.PI / 2;
  gHole.position.set(0, 0.02, 0.004);
  const gNeck = new THREE.Mesh(SHARED_CITIZEN_GEO.guitarNeck, SHARED_CITIZEN_MAT.guitarDark);
  gNeck.position.set(0, 0.26, 0.004);
  guitarProp.add(gLow, gHigh, gHole, gNeck);
  guitarProp.visible = false;
  upperBodyGroup.add(guitarProp);

  // 8. Warm Steaming Ceramic Food/Tea Bowl (left hand) & Wooden Spoon (right hand)
  const foodBowlProp = new THREE.Group();
  foodBowlProp.position.set(0.02, -0.2, 0.07);
  const fbOuter = new THREE.Mesh(SHARED_CITIZEN_GEO.bowlOuter, SHARED_CITIZEN_MAT.ceramicBowl);
  fbOuter.position.y = 0.04;
  const fbFill = new THREE.Mesh(SHARED_CITIZEN_GEO.bowlFill, SHARED_CITIZEN_MAT.soupGold);
  fbFill.rotation.x = -Math.PI / 2;
  fbFill.position.y = 0.036;
  foodBowlProp.add(fbOuter, fbFill);
  foodBowlProp.visible = false;
  leftElbow.add(foodBowlProp);

  const spoonProp = new THREE.Group();
  spoonProp.position.set(-0.01, -0.2, 0.05);
  spoonProp.rotation.x = Math.PI * 0.42;
  const spStem = new THREE.Mesh(SHARED_CITIZEN_GEO.spoonStem, SHARED_CITIZEN_MAT.caneWood);
  spStem.position.y = 0.08;
  spoonProp.add(spStem);
  spoonProp.visible = false;
  rightElbow.add(spoonProp);

  // 9. Warm Glowing Handheld Storybook Bamboo Lantern (left hand at dusk/night/fog/snow!)
  const lanternProp = new THREE.Group();
  lanternProp.position.set(0, -0.26, 0.06);
  const lCap = new THREE.Mesh(SHARED_CITIZEN_GEO.lanternCap, SHARED_CITIZEN_MAT.brassMetal);
  lCap.position.y = 0.06;
  const lCore = new THREE.Mesh(SHARED_CITIZEN_GEO.lanternCore, SHARED_CITIZEN_MAT.lanternGlow);
  const lBase = new THREE.Mesh(SHARED_CITIZEN_GEO.lanternBase, SHARED_CITIZEN_MAT.caneWood);
  lBase.position.y = -0.06;
  lanternProp.add(lCap, lCore, lBase);
  lanternProp.visible = false;
  leftElbow.add(lanternProp);

  // --- Grounded Miniature Furniture & Workstations (Zero Floating Tools / Zero Standing Sleep!) ---
  // A. Cozy Wooden Bed with Mattress, Pillow & Warm Quilted Blanket (for REAL horizontal sleeping!)
  const sleepBedProp = new THREE.Group();
  const bedFrame = new THREE.Mesh(SHARED_CITIZEN_GEO.bedFrame, SHARED_CITIZEN_MAT.bedWood);
  bedFrame.position.set(0, 0.14, -0.05);
  const bedHead = new THREE.Mesh(SHARED_CITIZEN_GEO.bedHeadboard, SHARED_CITIZEN_MAT.bedWood);
  bedHead.position.set(0, 0.32, -0.78);
  const bedFoot = new THREE.Mesh(SHARED_CITIZEN_GEO.bedFootboard, SHARED_CITIZEN_MAT.bedWood);
  bedFoot.position.set(0, 0.22, 0.68);
  const bedMat = new THREE.Mesh(SHARED_CITIZEN_GEO.bedMattress, SHARED_CITIZEN_MAT.bedMattress);
  bedMat.position.set(0, 0.24, -0.05);
  const bedPil = new THREE.Mesh(SHARED_CITIZEN_GEO.bedPillow, SHARED_CITIZEN_MAT.bedMattress);
  bedPil.position.set(0, 0.34, -0.54);
  const sleepBlanket = new THREE.Mesh(SHARED_CITIZEN_GEO.bedBlanket, SHARED_CITIZEN_MAT.bedBlanket);
  sleepBlanket.position.set(0, 0.41, 0.14);
  sleepBedProp.add(bedFrame, bedHead, bedFoot, bedMat, bedPil, sleepBlanket);
  sleepBedProp.visible = false;
  bodyGroup.add(sleepBedProp);

  // B. Grounded Study/Coding Desk + Wooden Stool + Laptop sitting solidly on top!
  const workDeskProp = new THREE.Group();
  const stoolSeat = new THREE.Mesh(SHARED_CITIZEN_GEO.stoolTop, SHARED_CITIZEN_MAT.bedWood);
  stoolSeat.position.set(0, 0.27, -0.02);
  workDeskProp.add(stoolSeat);
  for (const [lx, lz] of [[-0.1, -0.1], [0.1, -0.1], [-0.1, 0.08], [0.1, 0.08]]) {
    const sl = new THREE.Mesh(SHARED_CITIZEN_GEO.stoolLeg, SHARED_CITIZEN_MAT.caneWood);
    sl.position.set(lx, 0.13, lz);
    workDeskProp.add(sl);
  }
  const dTop = new THREE.Mesh(SHARED_CITIZEN_GEO.deskTop, SHARED_CITIZEN_MAT.bedWood);
  dTop.position.set(0, 0.52, 0.44);
  workDeskProp.add(dTop);
  for (const [lx, lz] of [[-0.31, 0.28], [0.31, 0.28], [-0.31, 0.6], [0.31, 0.6]]) {
    const dl = new THREE.Mesh(SHARED_CITIZEN_GEO.deskLeg, SHARED_CITIZEN_MAT.caneWood);
    dl.position.set(lx, 0.25, lz);
    workDeskProp.add(dl);
  }
  const deskLpBase = new THREE.Mesh(SHARED_CITIZEN_GEO.laptopBase, SHARED_CITIZEN_MAT.laptopChassis);
  deskLpBase.position.set(0, 0.56, 0.41);
  const deskLpKeys = new THREE.Mesh(SHARED_CITIZEN_GEO.laptopKeyboard, SHARED_CITIZEN_MAT.laptopKeyMat);
  deskLpKeys.position.set(0, 0.572, 0.41);
  const deskLpLid = new THREE.Mesh(SHARED_CITIZEN_GEO.laptopLid, SHARED_CITIZEN_MAT.laptopChassis);
  deskLpLid.position.set(0, 0.655, 0.52);
  deskLpLid.rotation.x = 0.24;
  const deskLpScreen = new THREE.Mesh(SHARED_CITIZEN_GEO.laptopScreen, SHARED_CITIZEN_MAT.laptopScreenGlow);
  deskLpScreen.position.set(0, 0.655, 0.508);
  deskLpScreen.rotation.y = Math.PI;
  deskLpScreen.rotation.x = -0.24;
  workDeskProp.add(deskLpBase, deskLpKeys, deskLpLid, deskLpScreen);
  workDeskProp.visible = false;
  bodyGroup.add(workDeskProp);

  // C. Grounded Carpentry Workbench with Timber Beam directly in front of craftsman
  const workbenchProp = new THREE.Group();
  const wbTop = new THREE.Mesh(SHARED_CITIZEN_GEO.benchTop, SHARED_CITIZEN_MAT.bedWood);
  wbTop.position.set(0, 0.54, 0.52);
  workbenchProp.add(wbTop);
  for (const [lx, lz] of [[-0.34, 0.36], [0.34, 0.36], [-0.34, 0.68], [0.34, 0.68]]) {
    const wl = new THREE.Mesh(SHARED_CITIZEN_GEO.deskLeg, SHARED_CITIZEN_MAT.caneWood);
    wl.position.set(lx, 0.26, lz);
    workbenchProp.add(wl);
  }
  const wbTimber = new THREE.Mesh(SHARED_CITIZEN_GEO.benchTimber, SHARED_CITIZEN_MAT.timberPlankMat);
  wbTimber.position.set(0, 0.62, 0.5);
  workbenchProp.add(wbTimber);
  workbenchProp.visible = false;
  bodyGroup.add(workbenchProp);

  // D. Grounded Raised Garden Planter Bed with Lush Sprouts directly in front of gardener
  const gardenPlotProp = new THREE.Group();
  const gpBox = new THREE.Mesh(SHARED_CITIZEN_GEO.gardenFrame, SHARED_CITIZEN_MAT.bedWood);
  gpBox.position.set(0, 0.09, 0.68);
  const gpSoil = new THREE.Mesh(SHARED_CITIZEN_GEO.gardenSoil, SHARED_CITIZEN_MAT.gardenSoilMat);
  gpSoil.position.set(0, 0.13, 0.68);
  gardenPlotProp.add(gpBox, gpSoil);
  for (const [sx, sz] of [[-0.22, 0.58], [0, 0.62], [0.22, 0.58], [-0.14, 0.78], [0.16, 0.76]]) {
    const sprout = new THREE.Mesh(SHARED_CITIZEN_GEO.gardenSprout, SHARED_CITIZEN_MAT.gardenLeafMat);
    sprout.position.set(sx, 0.24, sz);
    gardenPlotProp.add(sprout);
  }
  gardenPlotProp.visible = false;
  bodyGroup.add(gardenPlotProp);

  // E. Grounded Wooden Artist Easel + Canvas directly in front of painter
  const easelProp = new THREE.Group();
  const eLegL = new THREE.Mesh(SHARED_CITIZEN_GEO.easelLeg, SHARED_CITIZEN_MAT.caneWood);
  eLegL.position.set(-0.2, 0.5, 0.64);
  eLegL.rotation.z = -0.14;
  const eLegR = new THREE.Mesh(SHARED_CITIZEN_GEO.easelLeg, SHARED_CITIZEN_MAT.caneWood);
  eLegR.position.set(0.2, 0.5, 0.64);
  eLegR.rotation.z = 0.14;
  const eLegBack = new THREE.Mesh(SHARED_CITIZEN_GEO.easelLeg, SHARED_CITIZEN_MAT.caneWood);
  eLegBack.position.set(0, 0.48, 0.84);
  eLegBack.rotation.x = 0.34;
  const eCanvas = new THREE.Mesh(SHARED_CITIZEN_GEO.easelCanvas, SHARED_CITIZEN_MAT.canvasMat);
  eCanvas.position.set(0, 0.78, 0.62);
  eCanvas.rotation.x = -0.16;
  const eSky = new THREE.Mesh(SHARED_CITIZEN_GEO.paletteDab, SHARED_CITIZEN_MAT.paintTeal);
  eSky.scale.set(5.5, 3.0, 0.5);
  eSky.position.set(0, 0.84, 0.595);
  const eSun = new THREE.Mesh(SHARED_CITIZEN_GEO.paletteDab, SHARED_CITIZEN_MAT.paintGold);
  eSun.scale.set(2.2, 2.2, 0.5);
  eSun.position.set(0.11, 0.86, 0.592);
  easelProp.add(eLegL, eLegR, eLegBack, eCanvas, eSky, eSun);
  easelProp.visible = false;
  bodyGroup.add(easelProp);

  // F. Grounded Wooden Market / Clinic / Civic Work Table with Basket & Open Ledger
  const workTableProp = new THREE.Group();
  const wtTop = new THREE.Mesh(SHARED_CITIZEN_GEO.deskTop, SHARED_CITIZEN_MAT.bedWood);
  wtTop.position.set(0, 0.54, 0.52);
  workTableProp.add(wtTop);
  for (const [lx, lz] of [[-0.31, 0.36], [0.31, 0.36], [-0.31, 0.68], [0.31, 0.68]]) {
    const wl = new THREE.Mesh(SHARED_CITIZEN_GEO.deskLeg, SHARED_CITIZEN_MAT.caneWood);
    wl.position.set(lx, 0.26, lz);
    workTableProp.add(wl);
  }
  const wtBasket = new THREE.Mesh(SHARED_CITIZEN_GEO.crateBasket, SHARED_CITIZEN_MAT.timberPlankMat);
  wtBasket.position.set(-0.18, 0.65, 0.52);
  const wtLedger = new THREE.Mesh(SHARED_CITIZEN_GEO.ledgerBook, SHARED_CITIZEN_MAT.canvasMat);
  wtLedger.position.set(0.14, 0.59, 0.5);
  workTableProp.add(wtBasket, wtLedger);
  workTableProp.visible = false;
  bodyGroup.add(workTableProp);

  // Leaf umbrella for rainy weather (mounted on upperBodyGroup so it moves naturally with torso & gait!)
  const umbrella = new THREE.Group();
  const handle = new THREE.Mesh(
    SHARED_CITIZEN_GEO.umbrellaHandle,
    SHARED_CITIZEN_MAT.umbrellaHandle
  );
  handle.position.set(0.24, 0.84, 0.14);
  umbrella.add(handle);
  const canopy = new THREE.Mesh(
    SHARED_CITIZEN_GEO.umbrellaCanopy,
    SHARED_CITIZEN_MAT.umbrellaCanopy
  );
  canopy.position.set(0.1, 1.22, 0.11);
  umbrella.add(canopy);
  umbrella.visible = false;
  upperBodyGroup.add(umbrella);

  // Subtle floating golden ballot diamond when citizen hasn't voted yet
  const ballotMarker = new THREE.Mesh(
    SHARED_CITIZEN_GEO.ballot,
    SHARED_CITIZEN_MAT.ballot
  );
  ballotMarker.position.y = 1.82;
  ballotMarker.visible = false;
  bodyGroup.add(ballotMarker);

  // Expressive floating 3D overhead emotion icon + aura halo & accent sparks (angry / envious / greedy)
  const overheadMats = getSharedOverheadEmotionMaterials();
  const emotionEffectGroup = new THREE.Group();
  emotionEffectGroup.position.set(0, 2.02, 0);
  emotionEffectGroup.visible = false;

  const emotionSprite = new THREE.Sprite(overheadMats.sprite.angry);
  emotionSprite.scale.set(0.46, 0.46, 1);
  emotionSprite.renderOrder = 6;
  emotionEffectGroup.add(emotionSprite);

  const emotionHalo = new THREE.Mesh(
    SHARED_CITIZEN_GEO.emotionHalo,
    overheadMats.halo.angry
  );
  emotionHalo.rotation.x = Math.PI / 2;
  emotionHalo.position.y = -0.18;
  emotionEffectGroup.add(emotionHalo);

  const emotionSparks: THREE.Mesh[] = [];
  for (let s = 0; s < 3; s++) {
    const spark = new THREE.Mesh(
      SHARED_CITIZEN_GEO.emotionSpark,
      overheadMats.spark.angry
    );
    emotionEffectGroup.add(spark);
    emotionSparks.push(spark);
  }
  bodyGroup.add(emotionEffectGroup);

  // Invisible hit proxy cylinder for effortless raycasting
  const hitProxy = new THREE.Mesh(
    SHARED_CITIZEN_GEO.hitProxy,
    SHARED_CITIZEN_MAT.hitProxy
  );
  hitProxy.position.y = 0.98;
  hitProxy.userData = { citizenId };
  root.add(hitProxy);

  return {
    root,
    bodyGroup,
    pelvisGroup,
    upperBodyGroup,
    torsoMesh,
    headGroup,
    leftHip,
    leftKnee,
    rightHip,
    rightKnee,
    leftShoulder,
    leftElbow,
    rightShoulder,
    rightElbow,
    leftLeg: leftHip,
    rightLeg: rightHip,
    leftArm: leftShoulder,
    rightArm: rightShoulder,
    scarf,
    umbrella,
    childCap,
    youthScarf,
    adultTrim,
    elderGlasses,
    elderCane,
    laptopProp,
    phoneProp,
    craftToolProp,
    artBrushProp,
    artPaletteProp,
    fishingRodProp,
    fishingSceneProp,
    fishingBobber,
    fishingRipple,
    fishingFish,
    wateringCanProp,
    guitarProp,
    foodBowlProp,
    spoonProp,
    lanternProp,
    sleepBedProp,
    sleepBlanket,
    workDeskProp,
    workbenchProp,
    gardenPlotProp,
    easelProp,
    workTableProp,
    shadow,
    selectionRing,
    ballotMarker,
    officialBadge,
    emotionEffectGroup,
    emotionSprite,
    emotionHalo,
    emotionSparks,
    activeOverheadEmotion: 'none',
    hitProxy,
    outfitMat,
    hairMat,
    baseHairHex,
    lastHairGrayFactor: isElder ? 1 : 0,
    currentScale: 1,
    isElderHair: isElder,
    anim: {
      yaw: 0,
      yawInit: false,
      stridePhase: citizenId * 1.7,
      walkWeight: 0,
      glanceYaw: 0,
      glancePitch: 0,
      glanceTimer: 1.0 + (citizenId % 5) * 0.65,
      crouchWeight: 0,
      talkWeight: 0,
      singWeight: 0,
      workWeight: 0,
      sleepWeight: 0,
      codeWeight: 0,
      phoneWeight: 0,
      craftWeight: 0,
      artWeight: 0,
      fishWeight: 0,
      gardenWeight: 0,
      eatWeight: 0,
      angryWeight: 0,
      squash: 0,
      squashVel: 0,
      turnBank: 0,
      idleActKind: citizenId % 4,
      idleActTimer: 2.0 + (citizenId % 5) * 0.9,
      fxCooldown: 0.2 + (citizenId % 6) * 0.12,
      lastStepSign: 1,
    },
  };
}
