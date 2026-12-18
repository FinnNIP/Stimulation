import * as THREE from 'three';
import { WorldState } from '../sim/types';

// ---------------------------------------------------------------------------
// 1. SHARED LAYOUT CONSTANTS, WAVE PHYSICS & SPATIAL QUERIES
// ---------------------------------------------------------------------------

/**
 * Deterministic 3-swell directional ocean wave height function.
 * Shared verbatim between the 3D ocean vertex shader in ValleyScene.ts
 * and the 4-point hydrostatic buoyancy physics for boats & buoys below!
 */
export function getOceanWaveHeight(wx: number, wz: number, time: number): number {
  const distFromCenter = Math.hypot(wx + 1.5, wz - 1.5);
  // Gently damp swell right against shallow beaches; full rolling waves across the bay & open sea
  const openFactor = THREE.MathUtils.clamp((distFromCenter - 19.0) / 8.5, 0.28, 1.0);
  const w1 = Math.sin(wx * 0.24 + wz * 0.14 + time * 1.45) * 0.135;
  const w2 = Math.sin(wx * -0.15 + wz * 0.31 - time * 1.12) * 0.085;
  const w3 = Math.cos(wx * 0.42 - wz * 0.28 + time * 2.05) * 0.042;
  return 0.04 + (w1 + w2 + w3) * openFactor;
}

export const ROAD_WIDTH = 3.8;
export const ROAD_BRIDGE_CENTER = { x: 16.8, z: 13.8 };

// Spacious outer ring boulevard routed cleanly OUTSIDE every single village building (>= 6.2u clearance!)
export const ROAD_LOOP_WAYPOINTS: Array<[number, number]> = [
  [-12.0, -19.5], // North-West bypass (far north of Farm)
  [3.0, -20.5],   // North ridge bypass (far north of Lab)
  [16.0, -18.5],  // North-East curve (well clear of Spaceport)
  [21.2, -10.0],  // East coastal boulevard (east of Spaceport & Lighthouse)
  [20.6, -1.5],   // East waterfront avenue (8+ units east of Market — zero clipping!)
  [19.8, 6.2],    // Harbor Promenade entrance
  [16.8, 13.8],   // Arched River Road Bridge crossing
  [9.5, 19.8],    // South-East residential boulevard
  [-4.0, 20.8],   // South Airport Boulevard (between village & airport peninsula)
  [-17.2, 18.8],  // South-West curve (well outside Homes West)
  [-20.8, 8.5],   // West boulevard
  [-20.5, -3.5],  // West avenue (far west of School & Lotus Pavilion)
  [-18.8, -13.5], // North-West scenic bend
];

export const ROAD_CURVE_2D = new THREE.CatmullRomCurve3(
  ROAD_LOOP_WAYPOINTS.map(([x, z]) => new THREE.Vector3(x, 0, z)),
  true,
  'catmullrom',
  0.42
);

const ROAD_SAMPLES_XZ: Array<[number, number]> = ROAD_CURVE_2D.getPoints(160).map((p) => [p.x, p.z]);

// Spacious International Valley Airport on its own South-West coastal peninsula (zero village clipping!)
export const AIRPORT_CENTER = { x: -4.0, z: 31.5, y: 0.78, rotY: 0.0 };
export const AIRPORT_RUNWAY_LEN = 30.0;
export const AIRPORT_RUNWAY_WIDTH = 4.8;

// Spacious Grand Harbor extending cleanly into open Eastern Turquoise Bay
export const HARBOR_CENTER = { x: 23.2, z: 4.5, y: 0.48 };

/** Minimum horizontal distance from (wx, wz) to the main asphalt boulevard centerline */
export function distanceToRoadXZ(wx: number, wz: number): number {
  let minSq = 99999;
  for (let i = 0; i < ROAD_SAMPLES_XZ.length - 1; i++) {
    const ax = ROAD_SAMPLES_XZ[i][0];
    const az = ROAD_SAMPLES_XZ[i][1];
    const bx = ROAD_SAMPLES_XZ[i + 1][0];
    const bz = ROAD_SAMPLES_XZ[i + 1][1];
    const abx = bx - ax;
    const abz = bz - az;
    const lenSq = abx * abx + abz * abz;
    let t = lenSq > 0 ? ((wx - ax) * abx + (wz - az) * abz) / lenSq : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const dx = wx - (ax + abx * t);
    const dz = wz - (az + abz * t);
    const dSq = dx * dx + dz * dz;
    if (dSq < minSq) minSq = dSq;
  }
  return Math.sqrt(minSq);
}

/** Checks if a world XZ point lies inside the Airport peninsula, connector avenues, or Harbor quay */
export function isInsideTransportHub(wx: number, wz: number, margin = 0): boolean {
  // Airport peninsula deck + seawall + apron + buildings (local around AIRPORT_CENTER)
  const lx = wx - AIRPORT_CENTER.x;
  const lz = wz - AIRPORT_CENTER.z;
  if (Math.abs(lx) < 18.6 + margin && lz > -9.2 - margin && lz < 9.4 + margin) {
    return true;
  }
  // Airport connector avenue from South Boulevard (z = 20.5) to Airport Terminal (z = 24.5)
  if (Math.abs(wx - -4.0) < 2.6 + margin && wz >= 19.6 - margin && wz <= 25.0 + margin) {
    return true;
  }
  // Harbor access road + stone quay + twin piers
  if (wx >= 19.0 - margin && wx <= 31.5 + margin && wz >= 0.0 - margin && wz <= 9.2 + margin) {
    return true;
  }
  return false;
}

// ---------------------------------------------------------------------------
// 2. PROCEDURAL CANVAS TEXTURES (Asphalt Road, Airport Runway, Harbor Timber)
// ---------------------------------------------------------------------------

function makeSeededRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function createAsphaltRoadTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const rand = makeSeededRng(50123);

  ctx.fillStyle = '#3b4249';
  ctx.fillRect(0, 0, 256, 512);

  for (let i = 0; i < 4800; i++) {
    const x = rand() * 256;
    const y = rand() * 512;
    const v = 50 + Math.floor(rand() * 34);
    ctx.fillStyle = `rgba(${v},${v + 3},${v + 6},0.35)`;
    ctx.fillRect(x, y, 2, 2);
  }
  // Wheel wear tracks in both lanes
  ctx.fillStyle = 'rgba(26, 30, 34, 0.16)';
  ctx.fillRect(46, 0, 48, 512);
  ctx.fillRect(162, 0, 48, 512);

  // Concrete sidewalks/curbs on left & right edges
  ctx.fillStyle = '#d4cec2';
  ctx.fillRect(0, 0, 18, 512);
  ctx.fillRect(238, 0, 18, 512);
  ctx.fillStyle = '#a6a094';
  ctx.fillRect(18, 0, 3, 512);
  ctx.fillRect(235, 0, 3, 512);

  // White edge lines
  ctx.fillStyle = '#eef2f0';
  ctx.fillRect(27, 0, 5, 512);
  ctx.fillRect(224, 0, 5, 512);

  // Double-amber dashed centerline
  ctx.fillStyle = '#f5c84c';
  for (let y = 16; y < 512; y += 64) {
    ctx.fillRect(123, y, 10, 34);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function createRunwayTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const rand = makeSeededRng(88421);

  ctx.fillStyle = '#313840';
  ctx.fillRect(0, 0, 1024, 256);

  for (let i = 0; i < 6500; i++) {
    const x = rand() * 1024;
    const y = rand() * 256;
    const v = 44 + Math.floor(rand() * 28);
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 5},0.34)`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Rubber touchdown skid marks near both ends
  const drawSkids = (cx: number) => {
    const grad = ctx.createRadialGradient(cx, 128, 12, cx, 128, 115);
    grad.addColorStop(0, 'rgba(18, 20, 24, 0.44)');
    grad.addColorStop(1, 'rgba(18, 20, 24, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(cx - 115, 36, 230, 184);
  };
  drawSkids(225);
  drawSkids(799);

  // Side border stripes
  ctx.fillStyle = '#f3f5f6';
  ctx.fillRect(16, 16, 992, 7);
  ctx.fillRect(16, 233, 992, 7);

  // Piano-key threshold stripes ("09" West & "27" East)
  for (let i = 0; i < 6; i++) {
    const sy = 34 + i * 32;
    ctx.fillRect(26, sy, 68, 18);
    ctx.fillRect(930, sy, 68, 18);
  }

  ctx.save();
  ctx.fillStyle = '#f3f5f6';
  ctx.font = 'bold 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.translate(148, 128);
  ctx.rotate(Math.PI / 2);
  ctx.fillText('09', 0, 0);
  ctx.restore();

  ctx.save();
  ctx.fillStyle = '#f3f5f6';
  ctx.font = 'bold 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.translate(876, 128);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('27', 0, 0);
  ctx.restore();

  ctx.fillStyle = '#eef2f5';
  ctx.fillRect(225, 62, 54, 16);
  ctx.fillRect(225, 178, 54, 16);
  ctx.fillRect(745, 62, 54, 16);
  ctx.fillRect(745, 178, 54, 16);

  for (let x = 200; x <= 800; x += 68) {
    ctx.fillRect(x, 123, 38, 10);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function createDockPlankTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const rand = makeSeededRng(33091);

  ctx.fillStyle = '#9c6e46';
  ctx.fillRect(0, 0, 256, 256);

  const plankCount = 12;
  const h = 256 / plankCount;
  for (let i = 0; i < plankCount; i++) {
    const y = i * h;
    const tone = (rand() - 0.5) * 20;
    ctx.fillStyle = `rgb(${Math.round(156 + tone)}, ${Math.round(112 + tone * 0.8)}, ${Math.round(72 + tone * 0.6)})`;
    ctx.fillRect(0, y + 1, 256, h - 2);
    ctx.fillStyle = 'rgba(54, 34, 20, 0.55)';
    ctx.fillRect(0, y, 256, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

// ---------------------------------------------------------------------------
// 3. MINIATURE CITIZEN OPERATOR (Visible Drivers, Pilots & Boat Captains!)
// ---------------------------------------------------------------------------

interface OperatorFigurine {
  group: THREE.Group;
  head: THREE.Group;
  shirtMat: THREE.MeshStandardMaterial;
}

function buildMiniOperator(
  shirtHex: number,
  hairHex: number,
  withCap = false,
  capHex = 0x22384e
): OperatorFigurine {
  const group = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf4caa6, roughness: 0.72 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.78 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairHex, roughness: 0.85 });

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.24, 8), shirtMat);
  torso.position.y = 0.12;
  group.add(torso);

  const head = new THREE.Group();
  head.position.set(0, 0.29, 0);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 8), skinMat);
  head.add(skull);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.112, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
    hairMat
  );
  hair.position.y = 0.015;
  head.add(hair);

  if (withCap) {
    const capMat = new THREE.MeshStandardMaterial({ color: capHex, roughness: 0.65 });
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.112, 0.06, 10), capMat);
    crown.position.y = 0.085;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.11), capMat);
    visor.position.set(0, 0.06, 0.09);
    head.add(crown, visor);
  }
  group.add(head);

  const armGeo = new THREE.CylinderGeometry(0.032, 0.028, 0.18, 6);
  const armL = new THREE.Mesh(armGeo, shirtMat);
  armL.position.set(-0.11, 0.16, 0.09);
  armL.rotation.x = Math.PI * 0.42;
  const armR = new THREE.Mesh(armGeo, shirtMat);
  armR.position.set(0.11, 0.16, 0.09);
  armR.rotation.x = Math.PI * 0.42;
  group.add(armL, armR);

  return { group, head, shirtMat };
}

// ---------------------------------------------------------------------------
// 4. ACTOR INTERFACES & PUBLIC CONTROLLER
// ---------------------------------------------------------------------------

interface CarActor {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  hoodMesh: THREE.Mesh;
  wheels: THREE.Mesh[];
  headlights: THREE.Mesh[];
  brakeLightMat: THREE.MeshStandardMaterial;
  hazardMat: THREE.MeshStandardMaterial;
  driver: OperatorFigurine;
  t: number;
  direction: 1 | -1;
  speed: number;
  baseSpeed: number;
  laneOffset: number;
  wheelAngle: number;
  bankAngle: number;
  braking: number;
  hazardTimer: number;
  damageTilt: number;
  dentAmount: number;
  exhaustCooldown: number;
  citizenSlot: number;
  worldX: number;
  worldZ: number;
  fwdX: number;
  fwdZ: number;
  halfLen: number;
  halfWid: number;
}

interface AirplaneActor {
  root: THREE.Group;
  airframe: THREE.Group;
  propellers: THREE.Object3D[];
  beaconMat: THREE.MeshBasicMaterial;
  pilot: OperatorFigurine;
  gateX: number;
  altOffset: number;
  phase: number;
  cycleDuration: number;
  smokeCooldown: number;
  contrailCooldown: number;
  citizenSlot: number;
}

interface BoatActor {
  root: THREE.Group;
  hullGroup: THREE.Group;
  wakeMesh: THREE.Mesh;
  wakeMat: THREE.MeshBasicMaterial;
  captain: OperatorFigurine;
  sailMesh?: THREE.Mesh;
  hasFunnel: boolean;
  halfLen: number;
  halfBeam: number;
  draftOffset: number;
  curve: THREE.CatmullRomCurve3;
  t: number;
  speed: number;
  bobPhase: number;
  wakeCooldown: number;
  steamCooldown: number;
  dockPauseTimer: number;
  dockPauseDone: boolean;
  citizenSlot: number;
}

interface BuoyActor {
  group: THREE.Group;
  wx: number;
  wz: number;
  phase: number;
}

export interface TransportSystemController {
  root: THREE.Group;
  update: (
    world: WorldState,
    dt: number,
    elapsed: number,
    nightFactor: number,
    windStrength: number,
    citizenWorldPositions?: ReadonlyArray<{ x: number; z: number }>
  ) => void;
  pushOutOfVehicles: (wx: number, wz: number, out: THREE.Vector3) => boolean;
  dispose: () => void;
}

export interface CreateTransportSystemParams {
  groundHeightAt: (wx: number, wz: number) => number;
  distanceToRiverXZ: (wx: number, wz: number) => number;
  softGlowTex: THREE.CanvasTexture;
  maxAniso: number;
  castShadow: boolean;
}

// Zero-GC scratch vectors
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _tan = new THREE.Vector3();
const _side = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _col = new THREE.Color();

export function createTransportSystem(params: CreateTransportSystemParams): TransportSystemController {
  const { groundHeightAt, distanceToRiverXZ, softGlowTex, maxAniso, castShadow: cast } = params;
  const root = new THREE.Group();
  root.name = 'ValleyTransportSystem';

  const asphaltTex = createAsphaltRoadTexture(maxAniso);
  const runwayTex = createRunwayTexture(maxAniso);
  const dockPlankTex = createDockPlankTexture(maxAniso);

  // Shared Architectural & Vehicle PBR Materials
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xd8d4ca, roughness: 0.88, metalness: 0.04 });
  const stoneQuayMat = new THREE.MeshStandardMaterial({ color: 0x9fa6aa, roughness: 0.9, metalness: 0.04 });
  const tarmacMat = new THREE.MeshStandardMaterial({ color: 0x3a4149, roughness: 0.92, metalness: 0.02 });
  const yellowLineMat = new THREE.MeshStandardMaterial({ color: 0xf6c945, roughness: 0.6 });
  const whitePaintMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.45 });
  const tealMat = new THREE.MeshStandardMaterial({ color: 0x208f88, roughness: 0.42, metalness: 0.14 });
  const redSafetyMat = new THREE.MeshStandardMaterial({ color: 0xd9483b, roughness: 0.48 });
  const navyMat = new THREE.MeshStandardMaterial({ color: 0x264463, roughness: 0.45, metalness: 0.18 });
  const yellowCraneMat = new THREE.MeshStandardMaterial({ color: 0xe6a92e, roughness: 0.42, metalness: 0.25 });
  const brushedSteelMat = new THREE.MeshStandardMaterial({ color: 0xb8c5cf, roughness: 0.36, metalness: 0.58 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x353c45, roughness: 0.5, metalness: 0.45 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x23272c, roughness: 0.88 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xd8e0e6, roughness: 0.28, metalness: 0.72 });
  const glassCabMat = new THREE.MeshPhysicalMaterial({
    color: 0xaadcf2,
    roughness: 0.14,
    metalness: 0.1,
    transparent: true,
    opacity: 0.62,
  });
  const dockWoodMat = new THREE.MeshStandardMaterial({ map: dockPlankTex, roughness: 0.84 });
  const pilingWoodMat = new THREE.MeshStandardMaterial({ color: 0x5d422d, roughness: 0.92 });
  const crateMat = new THREE.MeshStandardMaterial({ color: 0xc28e54, roughness: 0.82 });
  const warmWindowMat = new THREE.MeshStandardMaterial({
    color: 0xfff0c2,
    emissive: 0xffc864,
    emissiveIntensity: 0.68,
    roughness: 0.25,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfffce0,
    emissive: 0xfff2a8,
    emissiveIntensity: 0.5,
    roughness: 0.2,
  });
  const runwayLightMat = new THREE.MeshStandardMaterial({
    color: 0xfff9dc,
    emissive: 0xffe296,
    emissiveIntensity: 0.5,
    roughness: 0.25,
  });
  const runwayAmberMat = new THREE.MeshStandardMaterial({
    color: 0xffd166,
    emissive: 0xffa822,
    emissiveIntensity: 0.65,
    roughness: 0.25,
  });

  // ---------------------------------------------------------------------------
  // A. SPACIOUS 2-LANE ASPHALT ROAD NETWORK + RIVER BRIDGE + CONNECTORS
  // ---------------------------------------------------------------------------
  const roadSegs = 220;
  const halfRoad = ROAD_WIDTH * 0.5;
  const roadLen = ROAD_CURVE_2D.getLength();
  asphaltTex.repeat.set(1, Math.round(roadLen / 3.8));

  const roadElevationAt = (wx: number, wz: number): number => {
    const base = groundHeightAt(wx, wz);
    const rDist = distanceToRiverXZ(wx, wz);
    const bridgeBoost =
      rDist < 3.4 ? Math.max(0, 1 - rDist / 3.4) * Math.max(0, 1 - rDist / 3.4) * 0.66 : 0;
    return Math.max(0.54, base + 0.08 + bridgeBoost);
  };

  {
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let i = 0; i <= roadSegs; i++) {
      const t = i / roadSegs;
      ROAD_CURVE_2D.getPointAt(t % 1, _vA);
      ROAD_CURVE_2D.getTangentAt(t % 1, _tan).normalize();
      _side.crossVectors(_up, _tan).normalize();

      const lx = _vA.x - _side.x * halfRoad;
      const lz = _vA.z - _side.z * halfRoad;
      const rx = _vA.x + _side.x * halfRoad;
      const rz = _vA.z + _side.z * halfRoad;
      const cy = roadElevationAt(_vA.x, _vA.z);

      positions.push(lx, cy, lz, rx, cy, rz);
      uvs.push(0, t, 1, t);

      if (i < roadSegs) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, c, b, b, c, d);
      }
    }

    const roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    roadGeo.setIndex(indices);
    roadGeo.computeVertexNormals();

    const roadMat = new THREE.MeshStandardMaterial({
      map: asphaltTex,
      roughness: 0.86,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const roadMesh = new THREE.Mesh(roadGeo, roadMat);
    roadMesh.receiveShadow = true;
    root.add(roadMesh);

    // Solid concrete curb/foundation skirt under the boulevard so it never floats on slopes
    const skirtPos: number[] = [];
    const skirtIdx: number[] = [];
    for (const sideSign of [-1, 1]) {
      const baseIdx = skirtPos.length / 3;
      for (let i = 0; i <= roadSegs; i++) {
        const t = i / roadSegs;
        ROAD_CURVE_2D.getPointAt(t % 1, _vA);
        ROAD_CURVE_2D.getTangentAt(t % 1, _tan).normalize();
        _side.crossVectors(_up, _tan).normalize();
        const ex = _vA.x + _side.x * sideSign * (halfRoad + 0.14);
        const ez = _vA.z + _side.z * sideSign * (halfRoad + 0.14);
        const topY = roadElevationAt(_vA.x, _vA.z) - 0.01;
        const botY = Math.min(groundHeightAt(ex, ez) - 0.3, topY - 0.48);
        skirtPos.push(ex, topY, ez, ex, botY, ez);
        if (i < roadSegs) {
          const a = baseIdx + i * 2;
          const b = a + 1;
          const c = a + 2;
          const d = a + 3;
          if (sideSign === 1) skirtIdx.push(a, b, c, b, d, c);
          else skirtIdx.push(a, c, b, b, c, d);
        }
      }
    }
    const skirtGeo = new THREE.BufferGeometry();
    skirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(skirtPos, 3));
    skirtGeo.setIndex(skirtIdx);
    skirtGeo.computeVertexNormals();
    const skirtMesh = new THREE.Mesh(skirtGeo, concreteMat);
    skirtMesh.receiveShadow = true;
    root.add(skirtMesh);
  }

  // Arched Stone & Steel River Road Bridge Guardrails + Piers where boulevard crosses river mouth
  {
    const bridgeGroup = new THREE.Group();
    const bx = ROAD_BRIDGE_CENTER.x;
    const bz = ROAD_BRIDGE_CENTER.z;
    let bestT = 0;
    let bestD = 9999;
    for (let i = 0; i < 160; i++) {
      const t = i / 160;
      ROAD_CURVE_2D.getPointAt(t, _vA);
      const d = Math.hypot(_vA.x - bx, _vA.z - bz);
      if (d < bestD) {
        bestD = d;
        bestT = t;
      }
    }
    ROAD_CURVE_2D.getPointAt(bestT, _vA);
    ROAD_CURVE_2D.getTangentAt(bestT, _tan).normalize();
    const by = roadElevationAt(_vA.x, _vA.z);
    bridgeGroup.position.set(_vA.x, by, _vA.z);
    bridgeGroup.rotation.y = Math.atan2(_tan.x, _tan.z);

    for (const sx of [-(halfRoad + 0.14), halfRoad + 0.14]) {
      const railBeam = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 6.4), whitePaintMat);
      railBeam.position.set(sx, 0.56, 0);
      railBeam.castShadow = cast;
      bridgeGroup.add(railBeam);
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 6.4), stoneQuayMat);
      curb.position.set(sx, 0.11, 0);
      bridgeGroup.add(curb);
      for (const pz of [-2.8, -1.4, 0, 1.4, 2.8]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.64, 0.18), stoneQuayMat);
        post.position.set(sx, 0.32, pz);
        bridgeGroup.add(post);
      }
      for (const pz of [-1.9, 1.9]) {
        const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 1.85, 8), stoneQuayMat);
        pier.position.set(sx * 0.82, -0.88, pz);
        bridgeGroup.add(pier);
      }
    }
    root.add(bridgeGroup);
  }

  // Clean Paved Connector Avenues (South Boulevard -> Airport Terminal & East Boulevard -> Harbor Quay)
  const addConnectorSpur = (x1: number, z1: number, x2: number, z2: number, width: number) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const mx = (x1 + x2) * 0.5;
    const mz = (z1 + z2) * 0.5;
    const y = Math.max(roadElevationAt(x1, z1), roadElevationAt(x2, z2), 0.62);
    const spur = new THREE.Group();
    spur.position.set(mx, y, mz);
    spur.rotation.y = Math.atan2(dx, dz);

    const slab = new THREE.Mesh(new THREE.BoxGeometry(width, 0.34, len), concreteMat);
    slab.position.y = -0.17;
    slab.receiveShadow = true;
    const top = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.38, len), tarmacMat);
    top.rotation.x = -Math.PI / 2;
    top.position.y = 0.014;
    top.receiveShadow = true;
    const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.12, len - 0.8), yellowLineMat);
    stripe.rotation.x = -Math.PI / 2;
    stripe.position.y = 0.022;
    spur.add(slab, top, stripe);
    root.add(spur);
  };
  addConnectorSpur(-4.0, 20.6, -4.0, 24.4, 3.8);  // Airport Terminal Access Boulevard
  addConnectorSpur(19.6, 5.2, 22.8, 4.6, 3.4);    // Grand Harbor Quay Access Road

  // Zebra Crosswalks + Roadside Lamps cleanly OUTSIDE the curb (never blocking the lane!)
  const crosswalkGeo = new THREE.BoxGeometry(0.24, 0.025, 0.95);
  for (const tCross of [0.18, 0.42, 0.64, 0.86]) {
    ROAD_CURVE_2D.getPointAt(tCross, _vA);
    ROAD_CURVE_2D.getTangentAt(tCross, _tan).normalize();
    const cy = roadElevationAt(_vA.x, _vA.z);
    const cw = new THREE.Group();
    cw.position.set(_vA.x, cy + 0.016, _vA.z);
    cw.rotation.y = Math.atan2(_tan.x, _tan.z);
    for (let s = -3; s <= 3; s++) {
      const bar = new THREE.Mesh(crosswalkGeo, whitePaintMat);
      bar.position.x = s * 0.44;
      cw.add(bar);
    }
    root.add(cw);
  }

  const lampPoleGeo = new THREE.CylinderGeometry(0.05, 0.075, 2.35, 6);
  const lampArmGeo = new THREE.BoxGeometry(0.55, 0.06, 0.06);
  const lampHeadGeo = new THREE.SphereGeometry(0.13, 8, 6);
  for (let i = 0; i < 18; i++) {
    const t = i / 18;
    ROAD_CURVE_2D.getPointAt(t, _vA);
    ROAD_CURVE_2D.getTangentAt(t, _tan).normalize();
    _side.crossVectors(_up, _tan).normalize();
    const sideSign = i % 2 === 0 ? 1 : -1;
    const lx = _vA.x + _side.x * sideSign * (halfRoad + 0.62);
    const lz = _vA.z + _side.z * sideSign * (halfRoad + 0.62);
    if (distanceToRiverXZ(lx, lz) < 2.2) continue;
    const ly = Math.max(groundHeightAt(lx, lz), roadElevationAt(_vA.x, _vA.z) - 0.08);
    const lamp = new THREE.Group();
    lamp.position.set(lx, ly, lz);
    lamp.rotation.y = Math.atan2(-_side.x * sideSign, -_side.z * sideSign);
    const pole = new THREE.Mesh(lampPoleGeo, darkMetalMat);
    pole.position.y = 1.17;
    const arm = new THREE.Mesh(lampArmGeo, darkMetalMat);
    arm.position.set(0, 2.32, 0.24);
    const bulb = new THREE.Mesh(lampHeadGeo, runwayLightMat);
    bulb.position.set(0, 2.25, 0.48);
    lamp.add(pole, arm, bulb);
    root.add(lamp);
  }

  // ---------------------------------------------------------------------------
  // B. SPACIOUS INTERNATIONAL VALLEY AIRPORT (Dedicated Coastal Peninsula!)
  //    Local layout (z = -8.5..+9.0, x = -18..+18):
  //      Buildings back row:   lz = -6.2 (front walls <= -4.4)
  //      3 Separate Gates:     lz = -1.6 (lx = -10.0, -2.0, +6.0 — 8u apart!)
  //      Parallel Taxiway:     lz = +1.4
  //      Wide Runway 09/27:    lz = +5.2 (len = 30.0, width = 4.8)
  // ---------------------------------------------------------------------------
  const airportGroup = new THREE.Group();
  airportGroup.position.set(AIRPORT_CENTER.x, AIRPORT_CENTER.y, AIRPORT_CENTER.z);
  airportGroup.rotation.y = AIRPORT_CENTER.rotY;
  root.add(airportGroup);

  // Massive Concrete Seawall Peninsula Deck
  const terraceFoundation = new THREE.Mesh(new THREE.BoxGeometry(36.0, 2.2, 17.5), stoneQuayMat);
  terraceFoundation.position.set(0, -1.1, 0.25);
  terraceFoundation.receiveShadow = true;
  airportGroup.add(terraceFoundation);

  const terraceSurface = new THREE.Mesh(new THREE.BoxGeometry(35.4, 0.14, 16.9), concreteMat);
  terraceSurface.position.set(0, 0.01, 0.25);
  terraceSurface.receiveShadow = true;
  airportGroup.add(terraceSurface);

  // Paved Dark Apron & Taxiway Slab (front of buildings -> runway)
  const apronSlab = new THREE.Mesh(new THREE.PlaneGeometry(31.6, 8.6), tarmacMat);
  apronSlab.rotation.x = -Math.PI / 2;
  apronSlab.position.set(0, 0.092, 0.2);
  apronSlab.receiveShadow = true;
  airportGroup.add(apronSlab);

  // Main Runway ("09 / 27") cleanly at lz = +5.2
  const runwayMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(AIRPORT_RUNWAY_LEN, AIRPORT_RUNWAY_WIDTH),
    new THREE.MeshStandardMaterial({ map: runwayTex, roughness: 0.88 })
  );
  runwayMesh.rotation.x = -Math.PI / 2;
  runwayMesh.position.set(0, 0.1, 5.2);
  runwayMesh.receiveShadow = true;
  airportGroup.add(runwayMesh);

  // Crisp Yellow Parallel Taxiway Centerline (lz = +1.4) + Runway Connectors + 3 Separate Gate Bays!
  const drawYellowLine = (x: number, z: number, w: number, l: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), yellowLineMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.105, z);
    airportGroup.add(m);
  };
  drawYellowLine(-1.0, 1.4, 26.0, 0.16);   // Main parallel taxiway
  drawYellowLine(-13.8, 3.3, 0.16, 3.8);   // West departure runway link (09)
  drawYellowLine(11.8, 3.3, 0.16, 3.8);    // East arrival exit link

  const GATE_X_POSITIONS = [-10.0, -2.0, 6.0];
  for (const gx of GATE_X_POSITIONS) {
    drawYellowLine(gx, -0.1, 0.14, 3.0);     // Lead-in line from taxiway to gate
    drawYellowLine(gx, -2.85, 2.6, 0.12);    // Nose stop bar (well in front of building walls!)
    drawYellowLine(gx - 2.4, -1.6, 0.1, 2.6); // Left safety wingtip clearance stripe
    drawYellowLine(gx + 2.4, -1.6, 0.1, 2.6); // Right safety wingtip clearance stripe
  }

  // Runway Edge Lights (South & North margins of Runway 09/27)
  const rwLampPostGeo = new THREE.CylinderGeometry(0.045, 0.055, 0.28, 6);
  const rwLampBulbGeo = new THREE.SphereGeometry(0.1, 8, 6);
  for (let i = 0; i < 12; i++) {
    const lx = -14.2 + i * (28.4 / 11);
    const isEnd = i === 0 || i === 11;
    const mat = isEnd ? runwayAmberMat : runwayLightMat;
    for (const lz of [2.65, 7.75]) {
      const post = new THREE.Mesh(rwLampPostGeo, darkMetalMat);
      post.position.set(lx, 0.22, lz);
      const bulb = new THREE.Mesh(rwLampBulbGeo, mat);
      bulb.position.set(lx, 0.4, lz);
      airportGroup.add(post, bulb);
    }
  }

  // Air Traffic Control Tower (Far West Back Row: lx = -14.4, lz = -6.0 — 100% clear of all gates!)
  const radarPivot = new THREE.Group();
  const towerBeaconMat = new THREE.MeshBasicMaterial({ color: 0xff3b3b });
  {
    const tower = new THREE.Group();
    tower.position.set(-14.4, 0.08, -6.0);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.38, 1.35, 10), concreteMat);
    base.position.y = 0.67;
    base.castShadow = cast;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 1.02, 4.0, 10), whitePaintMat);
    shaft.position.y = 3.25;
    shaft.castShadow = cast;
    const redBand = new THREE.Mesh(new THREE.CylinderGeometry(0.91, 0.96, 0.52, 10), redSafetyMat);
    redBand.position.y = 3.9;
    const cabDeck = new THREE.Mesh(new THREE.CylinderGeometry(1.48, 1.05, 0.48, 10), whitePaintMat);
    cabDeck.position.y = 5.38;
    const cabGlass = new THREE.Mesh(new THREE.CylinderGeometry(1.56, 1.38, 0.96, 10), glassCabMat);
    cabGlass.position.y = 6.08;
    const cabRoof = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 1.72, 0.52, 10), whitePaintMat);
    cabRoof.position.y = 6.82;
    cabRoof.castShadow = cast;

    radarPivot.position.set(0, 7.28, 0);
    const radarMast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.56, 6), brushedSteelMat);
    const radarBar = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.24, 0.12), redSafetyMat);
    radarBar.position.y = 0.28;
    radarPivot.add(radarMast, radarBar);

    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.1, 6), brushedSteelMat);
    antenna.position.set(0.75, 7.45, 0);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), towerBeaconMat);
    beacon.position.set(0.75, 8.04, 0);

    tower.add(base, shaft, redBand, cabDeck, cabGlass, cabRoof, radarPivot, antenna, beacon);
    airportGroup.add(tower);
  }

  // Modern Glass Passenger Terminal (Center Back Row: lx = -4.2, lz = -6.2, front wall at lz = -4.8!)
  {
    const term = new THREE.Group();
    term.position.set(-4.2, 0.08, -6.2);

    const hall = new THREE.Mesh(new THREE.BoxGeometry(9.6, 2.25, 2.7), whitePaintMat);
    hall.position.y = 1.12;
    hall.castShadow = cast;
    hall.receiveShadow = true;

    const glassFacade = new THREE.Mesh(new THREE.BoxGeometry(8.8, 1.45, 0.14), warmWindowMat);
    glassFacade.position.set(0, 1.12, 1.35);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.28, 3.6), tealMat);
    roof.position.set(0, 2.38, 0.18);
    roof.rotation.x = 0.06;
    roof.castShadow = cast;

    for (const sx of [-4.4, -2.2, 0, 2.2, 4.4]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.28, 8), brushedSteelMat);
      col.position.set(sx, 1.14, 1.56);
      term.add(col);
    }

    term.add(hall, glassFacade, roof);
    airportGroup.add(term);
  }

  // Spacious Vaulted Maintenance Hangar (East Back Row: lx = +9.2, lz = -6.0, front wall at lz = -4.3!)
  {
    const hangar = new THREE.Group();
    hangar.position.set(9.2, 0.08, -6.0);

    const vault = new THREE.Mesh(
      new THREE.CylinderGeometry(2.35, 2.35, 6.4, 16, 1, false, 0, Math.PI),
      brushedSteelMat
    );
    vault.rotation.z = Math.PI / 2;
    vault.rotation.y = Math.PI / 2;
    vault.position.y = 1.35;
    vault.castShadow = cast;

    const sideWallL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.4, 3.4), concreteMat);
    sideWallL.position.set(-3.1, 0.7, 0);
    const sideWallR = sideWallL.clone();
    sideWallR.position.x = 3.1;
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(6.4, 2.8, 0.28), concreteMat);
    backWall.position.set(0, 1.4, -1.65);
    const doorBanner = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.4, 0.34), redSafetyMat);
    doorBanner.position.set(0, 2.48, 1.65);

    hangar.add(vault, sideWallL, sideWallR, backWall, doorBanner);
    airportGroup.add(hangar);
  }

  // Animated Windsock on East Apron Margin
  const windsockPivot = new THREE.Group();
  {
    const wsBase = new THREE.Group();
    wsBase.position.set(15.2, 0.08, -2.2);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.5, 6), whitePaintMat);
    pole.position.y = 1.25;
    windsockPivot.position.set(0, 2.42, 0);
    const sock1 = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.85, 8, 1, true), redSafetyMat);
    sock1.rotation.z = -Math.PI / 2;
    sock1.position.x = 0.45;
    const sock2 = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 0.42, 8, 1, true), whitePaintMat);
    sock2.rotation.z = -Math.PI / 2;
    sock2.position.x = 0.56;
    windsockPivot.add(sock1, sock2);
    wsBase.add(pole, windsockPivot);
    airportGroup.add(wsBase);
  }

  // ---------------------------------------------------------------------------
  // C. SPACIOUS GRAND HARBOR & MARINA (Extended Open Eastern Turquoise Bay)
  // ---------------------------------------------------------------------------
  const harborGroup = new THREE.Group();
  harborGroup.position.set(HARBOR_CENTER.x, 0, HARBOR_CENTER.z);
  root.add(harborGroup);

  // Stone Waterfront Quay Promenade
  const quayBase = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.7, 9.6), stoneQuayMat);
  quayBase.position.set(-0.6, HARBOR_CENTER.y - 0.85, 0);
  quayBase.receiveShadow = true;
  harborGroup.add(quayBase);

  const quayCap = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.16, 9.8), concreteMat);
  quayCap.position.set(-0.6, HARBOR_CENTER.y + 0.04, 0);
  quayCap.receiveShadow = true;
  harborGroup.add(quayCap);

  // Twin Wide Timber Piers reaching cleanly into deep bay water
  const pilingGeo = new THREE.CylinderGeometry(0.14, 0.16, 2.0, 7);
  const bollardGeo = new THREE.CylinderGeometry(0.09, 0.11, 0.28, 8);
  const lifeRingGeo = new THREE.TorusGeometry(0.2, 0.055, 6, 12);

  for (const pierZ of [-2.8, 2.8]) {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.22, 1.75), dockWoodMat);
    deck.position.set(5.1, HARBOR_CENTER.y + 0.02, pierZ);
    deck.castShadow = cast;
    deck.receiveShadow = true;
    harborGroup.add(deck);

    for (const px of [2.4, 4.4, 6.4, 8.3]) {
      for (const sz of [-0.74, 0.74]) {
        const pile = new THREE.Mesh(pilingGeo, pilingWoodMat);
        pile.position.set(px, HARBOR_CENTER.y - 0.62, pierZ + sz);
        harborGroup.add(pile);
      }
      const bollard = new THREE.Mesh(bollardGeo, darkMetalMat);
      bollard.position.set(px, HARBOR_CENTER.y + 0.24, pierZ + (pierZ < 0 ? -0.62 : 0.62));
      harborGroup.add(bollard);
    }

    const ring = new THREE.Mesh(lifeRingGeo, redSafetyMat);
    ring.position.set(8.45, HARBOR_CENTER.y + 0.34, pierZ);
    ring.rotation.y = Math.PI / 2;
    harborGroup.add(ring);
  }

  // Harbor Master House + Fluttering Maritime Flag
  const harborFlag = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.4, 0.04), redSafetyMat);
  {
    const hm = new THREE.Group();
    hm.position.set(-1.1, HARBOR_CENTER.y + 0.12, -3.2);
    const walls = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.55, 1.95), whitePaintMat);
    walls.position.y = 0.78;
    walls.castShadow = cast;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.9, 0.92, 4), navyMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 1.98;
    roof.castShadow = cast;
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.6, 1.15), warmWindowMat);
    win.position.set(1.16, 0.88, 0);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 3.0, 6), whitePaintMat);
    pole.position.set(1.05, 1.5, 0.9);
    harborFlag.position.set(1.42, 2.72, 0.9);
    hm.add(walls, roof, win, pole, harborFlag);
    harborGroup.add(hm);
  }

  // Swiveling Harbor Cargo Crane + Stacked Crates
  const cranePivot = new THREE.Group();
  {
    const craneBase = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.68, 0.85, 8), darkMetalMat);
    craneBase.position.set(0.55, HARBOR_CENTER.y + 0.52, 2.75);
    harborGroup.add(craneBase);

    cranePivot.position.set(0.55, HARBOR_CENTER.y + 0.95, 2.75);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.84, 0.96), yellowCraneMat);
    cab.position.y = 0.42;
    cab.castShadow = cast;
    const boom = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 3.85), yellowCraneMat);
    boom.position.set(0, 1.62, 1.58);
    boom.rotation.x = -0.45;
    boom.castShadow = cast;
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.45, 5), darkMetalMat);
    cable.position.set(0, 1.65, 3.12);
    const hookCrate = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.5, 0.62), crateMat);
    hookCrate.position.set(0, 0.84, 3.12);
    cranePivot.add(cab, boom, cable, hookCrate);
    harborGroup.add(cranePivot);

    for (const [cx, cy, cz] of [
      [-1.1, 0.36, 1.4],
      [-0.4, 0.36, 1.55],
      [-0.75, 0.86, 1.48],
    ]) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.5, 0.62), crateMat);
      box.position.set(cx, HARBOR_CENTER.y + cy, cz);
      box.castShadow = cast;
      harborGroup.add(box);
    }
  }

  // Wave-Riding Channel Buoys (Red Port & Green Starboard)
  const buoys: BuoyActor[] = [];
  const buoyGreenMat = new THREE.MeshStandardMaterial({ color: 0x24b36b, roughness: 0.45 });
  const buoySpecs: Array<[number, number, boolean]> = [
    [34.5, 0.8, true],
    [34.5, 8.2, false],
    [40.5, -1.8, true],
    [40.5, 10.6, false],
  ];
  buoySpecs.forEach(([bx, bz, isRed], idx) => {
    const bg = new THREE.Group();
    const floatBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.44, 0.36, 10),
      isRed ? redSafetyMat : buoyGreenMat
    );
    const tower = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 0.72, 8),
      isRed ? redSafetyMat : buoyGreenMat
    );
    tower.position.y = 0.52;
    const light = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), runwayLightMat);
    light.position.y = 0.94;
    bg.add(floatBase, tower, light);
    bg.position.set(bx, 0.1, bz);
    root.add(bg);
    buoys.push({ group: bg, wx: bx, wz: bz, phase: idx * 1.4 });
  });

  // ---------------------------------------------------------------------------
  // D. REALISTICALLY SCALED CARS (1.58x larger than before — bigger than citizens!)
  //    + Brake Lights, Hazard Lights, Solid Collision & Pedestrian Yielding
  // ---------------------------------------------------------------------------
  const cars: CarActor[] = [];
  const carConfigs: Array<{
    style: 'sedan' | 'pickup' | 'van';
    color: number;
    t: number;
    dir: 1 | -1;
    speed: number;
  }> = [
    { style: 'sedan', color: 0xe05246, t: 0.04, dir: 1, speed: 0.030 },
    { style: 'pickup', color: 0x2f86c9, t: 0.37, dir: 1, speed: 0.027 },
    { style: 'van', color: 0xf4f5f0, t: 0.70, dir: 1, speed: 0.026 },
    { style: 'sedan', color: 0xebb134, t: 0.16, dir: -1, speed: 0.029 },
    { style: 'van', color: 0x2ca089, t: 0.50, dir: -1, speed: 0.026 },
    { style: 'sedan', color: 0x7259b5, t: 0.83, dir: -1, speed: 0.031 },
  ];

  // Larger, realistically proportioned wheel geometry
  const wheelGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.2, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.22, 8);
  rimGeo.rotateZ(Math.PI / 2);

  carConfigs.forEach((cfg, idx) => {
    const carRoot = new THREE.Group();
    const bodyGroup = new THREE.Group();
    carRoot.add(bodyGroup);

    const paintMat = new THREE.MeshStandardMaterial({
      color: cfg.color,
      roughness: 0.34,
      metalness: 0.24,
    });
    const brakeLightMat = new THREE.MeshStandardMaterial({
      color: 0xcc2222,
      emissive: 0xff2222,
      emissiveIntensity: 0.35,
      roughness: 0.22,
    });
    const hazardMat = new THREE.MeshStandardMaterial({
      color: 0xffa020,
      emissive: 0xff9900,
      emissiveIntensity: 0.0,
      roughness: 0.25,
    });

    // Realistic scale (~2.65 long x 1.38 wide x 1.42..1.65 tall — visibly BIGGER than citizens!)
    const chassisLen = cfg.style === 'van' ? 2.95 : cfg.style === 'pickup' ? 2.82 : 2.58;
    const chassisWid = 1.34;
    const chassisH = 0.56;

    const lowerBody = new THREE.Mesh(
      new THREE.BoxGeometry(chassisWid, chassisH, chassisLen * 0.76),
      paintMat
    );
    lowerBody.position.set(0, 0.52, -chassisLen * 0.12);
    lowerBody.castShadow = cast;
    lowerBody.receiveShadow = true;
    bodyGroup.add(lowerBody);

    // Separate front hood/nose mesh so fender-benders visibly jolt & crumple briefly!
    const hoodMesh = new THREE.Mesh(
      new THREE.BoxGeometry(chassisWid * 0.98, chassisH * 0.94, chassisLen * 0.32),
      paintMat
    );
    hoodMesh.position.set(0, 0.51, chassisLen * 0.36);
    hoodMesh.castShadow = cast;
    bodyGroup.add(hoodMesh);

    // Solid Chrome Bumpers (Front & Rear)
    const bumperGeo = new THREE.BoxGeometry(chassisWid + 0.08, 0.16, 0.14);
    const fBumper = new THREE.Mesh(bumperGeo, darkMetalMat);
    fBumper.position.set(0, 0.32, chassisLen * 0.51);
    const rBumper = new THREE.Mesh(bumperGeo, darkMetalMat);
    rBumper.position.set(0, 0.32, -chassisLen * 0.51);
    bodyGroup.add(fBumper, rBumper);

    // Cabin / Greenhouse + Roof
    const cabLen = cfg.style === 'van' ? 2.18 : cfg.style === 'pickup' ? 1.15 : 1.42;
    const cabZ = cfg.style === 'van' ? -0.14 : cfg.style === 'pickup' ? 0.14 : -0.16;
    const cabH = cfg.style === 'van' ? 0.76 : 0.62;

    const glassBox = new THREE.Mesh(new THREE.BoxGeometry(chassisWid - 0.12, cabH, cabLen), glassCabMat);
    glassBox.position.set(0, 0.8 + cabH * 0.45, cabZ);
    bodyGroup.add(glassBox);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(chassisWid - 0.08, 0.12, cabLen + 0.06), paintMat);
    roof.position.set(0, 0.8 + cabH * 0.92, cabZ);
    roof.castShadow = cast;
    bodyGroup.add(roof);

    if (cfg.style === 'pickup') {
      const cargo = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.46, 0.9), crateMat);
      cargo.position.set(0, 0.98, -0.86);
      cargo.castShadow = cast;
      bodyGroup.add(cargo);
    }

    // Visible Citizen Driver comfortably proportioned INSIDE the cabin!
    const driver = buildMiniOperator(cfg.color === 0xf4f5f0 ? 0x2d7d63 : 0xf2f0e8, 0x2e231d);
    driver.group.scale.setScalar(1.32);
    driver.group.position.set(0.24, 0.72, cabZ + 0.14);
    bodyGroup.add(driver.group);

    // 4 Spinning Tires & Rims
    const wheels: THREE.Mesh[] = [];
    const wxOff = chassisWid * 0.5 + 0.03;
    const wzOff = chassisLen * 0.33;
    for (const [wx, wz] of [
      [-wxOff, wzOff],
      [wxOff, wzOff],
      [-wxOff, -wzOff],
      [wxOff, -wzOff],
    ]) {
      const wheel = new THREE.Mesh(wheelGeo, tireMat);
      wheel.position.set(wx, 0.28, wz);
      wheel.castShadow = cast;
      const rim = new THREE.Mesh(rimGeo, rimMat);
      wheel.add(rim);
      bodyGroup.add(wheel);
      wheels.push(wheel);
    }

    // Headlights, Dynamic Red Brake Lights & Blinking Amber Hazard Lights
    const headlights: THREE.Mesh[] = [];
    for (const lx of [-0.42, 0.42]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.06), headlightMat);
      hl.position.set(lx, 0.52, chassisLen * 0.52);
      bodyGroup.add(hl);
      headlights.push(hl);

      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.06), brakeLightMat);
      tl.position.set(lx, 0.52, -chassisLen * 0.52);
      bodyGroup.add(tl);

      const hzF = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.11, 0.07), hazardMat);
      hzF.position.set(lx * 1.38, 0.52, chassisLen * 0.52);
      const hzR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.11, 0.07), hazardMat);
      hzR.position.set(lx * 1.38, 0.52, -chassisLen * 0.52);
      bodyGroup.add(hzF, hzR);
    }

    root.add(carRoot);
    cars.push({
      root: carRoot,
      bodyGroup,
      hoodMesh,
      wheels,
      headlights,
      brakeLightMat,
      hazardMat,
      driver,
      t: cfg.t,
      direction: cfg.dir,
      speed: cfg.speed,
      baseSpeed: cfg.speed,
      laneOffset: cfg.dir === 1 ? 0.98 : -0.98, // Wide right-hand lanes — zero oncoming overlap!
      wheelAngle: 0,
      bankAngle: 0,
      braking: 0,
      hazardTimer: 0,
      damageTilt: 0,
      dentAmount: 0,
      exhaustCooldown: idx * 0.2,
      citizenSlot: idx,
      worldX: 0,
      worldZ: 0,
      fwdX: 0,
      fwdZ: 1,
      halfLen: chassisLen * 0.56,
      halfWid: chassisWid * 0.62,
    });
  });

  // ---------------------------------------------------------------------------
  // E. LIVING AIRPLANES WITH SEPARATED GATES & NON-OVERLAPPING ATC CYCLES
  // ---------------------------------------------------------------------------
  const airplanes: AirplaneActor[] = [];
  const planeConfigs: Array<{
    primary: number;
    stripe: number;
    phase: number;
    gateX: number;
    altOffset: number;
    twinEngine: boolean;
  }> = [
    { primary: 0xf7f9fb, stripe: 0x1e88e5, phase: 0.01, gateX: GATE_X_POSITIONS[0], altOffset: 0.0, twinEngine: false },
    { primary: 0xfff8ed, stripe: 0xe55039, phase: 0.343, gateX: GATE_X_POSITIONS[1], altOffset: 2.6, twinEngine: false },
    { primary: 0xf4f7f8, stripe: 0x169c88, phase: 0.676, gateX: GATE_X_POSITIONS[2], altOffset: 5.2, twinEngine: true },
  ];

  planeConfigs.forEach((cfg, idx) => {
    const planeRoot = new THREE.Group();
    const airframe = new THREE.Group();
    airframe.scale.setScalar(1.24); // Impressive, realistic aviation scale!
    planeRoot.add(airframe);

    const pBodyMat = new THREE.MeshStandardMaterial({ color: cfg.primary, roughness: 0.28, metalness: 0.22 });
    const pStripeMat = new THREE.MeshStandardMaterial({ color: cfg.stripe, roughness: 0.34, metalness: 0.2 });

    const fuselageMain = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 1.55, 12), pBodyMat);
    fuselageMain.rotation.x = Math.PI / 2;
    fuselageMain.position.set(0, 0.44, 0.05);
    fuselageMain.castShadow = cast;

    const tailCone = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.09, 1.05, 12), pBodyMat);
    tailCone.rotation.x = Math.PI / 2;
    tailCone.position.set(0, 0.46, -1.18);

    const noseCone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.56, 12), pStripeMat);
    noseCone.rotation.x = Math.PI / 2;
    noseCone.position.set(0, 0.44, 1.08);

    const liveryStripe = new THREE.Mesh(new THREE.BoxGeometry(0.51, 0.08, 1.75), pStripeMat);
    liveryStripe.position.set(0, 0.45, -0.15);

    const canopy = new THREE.Mesh(
      new THREE.SphereGeometry(0.25, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
      glassCabMat
    );
    canopy.scale.set(0.95, 0.9, 1.85);
    canopy.position.set(0, 0.56, 0.35);

    const pilot = buildMiniOperator(cfg.stripe, 0x2a1f1b, true, 0x1e354d);
    pilot.group.scale.setScalar(0.76);
    pilot.group.position.set(0, 0.42, 0.32);

    const wingSpan = cfg.twinEngine ? 3.25 : 2.85;
    const mainWing = new THREE.Mesh(new THREE.BoxGeometry(wingSpan, 0.075, 0.62), pBodyMat);
    mainWing.position.set(0, 0.44, 0.14);
    mainWing.castShadow = cast;
    const wingStripeL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.085, 0.64), pStripeMat);
    wingStripeL.position.set(-wingSpan * 0.45, 0.44, 0.14);
    const wingStripeR = wingStripeL.clone();
    wingStripeR.position.x = wingSpan * 0.45;

    const navPort = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0xff3b3b })
    );
    navPort.position.set(-wingSpan * 0.5, 0.45, 0.22);
    const navStbd = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0x3bff72 })
    );
    navStbd.position.set(wingSpan * 0.5, 0.45, 0.22);

    const vTail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.66, 0.52), pStripeMat);
    vTail.position.set(0, 0.78, -1.48);
    vTail.rotation.x = -0.24;
    const hTail = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.055, 0.32), pBodyMat);
    hTail.position.set(0, 0.54, -1.52);
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff5252 });
    const tailBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), beaconMat);
    tailBeacon.position.set(0, 1.12, -1.58);

    const gearStrutGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.28, 5);
    const gearWheelGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.07, 8);
    gearWheelGeo.rotateZ(Math.PI / 2);
    for (const [gx, gz] of [
      [0, 0.72],
      [-0.42, 0.05],
      [0.42, 0.05],
    ]) {
      const strut = new THREE.Mesh(gearStrutGeo, darkMetalMat);
      strut.position.set(gx, 0.22, gz);
      const gw = new THREE.Mesh(gearWheelGeo, tireMat);
      gw.position.set(gx, 0.09, gz);
      airframe.add(strut, gw);
    }

    const propellers: THREE.Object3D[] = [];
    const buildProp = (px: number, py: number, pz: number) => {
      const propGroup = new THREE.Group();
      propGroup.position.set(px, py, pz);
      const bladeA = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.06, 0.02), darkMetalMat);
      const bladeB = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.62, 0.02), darkMetalMat);
      const blurDisc = new THREE.Mesh(
        new THREE.CircleGeometry(0.32, 12),
        new THREE.MeshBasicMaterial({
          color: 0xe6f0f5,
          transparent: true,
          opacity: 0.24,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      propGroup.add(bladeA, bladeB, blurDisc);
      return propGroup;
    };

    if (cfg.twinEngine) {
      for (const sx of [-0.72, 0.72]) {
        const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.56, 8), brushedSteelMat);
        nacelle.rotation.x = Math.PI / 2;
        nacelle.position.set(sx, 0.39, 0.36);
        airframe.add(nacelle);
        const prop = buildProp(sx, 0.39, 0.66);
        airframe.add(prop);
        propellers.push(prop);
      }
    } else {
      const prop = buildProp(0, 0.44, 1.38);
      airframe.add(prop);
      propellers.push(prop);
    }

    airframe.add(
      fuselageMain,
      tailCone,
      noseCone,
      liveryStripe,
      canopy,
      pilot.group,
      mainWing,
      wingStripeL,
      wingStripeR,
      navPort,
      navStbd,
      vTail,
      hTail,
      tailBeacon
    );
    root.add(planeRoot);

    airplanes.push({
      root: planeRoot,
      airframe,
      propellers,
      beaconMat,
      pilot,
      gateX: cfg.gateX,
      altOffset: cfg.altOffset,
      phase: cfg.phase,
      cycleDuration: 66,
      smokeCooldown: 0,
      contrailCooldown: 0,
      citizenSlot: idx + 6,
    });
  });

  const airportLocalToWorld = (lx: number, ly: number, lz: number, out: THREE.Vector3) => {
    out.set(AIRPORT_CENTER.x + lx, AIRPORT_CENTER.y + ly, AIRPORT_CENTER.z + lz);
    return out;
  };

  // High scenic soaring valley loop — safely ABOVE every tower, mountain & tree!
  const liftoffStart = airportLocalToWorld(12.2, 1.4, 5.2, new THREE.Vector3());
  const approachEnd = airportLocalToWorld(-18.5, 2.2, 5.2, new THREE.Vector3());
  const flightAirCurve = new THREE.CatmullRomCurve3(
    [
      liftoffStart,
      new THREE.Vector3(24.0, 8.0, 35.0),   // Climb out cleanly over open South-East ocean
      new THREE.Vector3(38.0, 14.2, 14.0),  // Sweeping bank high over Harbor & Turquoise Bay
      new THREE.Vector3(30.0, 16.5, -14.0), // Soaring well clear above Spaceport & Lighthouse
      new THREE.Vector3(4.0, 17.2, -26.0),  // Panoramic pass over Northern Valley
      new THREE.Vector3(-25.0, 15.2, -16.0), // Banking West above Farm
      new THREE.Vector3(-36.0, 10.5, 8.0),  // Downwind leg over Western Ocean
      new THREE.Vector3(-34.0, 5.5, 31.0),  // Wide base-to-final turn aligned with Runway 09
      approachEnd,
    ],
    false,
    'catmullrom',
    0.5
  );

  // ---------------------------------------------------------------------------
  // F. LIVING BOATS & SHIPS WITH 4-POINT HYDROSTATIC BUOYANCY & 3D WAKES
  // ---------------------------------------------------------------------------
  const boats: BoatActor[] = [];

  // Shared V-wake geometry rendered right on the water surface behind moving boats!
  const wakeShape = new THREE.Shape();
  wakeShape.moveTo(0, 0);
  wakeShape.lineTo(-1.35, -3.6);
  wakeShape.lineTo(-0.72, -3.6);
  wakeShape.lineTo(0, -0.75);
  wakeShape.lineTo(0.72, -3.6);
  wakeShape.lineTo(1.35, -3.6);
  wakeShape.closePath();
  const wakeGeo = new THREE.ShapeGeometry(wakeShape);
  wakeGeo.rotateX(-Math.PI / 2);

  // 4 wide, deep-water non-overlapping marine routes anchored at the spacious Harbor piers
  const ferryCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(30.2, 0.06, 1.2),  // Docked alongside North Pier
      new THREE.Vector3(36.0, 0.06, -3.5),
      new THREE.Vector3(43.0, 0.06, 5.5),
      new THREE.Vector3(40.0, 0.06, 20.0),
      new THREE.Vector3(29.0, 0.06, 25.5),
      new THREE.Vector3(31.5, 0.06, 13.5),
      new THREE.Vector3(34.0, 0.06, 4.2),
    ],
    true
  );

  const trawlerCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(30.0, 0.06, 8.2),  // Docked alongside South Pier
      new THREE.Vector3(36.5, 0.06, 12.0),
      new THREE.Vector3(32.5, 0.06, 22.0),
      new THREE.Vector3(22.5, 0.06, 32.0),
      new THREE.Vector3(32.5, 0.06, 36.0),
      new THREE.Vector3(46.0, 0.06, 25.5),
      new THREE.Vector3(38.5, 0.06, 11.2),
    ],
    true
  );

  const yachtCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(34.0, 0.06, -9.0),
      new THREE.Vector3(45.0, 0.06, -15.0),
      new THREE.Vector3(50.0, 0.06, 2.0),
      new THREE.Vector3(45.5, 0.06, 16.0),
      new THREE.Vector3(36.5, 0.06, 6.0),
    ],
    true
  );

  const speedboatCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(28.5, 0.06, 4.5),  // Harbor basin channel
      new THREE.Vector3(36.5, 0.06, 2.8),
      new THREE.Vector3(39.0, 0.06, -10.5),
      new THREE.Vector3(30.0, 0.06, -18.5),
      new THREE.Vector3(32.0, 0.06, -6.5),
      new THREE.Vector3(35.0, 0.06, 8.0),
      new THREE.Vector3(31.5, 0.06, 5.5),
    ],
    true
  );

  const makeWakeMesh = () => {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xeaf9ff,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(wakeGeo, mat);
    m.position.set(0, 0.04, -1.2);
    return { mesh: m, mat };
  };

  // 1) Valley Passenger Ferry
  {
    const bRoot = new THREE.Group();
    const hullG = new THREE.Group();
    hullG.scale.setScalar(1.32);
    bRoot.add(hullG);

    const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.42, 2.75), tealMat);
    lowerHull.position.y = 0.16;
    lowerHull.castShadow = cast;
    const bow = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.95, 4), tealMat);
    bow.rotation.x = Math.PI / 2;
    bow.rotation.y = Math.PI / 4;
    bow.scale.set(1.0, 1.0, 0.46);
    bow.position.set(0, 0.18, 1.72);
    const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.42, 1.85), whitePaintMat);
    upperDeck.position.set(0, 0.56, -0.1);
    upperDeck.castShadow = cast;
    const cabinWindows = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.22, 1.55), warmWindowMat);
    cabinWindows.position.set(0, 0.58, -0.08);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.34, 0.72), glassCabMat);
    bridge.position.set(0, 0.92, 0.36);
    const bridgeRoof = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.07, 0.78), whitePaintMat);
    bridgeRoof.position.set(0, 1.11, 0.36);
    const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.52, 8), redSafetyMat);
    funnel.position.set(0, 1.02, -0.45);

    const captain = buildMiniOperator(0x1f456e, 0x2c221e, true, 0xf7f8f6);
    captain.group.scale.setScalar(0.88);
    captain.group.position.set(0, 0.74, 0.42);

    const wake = makeWakeMesh();
    hullG.add(lowerHull, bow, upperDeck, cabinWindows, bridge, bridgeRoof, funnel, captain.group, wake.mesh);
    root.add(bRoot);
    boats.push({
      root: bRoot,
      hullGroup: hullG,
      wakeMesh: wake.mesh,
      wakeMat: wake.mat,
      captain,
      hasFunnel: true,
      halfLen: 2.1,
      halfBeam: 0.85,
      draftOffset: -0.02,
      curve: ferryCurve,
      t: 0.04,
      speed: 0.021,
      bobPhase: 0.2,
      wakeCooldown: 0,
      steamCooldown: 0,
      dockPauseTimer: 0,
      dockPauseDone: false,
      citizenSlot: 9,
    });
  }

  // 2) Coastal Fishing Trawler
  {
    const bRoot = new THREE.Group();
    const hullG = new THREE.Group();
    hullG.scale.setScalar(1.32);
    bRoot.add(hullG);

    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.4, 2.25), redSafetyMat);
    hull.position.y = 0.16;
    hull.castShadow = cast;
    const bow = new THREE.Mesh(new THREE.ConeGeometry(0.56, 0.8, 4), redSafetyMat);
    bow.rotation.x = Math.PI / 2;
    bow.rotation.y = Math.PI / 4;
    bow.scale.set(1.0, 1.0, 0.46);
    bow.position.set(0, 0.18, 1.44);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.08, 2.1), dockWoodMat);
    deck.position.y = 0.38;
    const wheelhouse = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.56, 0.78), whitePaintMat);
    wheelhouse.position.set(0, 0.68, 0.18);
    wheelhouse.castShadow = cast;
    const whGlass = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.24, 0.62), glassCabMat);
    whGlass.position.set(0, 0.78, 0.26);
    const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.48, 8), yellowCraneMat);
    funnel.position.set(0, 1.12, -0.06);
    const cargoBox = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.28, 0.52), crateMat);
    cargoBox.position.set(0, 0.54, -0.62);

    const captain = buildMiniOperator(0xe89b38, 0x3b2b22, true, 0xd9483b);
    captain.group.scale.setScalar(0.86);
    captain.group.position.set(0, 0.42, 0.85);

    const wake = makeWakeMesh();
    hullG.add(hull, bow, deck, wheelhouse, whGlass, funnel, cargoBox, captain.group, wake.mesh);
    root.add(bRoot);
    boats.push({
      root: bRoot,
      hullGroup: hullG,
      wakeMesh: wake.mesh,
      wakeMat: wake.mat,
      captain,
      hasFunnel: true,
      halfLen: 1.85,
      halfBeam: 0.76,
      draftOffset: -0.02,
      curve: trawlerCurve,
      t: 0.42,
      speed: 0.018,
      bobPhase: 1.9,
      wakeCooldown: 0,
      steamCooldown: 0,
      dockPauseTimer: 0,
      dockPauseDone: false,
      citizenSlot: 10,
    });
  }

  // 3) Twin-Sail Coastal Yacht
  {
    const bRoot = new THREE.Group();
    const hullG = new THREE.Group();
    hullG.scale.setScalar(1.3);
    bRoot.add(hullG);

    const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.32, 2.2, 10), navyMat);
    hull.rotation.x = Math.PI / 2;
    hull.scale.set(0.82, 1.0, 0.52);
    hull.position.y = 0.18;
    hull.castShadow = cast;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.08, 1.85), whitePaintMat);
    deck.position.y = 0.36;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 2.55, 6), brushedSteelMat);
    mast.position.set(0, 1.56, 0.08);

    const sailShape = new THREE.Shape();
    sailShape.moveTo(0, 0);
    sailShape.lineTo(1.25, 0.24);
    sailShape.lineTo(0, 1.95);
    sailShape.closePath();
    const sailMat = new THREE.MeshStandardMaterial({
      color: 0xfffaf0,
      roughness: 0.72,
      side: THREE.DoubleSide,
    });
    const mainSail = new THREE.Mesh(new THREE.ShapeGeometry(sailShape), sailMat);
    mainSail.rotation.y = Math.PI / 2;
    mainSail.position.set(0, 0.56, 0.04);

    const jibShape = new THREE.Shape();
    jibShape.moveTo(0, 0);
    jibShape.lineTo(-0.82, 0.14);
    jibShape.lineTo(0, 1.48);
    jibShape.closePath();
    const jibSail = new THREE.Mesh(new THREE.ShapeGeometry(jibShape), sailMat);
    jibSail.rotation.y = Math.PI / 2;
    jibSail.position.set(0, 0.54, 0.12);

    const pennant = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.32, 3), redSafetyMat);
    pennant.rotation.x = -Math.PI / 2;
    pennant.position.set(0, 2.82, -0.14);

    const captain = buildMiniOperator(0x2fa899, 0x221b18, false);
    captain.group.scale.setScalar(0.88);
    captain.group.position.set(0.14, 0.36, -0.58);

    const wake = makeWakeMesh();
    hullG.add(hull, deck, mast, mainSail, jibSail, pennant, captain.group, wake.mesh);
    root.add(bRoot);
    boats.push({
      root: bRoot,
      hullGroup: hullG,
      wakeMesh: wake.mesh,
      wakeMat: wake.mat,
      captain,
      sailMesh: mainSail,
      hasFunnel: false,
      halfLen: 1.65,
      halfBeam: 0.6,
      draftOffset: -0.02,
      curve: yachtCurve,
      t: 0.22,
      speed: 0.024,
      bobPhase: 3.4,
      wakeCooldown: 0,
      steamCooldown: 0,
      dockPauseTimer: 0,
      dockPauseDone: false,
      citizenSlot: 11,
    });
  }

  // 4) Mahogany Speedboat / Coastal Launch
  {
    const bRoot = new THREE.Group();
    const hullG = new THREE.Group();
    hullG.scale.setScalar(1.3);
    bRoot.add(hullG);

    const mahogMat = new THREE.MeshStandardMaterial({ color: 0x8f4c2c, roughness: 0.34, metalness: 0.14 });
    const hull = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.28, 1.75), mahogMat);
    hull.position.y = 0.14;
    hull.castShadow = cast;
    const bow = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.72, 4), mahogMat);
    bow.rotation.x = Math.PI / 2;
    bow.rotation.y = Math.PI / 4;
    bow.scale.set(1.0, 1.0, 0.42);
    bow.position.set(0, 0.15, 1.18);
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.22, 0.06), glassCabMat);
    windshield.position.set(0, 0.36, 0.35);
    windshield.rotation.x = -0.52;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.07, 1.76), whitePaintMat);
    stripe.position.y = 0.22;

    const captain = buildMiniOperator(0xd96348, 0x261d19, false);
    captain.group.scale.setScalar(0.88);
    captain.group.position.set(0, 0.24, -0.08);

    const wake = makeWakeMesh();
    hullG.add(hull, bow, windshield, stripe, captain.group, wake.mesh);
    root.add(bRoot);
    boats.push({
      root: bRoot,
      hullGroup: hullG,
      wakeMesh: wake.mesh,
      wakeMat: wake.mat,
      captain,
      hasFunnel: false,
      halfLen: 1.45,
      halfBeam: 0.56,
      draftOffset: 0.0,
      curve: speedboatCurve,
      t: 0.65,
      speed: 0.036,
      bobPhase: 4.8,
      wakeCooldown: 0,
      steamCooldown: 0,
      dockPauseTimer: 0,
      dockPauseDone: false,
      citizenSlot: 12,
    });
  }

  // ---------------------------------------------------------------------------
  // G. ZERO-GC POOLED PARTICLE SYSTEM (Wake Spray, Contrails, Tire Smoke, Sparks)
  // ---------------------------------------------------------------------------
  const fxMax = 380;
  const fxPos = new Float32Array(fxMax * 3);
  const fxVel = new Float32Array(fxMax * 3);
  const fxCol = new Float32Array(fxMax * 3);
  const fxAge = new Float32Array(fxMax);
  const fxLife = new Float32Array(fxMax);
  const fxGrav = new Float32Array(fxMax);
  let fxCursor = 0;

  for (let i = 0; i < fxMax; i++) {
    fxPos[i * 3 + 1] = -999;
    fxAge[i] = 99;
    fxLife[i] = 1;
  }

  const fxGeo = new THREE.BufferGeometry();
  fxGeo.setAttribute('position', new THREE.BufferAttribute(fxPos, 3));
  fxGeo.setAttribute('color', new THREE.BufferAttribute(fxCol, 3));
  const fxMat = new THREE.PointsMaterial({
    map: softGlowTex,
    size: 0.62,
    vertexColors: true,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
  const fxPoints = new THREE.Points(fxGeo, fxMat);
  fxPoints.frustumCulled = false;
  root.add(fxPoints);

  const spawnFx = (
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    r: number,
    g: number,
    b: number,
    life: number,
    grav = 0
  ) => {
    const idx = fxCursor;
    fxCursor = (fxCursor + 1) % fxMax;
    const i3 = idx * 3;
    fxPos[i3] = x;
    fxPos[i3 + 1] = y;
    fxPos[i3 + 2] = z;
    fxVel[i3] = vx;
    fxVel[i3 + 1] = vy;
    fxVel[i3 + 2] = vz;
    fxCol[i3] = r;
    fxCol[i3 + 1] = g;
    fxCol[i3 + 2] = b;
    fxAge[idx] = 0;
    fxLife[idx] = life;
    fxGrav[idx] = grav;
  };

  const syncOperatorFromWorld = (op: OperatorFigurine, world: WorldState, slot: number) => {
    const cits = world.citizens;
    if (!cits || cits.length === 0) return;
    const cit = cits[slot % cits.length];
    if (cit && cit.outfit) {
      _col.set(cit.outfit);
      op.shirtMat.color.lerp(_col, 0.15);
    }
  };

  // Solid citizen-vs-car collision avoidance (prevents pedestrians walking straight through vehicles!)
  const pushOutOfVehicles = (wx: number, wz: number, out: THREE.Vector3): boolean => {
    let pushed = false;
    let px = wx;
    let pz = wz;
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i];
      const dx = px - c.worldX;
      const dz = pz - c.worldZ;
      const dSq = dx * dx + dz * dz;
      if (dSq > 9.0) continue;
      // Project into car's local forward/right frame
      const fwd = dx * c.fwdX + dz * c.fwdZ;
      const rightX = c.fwdZ;
      const rightZ = -c.fwdX;
      const lat = dx * rightX + dz * rightZ;
      const padL = c.halfLen + 0.55;
      const padW = c.halfWid + 0.55;
      if (Math.abs(fwd) < padL && Math.abs(lat) < padW) {
        // Push cleanly out sideways to the sidewalk shoulder
        const pushSign = lat >= 0 ? 1 : -1;
        const deltaLat = pushSign * padW - lat;
        px += rightX * deltaLat;
        pz += rightZ * deltaLat;
        pushed = true;
      }
    }
    if (pushed) {
      out.x = px;
      out.z = pz;
    }
    return pushed;
  };

  // ---------------------------------------------------------------------------
  // H. REAL-TIME PHYSICS & CHOREOGRAPHY LOOP (Zero-GC)
  // ---------------------------------------------------------------------------
  const update = (
    world: WorldState,
    dt: number,
    elapsed: number,
    nightFactor: number,
    windStrength: number,
    citizenWorldPositions?: ReadonlyArray<{ x: number; z: number }>
  ) => {
    const simMult = world.speed <= 0 ? 0 : Math.min(2.2, Math.max(0.55, world.speed * 0.75));
    const stepDt = dt * simMult;

    // 1. Airport & Harbor Living Infrastructure Animation
    radarPivot.rotation.y += dt * 1.65;
    towerBeaconMat.color.setHex(Math.sin(elapsed * 4.5) > 0.15 ? 0xff3b3b : 0x5c1111);
    windsockPivot.rotation.y = Math.sin(elapsed * 0.65) * 0.25 + 0.3;
    windsockPivot.rotation.z = -0.12 + Math.sin(elapsed * 5.2) * (0.08 + windStrength * 0.4);

    cranePivot.rotation.y = -0.35 + Math.sin(elapsed * 0.42) * 0.68;
    harborFlag.rotation.y = Math.sin(elapsed * 4.2) * 0.24;

    // Wave-riding Channel Buoys (real wave surface height & slope tilt!)
    for (const b of buoys) {
      const hC = getOceanWaveHeight(b.wx, b.wz, elapsed);
      const hX = getOceanWaveHeight(b.wx + 0.6, b.wz, elapsed);
      const hZ = getOceanWaveHeight(b.wx, b.wz + 0.6, elapsed);
      b.group.position.y = hC + 0.04;
      b.group.rotation.z = THREE.MathUtils.clamp(-(hX - hC) * 1.5, -0.32, 0.32);
      b.group.rotation.x = THREE.MathUtils.clamp((hZ - hC) * 1.5, -0.32, 0.32);
    }

    headlightMat.emissiveIntensity = 0.28 + nightFactor * 1.65;
    runwayLightMat.emissiveIntensity = 0.25 + nightFactor * 1.45;
    runwayAmberMat.emissiveIntensity = 0.4 + nightFactor * 1.45;

    // 2. Cars with Real Same-Lane Headway Braking, Pedestrian Yielding & Solid Collision Physics!
    for (let i = 0; i < cars.length; i++) {
      const car = cars[i];
      syncOperatorFromWorld(car.driver, world, car.citizenSlot);

      // Compute road curve steering & natural corner slowdown
      const aheadT = (car.t + car.direction * 0.014 + 1) % 1;
      ROAD_CURVE_2D.getTangentAt(car.t, _tan).normalize();
      ROAD_CURVE_2D.getTangentAt(aheadT, _vB).normalize();
      const curvature = _tan.x * _vB.z - _tan.z * _vB.x;
      const curveSlowdown = Math.max(0.66, 1 - Math.abs(curvature) * 1.5);

      let targetSpeed = car.baseSpeed * curveSlowdown;
      let isBraking = false;

      // (a) Same-lane vehicle headway detection — smoothly brake behind slower cars ahead!
      for (let j = 0; j < cars.length; j++) {
        if (i === j) continue;
        const other = cars[j];
        if (other.direction !== car.direction) continue;
        // Forward parametric distance along the closed road loop
        const deltaT =
          car.direction === 1
            ? (other.t - car.t + 1) % 1
            : (car.t - other.t + 1) % 1;
        const distMeters = deltaT * roadLen;
        if (distMeters > 0.01 && distMeters < 8.5) {
          if (distMeters < 4.5) {
            targetSpeed = 0;
            isBraking = true;
          } else {
            const factor = (distMeters - 4.5) / 4.0;
            targetSpeed = Math.min(targetSpeed, other.speed + (targetSpeed - other.speed) * factor);
            if (factor < 0.7) isBraking = true;
          }
        }
        // Real solid bumper impact check (zero ghosting!)
        if (distMeters < 3.1 && car.hazardTimer <= 0) {
          // Physical recoil, chassis jolt, hood crumple & sparks!
          car.t = (car.t - car.direction * (0.45 / roadLen) + 1) % 1;
          car.speed = 0;
          car.hazardTimer = 3.2;
          car.damageTilt = (i % 2 === 0 ? 1 : -1) * 0.14;
          car.dentAmount = 1.0;
          other.hazardTimer = Math.max(other.hazardTimer, 2.2);
          other.damageTilt = -car.damageTilt * 0.7;
          for (let sp = 0; sp < 10; sp++) {
            spawnFx(
              car.worldX + car.fwdX * car.halfLen,
              car.root.position.y + 0.55,
              car.worldZ + car.fwdZ * car.halfLen,
              (Math.random() - 0.5) * 3.2,
              1.4 + Math.random() * 1.8,
              (Math.random() - 0.5) * 3.2,
              1.0,
              0.68,
              0.18,
              0.55,
              5.5
            );
          }
        }
      }

      // (b) Pedestrian Yielding — stop cleanly with bright red brake lights when citizens cross ahead!
      if (citizenWorldPositions && citizenWorldPositions.length > 0 && car.hazardTimer <= 0) {
        const rightX = car.fwdZ;
        const rightZ = -car.fwdX;
        for (let k = 0; k < citizenWorldPositions.length; k++) {
          const cp = citizenWorldPositions[k];
          const dx = cp.x - car.worldX;
          const dz = cp.z - car.worldZ;
          const dSq = dx * dx + dz * dz;
          if (dSq > 32.0) continue;
          const fwd = dx * car.fwdX + dz * car.fwdZ;
          const lat = Math.abs(dx * rightX + dz * rightZ);
          if (fwd > 0.6 && fwd < 5.2 && lat < 1.95) {
            targetSpeed = 0;
            isBraking = true;
            break;
          }
        }
      }

      // (c) Post-impact hazard pause & roadside recovery
      if (car.hazardTimer > 0) {
        car.hazardTimer = Math.max(0, car.hazardTimer - stepDt);
        targetSpeed = 0;
        isBraking = true;
        // Occasional radiator steam puff while stopped with hazards flashing
        if (Math.random() < stepDt * 3.5) {
          spawnFx(
            car.worldX + car.fwdX * (car.halfLen * 0.75),
            car.root.position.y + 0.85,
            car.worldZ + car.fwdZ * (car.halfLen * 0.75),
            (Math.random() - 0.5) * 0.35,
            0.95 + Math.random() * 0.4,
            (Math.random() - 0.5) * 0.35,
            0.78,
            0.8,
            0.84,
            0.9,
            0
          );
        }
      } else {
        car.damageTilt = THREE.MathUtils.damp(car.damageTilt, 0, 5.0, dt);
        car.dentAmount = THREE.MathUtils.damp(car.dentAmount, 0, 3.5, dt);
      }

      car.speed = THREE.MathUtils.damp(car.speed, targetSpeed, isBraking ? 9.5 : 3.8, dt);
      car.braking = THREE.MathUtils.damp(car.braking, isBraking ? 1 : 0, 12.0, dt);
      car.brakeLightMat.emissiveIntensity = 0.25 + nightFactor * 0.4 + car.braking * 2.1;

      const hazardFlash = car.hazardTimer > 0 && Math.sin(elapsed * 11.0) > 0 ? 2.2 : 0.0;
      car.hazardMat.emissiveIntensity = hazardFlash;

      car.t = (car.t + car.direction * car.speed * stepDt + 1) % 1;
      ROAD_CURVE_2D.getPointAt(car.t, _vA);
      ROAD_CURVE_2D.getTangentAt(car.t, _tan).normalize();
      if (car.direction === -1) _tan.negate();
      _side.crossVectors(_up, _tan).normalize();

      const wx = _vA.x + _side.x * car.laneOffset;
      const wz = _vA.z + _side.z * car.laneOffset;
      const wy = roadElevationAt(wx, wz);

      car.worldX = wx;
      car.worldZ = wz;
      car.fwdX = _tan.x;
      car.fwdZ = _tan.z;

      const nextX = wx + _tan.x * 0.8;
      const nextZ = wz + _tan.z * 0.8;
      const nextY = roadElevationAt(nextX, nextZ);
      const pitch = -Math.atan2(nextY - wy, 0.8);

      car.root.position.set(wx, wy + 0.02, wz);
      car.root.rotation.order = 'YXZ';
      car.root.rotation.y = Math.atan2(_tan.x, _tan.z);
      car.root.rotation.x = THREE.MathUtils.clamp(pitch, -0.22, 0.22);

      // Suspension dive when braking + corner roll + impact jolt & hood crumple
      const targetBank = THREE.MathUtils.clamp(curvature * car.direction * 2.0, -0.1, 0.1);
      car.bankAngle = THREE.MathUtils.damp(car.bankAngle, targetBank, 7.0, dt);
      car.bodyGroup.rotation.z = car.bankAngle + car.damageTilt;
      car.bodyGroup.rotation.x = car.braking * 0.045;
      car.bodyGroup.position.y =
        Math.sin(elapsed * 14 + i * 2.1) * 0.015 * Math.min(1, car.speed / car.baseSpeed);
      car.hoodMesh.scale.set(1, 1 + car.dentAmount * 0.08, 1 - car.dentAmount * 0.16);
      car.hoodMesh.rotation.x = -car.dentAmount * 0.12;
      car.driver.head.rotation.y = THREE.MathUtils.clamp(-curvature * car.direction * 3.8, -0.45, 0.45);

      const linearDist = car.speed * roadLen * stepDt;
      car.wheelAngle += linearDist / 0.28;
      for (const w of car.wheels) {
        w.rotation.x = car.wheelAngle;
      }

      car.exhaustCooldown -= stepDt;
      if (car.exhaustCooldown <= 0 && simMult > 0.1 && car.speed > 0.004) {
        car.exhaustCooldown = 0.26 + (i % 3) * 0.07;
        spawnFx(
          wx - _tan.x * 1.35,
          wy + 0.28,
          wz - _tan.z * 1.35,
          -_tan.x * 0.45 + (Math.random() - 0.5) * 0.15,
          0.32 + Math.random() * 0.18,
          -_tan.z * 0.45 + (Math.random() - 0.5) * 0.15,
          0.86,
          0.9,
          0.94,
          0.7,
          0.0
        );
      }
    }

    // 3. Airplanes: Strict Non-Overlapping ATC & Individual Separated Gates (ZERO Building/Plane Clipping!)
    //    Active ground/runway windows: 0.06..0.22 (0.16) + 0.85..0.99 (0.14) = 0.30 < 0.333 stagger!
    for (let i = 0; i < airplanes.length; i++) {
      const plane = airplanes[i];
      syncOperatorFromWorld(plane.pilot, world, plane.citizenSlot);

      plane.phase = (plane.phase + stepDt / plane.cycleDuration) % 1;
      const p = plane.phase;

      const propSpeed = p < 0.06 ? 8 : 34;
      for (const prop of plane.propellers) {
        prop.rotation.z += stepDt * propSpeed;
      }
      plane.beaconMat.color.setHex(Math.sin(elapsed * 6.5 + i * 2.0) > 0.3 ? 0xff4545 : 0x521212);

      let pitch = 0;
      let roll = 0;
      let yaw = 0;
      let inFlight = false;
      let onTouchdown = false;

      if (p < 0.06) {
        // Phase 1: Parked cleanly at OWN assigned Gate Bay (lz = -1.6, nose facing South toward taxiway!)
        airportLocalToWorld(plane.gateX, 0.1, -1.6, _vA);
        plane.root.position.copy(_vA);
        plane.root.rotation.order = 'YXZ';
        plane.root.rotation.set(0, 0, 0); // +Z = South (away from terminal wall!)
      } else if (p < 0.14) {
        // Phase 2: Roll forward onto Parallel Taxiway (lz = +1.4), taxi West to Runway 09 Threshold, align East!
        const u = (p - 0.06) / 0.08;
        if (u < 0.25) {
          // Pull straight out South from gate onto parallel taxiway (lz: -1.6 -> +1.4)
          const s = u / 0.25;
          airportLocalToWorld(plane.gateX, 0.1, THREE.MathUtils.lerp(-1.6, 1.4, s), _vA);
          yaw = THREE.MathUtils.lerp(0, -Math.PI / 2, Math.max(0, (s - 0.65) / 0.35));
        } else if (u < 0.72) {
          // Taxi West along parallel taxiway (lx: gateX -> -13.8, lz = +1.4)
          const s = (u - 0.25) / 0.47;
          airportLocalToWorld(THREE.MathUtils.lerp(plane.gateX, -13.8, s), 0.1, 1.4, _vA);
          yaw = -Math.PI / 2;
        } else {
          // Turn South onto Runway 09 threshold (lz: +1.4 -> +5.2) & line up facing East (+X)
          const s = (u - 0.72) / 0.28;
          airportLocalToWorld(-13.8 + s * 0.6, 0.1, THREE.MathUtils.lerp(1.4, 5.2, s), _vA);
          yaw = s < 0.55 ? 0 : THREE.MathUtils.lerp(0, Math.PI / 2, (s - 0.55) / 0.45);
        }
        plane.root.position.copy(_vA);
        plane.root.rotation.order = 'YXZ';
        plane.root.rotation.set(0, yaw, 0);
      } else if (p < 0.22) {
        // Phase 3: Full-Throttle Takeoff Roll along Runway 09 (lz = +5.2) -> Nose Rotation & Liftoff!
        const u = (p - 0.14) / 0.08;
        const accel = u * u;
        const lx = THREE.MathUtils.lerp(-13.2, 12.2, accel);
        let ly = 0.1;
        if (u > 0.64) {
          const lift = (u - 0.64) / 0.36;
          ly = 0.1 + lift * lift * 1.3;
          pitch = -lift * 0.28;
        }
        airportLocalToWorld(lx, ly, 5.2, _vA);
        plane.root.position.copy(_vA);
        plane.root.rotation.order = 'YXZ';
        plane.root.rotation.set(pitch, Math.PI / 2, 0);
      } else if (p < 0.85) {
        // Phase 4: High Panoramic Valley Flight with Separated Cruise Altitude Band!
        inFlight = true;
        const u = (p - 0.22) / 0.63;
        flightAirCurve.getPointAt(u, _vA);
        flightAirCurve.getTangentAt(u, _tan).normalize();

        // Smooth altitude separation envelope (0 at liftoff/approach, full altOffset in cruise!)
        const sepEnvelope = Math.sin(u * Math.PI);
        _vA.y += plane.altOffset * sepEnvelope;

        const uNext = Math.min(0.999, u + 0.02);
        flightAirCurve.getTangentAt(uNext, _vB).normalize();
        const turnCross = _tan.x * _vB.z - _tan.z * _vB.x;

        yaw = Math.atan2(_tan.x, _tan.z);
        pitch = -Math.asin(THREE.MathUtils.clamp(_tan.y, -0.55, 0.55));
        roll = THREE.MathUtils.clamp(-turnCross * 5.2, -0.42, 0.42);

        plane.root.position.copy(_vA);
        plane.root.rotation.order = 'YXZ';
        plane.root.rotation.set(pitch, yaw, roll);
      } else if (p < 0.93) {
        // Phase 5: Final Glide Slope from West Ocean -> Flared Touchdown on Runway 09 -> Rollout to East Exit!
        const u = (p - 0.85) / 0.08;
        if (u < 0.42) {
          const s = u / 0.42;
          const lx = THREE.MathUtils.lerp(-18.5, -8.0, s);
          const ly = THREE.MathUtils.lerp(2.2, 0.1, Math.pow(s, 0.86));
          pitch = s > 0.65 ? -0.14 * Math.sin(((s - 0.65) / 0.35) * Math.PI) : 0.1 * (1 - s);
          airportLocalToWorld(lx, ly, 5.2, _vA);
        } else {
          const s = (u - 0.42) / 0.58;
          if (s < 0.14) onTouchdown = true;
          const decel = 1 - (1 - s) * (1 - s);
          const lx = THREE.MathUtils.lerp(-8.0, 11.8, decel);
          airportLocalToWorld(lx, 0.1, 5.2, _vA);
          pitch = 0;
        }
        plane.root.position.copy(_vA);
        plane.root.rotation.order = 'YXZ';
        plane.root.rotation.set(pitch, Math.PI / 2, 0);
      } else {
        // Phase 6: Exit Runway North onto Parallel Taxiway (lz = +1.4) & Park Smoothly at OWN Gate!
        const u = (p - 0.93) / 0.07;
        if (u < 0.28) {
          const s = u / 0.28;
          airportLocalToWorld(11.8, 0.1, THREE.MathUtils.lerp(5.2, 1.4, s), _vA);
          yaw = Math.PI; // North
        } else if (u < 0.72) {
          const s = (u - 0.28) / 0.44;
          airportLocalToWorld(THREE.MathUtils.lerp(11.8, plane.gateX, s), 0.1, 1.4, _vA);
          yaw = -Math.PI / 2; // West along taxiway
        } else {
          const s = (u - 0.72) / 0.28;
          airportLocalToWorld(plane.gateX, 0.1, THREE.MathUtils.lerp(1.4, -1.6, s), _vA);
          // Turn cleanly around into departure orientation at gate
          yaw = s < 0.7 ? Math.PI : THREE.MathUtils.lerp(Math.PI, 0, (s - 0.7) / 0.3);
        }
        plane.root.position.copy(_vA);
        plane.root.rotation.order = 'YXZ';
        plane.root.rotation.set(0, yaw, 0);
      }

      if (inFlight && simMult > 0.1) {
        plane.contrailCooldown -= stepDt;
        if (plane.contrailCooldown <= 0) {
          plane.contrailCooldown = 0.12;
          _side.set(1, 0, 0).applyEuler(plane.root.rotation);
          for (const sw of [-1.55, 1.55]) {
            spawnFx(
              plane.root.position.x + _side.x * sw,
              plane.root.position.y + 0.52 + _side.y * sw,
              plane.root.position.z + _side.z * sw,
              0,
              0.04,
              0,
              0.96,
              0.99,
              1.0,
              1.75,
              0
            );
          }
        }
      }

      if (onTouchdown && simMult > 0.1) {
        plane.smokeCooldown -= stepDt;
        if (plane.smokeCooldown <= 0) {
          plane.smokeCooldown = 0.06;
          spawnFx(
            plane.root.position.x + (Math.random() - 0.5) * 0.4,
            plane.root.position.y + 0.14,
            plane.root.position.z + (Math.random() - 0.5) * 0.4,
            (Math.random() - 0.5) * 0.45,
            0.52,
            (Math.random() - 0.5) * 0.45,
            0.94,
            0.96,
            0.98,
            0.9,
            0
          );
        }
      }
    }

    // 4. Boats & Ships with TRUE 4-Point Hydrostatic Wave Buoyancy Physics & 3D Foam Wakes!
    for (let i = 0; i < boats.length; i++) {
      const boat = boats[i];
      syncOperatorFromWorld(boat.captain, world, boat.citizenSlot);

      let movingFactor = 1.0;
      if (boat.hasFunnel) {
        if (boat.t < 0.015 && !boat.dockPauseDone) {
          boat.dockPauseTimer += stepDt;
          movingFactor = 0.0;
          if (boat.dockPauseTimer > 3.6) {
            boat.dockPauseDone = true;
            boat.dockPauseTimer = 0;
          }
        } else if (boat.t > 0.12) {
          boat.dockPauseDone = false;
        }
      }

      boat.t = (boat.t + boat.speed * movingFactor * stepDt) % 1;
      boat.curve.getPointAt(boat.t, _vA);
      boat.curve.getTangentAt(boat.t, _tan).normalize();
      _side.crossVectors(_up, _tan).normalize();

      const aheadT = (boat.t + 0.025) % 1;
      boat.curve.getTangentAt(aheadT, _vB).normalize();
      const turnRate = _tan.x * _vB.z - _tan.z * _vB.x;

      // TRUE 4-Point Wave Surface Sampling (Bow, Stern, Port, Starboard) for real ocean physics!
      const hBow = getOceanWaveHeight(
        _vA.x + _tan.x * boat.halfLen,
        _vA.z + _tan.z * boat.halfLen,
        elapsed
      );
      const hStern = getOceanWaveHeight(
        _vA.x - _tan.x * boat.halfLen,
        _vA.z - _tan.z * boat.halfLen,
        elapsed
      );
      const hPort = getOceanWaveHeight(
        _vA.x - _side.x * boat.halfBeam,
        _vA.z - _side.z * boat.halfBeam,
        elapsed
      );
      const hStbd = getOceanWaveHeight(
        _vA.x + _side.x * boat.halfBeam,
        _vA.z + _side.z * boat.halfBeam,
        elapsed
      );

      const waveHeaveY = (hBow + hStern + hPort + hStbd) * 0.25 + boat.draftOffset;
      const wavePitch = -Math.atan2(hBow - hStern, boat.halfLen * 2.0) * 1.35;
      const waveRoll = Math.atan2(hPort - hStbd, boat.halfBeam * 2.0) * 1.25;

      boat.root.position.set(_vA.x, waveHeaveY, _vA.z);
      boat.root.rotation.order = 'YXZ';
      boat.root.rotation.y = Math.atan2(_tan.x, _tan.z);

      const heel = THREE.MathUtils.clamp(turnRate * 1.5, -0.18, 0.18);
      boat.hullGroup.rotation.z = THREE.MathUtils.clamp(waveRoll + heel, -0.28, 0.28);
      // Slight planing bow-lift when moving fast + authentic wave crest pitch!
      boat.hullGroup.rotation.x = THREE.MathUtils.clamp(
        wavePitch - movingFactor * (i === 3 ? 0.09 : 0.045),
        -0.24,
        0.24
      );

      // Dynamic 3D surface V-wake intensity & pulsing
      boat.wakeMat.opacity = movingFactor * (0.34 + 0.14 * Math.sin(elapsed * 5.2 + boat.bobPhase));
      boat.wakeMesh.scale.set(
        0.85 + movingFactor * 0.35,
        1,
        0.6 + movingFactor * (i === 3 ? 1.15 : 0.72)
      );

      if (boat.sailMesh) {
        boat.sailMesh.rotation.y = Math.PI / 2 + Math.sin(elapsed * 1.7 + boat.bobPhase) * 0.15;
      }

      // Churning whitewater stern spray & bow wave splash when cutting through crests!
      if (movingFactor > 0.2 && simMult > 0.1) {
        boat.wakeCooldown -= stepDt;
        if (boat.wakeCooldown <= 0) {
          boat.wakeCooldown = i === 3 ? 0.065 : 0.11;
          for (const ws of [-1, 1]) {
            spawnFx(
              _vA.x - _tan.x * (boat.halfLen * 0.82) + _side.x * ws * (boat.halfBeam * 0.6),
              waveHeaveY + 0.08,
              _vA.z - _tan.z * (boat.halfLen * 0.82) + _side.z * ws * (boat.halfBeam * 0.6),
              _side.x * ws * 0.72 - _tan.x * 0.28,
              0.12 + Math.random() * 0.12,
              _side.z * ws * 0.72 - _tan.z * 0.28,
              0.92,
              0.98,
              1.0,
              1.25,
              0.35
            );
          }
          // Extra sparkling bow splash when plunging into an oncoming wave crest!
          if (hBow > waveHeaveY + 0.04) {
            for (const ws of [-1, 1]) {
              spawnFx(
                _vA.x + _tan.x * (boat.halfLen * 0.88),
                hBow + 0.08,
                _vA.z + _tan.z * (boat.halfLen * 0.88),
                _side.x * ws * 0.95 + _tan.x * 0.3,
                0.55 + Math.random() * 0.35,
                _side.z * ws * 0.95 + _tan.z * 0.3,
                0.96,
                0.99,
                1.0,
                0.65,
                2.2
              );
            }
          }
        }
      }

      if (boat.hasFunnel && simMult > 0.1) {
        boat.steamCooldown -= stepDt;
        if (boat.steamCooldown <= 0) {
          boat.steamCooldown = 0.34;
          spawnFx(
            _vA.x - _tan.x * 0.35,
            waveHeaveY + 1.65,
            _vA.z - _tan.z * 0.35,
            (Math.random() - 0.5) * 0.2 + windStrength * 0.6,
            0.78 + Math.random() * 0.25,
            (Math.random() - 0.5) * 0.2,
            0.94,
            0.96,
            0.98,
            1.4,
            0
          );
        }
      }
    }

    // 5. Step Pooled Transport FX Particles (Zero-GC)
    const posAttr = fxGeo.attributes.position as THREE.BufferAttribute;
    const colAttr = fxGeo.attributes.color as THREE.BufferAttribute;
    for (let i = 0; i < fxMax; i++) {
      if (fxAge[i] >= fxLife[i]) continue;
      fxAge[i] += dt;
      const i3 = i * 3;
      if (fxAge[i] >= fxLife[i]) {
        fxPos[i3 + 1] = -999;
        continue;
      }
      fxVel[i3 + 1] -= fxGrav[i] * dt;
      fxPos[i3] += fxVel[i3] * dt;
      fxPos[i3 + 1] += fxVel[i3 + 1] * dt;
      fxPos[i3 + 2] += fxVel[i3 + 2] * dt;
      fxVel[i3] *= 1 - dt * 0.85;
      fxVel[i3 + 2] *= 1 - dt * 0.85;
    }
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
  };

  const dispose = () => {
    asphaltTex.dispose();
    runwayTex.dispose();
    dockPlankTex.dispose();
    const disposedGeos = new Set<THREE.BufferGeometry>();
    const disposedMats = new Set<THREE.Material>();
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).geometry) {
        const g = (obj as THREE.Mesh).geometry;
        if (!disposedGeos.has(g)) {
          disposedGeos.add(g);
          g.dispose();
        }
      }
      const m = (obj as THREE.Mesh).material;
      if (Array.isArray(m)) {
        m.forEach((mat) => {
          if (!disposedMats.has(mat)) {
            disposedMats.add(mat);
            mat.dispose();
          }
        });
      } else if (m && !disposedMats.has(m)) {
        disposedMats.add(m);
        m.dispose();
      }
    });
  };

  return { root, update, pushOutOfVehicles, dispose };
}
