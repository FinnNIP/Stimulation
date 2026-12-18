import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LANDMARKS } from '../sim/engine';
import { WorldState } from '../sim/types';
import {
  ArchitecturalBuildContext,
  buildCitizenRig,
  buildLandmarkModel,
  CitizenRig,
  getSharedOverheadEmotionMaterials,
} from './architecturalModels';
import { Civilization3DController, createCivilization3D } from './civilizationModels';
import { createValleyTextures, ValleyTextures } from './proceduralTextures';
import {
  createTransportSystem,
  distanceToRoadXZ,
  isInsideTransportHub,
  ROAD_BRIDGE_CENTER,
  TransportSystemController,
} from './transportSystem';

export type CameraPreset =
  | 'overview'
  | 'plaza'
  | 'bay'
  | 'airport'
  | 'harbor'
  | 'spaceport'
  | 'follow';

export interface SelectedCitizenOverlayFrame {
  visible: boolean;
  x: number;
  y: number;
  name: string;
  subtitle: string;
}

export interface ValleySceneCallbacks {
  getWorld: () => WorldState;
  getSelectedCitizenId: () => number | null;
  getDarkMode: () => boolean;
  onSelectCitizen: (id: number) => void;
  onStep: (dt: number) => void;
  onSelectedTagFrame: (frame: SelectedCitizenOverlayFrame) => void;
  onFollowChange?: (citizenId: number | null) => void;
}

// Convert grid coordinates (0..18, 0..18) to 3D world coordinates centered around (0, 0)
const GRID_CENTER = 9.0;
const GRID_SCALE = 2.35;
const _hairBaseColor = new THREE.Color();
const _hairSilverColor = new THREE.Color(0xe6ecf2);

// Pre-sampled river centerline in world XZ for smoothly carving the riverbed into the terrain
const RIVER_CONTROL_WORLD: Array<[number, number]> = [
  [(8.5 - GRID_CENTER) * GRID_SCALE, (1.0 - GRID_CENTER) * GRID_SCALE],
  [(8.2 - GRID_CENTER) * GRID_SCALE, (5.5 - GRID_CENTER) * GRID_SCALE],
  [(10.8 - GRID_CENTER) * GRID_SCALE, (9.2 - GRID_CENTER) * GRID_SCALE],
  [(14.0 - GRID_CENTER) * GRID_SCALE, (11.4 - GRID_CENTER) * GRID_SCALE],
  [(17.4 - GRID_CENTER) * GRID_SCALE, (12.8 - GRID_CENTER) * GRID_SCALE],
];

const RIVER_CURVE_2D = new THREE.CatmullRomCurve3(
  RIVER_CONTROL_WORLD.map(([x, z]) => new THREE.Vector3(x, 0, z))
);
const RIVER_SAMPLES: Array<[number, number]> = RIVER_CURVE_2D.getPoints(32).map((p) => [p.x, p.z]);

function distanceToRiverXZ(wx: number, wz: number): number {
  let minSq = 9999;
  for (let i = 0; i < RIVER_SAMPLES.length - 1; i++) {
    const ax = RIVER_SAMPLES[i][0];
    const az = RIVER_SAMPLES[i][1];
    const bx = RIVER_SAMPLES[i + 1][0];
    const bz = RIVER_SAMPLES[i + 1][1];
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

function baseTerrainHeightAt(wx: number, wz: number): number {
  const distFromCenter = Math.hypot(wx + 1.0, wz - 0.5);
  // Spacious valley island plateau (radius ~25.2u) with eastern turquoise bay & south-west airport peninsula
  const bayFactor = Math.max(0, (wx + wz * 0.34 - 20.5) / 8.5);
  const edgeDrop = Math.max(0, (distFromCenter - 25.0) / 7.2);
  const hills =
    Math.sin(wx * 0.12) * Math.cos(wz * 0.11) * 0.34 +
    Math.max(0, (-wx - wz - 14) * 0.075);
  let h = 0.72 + hills - bayFactor * 1.48 - edgeDrop * 1.65;

  // Dedicated smooth coastal peninsula shelf supporting the South-West Airport & Connector Avenue
  const apDx = Math.abs(wx - -4.0);
  const apDz = wz - 31.5;
  if (apDx < 22.5 && apDz > -13.5 && apDz < 12.5) {
    const fx = THREE.MathUtils.clamp(1 - Math.max(0, apDx - 17.5) / 5.0, 0, 1);
    const fz =
      apDz < 0
        ? THREE.MathUtils.clamp(1 - Math.max(0, -apDz - 8.5) / 5.0, 0, 1)
        : THREE.MathUtils.clamp(1 - Math.max(0, apDz - 8.2) / 4.3, 0, 1);
    const shelf = fx * fz;
    const smoothShelf = shelf * shelf * (3 - 2 * shelf);
    h = Math.max(h, THREE.MathUtils.lerp(h, 0.76, smoothShelf));
  }
  return Math.max(-0.85, Math.min(2.75, h));
}

export function gridToWorld(gx: number, gy: number, out: THREE.Vector3): THREE.Vector3 {
  const wx = (gx - GRID_CENTER) * GRID_SCALE;
  const wz = (gy - GRID_CENTER) * GRID_SCALE;
  out.set(wx, groundHeightAt(wx, wz), wz);
  return out;
}

export function groundHeightAt(wx: number, wz: number): number {
  const baseH = baseTerrainHeightAt(wx, wz);
  if (baseH < 0.08) return baseH;
  // Smoothly carve a natural shallow stream bed along the valley river!
  const rDist = distanceToRiverXZ(wx, wz);
  if (rDist < 2.25) {
    const t = Math.max(0, Math.min(1, (2.25 - rDist) / 1.55));
    const smooth = t * t * (3 - 2 * t);
    // Keep bridge deck area shallow enough for citizens crossing seamlessly
    const carve = smooth * 0.46;
    return Math.max(-0.15, baseH - carve);
  }
  return baseH;
}

function makeSeededRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Helper to create a soft organic vertex-colored multi-puff tree canopy (1 single draw call!)
function createSculptedBroadleafCanopyGeometry(): THREE.BufferGeometry {
  const specs: Array<[number, number, number, number, number]> = [
    [0, 1.88, 0, 0.92, 0.92],
    [-0.52, 1.64, 0.34, 0.66, 0.84],
    [0.54, 1.66, -0.26, 0.68, 0.86],
    [0.06, 2.38, 0.08, 0.64, 1.06],
    [-0.22, 1.72, -0.48, 0.58, 0.85],
  ];
  const parts: THREE.BufferGeometry[] = [];
  const col = new THREE.Color();

  for (const [ox, oy, oz, rad, shadeBias] of specs) {
    const g = new THREE.IcosahedronGeometry(rad, 1);
    const nonIdx = g.index ? g.toNonIndexed() : g;
    nonIdx.translate(ox, oy, oz);
    const pos = nonIdx.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const py = pos.getY(i);
      // Warm sunlit top -> rich cool shaded underside (eliminates flat plastic ball look!)
      const hNorm = Math.max(0, Math.min(1, (py - 1.1) / 1.9));
      const brightness = (0.72 + hNorm * 0.36) * shadeBias;
      col.setRGB(brightness, brightness * (0.98 + hNorm * 0.03), brightness * (0.95 + (1 - hNorm) * 0.08));
      colors[i * 3] = Math.min(1.12, col.r);
      colors[i * 3 + 1] = Math.min(1.12, col.g);
      colors[i * 3 + 2] = Math.min(1.12, col.b);
    }
    nonIdx.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    parts.push(nonIdx);
  }
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  merged.computeVertexNormals();
  return merged;
}

// Helper to create a layered 3-tier alpine pine canopy (1 single draw call!)
function createPineCanopyGeometry(): THREE.BufferGeometry {
  const tiers: Array<[number, number, number, number]> = [
    [1.05, 1.15, 1.38, 0.82],
    [0.82, 1.05, 2.02, 0.94],
    [0.54, 0.92, 2.58, 1.08],
  ];
  const parts: THREE.BufferGeometry[] = [];
  for (const [r, h, y, bright] of tiers) {
    const g = new THREE.ConeGeometry(r, h, 7);
    const nonIdx = g.index ? g.toNonIndexed() : g;
    nonIdx.translate(0, y, 0);
    const pos = nonIdx.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const py = pos.getY(i);
      const t = Math.max(0, Math.min(1, (py - (y - h * 0.5)) / h));
      const b = bright * (0.78 + t * 0.28);
      colors[i * 3] = b * 0.94;
      colors[i * 3 + 1] = b;
      colors[i * 3 + 2] = b * 0.98;
    }
    nonIdx.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    parts.push(nonIdx);
  }
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  merged.computeVertexNormals();
  return merged;
}

// Lightweight vertex shader wind sway for instanced trees, pines, wildflowers & grass tufts
function applyFoliageWindShader(
  mat: THREE.MeshStandardMaterial,
  uniforms: { uWindTime: { value: number }; uWindStrength: { value: number } },
  baseY: number,
  swayScale: number
) {
  mat.customProgramCacheKey = () => `foliage-wind-${baseY.toFixed(2)}-${swayScale.toFixed(2)}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = uniforms.uWindTime;
    shader.uniforms.uWindStrength = uniforms.uWindStrength;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uWindTime;
        uniform float uWindStrength;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float hMask = max(0.0, position.y - ${baseY.toFixed(2)});
        #ifdef USE_INSTANCING
        float windPhase = instanceMatrix[3][0] * 0.38 + instanceMatrix[3][2] * 0.31;
        #else
        float windPhase = 0.0;
        #endif
        float primaryWave = sin(uWindTime * 1.45 + windPhase);
        float gustWave = cos(uWindTime * 2.55 + windPhase * 1.7) * 0.38;
        float swayAmt = (primaryWave + gustWave) * uWindStrength * ${swayScale.toFixed(3)} * hMask;
        transformed.x += swayAmt;
        transformed.z += swayAmt * 0.42;
        `
      );
  };
}

// Pre-allocated scratch math helpers (Zero GC in render loop)
const _vec3 = new THREE.Vector3();
const _vec3b = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _followTargetOffset = new THREE.Vector3(0, 1.15, 0);
const _followCamOffset = new THREE.Vector3(9.2, 8.6, 10.2);
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _flatRotX = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
const _scale = new THREE.Vector3();
const _color = new THREE.Color();
const _zenithTarget = new THREE.Color();
const _horizonTarget = new THREE.Color();
const _bottomTarget = new THREE.Color();
const _sunGlowTarget = new THREE.Color();
const _sunColorTarget = new THREE.Color();
const _hemiSkyTarget = new THREE.Color();
const _hemiGroundTarget = new THREE.Color();
const _ambientTarget = new THREE.Color();
const _rimColorTarget = new THREE.Color();
const _fogParticleTarget = new THREE.Color();
const _terrainTarget = new THREE.Color();
const _cloudTarget = new THREE.Color();
const _snowLow = new THREE.Color(0xc8dce8);
const _snowHigh = new THREE.Color(0xf0f6fa);

const RAIN_STREAK_COUNT = 1150;
const RAIN_FINE_COUNT = 520;
const RAIN_SPLASH_COUNT = 120;
const RAIN_MIST_COUNT = 135;
const SNOW_MAIN_COUNT = 1350;
const SNOW_FLURRY_COUNT = 340;
const LIGHT_SNOW_COUNT = 380;
const SNOW_DRIFT_COUNT = 130;
const VALLEY_FOG_COUNT = 230;
const MID_FOG_COUNT = 140;
const HIGH_FOG_COUNT = 120;
const FOG_DROPLET_COUNT = 260;
const SUN_MOTE_COUNT = 110;
const BUTTERFLY_COUNT = 26;
const SMOKE_PUFF_COUNT = 26;

interface SplashState {
  x: number;
  y: number;
  z: number;
  age: number;
  life: number;
}

interface CloudActor {
  group: THREE.Group;
  baseY: number;
  speed: number;
  phase: number;
}

interface BirdActor {
  group: THREE.Group;
  wingL: THREE.Mesh;
  wingR: THREE.Mesh;
  orbitRadiusX: number;
  orbitRadiusZ: number;
  centerX: number;
  centerZ: number;
  baseY: number;
  speed: number;
  phase: number;
}

interface ButterflyState {
  cx: number;
  cz: number;
  baseY: number;
  radius: number;
  speed: number;
  phase: number;
}

interface SmokePuffState {
  chimneyIndex: number;
  age: number;
  life: number;
  driftX: number;
  driftZ: number;
}

interface ValleyAnimalActor {
  kind: 'sheep' | 'chicken' | 'dog' | 'cat';
  group: THREE.Group;
  head: THREE.Object3D;
  tail?: THREE.Object3D;
  homeX: number;
  homeZ: number;
  radius: number;
  speed: number;
  phase: number;
}

interface CompanionPetRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  tail: THREE.Object3D;
  head: THREE.Object3D;
  legs: THREE.Mesh[];
  type: 'Chó' | 'Mèo';
  colorHex: string;
  wx: number;
  wz: number;
  heading: number;
  initialized: boolean;
}

const SHARED_PET_GEO = {
  shadow: new THREE.PlaneGeometry(0.58, 0.58),
  dogBody: new THREE.CapsuleGeometry(0.115, 0.22, 4, 8),
  dogHead: new THREE.SphereGeometry(0.115, 10, 8),
  dogMuzzle: new THREE.SphereGeometry(0.062, 8, 6),
  dogEar: new THREE.CapsuleGeometry(0.032, 0.075, 3, 6),
  dogTail: new THREE.CapsuleGeometry(0.024, 0.14, 3, 6),
  dogCollar: new THREE.TorusGeometry(0.088, 0.018, 5, 10),
  catBody: new THREE.CapsuleGeometry(0.09, 0.2, 4, 8),
  catHead: new THREE.SphereGeometry(0.102, 10, 8),
  catEar: new THREE.ConeGeometry(0.042, 0.085, 4),
  catTail: new THREE.CapsuleGeometry(0.019, 0.2, 3, 6),
  leg: new THREE.CylinderGeometry(0.025, 0.022, 0.14, 6),
  eye: new THREE.SphereGeometry(0.017, 6, 4),
  nose: new THREE.SphereGeometry(0.016, 6, 4),
};

const SHARED_PET_MAT = {
  eye: new THREE.MeshBasicMaterial({ color: 0x1b1514 }),
  nose: new THREE.MeshStandardMaterial({ color: 0x261d1c, roughness: 0.4 }),
  catNose: new THREE.MeshStandardMaterial({ color: 0xeb98a0, roughness: 0.5 }),
  muzzleLight: new THREE.MeshStandardMaterial({ color: 0xf7eee2, roughness: 0.85 }),
  collarRed: new THREE.MeshStandardMaterial({ color: 0xd94e45, roughness: 0.65 }),
  collarTeal: new THREE.MeshStandardMaterial({ color: 0x2a8f7b, roughness: 0.65 }),
};

function buildCompanionPetRig(
  type: 'Chó' | 'Mèo',
  colorHex: string,
  shadowMat: THREE.MeshBasicMaterial
): CompanionPetRig {
  const root = new THREE.Group();
  const shadow = new THREE.Mesh(SHARED_PET_GEO.shadow, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.022;
  root.add(shadow);

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const furMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(colorHex || (type === 'Chó' ? '#c98e52' : '#e09a56')),
    roughness: 0.86,
  });

  const legs: THREE.Mesh[] = [];
  const legOffsets: Array<[number, number]> =
    type === 'Chó'
      ? [
          [-0.075, 0.11],
          [0.075, 0.11],
          [-0.075, -0.11],
          [0.075, -0.11],
        ]
      : [
          [-0.058, 0.095],
          [0.058, 0.095],
          [-0.058, -0.095],
          [0.058, -0.095],
        ];
  for (const [lx, lz] of legOffsets) {
    const leg = new THREE.Mesh(SHARED_PET_GEO.leg, furMat);
    leg.position.set(lx, 0.09, lz);
    bodyGroup.add(leg);
    legs.push(leg);
  }

  const head = new THREE.Group();
  const tail = new THREE.Group();

  if (type === 'Chó') {
    const torso = new THREE.Mesh(SHARED_PET_GEO.dogBody, furMat);
    torso.rotation.x = Math.PI / 2;
    torso.position.set(0, 0.2, 0);
    torso.castShadow = true;
    bodyGroup.add(torso);

    const collar = new THREE.Mesh(SHARED_PET_GEO.dogCollar, SHARED_PET_MAT.collarRed);
    collar.position.set(0, 0.26, 0.145);
    collar.rotation.x = Math.PI * 0.35;
    bodyGroup.add(collar);

    head.position.set(0, 0.31, 0.19);
    const skull = new THREE.Mesh(SHARED_PET_GEO.dogHead, furMat);
    head.add(skull);
    const muzzle = new THREE.Mesh(SHARED_PET_GEO.dogMuzzle, SHARED_PET_MAT.muzzleLight);
    muzzle.position.set(0, -0.025, 0.095);
    muzzle.scale.set(1.0, 0.85, 1.15);
    head.add(muzzle);
    const nose = new THREE.Mesh(SHARED_PET_GEO.nose, SHARED_PET_MAT.nose);
    nose.position.set(0, -0.005, 0.155);
    head.add(nose);

    const earL = new THREE.Mesh(SHARED_PET_GEO.dogEar, furMat);
    earL.position.set(-0.098, 0.02, -0.01);
    earL.rotation.z = 0.32;
    const earR = earL.clone();
    earR.position.x = 0.098;
    earR.rotation.z = -0.32;
    head.add(earL, earR);

    const eyeL = new THREE.Mesh(SHARED_PET_GEO.eye, SHARED_PET_MAT.eye);
    eyeL.position.set(-0.048, 0.028, 0.092);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.048;
    head.add(eyeL, eyeR);
    bodyGroup.add(head);

    tail.position.set(0, 0.24, -0.19);
    const tailMesh = new THREE.Mesh(SHARED_PET_GEO.dogTail, furMat);
    tailMesh.position.set(0, 0.075, -0.045);
    tailMesh.rotation.x = -0.65;
    tail.add(tailMesh);
    bodyGroup.add(tail);
  } else {
    const torso = new THREE.Mesh(SHARED_PET_GEO.catBody, furMat);
    torso.rotation.x = Math.PI / 2;
    torso.position.set(0, 0.18, 0);
    torso.castShadow = true;
    bodyGroup.add(torso);

    const collar = new THREE.Mesh(SHARED_PET_GEO.dogCollar, SHARED_PET_MAT.collarTeal);
    collar.scale.setScalar(0.84);
    collar.position.set(0, 0.23, 0.13);
    collar.rotation.x = Math.PI * 0.35;
    bodyGroup.add(collar);

    head.position.set(0, 0.275, 0.17);
    const skull = new THREE.Mesh(SHARED_PET_GEO.catHead, furMat);
    head.add(skull);
    const nose = new THREE.Mesh(SHARED_PET_GEO.nose, SHARED_PET_MAT.catNose);
    nose.scale.setScalar(0.8);
    nose.position.set(0, -0.01, 0.102);
    head.add(nose);

    const earL = new THREE.Mesh(SHARED_PET_GEO.catEar, furMat);
    earL.position.set(-0.062, 0.095, -0.005);
    earL.rotation.z = 0.22;
    const earR = earL.clone();
    earR.position.x = 0.062;
    earR.rotation.z = -0.22;
    head.add(earL, earR);

    const eyeL = new THREE.Mesh(SHARED_PET_GEO.eye, SHARED_PET_MAT.eye);
    eyeL.position.set(-0.042, 0.018, 0.086);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.042;
    head.add(eyeL, eyeR);
    bodyGroup.add(head);

    tail.position.set(0, 0.21, -0.17);
    const tailMesh = new THREE.Mesh(SHARED_PET_GEO.catTail, furMat);
    tailMesh.position.set(0, 0.11, -0.035);
    tailMesh.rotation.x = -0.28;
    tail.add(tailMesh);
    bodyGroup.add(tail);
  }

  return {
    root,
    bodyGroup,
    tail,
    head,
    legs,
    type,
    colorHex,
    wx: 0,
    wz: 0,
    heading: 0,
    initialized: false,
  };
}

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class ValleySceneController {
  private container: HTMLElement;
  private callbacks: ValleySceneCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private textures: ValleyTextures;

  // Sky & Celestial Actors
  private skyDomeMat!: THREE.ShaderMaterial;
  private sunOrb!: THREE.Group;
  private moonOrb!: THREE.Group;
  private clouds: CloudActor[] = [];
  private cloudMat!: THREE.MeshStandardMaterial;

  // Lighting & Atmosphere
  private ambientLight!: THREE.AmbientLight;
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private moonRimLight!: THREE.DirectionalLight;
  private villageLights: THREE.PointLight[] = [];
  private fog!: THREE.FogExp2;

  // Terrain, Water & Scenic Props
  private terrainMat!: THREE.MeshStandardMaterial;
  private waterMesh!: THREE.Mesh;
  private oceanShaderUniforms: { uTime: { value: number } } = { uTime: { value: 0 } };
  private windUniforms: { uWindTime: { value: number }; uWindStrength: { value: number } } = {
    uWindTime: { value: 0 },
    uWindStrength: { value: 0.095 },
  };
  private riverMat!: THREE.MeshStandardMaterial;
  private sailboat: THREE.Group | null = null;
  private citizenWorldPositions: Array<{ x: number; z: number }> = [];

  // Multi-layered Instanced Forest
  private broadleafInstanced!: THREE.InstancedMesh;
  private broadleafSnowInstanced!: THREE.InstancedMesh;
  private broadleafIsBlossom: boolean[] = [];
  private broadleafColorsBase: THREE.Color[] = [];
  private pineInstanced!: THREE.InstancedMesh;

  // Living World Creatures, Livestock, Companion Pets & Smoke
  private birds: BirdActor[] = [];
  private valleyAnimals: ValleyAnimalActor[] = [];
  private butterflyMesh!: THREE.InstancedMesh;
  private butterflyStates: ButterflyState[] = [];
  private smokePoints!: THREE.Points;
  private smokeStates: SmokePuffState[] = [];
  private chimneyWorldPos: THREE.Vector3[] = [];

  // Rich Weather & Atmospheric Particle Systems (1 draw call each, smoothly cross-faded!)
  private rainLines!: THREE.LineSegments;
  private rainSpeeds!: Float32Array;
  private rainLengths!: Float32Array;
  private rainFineLines!: THREE.LineSegments;
  private rainFineSpeeds!: Float32Array;
  private rainFineLengths!: Float32Array;
  private rainSplashes!: THREE.InstancedMesh;
  private splashStates: SplashState[] = [];
  private rainMistPoints!: THREE.Points;
  private rainMistDrifts!: Float32Array;

  private snowPoints!: THREE.Points;
  private snowSpeeds!: Float32Array;
  private snowPhases!: Float32Array;
  private snowFlurryPoints!: THREE.Points;
  private snowFlurrySpeeds!: Float32Array;
  private lightSnowPoints!: THREE.Points;
  private lightSnowSpeeds!: Float32Array;
  private lightSnowPhases!: Float32Array;
  private snowDriftPoints!: THREE.Points;
  private snowDriftSpeeds!: Float32Array;
  private snowDriftBaseY!: Float32Array;

  private valleyFogPoints!: THREE.Points;
  private shootingStars: Array<{
    mesh: THREE.Mesh;
    pos: THREE.Vector3;
    vel: THREE.Vector3;
    life: number;
    maxLife: number;
    cooldown: number;
  }> = [];
  private skyLanterns: Array<{
    mesh: THREE.Mesh;
    baseX: number;
    baseZ: number;
    y: number;
    speed: number;
    phase: number;
  }> = [];
  private valleyFogDrifts!: Float32Array;
  private valleyFogBaseY!: Float32Array;
  private midFogPoints!: THREE.Points;
  private midFogDrifts!: Float32Array;
  private midFogBaseY!: Float32Array;
  private highFogPoints!: THREE.Points;
  private highFogDrifts!: Float32Array;
  private fogDropletPoints!: THREE.Points;
  private fogDropletPhases!: Float32Array;

  // Smooth exponential blend weights for seamless weather particle transitions
  private rainBlend = 0;
  private snowBlend = 0;
  private fogBlend = 0;

  private sunMotePoints!: THREE.Points;
  private fireflyPoints!: THREE.Points;
  private starPoints!: THREE.Points;

  // Celebratory 3D Fireworks system (zero per-frame GC allocations)
  private fireworkSparkPoints!: THREE.Points;
  private fireworkRocketPoints!: THREE.Points;
  private fireworkFlashLight!: THREE.PointLight;
  private readonly fwMaxSparks = 840;
  private readonly fwMaxRockets = 10;
  private fwSparkPos!: Float32Array;
  private fwSparkVel!: Float32Array;
  private fwSparkCol!: Float32Array;
  private fwSparkBaseCol!: Float32Array;
  private fwSparkLife!: Float32Array;
  private fwSparkMaxLife!: Float32Array;
  private fwSparkDrag!: Float32Array;
  private fwSparkCursor = 0;
  private fwRocketPos!: Float32Array;
  private fwRocketVel!: Float32Array;
  private fwRocketCol!: Float32Array;
  private fwRocketTargetY!: Float32Array;
  private fwRocketActive!: Uint8Array;
  private fwRocketPalette!: Uint8Array;
  private fwRocketTrailAccum!: Float32Array;
  private fwPlazaOrigin = new THREE.Vector3(0, 0, 0);
  private lastFireworksBurstSeq = 0;
  private fwNextLaunchIn = 0;
  private fwFlashIntensity = 0;

  // Living Citizen Activity Micro-FX Particle Pool (splashes, watering droplets, sparks, steam, music, dust — zero GC)
  private activityFxPoints!: THREE.Points;
  private readonly actFxMax = 360;
  private actFxPos!: Float32Array;
  private actFxVel!: Float32Array;
  private actFxCol!: Float32Array;
  private actFxBaseCol!: Float32Array;
  private actFxLife!: Float32Array;
  private actFxMaxLife!: Float32Array;
  private actFxGravity!: Float32Array;
  private actFxCursor = 0;

  // Dirty-state caches to eliminate unnecessary per-frame GPU buffer/uniform updates
  private lastSeasonIndex = -1;
  private lastSnowCover = -1;
  private lastNightStrength = -1;
  private lastAlgaeUnlocked = false;
  private lastSunBucket = -999;

  private buildCtx!: ArchitecturalBuildContext;
  private civilization3D!: Civilization3DController;
  private transportSystem!: TransportSystemController;
  private citizenRigs = new Map<number, CitizenRig>();
  private companionPets = new Map<number, CompanionPetRig>();
  private hitProxies: THREE.Object3D[] = [];
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();

  private activeCameraGoal: { pos: THREE.Vector3; target: THREE.Vector3 } | null = null;
  private followSelected = false;
  private followTargetId: number | null = null;
  private followPrevPos = new THREE.Vector3();
  private followHasPrev = false;

  private frameId = 0;
  private lastTime = performance.now();
  private elapsed = 0;
  private slowFrameStreak = 0;
  private qualityDegraded = false;
  private disposed = false;

  // Reusable single object for zero-GC 60 FPS selected-citizen tag projection
  private tagFrame: SelectedCitizenOverlayFrame = {
    visible: false,
    x: 0,
    y: 0,
    name: '',
    subtitle: '',
  };

  private pointerDownPos = { x: 0, y: 0 };

  constructor(container: HTMLElement, callbacks: ValleySceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5)
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x9bdaf5);
    this.fog = new THREE.FogExp2(0xc4ebfa, 0.0082);
    this.scene.fog = this.fog;

    // Studio IBL for subtle natural reflections — dynamically scaled by time of day so night is cozy, NOT washed out!
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.55;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.4, 260);
    this.camera.position.set(22, 18.5, 24);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.maxPolarAngle = Math.PI * 0.46;
    this.controls.minPolarAngle = 0.22;
    this.controls.minDistance = 4.6;
    this.controls.maxDistance = 86;
    this.controls.target.set(0, 1.2, 0);
    this.controls.update();

    this.controls.addEventListener('start', () => {
      // Cancel automatic fly-in tween when user manually orbits/zooms,
      // while keeping Follow-Cam locked so they can orbit around the person they're tracking!
      this.activeCameraGoal = null;
    });

    this.textures = createValleyTextures(this.renderer);

    const citizenShadowMat = new THREE.MeshBasicMaterial({
      map: this.textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.48,
    });
    const citizenFaceMats = this.textures.citizenFaceVariants.map(
      (faceTex) =>
        new THREE.MeshStandardMaterial({
          map: faceTex,
          roughness: 0.62,
          metalness: 0.0,
        })
    );
    const citizenFaceMat = citizenFaceMats[0];

    this.buildCtx = {
      textures: this.textures,
      isSoftwareGl: this.isSoftwareGl,
      citizenShadowMat,
      citizenFaceMat,
      citizenFaceMats,
      windowMaterials: [],
      snowCapMeshes: [],
      lanternMaterials: [],
      warmHaloMaterials: [],
      turbineRotors: [],
      ballotBeaconMeshes: [],
      chimneyAnchors: [],
    };

    this.buildSkyDomeAndCelestials();
    this.setupLighting();
    this.buildTerrainAndOcean();
    this.buildDistantMountains();
    this.buildRiverBridgeAndPier();
    this.buildPathways();
    this.buildVillageDecor();
    this.buildLandmarks();
    this.buildSolarpunkResidences();
    this.civilization3D = createCivilization3D(groundHeightAt);
    this.scene.add(this.civilization3D.root);
    this.transportSystem = createTransportSystem({
      groundHeightAt,
      distanceToRiverXZ,
      softGlowTex: this.textures.softGlowTex,
      maxAniso: Math.min(8, this.renderer.capabilities.getMaxAnisotropy()),
      castShadow: !this.isSoftwareGl,
    });
    this.scene.add(this.transportSystem.root);
    this.buildInstancedForestAndMeadow();
    this.buildLivingCreaturesAndClouds();
    this.buildValleyAnimals();
    this.buildAtmosphereParticles();
    this.buildSeasonalSkyMagic();

    // Post-processing Bloom pipeline (Hardware GPU only — ethereal Solarpunk glow without software lag!)
    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      this.composer.setSize(width, height);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, Math.floor(width / 2)), Math.max(1, Math.floor(height / 2))),
        0.26, // strength — dynamically modulated for day/sunset/night
        0.58, // dreamy soft radius
        0.84 // selective threshold so highlights & lanterns glow without washing out greens
      );
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    }

    this.syncCitizens(this.callbacks.getWorld(), 0);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.lastTime = performance.now();
    this.tick();
  }

  private buildSkyDomeAndCelestials() {
    // 1. 4-Season Atmospheric Sky Dome GLSL Shader (Seasonal Gradient + Warm Horizon Band + Winter Aurora Borealis!)
    this.skyDomeMat = new THREE.ShaderMaterial({
      uniforms: {
        uZenithColor: { value: new THREE.Color(0x3b8eea) },
        uHorizonColor: { value: new THREE.Color(0xc5ecff) },
        uBottomColor: { value: new THREE.Color(0x98d6e8) },
        uSunDir: { value: new THREE.Vector3(0.5, 0.7, 0.3).normalize() },
        uSunGlowColor: { value: new THREE.Color(0xfff1c4) },
        uSunGlowStrength: { value: 0.45 },
        uTime: { value: 0 },
        uSkyCurve: { value: 0.55 },
        uHorizonWarmth: { value: 0.14 },
        uHorizonWarmColor: { value: new THREE.Color(0xffe1b5) },
        uAuroraStrength: { value: 0.0 },
      },
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uZenithColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uBottomColor;
        uniform vec3 uSunDir;
        uniform vec3 uSunGlowColor;
        uniform float uSunGlowStrength;
        uniform float uTime;
        uniform float uSkyCurve;
        uniform float uHorizonWarmth;
        uniform vec3 uHorizonWarmColor;
        uniform float uAuroraStrength;
        varying vec3 vWorldDir;

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = dir.y;
          vec3 sky = h >= 0.0
            ? mix(uHorizonColor, uZenithColor, pow(clamp(h, 0.0, 1.0), uSkyCurve))
            : mix(uHorizonColor, uBottomColor, clamp(-h * 3.0, 0.0, 1.0));

          // Seasonal atmospheric horizon band (golden-apricot autumn/summer warmth or spring blossom glow)
          float horizonBand = pow(1.0 - clamp(abs(h), 0.0, 1.0), 4.2);
          sky = mix(sky, uHorizonWarmColor, horizonBand * clamp(uHorizonWarmth, 0.0, 0.65));

          // Radiant sun/moon scatter halo
          float sunAmt = max(0.0, dot(dir, normalize(uSunDir)));
          float halo = pow(sunAmt, 9.0) * 0.45 + pow(sunAmt, 60.0) * 0.68;
          sky += uSunGlowColor * halo * uSunGlowStrength;

          // Shimmering Winter Night Aurora Borealis curtains high in the sky
          if (uAuroraStrength > 0.01 && h > 0.08) {
            float bandMask = smoothstep(0.10, 0.34, h) * (1.0 - smoothstep(0.55, 0.88, h));
            float waveA = sin(dir.x * 6.5 + dir.z * 3.2 + uTime * 0.34);
            float waveB = cos(dir.x * 3.4 - dir.z * 6.0 - uTime * 0.24);
            float curtain = pow(max(0.0, 0.5 + 0.5 * sin((dir.x * 5.0 + waveA * 1.4) * 1.8)), 3.2);
            float ribbon = smoothstep(0.18, 0.85, curtain * (0.55 + 0.45 * waveB));
            vec3 auroraCol = mix(vec3(0.16, 0.92, 0.66), vec3(0.46, 0.42, 0.96), clamp((h - 0.16) * 2.1, 0.0, 1.0));
            sky += auroraCol * ribbon * bandMask * uAuroraStrength * 0.62;
          }

          gl_FragColor = vec4(sky, 1.0);
        }
      `,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(180, 24, 16), this.skyDomeMat);
    skyMesh.renderOrder = -10;
    this.scene.add(skyMesh);

    // 2. Radiant Sun Orb + Soft Corona
    this.sunOrb = new THREE.Group();
    const sunCore = new THREE.Mesh(
      new THREE.SphereGeometry(4.4, 14, 10),
      new THREE.MeshBasicMaterial({ color: 0xfff8d6, fog: false })
    );
    const sunHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.textures.softGlowTex,
        color: 0xffd77a,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    sunHalo.scale.set(24, 24, 1);
    this.sunOrb.add(sunCore, sunHalo);
    this.scene.add(this.sunOrb);

    // 3. Serene Luminous Moon Orb + Silvery Halo
    this.moonOrb = new THREE.Group();
    const moonCore = new THREE.Mesh(
      new THREE.SphereGeometry(3.4, 14, 10),
      new THREE.MeshBasicMaterial({ color: 0xf4f8ff, fog: false })
    );
    const moonHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.textures.softGlowTex,
        color: 0x9fc8ff,
        transparent: true,
        opacity: 0.62,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    moonHalo.scale.set(19, 19, 1);
    this.moonOrb.add(moonCore, moonHalo);
    this.scene.add(this.moonOrb);
  }

  private setupLighting() {
    // Dedicated subtle AmbientLight tinted by day-night phase so shadows stay cool & sculptural, never flat
    this.ambientLight = new THREE.AmbientLight(0x88b4d8, 0.16);
    this.scene.add(this.ambientLight);

    // Sky-to-ground HemisphereLight tuned lower than key light for crisp sunlit highlight vs shadow contrast
    this.hemiLight = new THREE.HemisphereLight(0xbce6ff, 0x4f7d44, 0.62);
    this.hemiLight.position.set(0, 50, 0);
    this.scene.add(this.hemiLight);

    // Precision High-Definition Shadow-Casting Sun/Moon Key Light
    this.sunLight = new THREE.DirectionalLight(0xfff0cc, 2.55);
    this.sunLight.position.set(28, 34, 18);
    this.sunLight.target.position.set(0, 0.5, 0);
    this.scene.add(this.sunLight.target);

    this.sunLight.castShadow = !this.isSoftwareGl;
    const shadowRes = this.isSoftwareGl ? 512 : 2048;
    this.sunLight.shadow.mapSize.set(shadowRes, shadowRes);
    const d = 23.5; // Tightly fitted to playable valley for maximum shadow texel sharpness
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 6;
    this.sunLight.shadow.camera.far = 84;
    this.sunLight.shadow.camera.updateProjectionMatrix();
    this.sunLight.shadow.radius = 2.6;
    this.sunLight.shadow.bias = -0.00035;
    this.sunLight.shadow.normalBias = 0.022;
    this.sunLight.shadow.intensity = 1.0;
    this.scene.add(this.sunLight);

    // Cool atmospheric rim light opposite the sun for crisp 3D silhouette separation
    this.moonRimLight = new THREE.DirectionalLight(0x8ebde8, 0.34);
    this.moonRimLight.position.set(-28, 22, -24);
    this.scene.add(this.moonRimLight);

    // 3 Cozy Warm Amber Village PointLights (shadowless = zero GPU shadow overhead!)
    // They glow gently at dusk & night to bathe the Plaza and cottage clusters in golden lamplight!
    const lampHubs = ['plaza', 'home_west', 'home_east'];
    for (const hubId of lampHubs) {
      const lm = LANDMARKS.find((l) => l.id === hubId);
      if (!lm) continue;
      const p = gridToWorld(lm.gx, lm.gy, new THREE.Vector3());
      const pt = new THREE.PointLight(0xffb85c, 0, 17, 1.75);
      pt.position.set(p.x, p.y + 3.1, p.z);
      this.scene.add(pt);
      this.villageLights.push(pt);
    }
  }

  private buildTerrainAndOcean() {
    // Spacious undulating island terrain with carved natural riverbed & coastal peninsula
    const segs = this.isSoftwareGl ? 56 : 84;
    const geo = new THREE.PlaneGeometry(108, 108, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = groundHeightAt(x, z);
      pos.setY(i, y);

      const rDist = distanceToRiverXZ(x, z);
      if (y < 0.18) {
        // Warm golden coastal beach sand
        _color.setHex(0xebd2a0);
      } else if (rDist < 1.85 && y < 0.72) {
        // Soft mossy riverbed pebbles & sand bank
        const t = Math.max(0, Math.min(1, (1.85 - rDist) / 1.1));
        _color.setHex(0x88c764).lerp(new THREE.Color(0xcab98c), t * 0.72);
      } else if (y > 1.52) {
        // Lush emerald forest hillside
        _color.setHex(0x63a654);
      } else {
        // Sunlit vibrant meadow green with gentle organic mottling
        const sunPatch = 0.5 + 0.5 * Math.sin(x * 0.22 + z * 0.17);
        _color.setHex(0x7ac25d).lerp(new THREE.Color(0x98d168), sunPatch * 0.45);
      }
      colors[i * 3] = _color.r;
      colors[i * 3 + 1] = _color.g;
      colors[i * 3 + 2] = _color.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    this.terrainMat = new THREE.MeshStandardMaterial({
      map: this.textures.grassMap,
      bumpMap: this.textures.grassBump,
      bumpScale: 0.1,
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.0,
    });
    const terrain = new THREE.Mesh(geo, this.terrainMat);
    terrain.receiveShadow = true;
    this.scene.add(terrain);

    // REAL 3D ANIMATED OCEAN SURFACE (Subdivided 96x96 Gerstner-style rolling swells synced with boat physics!)
    const oceanSegs = this.isSoftwareGl ? 56 : 96;
    const oceanGeo = new THREE.PlaneGeometry(280, 280, oceanSegs, oceanSegs);
    oceanGeo.rotateX(-Math.PI / 2);
    const oceanMat = new THREE.MeshStandardMaterial({
      color: 0x2ba9c4,
      bumpMap: this.textures.waterBump,
      bumpScale: 0.22,
      roughness: 0.18,
      metalness: 0.32,
      transparent: true,
      opacity: 0.95,
    });

    const oceanUniforms = this.oceanShaderUniforms;
    oceanMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = oceanUniforms.uTime;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uTime;
          varying vec3 vOceanWorldPos;
          varying float vWaveCrest;
          float sampleOceanWave(vec2 xz, float t) {
            float d = length(xz + vec2(1.5, -1.5));
            float openFactor = clamp((d - 19.0) / 8.5, 0.28, 1.0);
            float w1 = sin(xz.x * 0.24 + xz.y * 0.14 + t * 1.45) * 0.135;
            float w2 = sin(xz.x * -0.15 + xz.y * 0.31 - t * 1.12) * 0.085;
            float w3 = cos(xz.x * 0.42 - xz.y * 0.28 + t * 2.05) * 0.042;
            return (w1 + w2 + w3) * openFactor;
          }`
        )
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
          vec3 wPosN = (modelMatrix * vec4(position, 1.0)).xyz;
          float hC = sampleOceanWave(wPosN.xz, uTime);
          float hX = sampleOceanWave(wPosN.xz + vec2(0.55, 0.0), uTime);
          float hZ = sampleOceanWave(wPosN.xz + vec2(0.0, 0.55), uTime);
          objectNormal = normalize(vec3((hC - hX) * 2.3, 1.0, (hC - hZ) * 2.3));`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vec3 wPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
          float waveDisp = sampleOceanWave(wPos.xz, uTime);
          transformed.y += waveDisp;
          vOceanWorldPos = vec3(wPos.x, wPos.y + waveDisp, wPos.z);
          vWaveCrest = waveDisp;`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uTime;
          varying vec3 vOceanWorldPos;
          varying float vWaveCrest;`
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          // Smooth turquoise lagoon gradient near expanded island -> deep sapphire ocean further out
          float dist = length(vOceanWorldPos.xz + vec2(1.5, -1.5));
          float shallow = 1.0 - smoothstep(20.0, 52.0, dist);
          vec3 deepCol = vec3(0.07, 0.34, 0.56);
          vec3 aquaCol = vec3(0.22, 0.78, 0.85);
          diffuseColor.rgb = mix(deepCol, aquaCol, shallow);

          // Sunlit wave crest brightening & crisp rolling whitecaps on higher swells
          float crestHighlight = smoothstep(0.03, 0.18, vWaveCrest);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.55, 0.90, 0.96), crestHighlight * 0.38);
          float whitecap = smoothstep(0.14, 0.23, vWaveCrest);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.99, 1.0), whitecap * 0.58);

          // Animated caustic sparkle ripples across moving swells
          float waveA = sin(vOceanWorldPos.x * 0.45 + uTime * 1.35 + cos(vOceanWorldPos.z * 0.38));
          float waveB = cos(vOceanWorldPos.z * 0.56 - uTime * 0.95 + vOceanWorldPos.x * 0.22);
          float sparkle = smoothstep(0.68, 0.98, waveA * waveB);
          diffuseColor.rgb += vec3(0.26, 0.34, 0.38) * sparkle * (0.45 + 0.55 * shallow);

          // Pulsing coastal surf foam band around expanded shoreline
          float foamBand = smoothstep(30.0, 25.0, dist) * smoothstep(20.8, 24.6, dist);
          float foamWave = 0.55 + 0.45 * sin(dist * 2.2 - uTime * 2.2 + waveA * 1.8);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.94, 0.99, 1.0), foamBand * foamWave * 0.44);
          `
        );
    };

    this.waterMesh = new THREE.Mesh(oceanGeo, oceanMat);
    this.waterMesh.position.y = 0.04;
    this.waterMesh.receiveShadow = true;
    this.scene.add(this.waterMesh);
  }

  private buildDistantMountains() {
    // Layered storybook snow-dusted mountain range framing the expanded northern/western horizon
    const mountMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.0,
      flatShading: true,
    });
    const peaks: Array<[number, number, number, number]> = [
      [-62, -42, 20, 20],
      [-36, -58, 26, 25],
      [-6, -64, 22, 19],
      [24, -58, 24, 21],
      [48, -48, 19, 16],
      [-66, -12, 20, 17],
      [-58, 20, 18, 14],
    ];
    peaks.forEach(([x, z, r, h], idx) => {
      const g = new THREE.ConeGeometry(r, h, 8, 3);
      const pos = g.attributes.position;
      const cols = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        const px = pos.getX(i);
        const py = pos.getY(i);
        const pz = pos.getZ(i);
        const hNorm = (py + h * 0.5) / h;
        const jitter = (1 - hNorm) * Math.sin(px * 0.6 + pz * 0.5 + idx) * 0.9;
        pos.setX(i, px + jitter * 0.45);
        pos.setZ(i, pz - jitter * 0.45);

        if (hNorm > 0.74) {
          _color.setHex(0xeaf4f8);
        } else if (hNorm > 0.44) {
          _color.setHex(0x528078);
        } else {
          _color.setHex(0x3f755d);
        }
        cols[i * 3] = _color.r;
        cols[i * 3 + 1] = _color.g;
        cols[i * 3 + 2] = _color.b;
      }
      g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, mountMat);
      m.position.set(x, h * 0.42 - 1.4, z);
      m.rotation.y = idx * 0.9;
      this.scene.add(m);
    });
  }

  private buildRiverBridgeAndPier() {
    // 1. Custom Flat Flowing River Ribbon nestled flush INSIDE the carved riverbed (NO floating tube!)
    const segCount = 46;
    const pts = RIVER_CURVE_2D.getPoints(segCount);
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const up = new THREE.Vector3(0, 1, 0);
    const tan = new THREE.Vector3();
    const side = new THREE.Vector3();

    for (let i = 0; i <= segCount; i++) {
      const t = i / segCount;
      const p = pts[i];
      RIVER_CURVE_2D.getTangent(t, tan);
      side.crossVectors(up, tan).normalize();

      // Naturally widens as it reaches the eastern bay mouth!
      const halfWidth = 0.85 + t * 0.72;
      const floorH = groundHeightAt(p.x, p.z);
      const waterY = Math.max(0.045, floorH + 0.25 * (1 - t * 0.55));

      const lx = p.x - side.x * halfWidth;
      const lz = p.z - side.z * halfWidth;
      const rx = p.x + side.x * halfWidth;
      const rz = p.z + side.z * halfWidth;

      positions.push(lx, waterY, lz, rx, waterY, rz);
      uvs.push(0, t * 7.5, 1, t * 7.5);

      if (i < segCount) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, c, b, b, c, d);
      }
    }

    const riverGeo = new THREE.BufferGeometry();
    riverGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    riverGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    riverGeo.setIndex(indices);
    riverGeo.computeVertexNormals();

    this.riverMat = new THREE.MeshStandardMaterial({
      color: 0x3dc4da,
      bumpMap: this.textures.waterBump,
      bumpScale: 0.14,
      roughness: 0.16,
      metalness: 0.3,
      transparent: true,
      opacity: 0.88,
    });
    const riverMesh = new THREE.Mesh(riverGeo, this.riverMat);
    riverMesh.receiveShadow = true;
    this.scene.add(riverMesh);

    // 2. Charming River Lily Pads & Pink Lotus Blossoms + Cattail Reeds along stream banks!
    const rng = makeSeededRng(4411);
    const lilyPadGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.03, 10, 1, false, 0.25, Math.PI * 1.85);
    const lilyPadMat = new THREE.MeshStandardMaterial({ color: 0x4ca657, roughness: 0.85 });
    const lotusGeo = new THREE.ConeGeometry(0.11, 0.14, 6);
    lotusGeo.rotateX(Math.PI);
    const lotusMat = new THREE.MeshStandardMaterial({ color: 0xff8fb1, roughness: 0.65 });

    const padCoords: Array<[number, number, number]> = [];
    for (let i = 4; i < segCount - 4; i += 3) {
      const p = pts[i];
      const floorH = groundHeightAt(p.x, p.z);
      const wy = Math.max(0.06, floorH + 0.24);
      const ox = (rng() - 0.5) * 0.9;
      const oz = (rng() - 0.5) * 0.9;
      padCoords.push([p.x + ox, wy + 0.02, p.z + oz]);
    }
    const padInst = new THREE.InstancedMesh(lilyPadGeo, lilyPadMat, padCoords.length);
    const lotusInst = new THREE.InstancedMesh(lotusGeo, lotusMat, Math.ceil(padCoords.length / 2));
    let lotusIdx = 0;
    padCoords.forEach(([x, y, z], i) => {
      _quat.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, rng() * Math.PI * 2);
      const sc = 0.75 + rng() * 0.55;
      _scale.set(sc, 1, sc);
      _mat4.compose(_vec3.set(x, y, z), _quat, _scale);
      padInst.setMatrixAt(i, _mat4);
      if (i % 2 === 0 && lotusIdx < lotusInst.count) {
        _scale.set(1, 1, 1);
        _mat4.compose(_vec3.set(x, y + 0.08, z), _quat, _scale);
        lotusInst.setMatrixAt(lotusIdx++, _mat4);
      }
    });
    padInst.instanceMatrix.needsUpdate = true;
    lotusInst.instanceMatrix.needsUpdate = true;
    this.scene.add(padInst, lotusInst);

    // 3. Charming Arched Timber Footbridge with glowing bridge-post lanterns!
    const bridge = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({
      map: this.textures.woodMap,
      color: 0xa46b3e,
      roughness: 0.84,
    });
    const bridgeLanternMat = new THREE.MeshStandardMaterial({
      color: 0xffe9a8,
      emissive: new THREE.Color(0xffc24f),
      emissiveIntensity: 0.4,
      roughness: 0.28,
    });
    this.buildCtx.lanternMaterials.push(bridgeLanternMat);

    const deck = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.2, 1.48), woodMat);
    deck.position.y = 0.44;
    deck.castShadow = true;
    deck.receiveShadow = true;
    bridge.add(deck);
    [-0.66, 0.66].forEach((rz) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.1, 0.08), woodMat);
      rail.position.set(0, 0.92, rz);
      bridge.add(rail);
      for (const px of [-1.32, 0, 1.32]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.62, 6), woodMat);
        post.position.set(px, 0.64, rz);
        bridge.add(post);
        if (px !== 0) {
          const orb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), bridgeLanternMat);
          orb.position.set(px, 1.04, rz);
          bridge.add(orb);
        }
      }
    });
    const bPos = gridToWorld(9.7, 7.6, new THREE.Vector3());
    bridge.position.set(bPos.x, bPos.y + 0.14, bPos.z);
    bridge.rotation.y = -0.35;
    this.scene.add(bridge);
  }

  private buildPathways() {
    // Organic warm sandstone flagstone footpaths (replaces flat uniform white polka dots!)
    const plaza = LANDMARKS.find((l) => l.id === 'plaza')!;
    const pStart = gridToWorld(plaza.gx, plaza.gy, new THREE.Vector3());
    const stoneMat = new THREE.MeshStandardMaterial({
      map: this.textures.stoneMap,
      color: 0xffffff,
      roughness: 0.94,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const stoneGeo = new THREE.CylinderGeometry(0.42, 0.48, 0.08, 7);

    const rng = makeSeededRng(909);
    const items: Array<{ x: number; y: number; z: number; sx: number; sz: number; rot: number; tint: number }> = [];
    const stoneTints = [0xe8d9b8, 0xdecba6, 0xd4c39e, 0xede0c5];

    LANDMARKS.forEach((lm) => {
      if (lm.id === 'plaza') return;
      const pEnd = gridToWorld(lm.gx, lm.gy, new THREE.Vector3());
      const steps = 11;
      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        const wobbleX = (rng() - 0.5) * 0.35;
        const wobbleZ = (rng() - 0.5) * 0.35;
        const x = THREE.MathUtils.lerp(pStart.x, pEnd.x, t) + wobbleX;
        const z = THREE.MathUtils.lerp(pStart.z, pEnd.z, t) + wobbleZ;
        const y = groundHeightAt(x, z);
        if (y > 0.24 && distanceToRiverXZ(x, z) > 1.35) {
          items.push({
            x,
            y: y + 0.015,
            z,
            sx: 0.72 + rng() * 0.45,
            sz: 0.68 + rng() * 0.42,
            rot: rng() * Math.PI * 2,
            tint: stoneTints[Math.floor(rng() * stoneTints.length)],
          });
        }
      }
    });

    const inst = new THREE.InstancedMesh(stoneGeo, stoneMat, items.length);
    items.forEach((it, idx) => {
      _quat.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, it.rot);
      _scale.set(it.sx, 1, it.sz);
      _mat4.compose(_vec3.set(it.x, it.y, it.z), _quat, _scale);
      inst.setMatrixAt(idx, _mat4);
      inst.setColorAt(idx, _color.setHex(it.tint));
    });
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.receiveShadow = true;
    inst.computeBoundingSphere();
    this.scene.add(inst);
  }

  private buildVillageDecor() {
    const woodMat = new THREE.MeshStandardMaterial({
      map: this.textures.woodMap,
      color: 0x7a4e2d,
      roughness: 0.86,
    });
    const stoneMat = new THREE.MeshStandardMaterial({
      map: this.textures.stoneMap,
      color: 0xe3dac6,
      roughness: 0.9,
    });
    const creamMat = new THREE.MeshStandardMaterial({ color: 0xfff6e5, roughness: 0.85 });
    const coralRedMat = new THREE.MeshStandardMaterial({ color: 0xd94e3f, roughness: 0.78 });
    const copperMat = new THREE.MeshStandardMaterial({ color: 0x4ca696, roughness: 0.45, metalness: 0.35 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xe6b94c, roughness: 0.32, metalness: 0.72 });
    const lampGlowMat = new THREE.MeshStandardMaterial({
      color: 0xffefc0,
      emissive: new THREE.Color(0xffc857),
      emissiveIntensity: 0.6,
      roughness: 0.25,
    });
    this.buildCtx.lanternMaterials.push(lampGlowMat);

    // 1. Picturesque Coastal Lighthouse on the Eastern Bay Headland (with glowing Bloom beacon!)
    const lh = new THREE.Group();
    const lhPos = gridToWorld(15.2, 6.2, new THREE.Vector3());
    lh.position.set(lhPos.x, Math.max(0.25, lhPos.y), lhPos.z);

    const lhRock = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.45, 0.55, 10), stoneMat);
    lhRock.position.y = 0.25;
    lhRock.receiveShadow = true;
    lh.add(lhRock);

    const lhSegs: Array<[number, number, number, number, THREE.Material]> = [
      [0.72, 0.82, 0.95, 0.95, creamMat],
      [0.64, 0.72, 0.85, 1.85, coralRedMat],
      [0.56, 0.64, 0.85, 2.7, creamMat],
      [0.48, 0.56, 0.75, 3.5, coralRedMat],
    ];
    for (const [rt, rb, h, y, mat] of lhSegs) {
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 14), mat);
      seg.position.y = y;
      seg.castShadow = !this.isSoftwareGl;
      lh.add(seg);
    }

    const gallery = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.54, 0.2, 14), brassMat);
    gallery.position.y = 3.96;
    lh.add(gallery);

    const beaconGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.62, 12), lampGlowMat);
    beaconGlass.position.y = 4.36;
    lh.add(beaconGlass);

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.46, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
      copperMat
    );
    dome.position.y = 4.65;
    lh.add(dome);
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.34, 6), brassMat);
    finial.position.y = 5.18;
    lh.add(finial);
    this.scene.add(lh);

    // 2. Charming Turning Wooden Riverside Waterwheel Mill!
    const mill = new THREE.Group();
    const millPos = gridToWorld(7.7, 5.4, new THREE.Vector3());
    mill.position.set(millPos.x, Math.max(0.25, millPos.y), millPos.z);
    mill.rotation.y = 0.22;

    const millWall = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.25, 1.25), stoneMat);
    millWall.position.set(-0.45, 0.62, 0);
    millWall.castShadow = !this.isSoftwareGl;
    mill.add(millWall);
    const millRoof = new THREE.Mesh(new THREE.ConeGeometry(1.0, 0.68, 4), coralRedMat);
    millRoof.position.set(-0.45, 1.58, 0);
    millRoof.rotation.y = Math.PI / 4;
    mill.add(millRoof);

    const wheelPivot = new THREE.Group();
    wheelPivot.position.set(0.24, 0.68, 0);
    wheelPivot.rotation.y = Math.PI / 2;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.06, 6, 16), woodMat);
    wheelPivot.add(rim);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.34, 0.06), woodMat);
      spoke.rotation.z = a;
      wheelPivot.add(spoke);
      const paddle = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.28), woodMat);
      paddle.position.set(Math.cos(a) * 0.68, Math.sin(a) * 0.68, 0);
      paddle.rotation.z = a;
      wheelPivot.add(paddle);
    }
    mill.add(wheelPivot);
    this.buildCtx.turbineRotors.push(wheelPivot);
    this.scene.add(mill);

    // 3. Fairytale Curved-Arm Streetlamps & Cozy Wooden Park Benches along Village Lanes!
    const lampGridCoords: Array<[number, number]> = [
      [7.6, 8.6],
      [11.4, 8.8],
      [8.2, 10.6],
      [11.5, 11.2],
      [6.4, 7.2],
      [12.4, 6.8],
      [9.4, 6.2],
      [13.4, 9.6],
    ];
    for (const [gx, gy] of lampGridCoords) {
      const p = gridToWorld(gx, gy, new THREE.Vector3());
      if (p.y < 0.22 || distanceToRiverXZ(p.x, p.z) < 1.25) continue;

      const lamp = new THREE.Group();
      lamp.position.set(p.x, p.y, p.z);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 1.65, 6), woodMat);
      pole.position.y = 0.82;
      lamp.add(pole);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.05), woodMat);
      arm.position.set(0.14, 1.62, 0);
      lamp.add(arm);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.1, 6), copperMat);
      cap.position.set(0.28, 1.56, 0);
      lamp.add(cap);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), lampGlowMat);
      orb.position.set(0.28, 1.44, 0);
      lamp.add(orb);
      this.scene.add(lamp);
    }

    // Scenic wooden benches overlooking river & plaza
    const benchSpecs: Array<[number, number, number]> = [
      [8.4, 7.8, 0.6],
      [10.8, 7.2, -0.5],
      [9.6, 10.7, 0.05],
      [14.2, 9.8, -1.2],
    ];
    for (const [gx, gy, rot] of benchSpecs) {
      const p = gridToWorld(gx, gy, new THREE.Vector3());
      if (p.y < 0.22) continue;
      const bench = new THREE.Group();
      bench.position.set(p.x, p.y, p.z);
      bench.rotation.y = rot;
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.06, 0.28), woodMat);
      seat.position.y = 0.26;
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.26, 0.05), woodMat);
      back.position.set(0, 0.42, -0.12);
      back.rotation.x = -0.14;
      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.24), woodMat);
      legL.position.set(-0.34, 0.13, 0);
      const legR = legL.clone();
      legR.position.x = 0.34;
      bench.add(seat, back, legL, legR);
      this.scene.add(bench);
    }
  }

  private buildLandmarks() {
    LANDMARKS.forEach((lm) => {
      const model = buildLandmarkModel(lm, this.buildCtx);
      const pos = gridToWorld(lm.gx, lm.gy, new THREE.Vector3());
      model.position.set(pos.x, pos.y, pos.z);
      this.scene.add(model);
    });
    // Compute world coordinates of every cottage chimney for rising smoke wisps
    this.scene.updateMatrixWorld(true);
    this.chimneyWorldPos = this.buildCtx.chimneyAnchors.map((a) => {
      const v = new THREE.Vector3();
      a.getWorldPosition(v);
      return v;
    });
  }

  private solarpunkResidenceCoords: Array<[number, number]> = [
    [6.6, 11.4],  // 1. Eco-Terrace Rooftop Garden Villa
    [12.6, 6.2],  // 2. Biomimetic Organic Bamboo-Rib Pod
    [3.2, 6.6],   // 3. Rainwater-Lotus Solar Pavilion
    [8.6, 15.1],  // 4. Vertical Solarpunk Bio-Tower
  ];

  private buildSolarpunkResidences() {
    const cast = !this.isSoftwareGl;

    // Shared Solarpunk PBR materials (contrasting matte earth plaster, satin cedar, brushed brass, glossy sapphire solar cells!)
    const earthPlasterMat = new THREE.MeshStandardMaterial({
      map: this.textures.plasterTimberMap,
      color: 0xf7efe0,
      roughness: 0.9,
      metalness: 0.0,
    });
    const sageClayMat = new THREE.MeshStandardMaterial({
      color: 0xdce8d6,
      roughness: 0.88,
      metalness: 0.0,
    });
    const terracottaClayMat = new THREE.MeshStandardMaterial({
      color: 0xe8cdb0,
      roughness: 0.86,
      metalness: 0.0,
    });
    const bambooMat = new THREE.MeshStandardMaterial({
      map: this.textures.woodMap,
      color: 0xb9854c,
      roughness: 0.76,
      metalness: 0.02,
    });
    const darkCedarMat = new THREE.MeshStandardMaterial({
      map: this.textures.woodMap,
      color: 0x6d4528,
      roughness: 0.82,
      metalness: 0.02,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xdca944,
      roughness: 0.28,
      metalness: 0.76,
    });
    const solarPanelMat = new THREE.MeshStandardMaterial({
      color: 0x163963,
      emissive: new THREE.Color(0x134a7a),
      emissiveIntensity: 0.16,
      roughness: 0.16,
      metalness: 0.68,
    });
    const bioGlassMat = new THREE.MeshStandardMaterial({
      color: 0xc2f0e8,
      emissive: new THREE.Color(0xffc864),
      emissiveIntensity: 0.24,
      roughness: 0.2,
      metalness: 0.18,
    });
    this.buildCtx.windowMaterials.push(bioGlassMat);

    const bioLampMat = new THREE.MeshStandardMaterial({
      color: 0xd6ffea,
      emissive: new THREE.Color(0x7af5c4),
      emissiveIntensity: 0.52,
      roughness: 0.22,
    });
    this.buildCtx.lanternMaterials.push(bioLampMat);

    const soilMat = new THREE.MeshStandardMaterial({ color: 0x5c432d, roughness: 0.96 });
    const lushLeafMat = new THREE.MeshStandardMaterial({ color: 0x3f9950, roughness: 0.88 });
    const brightLeafMat = new THREE.MeshStandardMaterial({ color: 0x64b85b, roughness: 0.86 });
    const vineMat = new THREE.MeshStandardMaterial({ color: 0x338246, roughness: 0.9 });
    const stoneMat = new THREE.MeshStandardMaterial({
      map: this.textures.stoneMap,
      color: 0xddd4c0,
      roughness: 0.92,
    });
    const flowerColors = [0xffcf56, 0xff7b93, 0xb892ff, 0xfff3d1];

    const addShadowDisc = (parent: THREE.Group, radius: number) => {
      const disc = new THREE.Mesh(
        new THREE.PlaneGeometry(radius * 2, radius * 2),
        new THREE.MeshBasicMaterial({
          map: this.textures.contactShadow,
          transparent: true,
          depthWrite: false,
          opacity: 0.44,
        })
      );
      disc.rotation.x = -Math.PI / 2;
      disc.position.y = 0.03;
      parent.add(disc);
    };

    const addSolarRack = (
      parent: THREE.Group,
      x: number,
      y: number,
      z: number,
      w: number,
      d: number,
      tiltX: number,
      rotY = 0
    ) => {
      const rack = new THREE.Group();
      rack.position.set(x, y, z);
      rack.rotation.y = rotY;

      const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.06, d + 0.08), brassMat);
      frame.rotation.x = tiltX;
      frame.castShadow = cast;
      rack.add(frame);

      const cell = new THREE.Mesh(new THREE.BoxGeometry(w, 0.075, d), solarPanelMat);
      cell.rotation.x = tiltX;
      rack.add(cell);

      // Subtle brass solar grid divider strip
      const strip = new THREE.Mesh(new THREE.BoxGeometry(w * 0.96, 0.082, 0.025), brassMat);
      strip.rotation.x = tiltX;
      rack.add(strip);

      // Angled support struts
      for (const sx of [-w * 0.36, w * 0.36]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.24, 5), darkCedarMat);
        leg.position.set(sx, -0.1, -d * 0.22);
        rack.add(leg);
      }
      parent.add(rack);
    };

    const addRooftopPlanter = (
      parent: THREE.Group,
      x: number,
      y: number,
      z: number,
      w: number,
      d: number,
      seedIdx: number
    ) => {
      const box = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, d), darkCedarMat);
      box.position.set(x, y + 0.08, z);
      parent.add(box);
      const soil = new THREE.Mesh(new THREE.BoxGeometry(w - 0.08, 0.06, d - 0.08), soilMat);
      soil.position.set(x, y + 0.16, z);
      parent.add(soil);
      for (let k = 0; k < 3; k++) {
        const fx = x + (k - 1) * (w * 0.28);
        const bush = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.14 + (k % 2) * 0.04, 0),
          k % 2 === 0 ? lushLeafMat : brightLeafMat
        );
        bush.position.set(fx, y + 0.26, z);
        parent.add(bush);
        const bloom = new THREE.Mesh(
          new THREE.SphereGeometry(0.055, 6, 5),
          new THREE.MeshStandardMaterial({
            color: flowerColors[(seedIdx + k) % flowerColors.length],
            roughness: 0.72,
          })
        );
        bloom.position.set(fx, y + 0.37, z + 0.03);
        parent.add(bloom);
      }
    };

    // =========================================================================
    // 1. ECO-TERRACE ROOFTOP GARDEN VILLA (Vườn trên mái + Tấm pin mặt trời tích hợp)
    // =========================================================================
    {
      const [gx, gy] = this.solarpunkResidenceCoords[0];
      const pos = gridToWorld(gx, gy, new THREE.Vector3());
      const g = new THREE.Group();
      g.position.set(pos.x, pos.y, pos.z);
      g.rotation.y = 0.42;
      addShadowDisc(g, 2.25);

      const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.28, 2.2), stoneMat);
      plinth.position.y = 0.14;
      plinth.receiveShadow = true;
      g.add(plinth);

      // Ground floor organic curved-edge eco volume
      const level1 = new THREE.Mesh(new THREE.BoxGeometry(2.45, 1.15, 1.92), earthPlasterMat);
      level1.position.y = 0.85;
      level1.castShadow = cast;
      level1.receiveShadow = true;
      g.add(level1);

      // Stepped upper studio wing leaving a generous sunlit rooftop garden terrace!
      const level2 = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.94, 1.56), sageClayMat);
      level2.position.set(-0.48, 1.88, -0.14);
      level2.castShadow = cast;
      level2.receiveShadow = true;
      g.add(level2);

      // Wide panoramic solarpunk windows
      const winFront = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.56, 0.08), bioGlassMat);
      winFront.position.set(0.35, 0.92, 0.97);
      const winUp = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.48, 0.08), bioGlassMat);
      winUp.position.set(-0.48, 1.92, 0.65);
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.78, 0.1), darkCedarMat);
      door.position.set(-0.68, 0.67, 0.97);
      g.add(winFront, winUp, door);

      // Lush Rooftop Garden Terrace on the stepped east deck (turf + planters + rooftop fruit tree!)
      const roofTurf = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.1, 1.78), lushLeafMat);
      roofTurf.position.set(0.62, 1.47, 0.02);
      g.add(roofTurf);
      addRooftopPlanter(g, 0.62, 1.5, 0.56, 0.92, 0.34, 0);
      addRooftopPlanter(g, 0.62, 1.5, -0.52, 0.92, 0.34, 2);

      // Miniature rooftop citrus/blossom tree
      const miniTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.56, 6), darkCedarMat);
      miniTrunk.position.set(0.75, 1.78, 0.02);
      const miniCanopy = new THREE.Mesh(new THREE.IcosahedronGeometry(0.38, 1), brightLeafMat);
      miniCanopy.position.set(0.75, 2.18, 0.02);
      miniCanopy.castShadow = cast;
      g.add(miniTrunk, miniCanopy);

      // Integrated Angled Photovoltaic Solar Array on Upper Roof!
      const roofCap = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.12, 1.74), bambooMat);
      roofCap.position.set(-0.48, 2.4, -0.14);
      g.add(roofCap);
      addSolarRack(g, -0.48, 2.62, -0.18, 1.24, 0.96, 0.32, 0);

      // Timber trellis with climbing vines & bio-lantern on front porch
      for (const tx of [0.05, 1.1]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.38, 6), bambooMat);
        post.position.set(tx, 0.84, 1.22);
        g.add(post);
      }
      const pergolaBeam = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 0.42), bambooMat);
      pergolaBeam.position.set(0.58, 1.5, 1.12);
      g.add(pergolaBeam);
      const vineStrip = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), vineMat);
      vineStrip.scale.set(2.4, 0.5, 0.9);
      vineStrip.position.set(0.58, 1.62, 1.15);
      g.add(vineStrip);

      const bioLamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), bioLampMat);
      bioLamp.position.set(-0.34, 1.12, 1.06);
      g.add(bioLamp);

      this.scene.add(g);
    }

    // =========================================================================
    // 2. BIOMIMETIC ORGANIC BAMBOO-RIB POD (Cấu trúc sinh học vòm kén tre & kính)
    // =========================================================================
    {
      const [gx, gy] = this.solarpunkResidenceCoords[1];
      const pos = gridToWorld(gx, gy, new THREE.Vector3());
      const g = new THREE.Group();
      g.position.set(pos.x, pos.y, pos.z);
      g.rotation.y = -0.62;
      addShadowDisc(g, 2.1);

      const deck = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.9, 0.24, 16), bambooMat);
      deck.position.y = 0.12;
      deck.receiveShadow = true;
      g.add(deck);

      // Organic cocoon/shell bio-dome sculpted via stretched hemisphere
      const podShell = new THREE.Mesh(
        new THREE.SphereGeometry(1.38, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
        terracottaClayMat
      );
      podShell.scale.set(1.06, 1.24, 0.96);
      podShell.position.y = 0.24;
      podShell.castShadow = cast;
      podShell.receiveShadow = true;
      g.add(podShell);

      // 6 Sweeping Bent Bamboo Structural Ribs arching over the organic shell!
      for (let r = 0; r < 6; r++) {
        const rib = new THREE.Mesh(
          new THREE.TorusGeometry(1.42, 0.055, 6, 20, Math.PI),
          darkCedarMat
        );
        rib.scale.set(1.02, 1.22, 1.0);
        rib.rotation.y = (r / 6) * Math.PI;
        rib.position.y = 0.24;
        g.add(rib);
      }

      // Spiraling bio-luminescent skylight ring + arched front entrance portal
      const oculus = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.62, 0.22, 12), bioGlassMat);
      oculus.position.y = 1.92;
      g.add(oculus);
      const oculusRim = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.05, 6, 14), brassMat);
      oculusRim.rotation.x = Math.PI / 2;
      oculusRim.position.y = 1.98;
      g.add(oculusRim);

      // Curved glass conservatory bay window + wooden arch doorway
      const archFrame = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.075, 6, 14, Math.PI), bambooMat);
      archFrame.position.set(0, 0.56, 1.28);
      const archGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.16, 12), bioGlassMat);
      archGlass.rotation.x = Math.PI / 2;
      archGlass.position.set(0, 0.68, 1.22);
      g.add(archFrame, archGlass);

      // Curved Organic Solar-Leaf Canopy mounted along the sunny flank
      addSolarRack(g, 0.95, 1.38, 0.35, 0.92, 0.64, 0.45, 0.72);
      addSolarRack(g, -0.95, 1.38, 0.35, 0.92, 0.64, 0.45, -0.72);

      // Hanging living ivy clusters & rooftop moss garden tufts around base
      for (let v = 0; v < 5; v++) {
        const ang = (v / 5) * Math.PI * 2 + 0.4;
        const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), v % 2 === 0 ? lushLeafMat : vineMat);
        bush.position.set(Math.cos(ang) * 1.48, 0.36, Math.sin(ang) * 1.48);
        g.add(bush);
      }

      const bioOrb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), bioLampMat);
      bioOrb.position.set(0, 1.22, 1.44);
      g.add(bioOrb);

      this.scene.add(g);
    }

    // =========================================================================
    // 3. RAINWATER-LOTUS SOLAR PAVILION (Mái hoa sen thu nước mưa + Pin mặt trời cánh sen)
    // =========================================================================
    {
      const [gx, gy] = this.solarpunkResidenceCoords[2];
      const pos = gridToWorld(gx, gy, new THREE.Vector3());
      const g = new THREE.Group();
      g.position.set(pos.x, pos.y, pos.z);
      g.rotation.y = 0.28;
      addShadowDisc(g, 2.25);

      // Circular stone veranda + timber perimeter steps
      const veranda = new THREE.Mesh(new THREE.CylinderGeometry(1.92, 2.04, 0.28, 12), stoneMat);
      veranda.position.y = 0.14;
      veranda.receiveShadow = true;
      g.add(veranda);

      // Hexagonal glass-and-timber eco-living room
      const coreWall = new THREE.Mesh(new THREE.CylinderGeometry(1.26, 1.32, 1.24, 6), earthPlasterMat);
      coreWall.position.y = 0.88;
      coreWall.castShadow = cast;
      coreWall.receiveShadow = true;
      g.add(coreWall);

      const glassBand = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.56, 6), bioGlassMat);
      glassBand.position.y = 1.02;
      g.add(glassBand);

      // Flared Inverted Rainwater-Catchment Lotus Roof via LatheGeometry!
      const lotusProfile = [
        new THREE.Vector2(0.18, 0.0),
        new THREE.Vector2(0.68, 0.12),
        new THREE.Vector2(1.45, 0.38),
        new THREE.Vector2(2.12, 0.78),
        new THREE.Vector2(2.04, 0.86),
        new THREE.Vector2(1.35, 0.46),
        new THREE.Vector2(0.55, 0.22),
        new THREE.Vector2(0.15, 0.08),
      ];
      const lotusRoofGeo = new THREE.LatheGeometry(lotusProfile, 12);
      const lotusRoof = new THREE.Mesh(lotusRoofGeo, bambooMat);
      lotusRoof.position.y = 1.54;
      lotusRoof.castShadow = cast;
      g.add(lotusRoof);

      // Shimmering central rainwater basin inside the lotus roof funnel
      const basinWater = new THREE.Mesh(
        new THREE.CylinderGeometry(0.62, 0.42, 0.08, 12),
        new THREE.MeshStandardMaterial({
          color: 0x45d1e6,
          roughness: 0.14,
          metalness: 0.35,
        })
      );
      basinWater.position.y = 1.76;
      g.add(basinWater);

      // 3 Radial Integrated Solar-Cell Petals resting along the sun-facing lotus rim!
      for (let p = 0; p < 3; p++) {
        const ang = (p / 3) * Math.PI * 2 + 0.3;
        addSolarRack(
          g,
          Math.cos(ang) * 1.48,
          2.14,
          Math.sin(ang) * 1.48,
          0.9,
          0.62,
          -0.28,
          -ang + Math.PI / 2
        );
      }

      // 6 Perimeter bamboo veranda pillars + herb planter boxes
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 1.56, 6), darkCedarMat);
        pillar.position.set(Math.cos(ang) * 1.72, 1.04, Math.sin(ang) * 1.72);
        g.add(pillar);
      }
      addRooftopPlanter(g, 0, 0.28, 1.56, 0.88, 0.3, 1);
      addRooftopPlanter(g, -1.34, 0.28, 0.78, 0.72, 0.3, 3);

      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), bioLampMat);
      lamp.position.set(0.68, 1.42, 1.42);
      g.add(lamp);

      this.scene.add(g);
    }

    // =========================================================================
    // 4. VERTICAL SOLARPUNK BIO-TOWER (Tháp sinh thái ban công vườn xoắn ốc + Điện gió & Mặt trời)
    // =========================================================================
    {
      const [gx, gy] = this.solarpunkResidenceCoords[3];
      const pos = gridToWorld(gx, gy, new THREE.Vector3());
      const g = new THREE.Group();
      g.position.set(pos.x, pos.y, pos.z);
      g.rotation.y = -0.25;
      addShadowDisc(g, 2.0);

      // Ground stone base + slender warm-plaster cylindrical bio-tower
      const towerBase = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 1.52, 0.45, 14), stoneMat);
      towerBase.position.y = 0.22;
      towerBase.receiveShadow = true;
      g.add(towerBase);

      const towerBody = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.24, 2.75, 14), earthPlasterMat);
      towerBody.position.y = 1.8;
      towerBody.castShadow = cast;
      towerBody.receiveShadow = true;
      g.add(towerBody);

      // Spiraling Green Garden Balconies wrapping up the facade!
      for (let tier = 0; tier < 3; tier++) {
        const ty = 1.08 + tier * 0.82;
        const rot = tier * 1.85;
        const balcony = new THREE.Mesh(
          new THREE.CylinderGeometry(1.44, 1.38, 0.14, 12, 1, false, rot, Math.PI * 1.15),
          bambooMat
        );
        balcony.position.y = ty;
        balcony.castShadow = cast;
        g.add(balcony);

        // Living garden shrubs perched along each spiraling balcony
        for (let b = 0; b < 3; b++) {
          const ba = rot + 0.35 + b * 1.1;
          const shrub = new THREE.Mesh(
            new THREE.DodecahedronGeometry(0.2, 0),
            b % 2 === 0 ? lushLeafMat : brightLeafMat
          );
          shrub.position.set(Math.cos(ba) * 1.32, ty + 0.22, Math.sin(ba) * 1.32);
          g.add(shrub);
        }

        // Glowing arched tower window on each level
        const wa = rot + 1.4;
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.52, 0.14), bioGlassMat);
        win.position.set(Math.sin(wa) * 1.14, ty + 0.36, Math.cos(wa) * 1.14);
        win.rotation.y = wa;
        g.add(win);
      }

      // Rooftop Greenhouse Glass Dome + Integrated Solar Panel Collar!
      const roofDeck = new THREE.Mesh(new THREE.CylinderGeometry(1.36, 1.2, 0.18, 14), darkCedarMat);
      roofDeck.position.y = 3.24;
      g.add(roofDeck);

      const greenhouseDome = new THREE.Mesh(
        new THREE.SphereGeometry(0.86, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
        bioGlassMat
      );
      greenhouseDome.position.y = 3.32;
      g.add(greenhouseDome);

      // Rooftop greenery peeking inside & around the greenhouse
      const crownTree = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 0), brightLeafMat);
      crownTree.position.y = 3.62;
      g.add(crownTree);

      addSolarRack(g, 0, 3.38, 0.96, 1.1, 0.56, 0.42, 0);

      // Micro-wind turbine atop the bio-tower (spins smoothly with valley wind!)
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.72, 6), brassMat);
      mast.position.set(0, 4.46, 0);
      g.add(mast);

      const rotor = new THREE.Group();
      rotor.position.set(0, 4.82, 0.08);
      const hub = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 6), brassMat);
      rotor.add(hub);
      for (let b = 0; b < 3; b++) {
        const bladeWrap = new THREE.Group();
        bladeWrap.rotation.z = (b * Math.PI * 2) / 3;
        const blade = new THREE.Mesh(
          new THREE.BoxGeometry(0.07, 0.48, 0.02),
          new THREE.MeshStandardMaterial({ color: 0xfff8eb, roughness: 0.4 })
        );
        blade.position.y = 0.26;
        bladeWrap.add(blade);
        rotor.add(bladeWrap);
      }
      g.add(rotor);
      this.buildCtx.turbineRotors.push(rotor);

      const door = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.82, 0.14), darkCedarMat);
      door.position.set(0, 0.82, 1.2);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), bioLampMat);
      lamp.position.set(0.38, 1.24, 1.24);
      g.add(door, lamp);

      this.scene.add(g);
    }
  }

  private buildInstancedForestAndMeadow() {
    const rng = makeSeededRng(7331);

    // 1. Lush Multi-Layered Broadleaf & Cherry-Blossom Trees (72 trees, 1 sculpted multi-puff draw call!)
    const broadCoords: Array<[number, number, number, boolean]> = [];
    const pineCoords: Array<[number, number, number]> = [];

    let tries = 0;
    while (broadCoords.length + pineCoords.length < 96 && tries < 1400) {
      tries++;
      const gx = 1.2 + rng() * 15.6;
      const gy = 1.1 + rng() * 15.8;
      const wx = (gx - GRID_CENTER) * GRID_SCALE;
      const wz = (gy - GRID_CENTER) * GRID_SCALE;
      const y = groundHeightAt(wx, wz);
      if (
        y < 0.28 ||
        distanceToRiverXZ(wx, wz) < 1.9 ||
        distanceToRoadXZ(wx, wz) < 3.8 ||
        isInsideTransportHub(wx, wz, 3.8)
      )
        continue;

      const nearLandmark = LANDMARKS.some(
        (lm) => Math.hypot(lm.gx - gx, lm.gy - gy) < 2.35
      );
      if (nearLandmark) continue;

      const nearResidence = this.solarpunkResidenceCoords.some(
        ([rx, ry]) => Math.hypot(rx - gx, ry - gy) < 1.85
      );
      if (nearResidence) continue;

      const scale = 0.8 + rng() * 0.52;
      // Place layered alpine pines preferentially on higher northern/western slopes
      const isPine = (y > 1.05 || gy < 4.5 || gx < 4.0) && rng() < 0.42 && pineCoords.length < 30;
      if (isPine) {
        pineCoords.push([wx, wz, scale * 1.05]);
      } else if (broadCoords.length < 66) {
        const isBlossom = rng() < 0.26; // 26% joyful sakura / peach blossom trees!
        broadCoords.push([wx, wz, scale, isBlossom]);
      }
    }

    // Tapered organic trunks with slight root flare
    const trunkGeo = new THREE.CylinderGeometry(0.11, 0.24, 1.38, 7);
    trunkGeo.translate(0, 0.69, 0);
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x6f4b32,
      roughness: 0.94,
      metalness: 0.0,
    });
    const totalTrunks = broadCoords.length + pineCoords.length;
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, totalTrunks);
    trunkInst.castShadow = !this.isSoftwareGl;
    trunkInst.receiveShadow = true;

    // Sculpted 5-puff broadleaf canopy (ZERO plastic shine + weather-reactive wind sway!)
    const broadGeo = createSculptedBroadleafCanopyGeometry();
    const broadMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.0,
    });
    applyFoliageWindShader(broadMat, this.windUniforms, 1.0, 0.42);
    this.broadleafInstanced = new THREE.InstancedMesh(broadGeo, broadMat, broadCoords.length);
    this.broadleafInstanced.castShadow = !this.isSoftwareGl;
    this.broadleafInstanced.receiveShadow = true;

    const snowGeo = new THREE.SphereGeometry(0.92, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.42);
    snowGeo.translate(0, 2.15, 0);
    const snowMat = new THREE.MeshStandardMaterial({
      color: 0xf4f9ff,
      roughness: 0.82,
      transparent: true,
      opacity: 0,
    });
    applyFoliageWindShader(snowMat, this.windUniforms, 1.0, 0.42);
    this.broadleafSnowInstanced = new THREE.InstancedMesh(snowGeo, snowMat, broadCoords.length);
    this.broadleafSnowInstanced.visible = false;

    broadCoords.forEach(([wx, wz, s, isBlossom], i) => {
      const y = groundHeightAt(wx, wz);
      _quat.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, i * 1.37);
      _scale.set(s, s * (0.9 + (i % 4) * 0.07), s);
      _mat4.compose(_vec3.set(wx, y, wz), _quat, _scale);

      trunkInst.setMatrixAt(i, _mat4);
      this.broadleafInstanced.setMatrixAt(i, _mat4);
      this.broadleafSnowInstanced.setMatrixAt(i, _mat4);

      this.broadleafIsBlossom.push(isBlossom);
      this.broadleafColorsBase.push(new THREE.Color(0x52ab5c));
    });

    // Layered 3-tier alpine pines with weather-reactive vertex sway
    const pineGeo = createPineCanopyGeometry();
    const pineMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.0,
    });
    applyFoliageWindShader(pineMat, this.windUniforms, 0.9, 0.34);
    this.pineInstanced = new THREE.InstancedMesh(pineGeo, pineMat, pineCoords.length);
    this.pineInstanced.castShadow = !this.isSoftwareGl;
    this.pineInstanced.receiveShadow = true;

    pineCoords.forEach(([wx, wz, s], i) => {
      const y = groundHeightAt(wx, wz);
      _quat.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, i * 1.9);
      _scale.set(s, s * (0.95 + (i % 3) * 0.1), s);
      _mat4.compose(_vec3.set(wx, y, wz), _quat, _scale);

      trunkInst.setMatrixAt(broadCoords.length + i, _mat4);
      this.pineInstanced.setMatrixAt(i, _mat4);
      const shade = 0.85 + (i % 4) * 0.07;
      this.pineInstanced.setColorAt(i, _color.setHex(0x2f7d52).multiplyScalar(shade));
    });

    trunkInst.instanceMatrix.needsUpdate = true;
    this.broadleafInstanced.instanceMatrix.needsUpdate = true;
    this.broadleafSnowInstanced.instanceMatrix.needsUpdate = true;
    this.pineInstanced.instanceMatrix.needsUpdate = true;
    if (this.pineInstanced.instanceColor) this.pineInstanced.instanceColor.needsUpdate = true;

    trunkInst.computeBoundingSphere();
    this.broadleafInstanced.computeBoundingSphere();
    this.broadleafSnowInstanced.computeBoundingSphere();
    this.pineInstanced.computeBoundingSphere();

    this.scene.add(trunkInst, this.broadleafInstanced, this.broadleafSnowInstanced, this.pineInstanced);

    // 2. Cheerful Instanced Wildflower Meadows (220 colorful daisies, poppies, lavender, buttercups!)
    const flowerPositions: Array<[number, number, number, number]> = [];
    for (let t = 0; t < 520 && flowerPositions.length < 220; t++) {
      const gx = 1.6 + rng() * 14.8;
      const gy = 1.6 + rng() * 14.8;
      const wx = (gx - GRID_CENTER) * GRID_SCALE;
      const wz = (gy - GRID_CENTER) * GRID_SCALE;
      const y = groundHeightAt(wx, wz);
      if (
        y < 0.26 ||
        distanceToRiverXZ(wx, wz) < 1.3 ||
        distanceToRoadXZ(wx, wz) < 2.9 ||
        isInsideTransportHub(wx, wz, 2.5)
      )
        continue;
      const insideBuilding = LANDMARKS.some((lm) => Math.hypot(lm.gx - gx, lm.gy - gy) < 1.55);
      if (insideBuilding) continue;
      flowerPositions.push([wx, y, wz, 0.75 + rng() * 0.65]);
    }

    const flowerPalette = [0xffe066, 0xff758f, 0xfff8e7, 0x91e5f6, 0xc792ea, 0xffa94d];
    const stemGeo = new THREE.CylinderGeometry(0.02, 0.03, 0.24, 4);
    stemGeo.translate(0, 0.12, 0);
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x4ca657, roughness: 0.92 });
    applyFoliageWindShader(stemMat, this.windUniforms, 0.0, 0.95);
    const bloomGeo = new THREE.DodecahedronGeometry(0.11, 0);
    bloomGeo.translate(0, 0.25, 0);
    const bloomMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 });
    applyFoliageWindShader(bloomMat, this.windUniforms, 0.0, 0.95);

    const stemInst = new THREE.InstancedMesh(stemGeo, stemMat, flowerPositions.length);
    const bloomInst = new THREE.InstancedMesh(bloomGeo, bloomMat, flowerPositions.length);
    flowerPositions.forEach(([x, y, z, s], i) => {
      _quat.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, rng() * Math.PI * 2);
      _scale.set(s, s, s);
      _mat4.compose(_vec3.set(x, y, z), _quat, _scale);
      stemInst.setMatrixAt(i, _mat4);
      bloomInst.setMatrixAt(i, _mat4);
      bloomInst.setColorAt(i, _color.setHex(flowerPalette[i % flowerPalette.length]));
    });
    stemInst.instanceMatrix.needsUpdate = true;
    bloomInst.instanceMatrix.needsUpdate = true;
    if (bloomInst.instanceColor) bloomInst.instanceColor.needsUpdate = true;
    this.scene.add(stemInst, bloomInst);

    // 3. Softly Swaying Instanced Grass Tufts (240 tufts with weather-reactive vertex wind sway!)
    const bladeA = new THREE.PlaneGeometry(0.42, 0.32);
    bladeA.translate(0, 0.14, 0);
    const bladeB = bladeA.clone();
    bladeB.rotateY(Math.PI / 3);
    const bladeC = bladeA.clone();
    bladeC.rotateY(-Math.PI / 3);
    const tuftGeo = mergeGeometries([bladeA, bladeB, bladeC], false);
    bladeA.dispose();
    bladeB.dispose();
    bladeC.dispose();

    const tuftMat = new THREE.MeshStandardMaterial({
      color: 0x6ec458,
      roughness: 0.94,
      side: THREE.DoubleSide,
    });
    applyFoliageWindShader(tuftMat, this.windUniforms, 0.0, 1.15);

    const tuftCoords: Array<[number, number, number, number]> = [];
    for (let t = 0; t < 560 && tuftCoords.length < 240; t++) {
      const gx = 1.4 + rng() * 15.2;
      const gy = 1.4 + rng() * 15.2;
      const wx = (gx - GRID_CENTER) * GRID_SCALE;
      const wz = (gy - GRID_CENTER) * GRID_SCALE;
      const y = groundHeightAt(wx, wz);
      if (
        y < 0.22 ||
        distanceToRiverXZ(wx, wz) < 1.1 ||
        distanceToRoadXZ(wx, wz) < 3.1 ||
        isInsideTransportHub(wx, wz, 2.8)
      )
        continue;
      if (LANDMARKS.some((lm) => Math.hypot(lm.gx - gx, lm.gy - gy) < 1.65)) continue;
      tuftCoords.push([wx, y, wz, 0.75 + rng() * 0.65]);
    }
    const tuftInst = new THREE.InstancedMesh(tuftGeo, tuftMat, tuftCoords.length);
    tuftCoords.forEach(([x, y, z, s], i) => {
      _quat.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, rng() * Math.PI * 2);
      _scale.set(s, s * (0.8 + rng() * 0.5), s);
      _mat4.compose(_vec3.set(x, y, z), _quat, _scale);
      tuftInst.setMatrixAt(i, _mat4);
      const shade = 0.86 + rng() * 0.28;
      tuftInst.setColorAt(i, _color.setHex(0x6fc458).multiplyScalar(shade));
    });
    tuftInst.instanceMatrix.needsUpdate = true;
    if (tuftInst.instanceColor) tuftInst.instanceColor.needsUpdate = true;
    this.scene.add(tuftInst);

    // 4. Stylized Mossy Boulders & Smooth Riverbank Pebbles (strictly CLEAR of roads, runway & harbor!)
    const rockGeo = new THREE.DodecahedronGeometry(0.46, 0);
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.95,
      flatShading: true,
    });
    const rockItems: Array<[number, number, number, number, number, number]> = [];
    // Place river pebbles right along both banks — never on road asphalt or bridge deck!
    for (let i = 2; i < RIVER_SAMPLES.length - 3; i += 2) {
      const [rx, rz] = RIVER_SAMPLES[i];
      const sideSign = i % 4 === 0 ? 1 : -1;
      const px = rx + sideSign * (1.2 + rng() * 0.65);
      const pz = rz + (rng() - 0.5) * 0.8;
      if (distanceToRoadXZ(px, pz) < 3.6 || isInsideTransportHub(px, pz, 3.8)) continue;
      const py = groundHeightAt(px, pz);
      rockItems.push([px, py, pz, 0.55 + rng() * 0.5, 0.35 + rng() * 0.35, 0.55 + rng() * 0.5]);
    }
    // Scenic coastal & hillside boulders — strictly OUTSIDE roads, airport peninsula, harbor & buildings!
    for (let k = 0; k < 44; k++) {
      const ang = rng() * Math.PI * 2;
      const rad = 16.0 + rng() * 8.5;
      const px = Math.cos(ang) * rad - 1.5;
      const pz = Math.sin(ang) * rad;
      if (distanceToRoadXZ(px, pz) < 4.2 || isInsideTransportHub(px, pz, 4.8)) continue;
      const py = groundHeightAt(px, pz);
      if (py < 0.08) continue;
      rockItems.push([px, py, pz, 0.8 + rng() * 1.0, 0.55 + rng() * 0.65, 0.8 + rng() * 0.9]);
    }
    const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockItems.length);
    rockInst.receiveShadow = true;
    rockItems.forEach(([x, y, z, sx, sy, sz], i) => {
      _quat.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, rng() * Math.PI * 2);
      _scale.set(sx, sy, sz);
      _mat4.compose(_vec3.set(x, y + sy * 0.14, z), _quat, _scale);
      rockInst.setMatrixAt(i, _mat4);
      rockInst.setColorAt(i, _color.setHex(i % 3 === 0 ? 0x9aa89b : 0xb2b0a2));
    });
    rockInst.instanceMatrix.needsUpdate = true;
    if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
    this.scene.add(rockInst);
  }

  private buildLivingCreaturesAndClouds() {
    const rng = makeSeededRng(5050);

    // 1. Fluffy Drifting 3D Storybook Clouds (9 composite multi-puff cloud groups)
    this.cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.96,
      metalness: 0.0,
      transparent: true,
      opacity: 0.92,
    });
    const puffGeo = new THREE.IcosahedronGeometry(1.0, 1);

    for (let i = 0; i < 9; i++) {
      const cg = new THREE.Group();
      const puffs: Array<[number, number, number, number]> = [
        [0, 0, 0, 2.2],
        [-1.9, -0.35, 0.35, 1.55],
        [1.85, -0.28, -0.25, 1.65],
        [0.55, 0.65, 0.3, 1.45],
        [-0.85, 0.45, -0.45, 1.3],
      ];
      for (const [px, py, pz, sc] of puffs) {
        const m = new THREE.Mesh(puffGeo, this.cloudMat);
        m.position.set(px, py, pz);
        m.scale.set(sc * 1.15, sc * 0.72, sc * 0.92);
        cg.add(m);
      }
      const x = (rng() - 0.5) * 95;
      const y = 21 + rng() * 11;
      const z = -42 + rng() * 68;
      cg.position.set(x, y, z);
      const overall = 0.85 + rng() * 0.75;
      cg.scale.setScalar(overall);
      this.scene.add(cg);
      this.clouds.push({
        group: cg,
        baseY: y,
        speed: 0.65 + rng() * 0.75,
        phase: rng() * Math.PI * 2,
      });
    }

    // 2. Gliding Seabirds / Swallows soaring gently above the bay & valley
    const wingGeo = new THREE.BoxGeometry(0.46, 0.04, 0.16);
    wingGeo.translate(0.22, 0, 0);
    const birdMat = new THREE.MeshStandardMaterial({ color: 0xfbfaf6, roughness: 0.8 });
    const bodyGeo = new THREE.ConeGeometry(0.08, 0.4, 5);
    bodyGeo.rotateX(Math.PI / 2);

    for (let i = 0; i < 8; i++) {
      const bg = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, birdMat);
      const wingL = new THREE.Mesh(wingGeo, birdMat);
      const wingR = new THREE.Mesh(wingGeo, birdMat);
      wingR.scale.x = -1;
      bg.add(body, wingL, wingR);
      this.scene.add(bg);
      this.birds.push({
        group: bg,
        wingL,
        wingR,
        orbitRadiusX: 11 + rng() * 14,
        orbitRadiusZ: 9 + rng() * 13,
        centerX: (rng() - 0.35) * 14,
        centerZ: (rng() - 0.45) * 12,
        baseY: 9.5 + rng() * 6.5,
        speed: 0.24 + rng() * 0.18,
        phase: rng() * Math.PI * 2,
      });
    }

    // 3. Cheerful Daytime Fluttering Butterflies (1 InstancedMesh draw call!)
    const bWingGeo = new THREE.PlaneGeometry(0.24, 0.16);
    const bMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
    });
    this.butterflyMesh = new THREE.InstancedMesh(bWingGeo, bMat, BUTTERFLY_COUNT);
    const bPalette = [0xffe066, 0xff8fab, 0x72efdd, 0xffb703, 0xf4a261];
    this.butterflyStates = [];

    for (let i = 0; i < BUTTERFLY_COUNT; i++) {
      const cx = (rng() - 0.5) * 24;
      const cz = (rng() - 0.5) * 24;
      this.butterflyStates.push({
        cx,
        cz,
        baseY: Math.max(0.8, groundHeightAt(cx, cz) + 0.65 + rng() * 1.4),
        radius: 1.2 + rng() * 2.2,
        speed: 0.9 + rng() * 1.1,
        phase: rng() * Math.PI * 2,
      });
      this.butterflyMesh.setColorAt(i, _color.setHex(bPalette[i % bPalette.length]));
    }
    if (this.butterflyMesh.instanceColor) this.butterflyMesh.instanceColor.needsUpdate = true;
    this.butterflyMesh.frustumCulled = false;
    this.scene.add(this.butterflyMesh);

    // 4. Cozy Rising Cottage Chimney Smoke Wisps (1 Points draw call!)
    const smokePos = new Float32Array(SMOKE_PUFF_COUNT * 3);
    this.smokeStates = [];
    for (let i = 0; i < SMOKE_PUFF_COUNT; i++) {
      const ci = this.chimneyWorldPos.length > 0 ? i % this.chimneyWorldPos.length : 0;
      this.smokeStates.push({
        chimneyIndex: ci,
        age: rng() * 4.5,
        life: 3.6 + rng() * 1.8,
        driftX: 0.35 + rng() * 0.35,
        driftZ: (rng() - 0.5) * 0.3,
      });
      smokePos[i * 3] = 0;
      smokePos[i * 3 + 1] = -50;
      smokePos[i * 3 + 2] = 0;
    }
    const smokeGeo = new THREE.BufferGeometry();
    smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePos, 3));
    this.smokePoints = new THREE.Points(
      smokeGeo,
      new THREE.PointsMaterial({
        map: this.textures.softGlowTex,
        color: 0xfff8ee,
        size: 1.05,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
      })
    );
    this.smokePoints.frustumCulled = false;
    this.scene.add(this.smokePoints);
  }

  private buildValleyAnimals() {
    const rng = makeSeededRng(4242);
    const farm = LANDMARKS.find((l) => l.id === 'farm')!;
    const farmW = gridToWorld(farm.gx - 1.5, farm.gy + 1.1, new THREE.Vector3());
    const homesW = gridToWorld(
      LANDMARKS.find((l) => l.id === 'homes_west')!.gx,
      LANDMARKS.find((l) => l.id === 'homes_west')!.gy,
      new THREE.Vector3()
    );
    const homesE = gridToWorld(
      LANDMARKS.find((l) => l.id === 'homes_east')!.gx,
      LANDMARKS.find((l) => l.id === 'homes_east')!.gy,
      new THREE.Vector3()
    );
    const plazaW = gridToWorld(
      LANDMARKS.find((l) => l.id === 'plaza')!.gx,
      LANDMARKS.find((l) => l.id === 'plaza')!.gy,
      new THREE.Vector3()
    );

    const woolMat = new THREE.MeshStandardMaterial({ color: 0xf7f4eb, roughness: 0.95 });
    const sheepFaceMat = new THREE.MeshStandardMaterial({ color: 0x3b3532, roughness: 0.85 });
    const chickenBodyMats = [
      new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.88 }),
      new THREE.MeshStandardMaterial({ color: 0xd98a4a, roughness: 0.88 }),
      new THREE.MeshStandardMaterial({ color: 0xf2d398, roughness: 0.88 }),
    ];
    const combMat = new THREE.MeshStandardMaterial({ color: 0xd94338, roughness: 0.7 });
    const beakMat = new THREE.MeshStandardMaterial({ color: 0xf2a93b, roughness: 0.7 });

    // 1. 5 Fluffy Grazing Sheep in the Greenhouse Pasture
    for (let i = 0; i < 5; i++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.29, 1), woolMat);
      body.scale.set(1.0, 0.88, 1.32);
      body.position.set(0, 0.34, 0);
      body.castShadow = !this.isSoftwareGl;
      g.add(body);

      const head = new THREE.Group();
      head.position.set(0, 0.38, 0.36);
      const snout = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.17, 0.22), sheepFaceMat);
      head.add(snout);
      const earL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.06), sheepFaceMat);
      earL.position.set(-0.11, 0.03, -0.02);
      const earR = earL.clone();
      earR.position.x = 0.11;
      head.add(earL, earR);
      g.add(head);

      const legGeo = new THREE.CylinderGeometry(0.035, 0.03, 0.22, 5);
      for (const [lx, lz] of [
        [-0.12, 0.15],
        [0.12, 0.15],
        [-0.12, -0.15],
        [0.12, -0.15],
      ]) {
        const leg = new THREE.Mesh(legGeo, sheepFaceMat);
        leg.position.set(lx, 0.11, lz);
        g.add(leg);
      }

      const hx = farmW.x + (rng() - 0.5) * 3.4;
      const hz = farmW.z + (rng() - 0.5) * 3.0;
      g.position.set(hx, groundHeightAt(hx, hz), hz);
      this.scene.add(g);
      this.valleyAnimals.push({
        kind: 'sheep',
        group: g,
        head,
        homeX: hx,
        homeZ: hz,
        radius: 1.2 + rng() * 1.1,
        speed: 0.24 + rng() * 0.16,
        phase: rng() * Math.PI * 2,
      });
    }

    // 2. 6 Cheerful Pecking Chickens near Greenhouse & Market
    for (let i = 0; i < 6; i++) {
      const g = new THREE.Group();
      const bodyMat = chickenBodyMats[i % chickenBodyMats.length];
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), bodyMat);
      body.scale.set(0.95, 0.9, 1.25);
      body.position.set(0, 0.16, 0);
      g.add(body);

      const head = new THREE.Group();
      head.position.set(0, 0.25, 0.14);
      const skull = new THREE.Mesh(new THREE.SphereGeometry(0.08, 7, 6), bodyMat);
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.09, 4), beakMat);
      beak.rotation.x = Math.PI / 2;
      beak.position.set(0, -0.01, 0.09);
      const comb = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.06, 0.08), combMat);
      comb.position.set(0, 0.08, 0);
      head.add(skull, beak, comb);
      g.add(head);

      const hx = farmW.x + 1.4 + (rng() - 0.5) * 3.6;
      const hz = farmW.z + (rng() - 0.5) * 3.2;
      g.position.set(hx, groundHeightAt(hx, hz), hz);
      this.scene.add(g);
      this.valleyAnimals.push({
        kind: 'chicken',
        group: g,
        head,
        homeX: hx,
        homeZ: hz,
        radius: 1.0 + rng() * 1.3,
        speed: 0.55 + rng() * 0.3,
        phase: rng() * Math.PI * 2,
      });
    }

    // 3. 4 Companion Dogs & 4 Companion Cats trotting happily around cottages & plaza!
    const dogColors = [0xd99b43, 0x3c3b40, 0xf5efe6, 0x8f5d3c];
    const catColors = [0x9c8f80, 0xe6b17e, 0xf7f2eb, 0xe38a3b];
    const petZones = [homesW, homesE, plazaW, homesW];

    for (let i = 0; i < 4; i++) {
      // Friendly Dog
      const dog = new THREE.Group();
      const dMat = new THREE.MeshStandardMaterial({ color: dogColors[i], roughness: 0.85 });
      const dBody = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.42), dMat);
      dBody.position.set(0, 0.24, 0);
      dBody.castShadow = !this.isSoftwareGl;
      dog.add(dBody);

      const dHead = new THREE.Group();
      dHead.position.set(0, 0.34, 0.24);
      const dSkull = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.17, 0.22), dMat);
      const dEarL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.06), dMat);
      dEarL.position.set(-0.09, 0.02, -0.02);
      const dEarR = dEarL.clone();
      dEarR.position.x = 0.09;
      dHead.add(dSkull, dEarL, dEarR);
      dog.add(dHead);

      const dTail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.22, 5), dMat);
      dTail.position.set(0, 0.34, -0.22);
      dTail.rotation.x = -0.6;
      dog.add(dTail);

      for (const [lx, lz] of [
        [-0.08, 0.14],
        [0.08, 0.14],
        [-0.08, -0.14],
        [0.08, -0.14],
      ]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.16, 5), dMat);
        leg.position.set(lx, 0.08, lz);
        dog.add(leg);
      }

      const dz = petZones[i];
      const dx = dz.x + (rng() - 0.5) * 2.8;
      const dzz = dz.z + (rng() - 0.5) * 2.8;
      dog.position.set(dx, groundHeightAt(dx, dzz), dzz);
      this.scene.add(dog);
      this.valleyAnimals.push({
        kind: 'dog',
        group: dog,
        head: dHead,
        tail: dTail,
        homeX: dx,
        homeZ: dzz,
        radius: 1.8 + rng() * 1.4,
        speed: 0.65 + rng() * 0.25,
        phase: rng() * Math.PI * 2,
      });

      // Cozy Cat
      const cat = new THREE.Group();
      const cMat = new THREE.MeshStandardMaterial({ color: catColors[i], roughness: 0.85 });
      const cBody = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.15, 0.3), cMat);
      cBody.position.set(0, 0.18, 0);
      cat.add(cBody);

      const cHead = new THREE.Group();
      cHead.position.set(0, 0.26, 0.17);
      const cSkull = new THREE.Mesh(new THREE.SphereGeometry(0.09, 7, 6), cMat);
      const cEarL = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.08, 4), cMat);
      cEarL.position.set(-0.055, 0.08, 0);
      const cEarR = cEarL.clone();
      cEarR.position.x = 0.055;
      cHead.add(cSkull, cEarL, cEarR);
      cat.add(cHead);

      const cTail = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.24, 5), cMat);
      cTail.position.set(0, 0.28, -0.16);
      cTail.rotation.x = -0.35;
      cat.add(cTail);

      const cz = petZones[(i + 1) % petZones.length];
      const cx = cz.x + (rng() - 0.5) * 2.4;
      const czz = cz.z + (rng() - 0.5) * 2.4;
      cat.position.set(cx, groundHeightAt(cx, czz), czz);
      this.scene.add(cat);
      this.valleyAnimals.push({
        kind: 'cat',
        group: cat,
        head: cHead,
        tail: cTail,
        homeX: cx,
        homeZ: czz,
        radius: 1.2 + rng() * 1.1,
        speed: 0.42 + rng() * 0.2,
        phase: rng() * Math.PI * 2,
      });
    }
  }

  private buildAtmosphereParticles() {
    // 1A. Heavy Rain — 1,100 wind-slanted luminous rain streaks (1 draw call!)
    const rainPos = new Float32Array(RAIN_STREAK_COUNT * 2 * 3);
    const rainCol = new Float32Array(RAIN_STREAK_COUNT * 2 * 3);
    this.rainSpeeds = new Float32Array(RAIN_STREAK_COUNT);
    this.rainLengths = new Float32Array(RAIN_STREAK_COUNT);

    for (let i = 0; i < RAIN_STREAK_COUNT; i++) {
      const x = (Math.random() - 0.5) * 46;
      const y = Math.random() * 25;
      const z = (Math.random() - 0.5) * 46;
      const len = 1.25 + Math.random() * 1.1;
      const windX = -0.32 * len;
      this.rainSpeeds[i] = 24 + Math.random() * 10;
      this.rainLengths[i] = len;

      const idx = i * 6;
      rainPos[idx] = x;
      rainPos[idx + 1] = y + len;
      rainPos[idx + 2] = z;
      rainPos[idx + 3] = x + windX;
      rainPos[idx + 4] = y;
      rainPos[idx + 5] = z;

      rainCol[idx] = 0.52;
      rainCol[idx + 1] = 0.82;
      rainCol[idx + 2] = 0.98;
      rainCol[idx + 3] = 0.94;
      rainCol[idx + 4] = 0.98;
      rainCol[idx + 5] = 1.0;
    }

    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    rainGeo.setAttribute('color', new THREE.BufferAttribute(rainCol, 3));
    const rainMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(rainGeo, rainMat);
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;
    this.scene.add(this.rainLines);

    // 1A-2. Foreground Wind-Whipped Fine Rain Curtain (adds crisp 3D depth parallax during storms!)
    const finePos = new Float32Array(RAIN_FINE_COUNT * 2 * 3);
    const fineCol = new Float32Array(RAIN_FINE_COUNT * 2 * 3);
    this.rainFineSpeeds = new Float32Array(RAIN_FINE_COUNT);
    this.rainFineLengths = new Float32Array(RAIN_FINE_COUNT);
    for (let i = 0; i < RAIN_FINE_COUNT; i++) {
      const x = (Math.random() - 0.5) * 34;
      const y = Math.random() * 18;
      const z = (Math.random() - 0.5) * 34;
      const len = 0.65 + Math.random() * 0.72;
      const windX = -0.44 * len;
      this.rainFineSpeeds[i] = 30 + Math.random() * 12;
      this.rainFineLengths[i] = len;

      const idx = i * 6;
      finePos[idx] = x;
      finePos[idx + 1] = y + len;
      finePos[idx + 2] = z;
      finePos[idx + 3] = x + windX;
      finePos[idx + 4] = y;
      finePos[idx + 5] = z;

      fineCol[idx] = 0.68;
      fineCol[idx + 1] = 0.88;
      fineCol[idx + 2] = 0.99;
      fineCol[idx + 3] = 0.96;
      fineCol[idx + 4] = 0.99;
      fineCol[idx + 5] = 1.0;
    }
    const fineRainGeo = new THREE.BufferGeometry();
    fineRainGeo.setAttribute('position', new THREE.BufferAttribute(finePos, 3));
    fineRainGeo.setAttribute('color', new THREE.BufferAttribute(fineCol, 3));
    this.rainFineLines = new THREE.LineSegments(
      fineRainGeo,
      new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      })
    );
    this.rainFineLines.frustumCulled = false;
    this.rainFineLines.visible = false;
    this.scene.add(this.rainFineLines);

    // 1B. Heavy Rain — 120 expanding ground & water splash rings
    const splashGeo = new THREE.RingGeometry(0.14, 0.22, 12);
    const splashMat = new THREE.MeshBasicMaterial({
      color: 0xdff6ff,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.rainSplashes = new THREE.InstancedMesh(splashGeo, splashMat, RAIN_SPLASH_COUNT);
    this.rainSplashes.frustumCulled = false;
    this.rainSplashes.visible = false;
    this.splashStates = [];
    for (let i = 0; i < RAIN_SPLASH_COUNT; i++) {
      const sx = (Math.random() - 0.5) * 38;
      const sz = (Math.random() - 0.5) * 38;
      const sy = Math.max(0.05, groundHeightAt(sx, sz) + 0.05);
      this.splashStates.push({
        x: sx,
        y: sy,
        z: sz,
        age: Math.random() * 0.65,
        life: 0.42 + Math.random() * 0.35,
      });
    }
    this.scene.add(this.rainSplashes);

    // 1C. Drifting low rain-spray & storm-mist gusts (billowing organic mist puffs)
    const mistPos = new Float32Array(RAIN_MIST_COUNT * 3);
    this.rainMistDrifts = new Float32Array(RAIN_MIST_COUNT);
    for (let i = 0; i < RAIN_MIST_COUNT; i++) {
      mistPos[i * 3] = (Math.random() - 0.5) * 46;
      mistPos[i * 3 + 1] = 0.8 + Math.random() * 6.8;
      mistPos[i * 3 + 2] = (Math.random() - 0.5) * 46;
      this.rainMistDrifts[i] = 3.2 + Math.random() * 2.8;
    }
    const mistGeo = new THREE.BufferGeometry();
    mistGeo.setAttribute('position', new THREE.BufferAttribute(mistPos, 3));
    this.rainMistPoints = new THREE.Points(
      mistGeo,
      new THREE.PointsMaterial({
        map: this.textures.fogPuffTex,
        color: 0xd5ecf8,
        size: 5.6,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      })
    );
    this.rainMistPoints.frustumCulled = false;
    this.rainMistPoints.visible = false;
    this.scene.add(this.rainMistPoints);

    // 2A. Heavy Snow — 1,350 crisp crystalline snowflakes
    const snowPos = new Float32Array(SNOW_MAIN_COUNT * 3);
    this.snowSpeeds = new Float32Array(SNOW_MAIN_COUNT);
    this.snowPhases = new Float32Array(SNOW_MAIN_COUNT);
    for (let i = 0; i < SNOW_MAIN_COUNT; i++) {
      snowPos[i * 3] = (Math.random() - 0.5) * 46;
      snowPos[i * 3 + 1] = Math.random() * 24;
      snowPos[i * 3 + 2] = (Math.random() - 0.5) * 46;
      this.snowSpeeds[i] = 2.5 + Math.random() * 2.4;
      this.snowPhases[i] = Math.random() * Math.PI * 2;
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
    this.snowPoints = new THREE.Points(
      snowGeo,
      new THREE.PointsMaterial({
        map: this.textures.snowflakeTex,
        color: 0xffffff,
        size: 0.78,
        transparent: true,
        opacity: 0.0,
        alphaTest: 0.02,
        depthWrite: false,
      })
    );
    this.snowPoints.frustumCulled = false;
    this.snowPoints.visible = false;
    this.scene.add(this.snowPoints);

    // 2B. Larger foreground snow flurries
    const flurryPos = new Float32Array(SNOW_FLURRY_COUNT * 3);
    this.snowFlurrySpeeds = new Float32Array(SNOW_FLURRY_COUNT);
    for (let i = 0; i < SNOW_FLURRY_COUNT; i++) {
      flurryPos[i * 3] = (Math.random() - 0.5) * 38;
      flurryPos[i * 3 + 1] = Math.random() * 20;
      flurryPos[i * 3 + 2] = (Math.random() - 0.5) * 38;
      this.snowFlurrySpeeds[i] = 3.6 + Math.random() * 2.2;
    }
    const flurryGeo = new THREE.BufferGeometry();
    flurryGeo.setAttribute('position', new THREE.BufferAttribute(flurryPos, 3));
    this.snowFlurryPoints = new THREE.Points(
      flurryGeo,
      new THREE.PointsMaterial({
        map: this.textures.snowflakeTex,
        color: 0xf4faff,
        size: 1.28,
        transparent: true,
        opacity: 0.0,
        alphaTest: 0.02,
        depthWrite: false,
      })
    );
    this.snowFlurryPoints.frustumCulled = false;
    this.snowFlurryPoints.visible = false;
    this.scene.add(this.snowFlurryPoints);

    // 2C. Gentle Light Snowfall — delicate slow-drifting crystalline flakes (Winter breeze & layered snow depth!)
    const lightSnowPos = new Float32Array(LIGHT_SNOW_COUNT * 3);
    this.lightSnowSpeeds = new Float32Array(LIGHT_SNOW_COUNT);
    this.lightSnowPhases = new Float32Array(LIGHT_SNOW_COUNT);
    for (let i = 0; i < LIGHT_SNOW_COUNT; i++) {
      lightSnowPos[i * 3] = (Math.random() - 0.5) * 44;
      lightSnowPos[i * 3 + 1] = 0.6 + Math.random() * 21;
      lightSnowPos[i * 3 + 2] = (Math.random() - 0.5) * 44;
      this.lightSnowSpeeds[i] = 0.75 + Math.random() * 0.95;
      this.lightSnowPhases[i] = Math.random() * Math.PI * 2;
    }
    const lightSnowGeo = new THREE.BufferGeometry();
    lightSnowGeo.setAttribute('position', new THREE.BufferAttribute(lightSnowPos, 3));
    this.lightSnowPoints = new THREE.Points(
      lightSnowGeo,
      new THREE.PointsMaterial({
        map: this.textures.snowflakeTex,
        color: 0xf7fbff,
        size: 0.52,
        transparent: true,
        opacity: 0.0,
        alphaTest: 0.02,
        depthWrite: false,
      })
    );
    this.lightSnowPoints.frustumCulled = false;
    this.lightSnowPoints.visible = false;
    this.scene.add(this.lightSnowPoints);

    // 2C-2. Ground-Skimming Swirling Snowdrifts & Frost Mist (billowing low winter blizzard layer)
    const driftPos = new Float32Array(SNOW_DRIFT_COUNT * 3);
    this.snowDriftSpeeds = new Float32Array(SNOW_DRIFT_COUNT);
    this.snowDriftBaseY = new Float32Array(SNOW_DRIFT_COUNT);
    for (let i = 0; i < SNOW_DRIFT_COUNT; i++) {
      const dx = (Math.random() - 0.5) * 46;
      const dz = (Math.random() - 0.5) * 46;
      const dy = Math.max(0.25, groundHeightAt(dx, dz) + 0.45 + Math.random() * 2.1);
      driftPos[i * 3] = dx;
      driftPos[i * 3 + 1] = dy;
      driftPos[i * 3 + 2] = dz;
      this.snowDriftBaseY[i] = dy;
      this.snowDriftSpeeds[i] = 1.6 + Math.random() * 1.9;
    }
    const driftGeo = new THREE.BufferGeometry();
    driftGeo.setAttribute('position', new THREE.BufferAttribute(driftPos, 3));
    this.snowDriftPoints = new THREE.Points(
      driftGeo,
      new THREE.PointsMaterial({
        map: this.textures.fogPuffTex,
        color: 0xeef7ff,
        size: 5.8,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      })
    );
    this.snowDriftPoints.frustumCulled = false;
    this.snowDriftPoints.visible = false;
    this.scene.add(this.snowDriftPoints);

    // 2D. Volumetric Dense Valley Fog — Tier 1 ground-hugging rolling mist banks over river, bay & meadows
    const vFogPos = new Float32Array(VALLEY_FOG_COUNT * 3);
    this.valleyFogDrifts = new Float32Array(VALLEY_FOG_COUNT);
    this.valleyFogBaseY = new Float32Array(VALLEY_FOG_COUNT);
    for (let i = 0; i < VALLEY_FOG_COUNT; i++) {
      const fx = (Math.random() - 0.5) * 50;
      const fz = (Math.random() - 0.5) * 50;
      const fy = Math.max(0.32, groundHeightAt(fx, fz) + 0.55 + Math.random() * 2.2);
      vFogPos[i * 3] = fx;
      vFogPos[i * 3 + 1] = fy;
      vFogPos[i * 3 + 2] = fz;
      this.valleyFogBaseY[i] = fy;
      this.valleyFogDrifts[i] = 0.5 + Math.random() * 0.9;
    }
    const vFogGeo = new THREE.BufferGeometry();
    vFogGeo.setAttribute('position', new THREE.BufferAttribute(vFogPos, 3));
    this.valleyFogPoints = new THREE.Points(
      vFogGeo,
      new THREE.PointsMaterial({
        map: this.textures.fogPuffTex,
        color: 0xe6f2f6,
        size: 9.2,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      })
    );
    this.valleyFogPoints.frustumCulled = false;
    this.valleyFogPoints.visible = false;
    this.scene.add(this.valleyFogPoints);

    // 2D-2. Volumetric Dense Valley Fog — Tier 2 mid-altitude weaving mist curtains around cottages & trees
    const mFogPos = new Float32Array(MID_FOG_COUNT * 3);
    this.midFogDrifts = new Float32Array(MID_FOG_COUNT);
    this.midFogBaseY = new Float32Array(MID_FOG_COUNT);
    for (let i = 0; i < MID_FOG_COUNT; i++) {
      const mx = (Math.random() - 0.5) * 52;
      const mz = (Math.random() - 0.5) * 52;
      const my = Math.max(1.8, groundHeightAt(mx, mz) + 2.3 + Math.random() * 3.1);
      mFogPos[i * 3] = mx;
      mFogPos[i * 3 + 1] = my;
      mFogPos[i * 3 + 2] = mz;
      this.midFogBaseY[i] = my;
      this.midFogDrifts[i] = 0.65 + Math.random() * 1.05;
    }
    const mFogGeo = new THREE.BufferGeometry();
    mFogGeo.setAttribute('position', new THREE.BufferAttribute(mFogPos, 3));
    this.midFogPoints = new THREE.Points(
      mFogGeo,
      new THREE.PointsMaterial({
        map: this.textures.fogPuffTex,
        color: 0xe1eff5,
        size: 11.4,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      })
    );
    this.midFogPoints.frustumCulled = false;
    this.midFogPoints.visible = false;
    this.scene.add(this.midFogPoints);

    // 2E. Volumetric Dense Valley Fog — Tier 3 upper atmospheric mist shroud for deep 3D parallax
    const hFogPos = new Float32Array(HIGH_FOG_COUNT * 3);
    this.highFogDrifts = new Float32Array(HIGH_FOG_COUNT);
    for (let i = 0; i < HIGH_FOG_COUNT; i++) {
      hFogPos[i * 3] = (Math.random() - 0.5) * 58;
      hFogPos[i * 3 + 1] = 4.5 + Math.random() * 7.8;
      hFogPos[i * 3 + 2] = (Math.random() - 0.5) * 58;
      this.highFogDrifts[i] = 0.75 + Math.random() * 1.15;
    }
    const hFogGeo = new THREE.BufferGeometry();
    hFogGeo.setAttribute('position', new THREE.BufferAttribute(hFogPos, 3));
    this.highFogPoints = new THREE.Points(
      hFogGeo,
      new THREE.PointsMaterial({
        map: this.textures.fogPuffTex,
        color: 0xdcebf2,
        size: 14.5,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      })
    );
    this.highFogPoints.frustumCulled = false;
    this.highFogPoints.visible = false;
    this.scene.add(this.highFogPoints);

    // 2F. Dense Fog Suspended Micro-Droplets — fine moisture motes drifting slowly through damp air
    const dropPos = new Float32Array(FOG_DROPLET_COUNT * 3);
    this.fogDropletPhases = new Float32Array(FOG_DROPLET_COUNT);
    for (let i = 0; i < FOG_DROPLET_COUNT; i++) {
      dropPos[i * 3] = (Math.random() - 0.5) * 40;
      dropPos[i * 3 + 1] = 0.6 + Math.random() * 9.5;
      dropPos[i * 3 + 2] = (Math.random() - 0.5) * 40;
      this.fogDropletPhases[i] = Math.random() * Math.PI * 2;
    }
    const dropGeo = new THREE.BufferGeometry();
    dropGeo.setAttribute('position', new THREE.BufferAttribute(dropPos, 3));
    this.fogDropletPoints = new THREE.Points(
      dropGeo,
      new THREE.PointsMaterial({
        map: this.textures.softGlowTex,
        color: 0xf0f8fc,
        size: 0.34,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      })
    );
    this.fogDropletPoints.frustumCulled = false;
    this.fogDropletPoints.visible = false;
    this.scene.add(this.fogDropletPoints);

    // 3. Sunny daytime golden pollen / sunbeam motes
    const motePos = new Float32Array(SUN_MOTE_COUNT * 3);
    for (let i = 0; i < SUN_MOTE_COUNT; i++) {
      motePos[i * 3] = (Math.random() - 0.5) * 36;
      motePos[i * 3 + 1] = 1.4 + Math.random() * 7.0;
      motePos[i * 3 + 2] = (Math.random() - 0.5) * 36;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    this.sunMotePoints = new THREE.Points(
      moteGeo,
      new THREE.PointsMaterial({
        map: this.textures.softGlowTex,
        color: 0xfff3b5,
        size: 0.46,
        transparent: true,
        opacity: 0.58,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.sunMotePoints.frustumCulled = false;
    this.scene.add(this.sunMotePoints);

    // 4. Magical Bioluminescent Night Fireflies (warm gold-emerald glowing orbs!)
    const flyCount = 95;
    const flyPos = new Float32Array(flyCount * 3);
    for (let i = 0; i < flyCount; i++) {
      flyPos[i * 3] = (Math.random() - 0.5) * 34;
      flyPos[i * 3 + 1] = 1.0 + Math.random() * 3.8;
      flyPos[i * 3 + 2] = (Math.random() - 0.5) * 34;
    }
    const flyGeo = new THREE.BufferGeometry();
    flyGeo.setAttribute('position', new THREE.BufferAttribute(flyPos, 3));
    this.fireflyPoints = new THREE.Points(
      flyGeo,
      new THREE.PointsMaterial({
        map: this.textures.softGlowTex,
        color: 0xe6ff88,
        size: 0.72,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.scene.add(this.fireflyPoints);

    // 5. Crisp twinkling starfield dome for night sky
    const starCount = 320;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.44;
      const r = 148;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi) + 8;
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starPoints = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({
        map: this.textures.softGlowTex,
        color: 0xfffaf0,
        size: 1.55,
        transparent: true,
        opacity: 0,
        fog: false,
        depthWrite: false,
      })
    );
    this.scene.add(this.starPoints);

    // 6. Celebratory 3D Fireworks System (pre-allocated pools for law passage & ballot counting!)
    const plazaLm = LANDMARKS.find((l) => l.id === 'plaza') || LANDMARKS[3];
    if (plazaLm) {
      gridToWorld(plazaLm.gx, plazaLm.gy, this.fwPlazaOrigin);
    }

    this.fwSparkPos = new Float32Array(this.fwMaxSparks * 3);
    this.fwSparkVel = new Float32Array(this.fwMaxSparks * 3);
    this.fwSparkCol = new Float32Array(this.fwMaxSparks * 3);
    this.fwSparkBaseCol = new Float32Array(this.fwMaxSparks * 3);
    this.fwSparkLife = new Float32Array(this.fwMaxSparks);
    this.fwSparkMaxLife = new Float32Array(this.fwMaxSparks);
    this.fwSparkDrag = new Float32Array(this.fwMaxSparks);
    for (let i = 0; i < this.fwMaxSparks; i++) {
      this.fwSparkPos[i * 3 + 1] = -999;
      this.fwSparkLife[i] = 0;
      this.fwSparkMaxLife[i] = 1;
      this.fwSparkDrag[i] = 1.4;
    }

    const fwSparkGeo = new THREE.BufferGeometry();
    fwSparkGeo.setAttribute('position', new THREE.BufferAttribute(this.fwSparkPos, 3));
    fwSparkGeo.setAttribute('color', new THREE.BufferAttribute(this.fwSparkCol, 3));
    this.fireworkSparkPoints = new THREE.Points(
      fwSparkGeo,
      new THREE.PointsMaterial({
        map: this.textures.softGlowTex,
        size: 0.78,
        vertexColors: true,
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    this.fireworkSparkPoints.frustumCulled = false;
    this.fireworkSparkPoints.visible = false;
    this.scene.add(this.fireworkSparkPoints);

    this.fwRocketPos = new Float32Array(this.fwMaxRockets * 3);
    this.fwRocketVel = new Float32Array(this.fwMaxRockets * 3);
    this.fwRocketCol = new Float32Array(this.fwMaxRockets * 3);
    this.fwRocketTargetY = new Float32Array(this.fwMaxRockets);
    this.fwRocketActive = new Uint8Array(this.fwMaxRockets);
    this.fwRocketPalette = new Uint8Array(this.fwMaxRockets);
    this.fwRocketTrailAccum = new Float32Array(this.fwMaxRockets);
    for (let i = 0; i < this.fwMaxRockets; i++) {
      this.fwRocketPos[i * 3 + 1] = -999;
    }

    const fwRocketGeo = new THREE.BufferGeometry();
    fwRocketGeo.setAttribute('position', new THREE.BufferAttribute(this.fwRocketPos, 3));
    fwRocketGeo.setAttribute('color', new THREE.BufferAttribute(this.fwRocketCol, 3));
    this.fireworkRocketPoints = new THREE.Points(
      fwRocketGeo,
      new THREE.PointsMaterial({
        map: this.textures.softGlowTex,
        size: 1.05,
        vertexColors: true,
        transparent: true,
        opacity: 0.98,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    this.fireworkRocketPoints.frustumCulled = false;
    this.fireworkRocketPoints.visible = false;
    this.scene.add(this.fireworkRocketPoints);

    this.fireworkFlashLight = new THREE.PointLight(0xffd27a, 0, 56, 1.4);
    this.fireworkFlashLight.position.set(
      this.fwPlazaOrigin.x,
      this.fwPlazaOrigin.y + 16,
      this.fwPlazaOrigin.z
    );
    this.scene.add(this.fireworkFlashLight);

    // Living Citizen Activity Micro-FX Particle Pool (water droplets, sparks, steam, musical sparkles, footstep dust)
    this.actFxPos = new Float32Array(this.actFxMax * 3);
    this.actFxVel = new Float32Array(this.actFxMax * 3);
    this.actFxCol = new Float32Array(this.actFxMax * 3);
    this.actFxBaseCol = new Float32Array(this.actFxMax * 3);
    this.actFxLife = new Float32Array(this.actFxMax);
    this.actFxMaxLife = new Float32Array(this.actFxMax);
    this.actFxGravity = new Float32Array(this.actFxMax);
    for (let i = 0; i < this.actFxMax; i++) {
      this.actFxPos[i * 3 + 1] = -999;
      this.actFxMaxLife[i] = 1;
    }
    const actFxGeo = new THREE.BufferGeometry();
    actFxGeo.setAttribute('position', new THREE.BufferAttribute(this.actFxPos, 3));
    actFxGeo.setAttribute('color', new THREE.BufferAttribute(this.actFxCol, 3));
    this.activityFxPoints = new THREE.Points(
      actFxGeo,
      new THREE.PointsMaterial({
        map: this.textures.softGlowTex,
        size: 0.34,
        vertexColors: true,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.activityFxPoints.frustumCulled = false;
    this.activityFxPoints.visible = false;
    this.scene.add(this.activityFxPoints);
  }

  private static readonly FIREWORK_PALETTES: Array<[number, number, number, number, number, number]> = [
    // [r1, g1, b1, r2, g2, b2]
    [1.0, 0.84, 0.24, 1.0, 0.52, 0.16], // Golden Sunburst
    [0.28, 0.96, 0.62, 1.0, 0.88, 0.34], // Emerald Solarpunk Gold
    [1.0, 0.34, 0.48, 1.0, 0.72, 0.32], // Crimson Blossom
    [0.32, 0.84, 1.0, 0.62, 0.98, 0.82], // Sapphire Mint
    [0.84, 0.48, 1.0, 1.0, 0.54, 0.78], // Violet Lantern
    [1.0, 0.96, 0.78, 0.46, 0.94, 0.72], // Pearl Sunlit Ring
  ];

  private spawnFireworkSpark(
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
    drag: number
  ) {
    const idx = this.fwSparkCursor;
    this.fwSparkCursor = (this.fwSparkCursor + 1) % this.fwMaxSparks;
    const i3 = idx * 3;
    this.fwSparkPos[i3] = x;
    this.fwSparkPos[i3 + 1] = y;
    this.fwSparkPos[i3 + 2] = z;
    this.fwSparkVel[i3] = vx;
    this.fwSparkVel[i3 + 1] = vy;
    this.fwSparkVel[i3 + 2] = vz;
    this.fwSparkBaseCol[i3] = r;
    this.fwSparkBaseCol[i3 + 1] = g;
    this.fwSparkBaseCol[i3 + 2] = b;
    this.fwSparkCol[i3] = r;
    this.fwSparkCol[i3 + 1] = g;
    this.fwSparkCol[i3 + 2] = b;
    this.fwSparkLife[idx] = life;
    this.fwSparkMaxLife[idx] = life;
    this.fwSparkDrag[idx] = drag;
  }

  private launchFireworkRocket(offsetAngle?: number) {
    let slot = -1;
    for (let i = 0; i < this.fwMaxRockets; i++) {
      if (this.fwRocketActive[i] === 0) {
        slot = i;
        break;
      }
    }
    if (slot === -1) return;

    const angle = offsetAngle ?? Math.random() * Math.PI * 2;
    const radius = 1.8 + Math.random() * 8.5;
    const sx = this.fwPlazaOrigin.x + Math.cos(angle) * radius;
    const sz = this.fwPlazaOrigin.z + Math.sin(angle) * radius;
    const sy = Math.max(1.2, this.fwPlazaOrigin.y + 1.0);

    const palIdx = Math.floor(Math.random() * ValleySceneController.FIREWORK_PALETTES.length);
    const pal = ValleySceneController.FIREWORK_PALETTES[palIdx];
    const i3 = slot * 3;
    this.fwRocketPos[i3] = sx;
    this.fwRocketPos[i3 + 1] = sy;
    this.fwRocketPos[i3 + 2] = sz;
    this.fwRocketVel[i3] = (Math.random() - 0.5) * 2.2;
    this.fwRocketVel[i3 + 1] = 15.5 + Math.random() * 5.0;
    this.fwRocketVel[i3 + 2] = (Math.random() - 0.5) * 2.2;
    this.fwRocketCol[i3] = Math.min(1, pal[0] * 0.65 + 0.35);
    this.fwRocketCol[i3 + 1] = Math.min(1, pal[1] * 0.65 + 0.35);
    this.fwRocketCol[i3 + 2] = Math.min(1, pal[2] * 0.65 + 0.35);
    this.fwRocketTargetY[slot] = sy + 11.5 + Math.random() * 8.5;
    this.fwRocketPalette[slot] = palIdx;
    this.fwRocketTrailAccum[slot] = 0;
    this.fwRocketActive[slot] = 1;
  }

  private detonateFirework(x: number, y: number, z: number, palIdx: number) {
    const pal =
      ValleySceneController.FIREWORK_PALETTES[
        palIdx % ValleySceneController.FIREWORK_PALETTES.length
      ];
    const pattern = Math.floor(Math.random() * 3); // 0 = chrysanthemum sphere, 1 = tilted ring, 2 = willow cascade
    const count = pattern === 1 ? 74 : 88;

    const tiltX = (Math.random() - 0.5) * 0.9;
    const tiltZ = (Math.random() - 0.5) * 0.9;
    const cosTx = Math.cos(tiltX);
    const sinTx = Math.sin(tiltX);
    const cosTz = Math.cos(tiltZ);
    const sinTz = Math.sin(tiltZ);

    for (let i = 0; i < count; i++) {
      let dx = 0;
      let dy = 0;
      let dz = 0;
      let speed = 6.5;
      let life = 1.65;
      let drag = 1.45;

      if (pattern === 1 && i < 56) {
        // Luminous tilted sky ring
        const a = (i / 56) * Math.PI * 2;
        const rx = Math.cos(a);
        const rz = Math.sin(a);
        const ry = (Math.random() - 0.5) * 0.08;
        const y1 = ry * cosTx - rz * sinTx;
        const z1 = ry * sinTx + rz * cosTx;
        dx = rx * cosTz - y1 * sinTz;
        dy = rx * sinTz + y1 * cosTz;
        dz = z1;
        speed = 7.4 + (Math.random() - 0.5) * 1.0;
        life = 1.55 + Math.random() * 0.45;
        drag = 1.35;
      } else {
        // Golden-angle spherical shell burst (or core inside ring)
        const u = Math.random() * 2 - 1;
        const theta = Math.random() * Math.PI * 2;
        const root = Math.sqrt(Math.max(0, 1 - u * u));
        dx = root * Math.cos(theta);
        dy = u;
        dz = root * Math.sin(theta);

        if (pattern === 2) {
          // Graceful willow cascade
          speed = 4.6 + Math.random() * 3.4;
          life = 2.0 + Math.random() * 0.65;
          drag = 1.05;
        } else {
          // Classic chrysanthemum + bright inner pistil
          const isCore = i >= count - 20;
          speed = isCore ? 3.0 + Math.random() * 1.8 : 6.4 + Math.random() * 3.2;
          life = isCore ? 1.2 + Math.random() * 0.35 : 1.55 + Math.random() * 0.55;
          drag = isCore ? 1.8 : 1.4;
        }
      }

      const useSecondary = i % 3 === 0;
      const isWhiteCore = i >= count - 14;
      const r = isWhiteCore ? 1.0 : useSecondary ? pal[3] : pal[0];
      const g = isWhiteCore ? 0.96 : useSecondary ? pal[4] : pal[1];
      const b = isWhiteCore ? 0.84 : useSecondary ? pal[5] : pal[2];

      this.spawnFireworkSpark(
        x,
        y,
        z,
        dx * speed,
        dy * speed,
        dz * speed,
        r,
        g,
        b,
        life,
        drag
      );
    }

    // Pulse celebratory sky glow right at the detonation point
    this.fireworkFlashLight.position.set(x, y, z);
    this.fireworkFlashLight.color.setRGB(pal[0], pal[1], pal[2]);
    this.fwFlashIntensity = 44;
  }

  private updateFireworks(world: WorldState, dt: number) {
    const safeDt = Math.min(0.05, dt);
    const burstSeq = world.fireworksBurstSeq ?? 0;
    const timer = world.fireworksTimer ?? 0;

    // Immediate opening triple-salvo whenever a new law passes or ballot finishes counting!
    if (burstSeq > this.lastFireworksBurstSeq) {
      this.lastFireworksBurstSeq = burstSeq;
      this.launchFireworkRocket(0.4);
      this.launchFireworkRocket(2.5);
      this.launchFireworkRocket(4.6);
      this.fwNextLaunchIn = 0.55;
    }

    // Keep launching joyous waves while celebration timer is active
    if (timer > 0) {
      this.fwNextLaunchIn -= safeDt;
      if (this.fwNextLaunchIn <= 0) {
        this.launchFireworkRocket();
        if (Math.random() < 0.45) {
          this.launchFireworkRocket();
        }
        this.fwNextLaunchIn = 0.48 + Math.random() * 0.42;
      }
    }

    // Update ascending firework shells
    let activeRockets = 0;
    for (let i = 0; i < this.fwMaxRockets; i++) {
      if (this.fwRocketActive[i] === 0) continue;
      activeRockets += 1;
      const i3 = i * 3;
      this.fwRocketPos[i3] += this.fwRocketVel[i3] * safeDt;
      this.fwRocketPos[i3 + 1] += this.fwRocketVel[i3 + 1] * safeDt;
      this.fwRocketPos[i3 + 2] += this.fwRocketVel[i3 + 2] * safeDt;
      this.fwRocketVel[i3 + 1] -= 3.2 * safeDt;

      // Short glowing ascent tail sparks
      this.fwRocketTrailAccum[i] += safeDt;
      if (this.fwRocketTrailAccum[i] >= 0.032) {
        this.fwRocketTrailAccum[i] = 0;
        this.spawnFireworkSpark(
          this.fwRocketPos[i3],
          this.fwRocketPos[i3 + 1] - 0.2,
          this.fwRocketPos[i3 + 2],
          (Math.random() - 0.5) * 0.7,
          -1.8 - Math.random() * 1.1,
          (Math.random() - 0.5) * 0.7,
          1.0,
          0.86,
          0.48,
          0.42,
          2.2
        );
      }

      if (
        this.fwRocketPos[i3 + 1] >= this.fwRocketTargetY[i] ||
        this.fwRocketVel[i3 + 1] <= 1.2
      ) {
        this.detonateFirework(
          this.fwRocketPos[i3],
          this.fwRocketPos[i3 + 1],
          this.fwRocketPos[i3 + 2],
          this.fwRocketPalette[i]
        );
        this.fwRocketActive[i] = 0;
        this.fwRocketPos[i3 + 1] = -999;
      }
    }

    // Update burst sparks
    let activeSparks = 0;
    for (let i = 0; i < this.fwMaxSparks; i++) {
      const life = this.fwSparkLife[i];
      if (life <= 0) continue;
      const nextLife = life - safeDt;
      const i3 = i * 3;
      if (nextLife <= 0) {
        this.fwSparkLife[i] = 0;
        this.fwSparkPos[i3 + 1] = -999;
        this.fwSparkCol[i3] = 0;
        this.fwSparkCol[i3 + 1] = 0;
        this.fwSparkCol[i3 + 2] = 0;
        continue;
      }
      activeSparks += 1;
      this.fwSparkLife[i] = nextLife;

      const damp = Math.exp(-this.fwSparkDrag[i] * safeDt);
      this.fwSparkVel[i3] *= damp;
      this.fwSparkVel[i3 + 1] = this.fwSparkVel[i3 + 1] * damp - 4.1 * safeDt;
      this.fwSparkVel[i3 + 2] *= damp;

      this.fwSparkPos[i3] += this.fwSparkVel[i3] * safeDt;
      this.fwSparkPos[i3 + 1] += this.fwSparkVel[i3 + 1] * safeDt;
      this.fwSparkPos[i3 + 2] += this.fwSparkVel[i3 + 2] * safeDt;

      const ratio = nextLife / Math.max(0.01, this.fwSparkMaxLife[i]);
      const twinkle = ratio < 0.45 ? 0.65 + 0.35 * Math.sin(this.elapsed * 32 + i * 2.1) : 1.0;
      const brightness = Math.pow(ratio, 0.72) * twinkle;
      this.fwSparkCol[i3] = this.fwSparkBaseCol[i3] * brightness;
      this.fwSparkCol[i3 + 1] = this.fwSparkBaseCol[i3 + 1] * brightness;
      this.fwSparkCol[i3 + 2] = this.fwSparkBaseCol[i3 + 2] * brightness;
    }

    // Smoothly decay burst sky flash light
    this.fwFlashIntensity = THREE.MathUtils.damp(this.fwFlashIntensity, 0, 5.2, safeDt);
    this.fireworkFlashLight.intensity = this.fwFlashIntensity > 0.08 ? this.fwFlashIntensity : 0;

    // Only upload GPU attributes when particles are actually alive
    const showRockets = activeRockets > 0;
    this.fireworkRocketPoints.visible = showRockets;
    if (showRockets) {
      (this.fireworkRocketPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (this.fireworkRocketPoints.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    }

    const showSparks = activeSparks > 0;
    this.fireworkSparkPoints.visible = showSparks;
    if (showSparks) {
      (this.fireworkSparkPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (this.fireworkSparkPoints.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  private spawnActivityFx(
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
    gravity: number
  ) {
    const idx = this.actFxCursor;
    this.actFxCursor = (this.actFxCursor + 1) % this.actFxMax;
    const i3 = idx * 3;
    this.actFxPos[i3] = x;
    this.actFxPos[i3 + 1] = y;
    this.actFxPos[i3 + 2] = z;
    this.actFxVel[i3] = vx;
    this.actFxVel[i3 + 1] = vy;
    this.actFxVel[i3 + 2] = vz;
    this.actFxBaseCol[i3] = r;
    this.actFxBaseCol[i3 + 1] = g;
    this.actFxBaseCol[i3 + 2] = b;
    this.actFxCol[i3] = r;
    this.actFxCol[i3 + 1] = g;
    this.actFxCol[i3 + 2] = b;
    this.actFxLife[idx] = life;
    this.actFxMaxLife[idx] = Math.max(0.15, life);
    this.actFxGravity[idx] = gravity;
  }

  private updateActivityFx(dt: number) {
    const safeDt = Math.min(0.05, Math.max(0.004, dt));
    let anyAlive = false;
    const drag = Math.exp(-1.9 * safeDt);
    for (let i = 0; i < this.actFxMax; i++) {
      const rem = this.actFxLife[i];
      if (rem <= 0) continue;
      const next = rem - safeDt;
      const i3 = i * 3;
      if (next <= 0) {
        this.actFxLife[i] = 0;
        this.actFxPos[i3 + 1] = -999;
        this.actFxCol[i3] = 0;
        this.actFxCol[i3 + 1] = 0;
        this.actFxCol[i3 + 2] = 0;
        continue;
      }
      anyAlive = true;
      this.actFxLife[i] = next;
      this.actFxVel[i3] *= drag;
      this.actFxVel[i3 + 1] = this.actFxVel[i3 + 1] * drag - this.actFxGravity[i] * safeDt;
      this.actFxVel[i3 + 2] *= drag;
      this.actFxPos[i3] += this.actFxVel[i3] * safeDt;
      this.actFxPos[i3 + 1] += this.actFxVel[i3 + 1] * safeDt;
      this.actFxPos[i3 + 2] += this.actFxVel[i3 + 2] * safeDt;

      const ratio = next / this.actFxMaxLife[i];
      const fade = ratio < 0.35 ? ratio / 0.35 : 1;
      this.actFxCol[i3] = this.actFxBaseCol[i3] * fade;
      this.actFxCol[i3 + 1] = this.actFxBaseCol[i3 + 1] * fade;
      this.actFxCol[i3 + 2] = this.actFxBaseCol[i3 + 2] * fade;
    }

    this.activityFxPoints.visible = anyAlive;
    if (anyAlive) {
      (this.activityFxPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (this.activityFxPoints.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  private syncCitizens(world: WorldState, dt: number) {
    const activeIds = new Set<number>();
    const selectedId = this.callbacks.getSelectedCitizenId();
    const isRain = world.weather === 'rain';
    const isCold = world.weather === 'snow' || world.seasonIndex === 3;
    const govIds = new Set<number>();
    if (world.government) {
      for (const v of Object.values(world.government)) {
        if (typeof v === 'number') govIds.add(v);
      }
    }

    this.citizenWorldPositions.length = 0;

    for (const cit of world.citizens) {
      activeIds.add(cit.id);
      let rig = this.citizenRigs.get(cit.id);
      if (!rig) {
        const faceMats = this.buildCtx.citizenFaceMats;
        const chosenFaceMat =
          faceMats && faceMats.length > 0
            ? faceMats[cit.id % faceMats.length]
            : this.buildCtx.citizenFaceMat;
        rig = buildCitizenRig(
          cit.id,
          cit.outfit,
          cit.stage === 'Cao tuổi',
          this.buildCtx.citizenShadowMat,
          chosenFaceMat
        );
        this.citizenRigs.set(cit.id, rig);
        this.scene.add(rig.root);
        this.hitProxies.push(rig.hitProxy);
      }

      gridToWorld(cit.gx, cit.gy, _vec3);

      // 1. Strict Dry-Land & Bridge Deck Enforcement (ZERO citizens wading through rivers or ocean water!)
      const nearFootbridge = Math.hypot(_vec3.x - 1.65, _vec3.z - -3.29) < 2.25;
      const nearRoadBridge = Math.hypot(_vec3.x - ROAD_BRIDGE_CENTER.x, _vec3.z - ROAD_BRIDGE_CENTER.z) < 3.4;
      if (nearFootbridge) {
        const dBridge = Math.hypot(_vec3.x - 1.65, _vec3.z - -3.29);
        const archLift = Math.max(0, 1 - dBridge / 2.25) * 0.36;
        _vec3.y = Math.max(_vec3.y, 0.56 + archLift);
      } else if (nearRoadBridge) {
        _vec3.y = Math.max(_vec3.y, 0.86);
      } else {
        // Keep away from river water channel by gently sliding onto the dry bank
        const rDist = distanceToRiverXZ(_vec3.x, _vec3.z);
        if (rDist < 1.38) {
          // Sample gradient away from river centerline
          const rX = distanceToRiverXZ(_vec3.x + 0.35, _vec3.z) - rDist;
          const rZ = distanceToRiverXZ(_vec3.x, _vec3.z + 0.35) - rDist;
          const gLen = Math.hypot(rX, rZ) || 1;
          const push = 1.42 - rDist;
          _vec3.x += (rX / gLen) * push;
          _vec3.z += (rZ / gLen) * push;
          _vec3.y = groundHeightAt(_vec3.x, _vec3.z);
        }
        // Keep strictly on dry land above ocean shoreline (unless standing on Harbor quay or Airport deck!)
        if (_vec3.y < 0.22 && !isInsideTransportHub(_vec3.x, _vec3.z, 0.5)) {
          const toCenterLen = Math.hypot(_vec3.x + 1.0, _vec3.z - 0.5) || 1;
          for (let step = 0; step < 8 && _vec3.y < 0.22; step++) {
            _vec3.x -= ((_vec3.x + 1.0) / toCenterLen) * 0.65;
            _vec3.z -= ((_vec3.z - 0.5) / toCenterLen) * 0.65;
            _vec3.y = groundHeightAt(_vec3.x, _vec3.z);
          }
        } else if (isInsideTransportHub(_vec3.x, _vec3.z, 0.2)) {
          _vec3.y = Math.max(_vec3.y, _vec3.z > 20 ? 0.86 : 0.56);
        }
      }

      // 2. Solid Pedestrian-vs-Vehicle Collision Separation (never walk straight through a car!)
      if (this.transportSystem?.pushOutOfVehicles(_vec3.x, _vec3.z, _vec3)) {
        _vec3.y = Math.max(0.56, groundHeightAt(_vec3.x, _vec3.z));
      }

      // Track live citizen positions for car pedestrian-yielding radar
      this.citizenWorldPositions.push({ x: _vec3.x, z: _vec3.z });

      rig.root.position.copy(_vec3);
      const isChild = cit.stage === 'Trẻ em';
      const isYouth = cit.stage === 'Thanh niên';
      const isAdult = cit.stage === 'Trưởng thành';
      const isElder = cit.stage === 'Cao tuổi';

      const targetScale =
        cit.age <= 1
          ? 0.38
          : cit.age <= 3
            ? 0.48 + (cit.age - 1) * 0.04
            : cit.age <= 11
              ? 0.58 + (cit.age - 3) * 0.026
              : cit.age <= 14
                ? 0.81 + (cit.age - 11) * 0.035
                : isYouth
                  ? 0.96
                  : isAdult
                    ? 1.03
                    : 0.93;

      const anim = rig.anim;
      const safeDt = Math.max(0.016, Math.min(0.08, dt));
      if (!anim.yawInit) {
        rig.currentScale = targetScale;
      } else {
        rig.currentScale = THREE.MathUtils.damp(rig.currentScale, targetScale, 4.0, safeDt);
      }
      rig.root.scale.setScalar(rig.currentScale);

      // Age-group anatomical proportions (child larger cute head, youth lean torso, mature adult solid build, elder slight frame)
      const headProportion =
        cit.age <= 3 ? 1.18 : isChild ? 1.09 : isYouth ? 1.0 : isAdult ? 0.98 : 0.97;
      rig.headGroup.scale.setScalar(headProportion);

      // Shortest-angle smooth yaw turning + dynamic turn banking (leans naturally into turns!)
      let turnDelta = 0;
      if (!anim.yawInit) {
        anim.yaw = cit.heading;
        anim.yawInit = true;
      } else {
        let angleDiff = cit.heading - anim.yaw;
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
        turnDelta = angleDiff;
        anim.yaw += angleDiff * (1 - Math.exp(-9.2 * safeDt));
      }
      rig.bodyGroup.rotation.y = anim.yaw;

      // Determine authentic human behavior & emotion-driven posture weights
      const distToTarget = Math.hypot(cit.targetGx - cit.gx, cit.targetGy - cit.gy);
      const isMoving = distToTarget > 0.16 && world.speed > 0;
      const actLower = (cit.activity || '').toLowerCase();
      const jobLower = (cit.job || '').toLowerCase();
      const emoType = cit.emotion?.type || 'peaceful';
      const isLowMood = emoType === 'sad' || emoType === 'grieving' || emoType === 'tired';
      const isUpbeat = emoType === 'joyful' || emoType === 'excited' || emoType === 'in_love';
      const hourOfDay = (world.minuteOfDay / 60) % 24;
      const isNightOrDusk = hourOfDay >= 18.2 || hourOfDay < 5.8 || world.weather === 'fog';

      const canUseTools = cit.age >= 12;
      const isNearWater = distanceToRiverXZ(_vec3.x, _vec3.z) < 3.6 || _vec3.x > 11.5;
      const targetSleep =
        !isMoving &&
        (actLower.includes('ngủ') ||
          actLower.includes('nghỉ trưa') ||
          actLower.includes('nằm ườn') ||
          actLower.includes('ngồi ườn'))
          ? 1
          : 0;
      const targetAngry =
        !isMoving &&
        !targetSleep &&
        (emoType === 'angry' || actLower.includes('xô xát') || actLower.includes('ẩu đả'))
          ? 1
          : 0;
      // Only fish when actually near the river or eastern bay — never cast a fishing rod on dry grass or while piloting a boat!
      const targetFish =
        cit.age >= 8 &&
        isNearWater &&
        !isMoving &&
        !targetSleep &&
        !targetAngry &&
        !actLower.includes('lái tàu') &&
        (actLower.includes('đánh bắt') ||
          actLower.includes('câu cá') ||
          actLower.includes('vịnh') ||
          (jobLower.includes('ngư dân') && actLower.includes('làm')))
          ? 1
          : 0;
      const targetCode =
        canUseTools &&
        !isMoving &&
        !targetSleep &&
        !targetAngry &&
        !targetFish &&
        (actLower.includes('code') ||
          actLower.includes('lập trình') ||
          actLower.includes('máy tính') ||
          actLower.includes('tin học') ||
          actLower.includes('nghiên cứu') ||
          actLower.includes('mô phỏng hệ thống'))
          ? 1
          : 0;
      const targetPhone =
        canUseTools &&
        !targetSleep &&
        !targetAngry &&
        !targetFish &&
        !targetCode &&
        (actLower.includes('điện thoại') ||
          actLower.includes('nhắn tin') ||
          actLower.includes('gọi điện'))
          ? 1
          : 0;
      const targetCraft =
        canUseTools &&
        !isMoving &&
        !targetSleep &&
        !targetAngry &&
        !targetFish &&
        !targetCode &&
        !targetPhone &&
        (actLower.includes('chế tạo') ||
          actLower.includes('lắp ráp') ||
          actLower.includes('búa') ||
          actLower.includes('cờ-lê') ||
          actLower.includes('đóng bàn') ||
          actLower.includes('gia cố') ||
          actLower.includes('sửa chữa') ||
          actLower.includes('xây dựng') ||
          actLower.includes('sáng chế'))
          ? 1
          : 0;
      const targetArt =
        cit.age >= 6 &&
        !isMoving &&
        !targetSleep &&
        !targetAngry &&
        !targetFish &&
        !targetCode &&
        !targetPhone &&
        !targetCraft &&
        (actLower.includes('vẽ tranh') ||
          actLower.includes('ký họa') ||
          actLower.includes('chạm khắc') ||
          actLower.includes('mỹ nghệ') ||
          actLower.includes('đèn lồng nghệ thuật'))
          ? 1
          : 0;
      const targetGarden =
        cit.age >= 6 &&
        !isMoving &&
        !targetSleep &&
        !targetAngry &&
        !targetFish &&
        !targetCode &&
        !targetPhone &&
        !targetCraft &&
        !targetArt &&
        (actLower.includes('chăm sóc') ||
          actLower.includes('thu hoạch') ||
          actLower.includes('tưới') ||
          actLower.includes('trồng') ||
          actLower.includes('nhà kính') ||
          actLower.includes('thảo mộc'))
          ? 1
          : 0;
      const targetEat =
        !isMoving &&
        !targetSleep &&
        !targetAngry &&
        !targetFish &&
        !targetCode &&
        !targetPhone &&
        !targetCraft &&
        !targetArt &&
        !targetGarden &&
        (actLower.includes('nấu') ||
          actLower.includes('ăn') ||
          actLower.includes('trà') ||
          actLower.includes('bánh') ||
          actLower.includes('ẩm thực'))
          ? 1
          : 0;
      const targetPet =
        !isMoving &&
        !targetSleep &&
        !targetAngry &&
        !targetFish &&
        !targetCode &&
        !targetCraft &&
        !targetArt &&
        !targetGarden &&
        !targetEat &&
        ((cit.petPlayTimer ?? 0) > 0 ||
          actLower.includes('chó') ||
          actLower.includes('mèo'))
          ? 1
          : 0;
      const targetSing =
        !isMoving &&
        !targetSleep &&
        !targetAngry &&
        !targetFish &&
        !targetCode &&
        !targetCraft &&
        !targetArt &&
        !targetGarden &&
        !targetEat &&
        (actLower.includes('ca hát') ||
          actLower.includes('văn nghệ') ||
          actLower.includes('lễ hội') ||
          actLower.includes('đàn'))
          ? 1
          : 0;
      const targetTalk =
        !isMoving &&
        !targetSleep &&
        !targetAngry &&
        !targetFish &&
        !targetCode &&
        !targetPhone &&
        !targetCraft &&
        !targetArt &&
        !targetGarden &&
        !targetEat &&
        !targetSing &&
        (cit.speechTimer > 0 ||
          actLower.includes('trò chuyện') ||
          actLower.includes('tâm sự') ||
          actLower.includes('sum họp') ||
          actLower.includes('hòa giải') ||
          actLower.includes('giảng dạy') ||
          actLower.includes('khoe khoang') ||
          actLower.includes('so bì'))
          ? 1
          : 0;
      const targetWork =
        !isMoving &&
        !targetSleep &&
        !targetAngry &&
        !targetFish &&
        !targetCode &&
        !targetPhone &&
        !targetCraft &&
        !targetArt &&
        !targetGarden &&
        !targetEat &&
        !targetPet &&
        !targetSing &&
        !targetTalk &&
        (actLower.includes('bào chế') ||
          actLower.includes('bỏ phiếu') ||
          actLower.includes('chợ') ||
          actLower.includes('làm') ||
          actLower.includes('học') ||
          actLower.includes('đánh bắt') ||
          actLower.includes('đắp người tuyết'))
          ? 1
          : 0;

      anim.walkWeight = THREE.MathUtils.damp(anim.walkWeight, isMoving ? 1 : 0, 8.0, safeDt);
      anim.crouchWeight = THREE.MathUtils.damp(anim.crouchWeight, targetPet, 6.0, safeDt);
      anim.talkWeight = THREE.MathUtils.damp(anim.talkWeight, targetTalk, 6.5, safeDt);
      anim.singWeight = THREE.MathUtils.damp(anim.singWeight, targetSing, 5.5, safeDt);
      anim.workWeight = THREE.MathUtils.damp(anim.workWeight, targetWork, 6.0, safeDt);
      anim.sleepWeight = THREE.MathUtils.damp(anim.sleepWeight, targetSleep, 4.5, safeDt);
      anim.codeWeight = THREE.MathUtils.damp(anim.codeWeight, targetCode, 6.5, safeDt);
      anim.phoneWeight = THREE.MathUtils.damp(anim.phoneWeight, targetPhone, 7.0, safeDt);
      anim.craftWeight = THREE.MathUtils.damp(anim.craftWeight, targetCraft, 6.5, safeDt);
      anim.artWeight = THREE.MathUtils.damp(anim.artWeight, targetArt, 6.0, safeDt);
      anim.fishWeight = THREE.MathUtils.damp(anim.fishWeight, targetFish, 5.5, safeDt);
      anim.gardenWeight = THREE.MathUtils.damp(anim.gardenWeight, targetGarden, 6.0, safeDt);
      anim.eatWeight = THREE.MathUtils.damp(anim.eatWeight, targetEat, 6.0, safeDt);
      anim.angryWeight = THREE.MathUtils.damp(anim.angryWeight, targetAngry, 7.5, safeDt);

      // Dynamic turn banking (subtle, realistic lean into turns — never cartoony!)
      const targetBank = THREE.MathUtils.clamp(-turnDelta * 0.25 * anim.walkWeight, -0.1, 0.1);
      anim.turnBank = THREE.MathUtils.damp(anim.turnBank, targetBank, 9.0, safeDt);

      // Subtle grounded weight spring (natural footsteps without rubbery distortion)
      const sqForce = -130 * anim.squash - 18.0 * anim.squashVel;
      anim.squashVel += sqForce * safeDt;
      anim.squash = THREE.MathUtils.clamp(anim.squash + anim.squashVel * safeDt, -0.04, 0.04);

      const gaitFreq =
        cit.age <= 1
          ? 4.2
          : cit.age <= 3
            ? 6.2
            : isChild
              ? 9.2
              : isYouth
                ? 8.4
                : isElder
                  ? 5.4
                  : emoType === 'angry'
                    ? 9.0
                    : isLowMood
                      ? 5.8
                      : isUpbeat
                        ? 8.2
                        : 7.4;
      if (anim.walkWeight > 0.02) {
        anim.stridePhase += safeDt * gaitFreq * (0.45 + 0.55 * anim.walkWeight);
        const stepSign = Math.sin(anim.stridePhase) >= 0 ? 1 : -1;
        if (stepSign !== anim.lastStepSign) {
          anim.lastStepSign = stepSign;
          anim.squashVel += 0.32;
        }
      }

      // Natural human head glances & calm idle pacing (NO weird repetitive arm waving!)
      anim.glanceTimer -= safeDt;
      if (anim.glanceTimer <= 0) {
        anim.glanceTimer = 2.2 + (((cit.id * 37 + Math.floor(this.elapsed * 2)) % 10) * 0.35);
        const seed = Math.sin(this.elapsed * 1.43 + cit.id * 4.71);
        const seed2 = Math.cos(this.elapsed * 1.07 + cit.id * 3.19);
        anim.glanceYaw = isMoving ? seed * 0.16 : seed * 0.38;
        anim.glancePitch = isLowMood ? 0.12 + Math.abs(seed2) * 0.06 : seed2 * 0.11;
      }

      const w = anim.walkWeight;
      const idleW = 1 - w;
      const sp = anim.stridePhase;
      const t = this.elapsed;
      const breathPhase = t * (anim.sleepWeight > 0.5 ? 1.25 : 2.0) + cit.id * 1.7;
      const breath = Math.sin(breathPhase);

      const isSleepingIndoors = anim.sleepWeight > 0.45;
      const isSelectedCitizen = cit.id === selectedId;

      // =========================================================================
      // REAL HUMAN SLEEPING: Never stand outside in snow pretending to sleep!
      // Citizens go INSIDE their home; if selected/followed, show them lying flat
      // horizontally on a real 3D wooden bed with pillow & breathing quilted blanket!
      // =========================================================================
      if (isSleepingIndoors) {
        // Hide all awake tools/workstations cleanly
        rig.laptopProp.visible = false;
        rig.phoneProp.visible = false;
        rig.craftToolProp.visible = false;
        rig.artBrushProp.visible = false;
        rig.artPaletteProp.visible = false;
        rig.fishingRodProp.visible = false;
        rig.fishingSceneProp.visible = false;
        rig.wateringCanProp.visible = false;
        rig.guitarProp.visible = false;
        rig.foodBowlProp.visible = false;
        rig.spoonProp.visible = false;
        rig.lanternProp.visible = false;
        rig.elderCane.visible = false;
        rig.umbrella.visible = false;
        rig.workDeskProp.visible = false;
        rig.workbenchProp.visible = false;
        rig.gardenPlotProp.visible = false;
        rig.easelProp.visible = false;
        rig.workTableProp.visible = false;
        rig.emotionEffectGroup.visible = false;
        rig.ballotMarker.visible = false;
        rig.selectionRing.visible = isSelectedCitizen;

        if (!isSelectedCitizen) {
          // Tucked indoors behind home walls (zero people standing outside in the snow!)
          rig.bodyGroup.visible = false;
          rig.shadow.visible = false;
          rig.sleepBedProp.visible = false;
        } else {
          // Selected / followed sleeping citizen: display cozy bedroom cutaway lying horizontally in bed!
          rig.bodyGroup.visible = true;
          rig.shadow.visible = false;
          rig.sleepBedProp.visible = true;
          rig.bodyGroup.scale.set(1, 1, 1);

          // Lie flat horizontally on the wooden bed, head resting calmly on white pillow!
          rig.pelvisGroup.position.set(0, 0.34, 0.14);
          rig.pelvisGroup.rotation.set(-Math.PI / 2, 0, 0);
          rig.upperBodyGroup.rotation.set(0, 0, 0);
          rig.torsoMesh.scale.set(1.0, 1 + breath * 0.025, 1 + breath * 0.04);

          // Relaxed straight legs tucked beneath the quilted blanket
          rig.leftHip.rotation.set(0.04, 0, 0);
          rig.rightHip.rotation.set(0.04, 0, 0);
          rig.leftKnee.rotation.set(0.06, 0, 0);
          rig.rightKnee.rotation.set(0.06, 0, 0);

          // Arms resting naturally along sides / chest
          rig.leftShoulder.rotation.set(-0.18, 0, 0.14);
          rig.rightShoulder.rotation.set(-0.18, 0, -0.14);
          rig.leftElbow.rotation.x = -0.32;
          rig.rightElbow.rotation.x = -0.32;

          // Head resting softly on pillow
          rig.headGroup.rotation.set(0.08, Math.sin(t * 0.4 + cit.id) * 0.1, 0.08);
          rig.sleepBlanket.scale.set(1, 1 + breath * 0.08, 1);
        }

        // Gentle dreamy sleep sparkles floating above home roof / sleeping bed
        anim.fxCooldown -= safeDt;
        if (anim.fxCooldown <= 0) {
          anim.fxCooldown = isSelectedCitizen ? 0.65 : 1.8;
          this.spawnActivityFx(
            rig.root.position.x + (Math.random() - 0.5) * 0.25,
            rig.root.position.y + (isSelectedCitizen ? 0.85 : 2.35),
            rig.root.position.z + (Math.random() - 0.5) * 0.25,
            0.08,
            0.48,
            0.06,
            0.84,
            0.9,
            1.0,
            1.2,
            -0.08
          );
        }

        // Also keep companion pet curled up peacefully indoors (or right beside bed if selected)
        if (cit.pet && this.companionPets.has(cit.id)) {
          const petRig = this.companionPets.get(cit.id)!;
          petRig.root.visible = isSelectedCitizen;
          if (isSelectedCitizen) {
            const pX = rig.root.position.x + Math.cos(anim.yaw) * 0.65;
            const pZ = rig.root.position.z - Math.sin(anim.yaw) * 0.65;
            petRig.root.position.set(pX, groundHeightAt(pX, pZ), pZ);
            petRig.bodyGroup.position.y = -0.04;
            petRig.tail.rotation.z = Math.sin(t * 1.4 + cit.id) * 0.08;
            petRig.head.rotation.y = 0.25;
            for (let li = 0; li < petRig.legs.length; li++) {
              petRig.legs[li].rotation.x = 0.65;
            }
          }
        }
        continue;
      }

      // Citizen is awake & active outdoors — ensure normal visibility and upright pelvis!
      rig.bodyGroup.visible = true;
      rig.shadow.visible = true;
      rig.sleepBedProp.visible = false;
      rig.pelvisGroup.rotation.x = 0;

      // Grounded activity visibility flags (every work action has a REAL physical workstation!)
      const showFishing = !isRain && anim.fishWeight > 0.35;
      const showDesk = !isRain && !showFishing && anim.codeWeight > 0.35;
      const showPhone = !isRain && !showFishing && !showDesk && anim.phoneWeight > 0.35;
      const showWorkbench = !isRain && !showFishing && !showDesk && !showPhone && anim.craftWeight > 0.35;
      const showEasel =
        !isRain && !showFishing && !showDesk && !showPhone && !showWorkbench && anim.artWeight > 0.35;
      const showGardenPlot =
        !isRain &&
        !showFishing &&
        !showDesk &&
        !showPhone &&
        !showWorkbench &&
        !showEasel &&
        anim.gardenWeight > 0.35;
      const showEatTools =
        !isRain &&
        !showFishing &&
        !showDesk &&
        !showPhone &&
        !showWorkbench &&
        !showEasel &&
        !showGardenPlot &&
        anim.eatWeight > 0.35;
      const showGuitar =
        !isRain &&
        !showFishing &&
        !showDesk &&
        !showPhone &&
        !showWorkbench &&
        !showEasel &&
        !showGardenPlot &&
        !showEatTools &&
        anim.singWeight > 0.35;
      const showWorkTable =
        !isRain &&
        !showFishing &&
        !showDesk &&
        !showPhone &&
        !showWorkbench &&
        !showEasel &&
        !showGardenPlot &&
        !showEatTools &&
        !showGuitar &&
        anim.workWeight > 0.35;
      const showLantern =
        isNightOrDusk &&
        cit.age >= 8 &&
        !showDesk &&
        !showWorkbench &&
        !showEasel &&
        !showEatTools &&
        !showGuitar &&
        !showFishing &&
        !showWorkTable;

      // Realistic eased activity cycles (calm, deliberate, believable human cadence!)
      const fishCycle = ((t * 0.16 + cit.id * 0.23) % 1 + 1) % 1;
      const fishCast = fishCycle < 0.15 ? Math.sin((fishCycle / 0.15) * Math.PI) : 0;
      const fishBite = fishCycle >= 0.65 && fishCycle < 0.76 ? (fishCycle - 0.65) / 0.11 : 0;
      const fishReel = fishCycle >= 0.76 && fishCycle < 0.93 ? (fishCycle - 0.76) / 0.17 : 0;

      // Realistic carpentry hammer rhythm (measured lift -> solid tap onto timber beam on workbench)
      const craftCycle = ((t * 0.95 + cit.id * 0.31) % 1 + 1) % 1;
      let craftArc = 0;
      if (craftCycle < 0.54) {
        const u = craftCycle / 0.54;
        craftArc = u * u * (3 - 2 * u);
      } else if (craftCycle < 0.68) {
        const u = (craftCycle - 0.54) / 0.14;
        craftArc = 1 - u * u * 1.45;
      } else {
        const u = (craftCycle - 0.68) / 0.32;
        craftArc = -0.45 * (1 - u);
      }

      const gardenCycle = ((t * 0.36 + cit.id * 0.19) % 1 + 1) % 1;
      const gardenPouring = gardenCycle < 0.7 ? 1 : 0;
      const gardenSweep = Math.sin(t * 1.8 + cit.id);

      const eatCycle = ((t * 0.38 + cit.id * 0.37) % 1 + 1) % 1;
      const eatLift = eatCycle < 0.38 ? Math.sin((eatCycle / 0.38) * Math.PI) : 0;

      const angryBeat = Math.sin(t * 7.5 + cit.id * 1.9);

      // Refined subtle squash-and-stretch
      const sx = 1 + anim.squash * 0.5;
      const sy = 1 - anim.squash * 0.65;
      rig.bodyGroup.scale.set(sx, sy, sx);

      // 1. Pelvis: Natural walking bounce OR cleanly seated on wooden stool at study desk!
      const sitWeight = showDesk ? anim.codeWeight : 0;
      const strideBounce =
        Math.pow(Math.abs(Math.sin(sp)), 0.85) *
        (isChild ? 0.065 : isLowMood ? 0.025 : 0.044) *
        w;
      const idleWeightShift = Math.sin(t * 0.95 + cit.id * 2.3) * 0.015 * idleW * (1 - sitWeight);
      const crouchDrop = anim.crouchWeight * 0.13 + anim.gardenWeight * 0.06 + sitWeight * 0.14;

      rig.pelvisGroup.position.set(
        idleWeightShift,
        0.43 + strideBounce - crouchDrop,
        sitWeight * -0.02
      );
      rig.pelvisGroup.rotation.z =
        Math.sin(sp) * 0.04 * w +
        anim.turnBank * 0.45 +
        idleWeightShift * 1.1;

      // 2. Articulated Hips & Knees: Natural stride OR proper seated posture at desk!
      const strideAmp = (isChild ? 0.56 : isLowMood ? 0.3 : 0.46) * w;
      const leftHipSwing = Math.sin(sp) * strideAmp;
      const rightHipSwing = -leftHipSwing;
      const bendBias = anim.crouchWeight * 0.42 + anim.gardenWeight * 0.16;

      rig.leftHip.rotation.x = THREE.MathUtils.lerp(leftHipSwing - bendBias, -1.28, sitWeight);
      rig.rightHip.rotation.x = THREE.MathUtils.lerp(rightHipSwing - bendBias, -1.28, sitWeight);
      rig.leftKnee.rotation.x = THREE.MathUtils.lerp(
        Math.max(0, -Math.cos(sp)) * 0.62 * w + bendBias * 1.65,
        1.32,
        sitWeight
      );
      rig.rightKnee.rotation.x = THREE.MathUtils.lerp(
        Math.max(0, Math.cos(sp)) * 0.62 * w + bendBias * 1.65,
        1.32,
        sitWeight
      );

      // 3. Articulated Spine / Upper Body: calm breathing, purposeful lean toward real desk/workbench/garden!
      const torsoWidth = isYouth ? 0.93 : isAdult ? 1.06 : isElder ? 0.95 : 0.98;
      rig.torsoMesh.scale.set(
        torsoWidth * (1 + breath * 0.02),
        1 + breath * 0.012,
        torsoWidth * (1 + breath * 0.024)
      );
      const elderStoop = isElder ? 0.12 : 0;
      const forwardLean =
        elderStoop +
        w * (isRain ? 0.11 : 0.065) +
        anim.crouchWeight * 0.34 +
        anim.workWeight * 0.14 +
        anim.codeWeight * 0.14 +
        anim.craftWeight * (0.16 - craftArc * 0.08) +
        anim.artWeight * 0.08 +
        anim.fishWeight * (0.14 - fishCast * 0.16 - fishReel * 0.2) +
        anim.gardenWeight * (0.14 + gardenPouring * 0.14) +
        anim.eatWeight * 0.08 +
        anim.angryWeight * 0.14 +
        (isLowMood ? 0.08 : 0);
      const spineTwist =
        -Math.sin(sp) * (isElder ? 0.05 : 0.09) * w +
        Math.sin(t * 2.4 + cit.id) * 0.07 * anim.talkWeight +
        Math.sin(t * 2.1 + cit.id) * 0.08 * anim.singWeight +
        craftArc * 0.09 * anim.craftWeight +
        gardenSweep * 0.12 * anim.gardenWeight;
      const spineRoll =
        anim.turnBank +
        Math.cos(t * 2.6 + cit.id) * 0.05 * anim.singWeight;
      rig.upperBodyGroup.rotation.set(forwardLean, spineTwist, spineRoll);

      // 4. Articulated Shoulders & Elbows — realistic, restrained, grounded human gestures!
      const armWalkAmp = (isElder ? 0.22 : isLowMood ? 0.26 : 0.42) * w;
      let lShX = -Math.sin(sp) * armWalkAmp;
      let rShX = Math.sin(sp) * armWalkAmp;
      let lShZ = 0.07 + breath * 0.012;
      let rShZ = -0.07 - breath * 0.012;
      let lElbX = -0.15 - Math.max(0, -Math.sin(sp)) * 0.36 * w;
      let rElbX = -0.15 - Math.max(0, Math.sin(sp)) * 0.36 * w;

      // Natural calm conversational gestures (ONLY when speaking or chatting)
      if (anim.talkWeight > 0.02) {
        const tw = anim.talkWeight;
        const gA = Math.sin(t * 3.6 + cit.id * 2.1);
        const gB = Math.cos(t * 3.1 + cit.id * 1.4);
        lShX += (-0.28 + gA * 0.14) * tw;
        rShX += (-0.34 + gB * 0.16) * tw;
        lShZ += 0.1 * tw;
        rShZ -= 0.1 * tw;
        lElbX += (-0.52 + gB * 0.15) * tw;
        rElbX += (-0.58 + gA * 0.16) * tw;
      }

      // Grounded Fishing next to river/bay
      if (anim.fishWeight > 0.02) {
        const fw = anim.fishWeight;
        const waitBob = Math.sin(t * 2.0 + cit.id) * 0.04;
        const rodRaise = fishCast * 0.55 + fishReel * 0.48 - fishBite * 0.14;
        rShX = THREE.MathUtils.lerp(rShX, -0.68 - rodRaise + waitBob, fw);
        rShZ = THREE.MathUtils.lerp(rShZ, -0.05, fw);
        rElbX = THREE.MathUtils.lerp(rElbX, -0.52 - fishReel * 0.28, fw);
        const reelCrank = fishReel > 0 ? Math.sin(t * 11) * 0.2 : 0;
        lShX = THREE.MathUtils.lerp(lShX, -0.56 + reelCrank * 0.25, fw);
        lShZ = THREE.MathUtils.lerp(lShZ, -0.18, fw);
        lElbX = THREE.MathUtils.lerp(lElbX, -0.88 + reelCrank, fw);
      }

      // Grounded Gardening: tilting watering can smoothly over real raised garden planter bed
      if (anim.gardenWeight > 0.02) {
        const gw = anim.gardenWeight;
        rShX = THREE.MathUtils.lerp(rShX, -0.58 - gardenPouring * 0.2, gw);
        rShZ = THREE.MathUtils.lerp(rShZ, -0.08 + gardenSweep * 0.12, gw);
        rElbX = THREE.MathUtils.lerp(rElbX, -0.42 - gardenPouring * 0.24, gw);
        lShX = THREE.MathUtils.lerp(lShX, -0.18, gw);
        lShZ = THREE.MathUtils.lerp(lShZ, 0.12, gw);
        lElbX = THREE.MathUtils.lerp(lElbX, -0.48, gw);
      }

      // Calm Dining: holding bowl steadily & bringing spoon naturally to mouth
      if (anim.eatWeight > 0.02) {
        const ew = anim.eatWeight;
        lShX = THREE.MathUtils.lerp(lShX, -0.62, ew);
        lShZ = THREE.MathUtils.lerp(lShZ, -0.18, ew);
        lElbX = THREE.MathUtils.lerp(lElbX, -1.05, ew);
        rShX = THREE.MathUtils.lerp(rShX, -0.58 - eatLift * 0.36, ew);
        rShZ = THREE.MathUtils.lerp(rShZ, 0.2, ew);
        rElbX = THREE.MathUtils.lerp(rElbX, -0.88 - eatLift * 0.55, ew);
      }

      // Angry confrontation: tense clenched arms & sharp gesture (not goofy flailing)
      if (anim.angryWeight > 0.02) {
        const aw = anim.angryWeight;
        lShX = THREE.MathUtils.lerp(lShX, -0.52 + angryBeat * 0.18, aw);
        rShX = THREE.MathUtils.lerp(rShX, -0.58 - angryBeat * 0.2, aw);
        lShZ = THREE.MathUtils.lerp(lShZ, 0.18, aw);
        rShZ = THREE.MathUtils.lerp(rShZ, -0.18, aw);
        lElbX = THREE.MathUtils.lerp(lElbX, -0.86, aw);
        rElbX = THREE.MathUtils.lerp(rElbX, -0.86, aw);
      }

      // Grounded Table Work (Market, Clinic, Civic desk): hands working purposefully on workTableProp!
      if (anim.workWeight > 0.02) {
        const ww = anim.workWeight;
        const workMotion = Math.sin(t * 2.8 + cit.id);
        lShX = THREE.MathUtils.lerp(lShX, -0.48 + workMotion * 0.08, ww);
        rShX = THREE.MathUtils.lerp(rShX, -0.52 - workMotion * 0.1, ww);
        lShZ = THREE.MathUtils.lerp(lShZ, -0.06, ww);
        rShZ = THREE.MathUtils.lerp(rShZ, 0.06, ww);
        lElbX = THREE.MathUtils.lerp(lElbX, -0.78 - workMotion * 0.08, ww);
        rElbX = THREE.MathUtils.lerp(rElbX, -0.82 + workMotion * 0.1, ww);
      }

      // Seated Coding / Research at Real Wooden Desk (subtle authentic typing on laptop keyboard!)
      if (anim.codeWeight > 0.02) {
        const cw = anim.codeWeight;
        const typeL = Math.sin(t * 11.5 + cit.id * 1.3);
        const typeR = Math.cos(t * 12.8 + cit.id * 2.7);
        lShX = THREE.MathUtils.lerp(lShX, -0.52 + typeL * 0.025, cw);
        rShX = THREE.MathUtils.lerp(rShX, -0.52 + typeR * 0.025, cw);
        lShZ = THREE.MathUtils.lerp(lShZ, -0.1, cw);
        rShZ = THREE.MathUtils.lerp(rShZ, 0.1, cw);
        lElbX = THREE.MathUtils.lerp(lElbX, -0.96 + typeL * 0.06, cw);
        rElbX = THREE.MathUtils.lerp(rElbX, -0.96 + typeR * 0.06, cw);
      }

      // Smartphone texting or calling naturally
      const isPhoneCall = actLower.includes('gọi điện');
      if (anim.phoneWeight > 0.02) {
        const phw = anim.phoneWeight;
        if (isPhoneCall) {
          rShX = THREE.MathUtils.lerp(rShX, -0.88, phw);
          rShZ = THREE.MathUtils.lerp(rShZ, 0.14, phw);
          rElbX = THREE.MathUtils.lerp(rElbX, -1.48, phw);
        } else {
          rShX = THREE.MathUtils.lerp(rShX, -0.62, phw);
          rShZ = THREE.MathUtils.lerp(rShZ, 0.18, phw);
          rElbX = THREE.MathUtils.lerp(rElbX, -1.16 + Math.sin(t * 5.0 + cit.id) * 0.03, phw);
        }
      }

      // Carpentry at Real Workbench: left hand steadies plank, right hand strikes squarely downward!
      if (anim.craftWeight > 0.02) {
        const crw = anim.craftWeight;
        rShX = THREE.MathUtils.lerp(rShX, -0.78 - craftArc * 0.56, crw);
        rShZ = THREE.MathUtils.lerp(rShZ, -0.08, crw);
        rElbX = THREE.MathUtils.lerp(rElbX, -0.62 + craftArc * 0.36, crw);
        lShX = THREE.MathUtils.lerp(lShX, -0.56, crw);
        lShZ = THREE.MathUtils.lerp(lShZ, -0.1, crw);
        lElbX = THREE.MathUtils.lerp(lElbX, -0.78, crw);
      }

      // Painting at Real Artist Easel: calm painterly strokes on canvas!
      if (anim.artWeight > 0.02) {
        const aw = anim.artWeight;
        const brushSweepX = Math.sin(t * 2.2 + cit.id);
        const brushSweepZ = Math.cos(t * 1.7 + cit.id * 1.5);
        rShX = THREE.MathUtils.lerp(rShX, -0.78 + brushSweepX * 0.14, aw);
        rShZ = THREE.MathUtils.lerp(rShZ, -0.06 + brushSweepZ * 0.14, aw);
        rElbX = THREE.MathUtils.lerp(rElbX, -0.58 + brushSweepX * 0.1, aw);
        lShX = THREE.MathUtils.lerp(lShX, -0.52, aw);
        lShZ = THREE.MathUtils.lerp(lShZ, 0.1, aw);
        lElbX = THREE.MathUtils.lerp(lElbX, -0.96, aw);
      }

      // Petting companion dog or cat
      if (anim.crouchWeight > 0.02) {
        const pw = anim.crouchWeight;
        const petStroke = Math.sin(t * 4.5 + cit.id);
        rShX = THREE.MathUtils.lerp(rShX, -0.72 + petStroke * 0.18, pw);
        rElbX = THREE.MathUtils.lerp(rElbX, -0.38 + petStroke * 0.14, pw);
        lShX = THREE.MathUtils.lerp(lShX, -0.25, pw);
        lElbX = THREE.MathUtils.lerp(lElbX, -0.4, pw);
      }

      // Acoustic Guitar Strumming
      if (anim.singWeight > 0.02) {
        const sw = anim.singWeight;
        const strum = Math.sin(t * 8.4 + cit.id);
        rShX = THREE.MathUtils.lerp(rShX, -0.5 + strum * 0.05, sw);
        rShZ = THREE.MathUtils.lerp(rShZ, 0.24, sw);
        rElbX = THREE.MathUtils.lerp(rElbX, -1.08 + strum * 0.18, sw);
        lShX = THREE.MathUtils.lerp(lShX, -0.66, sw);
        lShZ = THREE.MathUtils.lerp(lShZ, -0.14, sw);
        lElbX = THREE.MathUtils.lerp(lElbX, -1.12, sw);
      }

      if (showLantern) {
        lShX = THREE.MathUtils.lerp(lShX, -0.52 + Math.sin(sp) * 0.06 * w, 0.85);
        lShZ = 0.1;
        lElbX = -0.62;
      }

      const useWalkingCane =
        isElder &&
        !isRain &&
        !showFishing &&
        !showDesk &&
        !showPhone &&
        !showWorkbench &&
        !showEasel &&
        !showGardenPlot &&
        !showEatTools &&
        !showGuitar &&
        !showWorkTable;
      if (useWalkingCane) {
        rShX = -0.32 + Math.sin(sp) * 0.16 * w;
        rShZ = -0.08;
        rElbX = -0.42 + Math.max(0, Math.sin(sp)) * 0.1 * w;
      }

      if (isRain) {
        rShX = -0.66 + Math.sin(sp) * 0.05 * w;
        rShZ = -0.08;
        rElbX = -0.82;
      }

      rig.leftShoulder.rotation.set(lShX, 0, lShZ);
      rig.rightShoulder.rotation.set(rShX, 0, rShZ);
      rig.leftElbow.rotation.x = lElbX;
      rig.rightElbow.rotation.x = rElbX;

      // 5. Natural Expressive Head Tracking
      const isStargazing = actLower.includes('ngắm sao') || actLower.includes('đom đóm');
      const focusSuppression = Math.max(
        anim.codeWeight,
        anim.phoneWeight,
        anim.craftWeight,
        anim.artWeight,
        anim.fishWeight,
        anim.workWeight
      );
      const targetHeadYaw =
        anim.glanceYaw * (1 - focusSuppression * 0.78) +
        Math.sin(t * 2.2 + cit.id) * 0.1 * anim.talkWeight +
        Math.sin(t * 1.6 + cit.id) * 0.07 * anim.artWeight +
        Math.sin(t * 9.5 + cit.id) * 0.1 * anim.angryWeight;
      const targetHeadPitch =
        (isStargazing ? -0.24 : 0) +
        anim.crouchWeight * 0.24 +
        anim.workWeight * 0.22 +
        anim.codeWeight * 0.24 +
        anim.phoneWeight * (isPhoneCall ? 0.04 : 0.26) +
        anim.craftWeight * 0.24 +
        anim.artWeight * 0.08 +
        anim.fishWeight * (0.2 - fishReel * 0.22) +
        anim.gardenWeight * (0.26 * gardenPouring) +
        anim.eatWeight * (0.12 + eatLift * 0.1) +
        Math.sin(t * 4.5 + cit.id) * 0.06 * anim.talkWeight +
        anim.glancePitch * (1 - focusSuppression * 0.75) -
        (isElder ? 0.06 : 0);
      const targetHeadRoll =
        Math.sin(t * 1.8 + cit.id) * 0.05 * anim.talkWeight +
        (isPhoneCall ? -0.12 * anim.phoneWeight : 0);

      rig.headGroup.rotation.y = THREE.MathUtils.damp(rig.headGroup.rotation.y, targetHeadYaw, 6.0, safeDt);
      rig.headGroup.rotation.x = THREE.MathUtils.damp(rig.headGroup.rotation.x, targetHeadPitch, 6.0, safeDt);
      rig.headGroup.rotation.z = THREE.MathUtils.damp(rig.headGroup.rotation.z, targetHeadRoll, 6.0, safeDt);

      // Animate Fishing Scene Prop (only when genuinely fishing near water!)
      rig.fishingRodProp.visible = showFishing;
      rig.fishingSceneProp.visible = showFishing;
      if (showFishing) {
        const ripScale =
          fishBite > 0 || fishReel > 0
            ? 1.0 + ((t * 2.5) % 1) * 1.05
            : 0.75 + ((t * 0.7 + cit.id * 0.1) % 1) * 0.7;
        rig.fishingRipple.scale.set(ripScale, ripScale, 1);
        rig.fishingBobber.position.y =
          fishBite > 0
            ? -0.04 + Math.sin(t * 24) * 0.035
            : fishReel > 0
              ? 0.06 + fishReel * 0.32
              : 0.03 + Math.sin(t * 3.8 + cit.id) * 0.02;
        rig.fishingBobber.rotation.z = fishBite > 0 ? Math.sin(t * 18) * 0.35 : Math.sin(t * 2.2) * 0.1;

        if (fishReel > 0.08 && fishReel < 0.92) {
          rig.fishingFish.visible = true;
          const arc = Math.sin(fishReel * Math.PI);
          rig.fishingFish.position.set(
            Math.sin(fishReel * Math.PI * 2) * 0.06,
            0.08 + arc * 0.65,
            -fishReel * 0.5
          );
          rig.fishingFish.rotation.set(-0.7 + fishReel * 1.4, Math.sin(t * 20) * 0.25, 0);
        } else {
          rig.fishingFish.visible = false;
        }
      }

      // Grounded Activity Micro-Particles (splashes at water, droplets on garden bed, sparks on workbench, steam over food!)
      anim.fxCooldown -= safeDt;
      if (anim.fxCooldown <= 0) {
        const fwdX = Math.sin(anim.yaw);
        const fwdZ = Math.cos(anim.yaw);
        const baseX = rig.root.position.x;
        const baseY = rig.root.position.y;
        const baseZ = rig.root.position.z;
        const sc = rig.currentScale;

        if (showFishing && (fishBite > 0.1 || (fishReel > 0.08 && fishReel < 0.6))) {
          anim.fxCooldown = 0.11;
          const sxPos = baseX + fwdX * 1.02 * sc;
          const szPos = baseZ + fwdZ * 1.02 * sc;
          this.spawnActivityFx(
            sxPos + (Math.random() - 0.5) * 0.16,
            baseY + 0.12,
            szPos + (Math.random() - 0.5) * 0.16,
            (Math.random() - 0.5) * 1.0,
            1.2 + Math.random() * 0.8,
            (Math.random() - 0.5) * 1.0,
            0.74,
            0.94,
            1.0,
            0.5,
            4.2
          );
        } else if (showGardenPlot && gardenPouring > 0.5) {
          anim.fxCooldown = 0.09;
          const px = baseX + fwdX * 0.62 * sc + (Math.random() - 0.5) * 0.14;
          const pz = baseZ + fwdZ * 0.62 * sc + (Math.random() - 0.5) * 0.14;
          this.spawnActivityFx(
            px,
            baseY + 0.58 * sc,
            pz,
            fwdX * 0.32 + (Math.random() - 0.5) * 0.18,
            0.05,
            fwdZ * 0.32 + (Math.random() - 0.5) * 0.18,
            0.48,
            0.88,
            1.0,
            0.45,
            3.8
          );
        } else if (showWorkbench && craftCycle >= 0.62 && craftCycle <= 0.72) {
          anim.fxCooldown = 0.22;
          const sxPos = baseX + fwdX * 0.48 * sc;
          const szPos = baseZ + fwdZ * 0.48 * sc;
          for (let k = 0; k < 3; k++) {
            this.spawnActivityFx(
              sxPos,
              baseY + 0.68 * sc,
              szPos,
              (Math.random() - 0.5) * 1.6,
              0.9 + Math.random() * 0.8,
              (Math.random() - 0.5) * 1.6,
              1.0,
              0.84,
              0.32,
              0.38,
              4.6
            );
          }
        } else if (showEatTools) {
          anim.fxCooldown = 0.32;
          this.spawnActivityFx(
            baseX + fwdX * 0.24 * sc,
            baseY + 0.82 * sc,
            baseZ + fwdZ * 0.24 * sc,
            (Math.random() - 0.5) * 0.1,
            0.55,
            (Math.random() - 0.5) * 0.1,
            0.98,
            0.95,
            0.88,
            0.8,
            -0.2
          );
        } else if (showGuitar) {
          anim.fxCooldown = 0.32;
          this.spawnActivityFx(
            baseX + fwdX * 0.24 * sc,
            baseY + 1.02 * sc,
            baseZ + fwdZ * 0.24 * sc,
            (Math.random() - 0.5) * 0.25,
            0.75,
            (Math.random() - 0.5) * 0.25,
            1.0,
            0.84,
            0.38,
            0.9,
            -0.18
          );
        } else {
          anim.fxCooldown = 0.35;
        }
      }

      // Toggle grounded furniture & handheld props cleanly (ZERO floating laptops!)
      rig.childCap.visible = isChild && cit.age >= 4 && cit.id % 5 !== 0;
      rig.youthScarf.visible = isYouth && !isCold;
      rig.adultTrim.visible = isAdult;
      rig.elderGlasses.visible = isElder;
      rig.elderCane.visible = useWalkingCane;

      rig.laptopProp.visible = false; // Laptop now sits solidly on workDeskProp!
      rig.workDeskProp.visible = showDesk;
      rig.workbenchProp.visible = showWorkbench;
      rig.gardenPlotProp.visible = showGardenPlot;
      rig.easelProp.visible = showEasel;
      rig.workTableProp.visible = showWorkTable;

      rig.phoneProp.visible = showPhone;
      rig.craftToolProp.visible = showWorkbench;
      rig.artBrushProp.visible = showEasel;
      rig.artPaletteProp.visible = showEasel;
      rig.wateringCanProp.visible = showGardenPlot;
      rig.foodBowlProp.visible = showEatTools;
      rig.spoonProp.visible = showEatTools;
      rig.guitarProp.visible = showGuitar;
      rig.lanternProp.visible = showLantern;

      rig.scarf.visible = isCold;
      rig.umbrella.visible = isRain;
      rig.selectionRing.visible = isSelectedCitizen;
      rig.officialBadge.visible = govIds.has(cit.id);
      rig.ballotMarker.visible = !cit.hasVotedCurrentRound && cit.age >= 15;
      if (rig.ballotMarker.visible) {
        rig.ballotMarker.rotation.y = this.elapsed * 2.4;
        rig.ballotMarker.position.y = 1.84 + Math.sin(this.elapsed * 3.6 + cit.id) * 0.09;
      }

      // Expressive 3D overhead emotion icon + visual aura/sparks for angry, envious, and greedy states
      const overheadKind: 'none' | 'angry' | 'envious' | 'greedy' =
        emoType === 'angry' || emoType === 'envious' || emoType === 'greedy'
          ? emoType
          : 'none';
      if (overheadKind === 'none') {
        rig.emotionEffectGroup.visible = false;
        rig.activeOverheadEmotion = 'none';
      } else {
        rig.emotionEffectGroup.visible = true;
        if (rig.activeOverheadEmotion !== overheadKind) {
          rig.activeOverheadEmotion = overheadKind;
          const mats = getSharedOverheadEmotionMaterials();
          rig.emotionSprite.material = mats.sprite[overheadKind];
          rig.emotionHalo.material = mats.halo[overheadKind];
          for (let s = 0; s < rig.emotionSparks.length; s++) {
            rig.emotionSparks[s].material = mats.spark[overheadKind];
          }
        }

        const baseY = rig.ballotMarker.visible ? 2.28 : 1.98;
        const t = this.elapsed;
        if (overheadKind === 'angry') {
          // Fiery rapid jitter + pulsing crimson aura + rising angry sparks
          const jitterX = Math.sin(t * 28 + cit.id * 1.7) * 0.028;
          const jitterZ = Math.cos(t * 24 + cit.id * 2.3) * 0.022;
          rig.emotionEffectGroup.position.set(
            jitterX,
            baseY + Math.sin(t * 7.5 + cit.id) * 0.06,
            jitterZ
          );
          const pulse = 0.48 + Math.sin(t * 14 + cit.id) * 0.05;
          rig.emotionSprite.scale.set(pulse, pulse, 1);
          rig.emotionHalo.rotation.z = t * 4.5;
          const haloScale = 1.0 + Math.sin(t * 12) * 0.14;
          rig.emotionHalo.scale.set(haloScale, haloScale, 1);
          for (let s = 0; s < rig.emotionSparks.length; s++) {
            const cyc = (t * 1.9 + s * 0.33 + cit.id * 0.13) % 1;
            const ang = s * 2.1 + t * 3.4;
            const rad = 0.16 + cyc * 0.12;
            rig.emotionSparks[s].position.set(
              Math.cos(ang) * rad,
              -0.12 + cyc * 0.42,
              Math.sin(ang) * rad
            );
            rig.emotionSparks[s].scale.setScalar(Math.max(0.2, 1.15 - cyc));
            rig.emotionSparks[s].rotation.y = t * 6;
          }
        } else if (overheadKind === 'envious') {
          // Eerie slow emerald sway + squinting pulse + orbiting jealous wisps
          rig.emotionEffectGroup.position.set(
            Math.sin(t * 2.4 + cit.id) * 0.04,
            baseY + Math.sin(t * 3.1 + cit.id) * 0.08,
            0
          );
          const pulse = 0.45 + Math.sin(t * 4.6 + cit.id) * 0.035;
          rig.emotionSprite.scale.set(pulse, pulse, 1);
          rig.emotionHalo.rotation.z = -t * 1.6;
          const haloScale = 0.96 + Math.sin(t * 3.8) * 0.1;
          rig.emotionHalo.scale.set(haloScale, haloScale, 1);
          for (let s = 0; s < rig.emotionSparks.length; s++) {
            const ang = t * 2.2 + s * ((Math.PI * 2) / 3) + cit.id;
            rig.emotionSparks[s].position.set(
              Math.cos(ang) * 0.24,
              -0.04 + Math.sin(t * 3.5 + s * 1.7) * 0.12,
              Math.sin(ang) * 0.24
            );
            rig.emotionSparks[s].scale.setScalar(0.85 + Math.sin(t * 5 + s) * 0.25);
            rig.emotionSparks[s].rotation.y = -t * 3;
          }
        } else {
          // Greedy: gleaming golden bounce + brisk spinning halo + sparkling coin glints
          rig.emotionEffectGroup.position.set(
            0,
            baseY + Math.abs(Math.sin(t * 4.4 + cit.id)) * 0.1,
            0
          );
          const pulse = 0.46 + Math.sin(t * 6.5 + cit.id) * 0.04;
          rig.emotionSprite.scale.set(pulse, pulse, 1);
          rig.emotionHalo.rotation.z = t * 3.2;
          rig.emotionHalo.scale.set(1.04, 1.04, 1);
          for (let s = 0; s < rig.emotionSparks.length; s++) {
            const ang = t * 3.6 + s * ((Math.PI * 2) / 3) + cit.id;
            const bob = Math.sin(t * 6.0 + s * 2.1) * 0.14;
            rig.emotionSparks[s].position.set(
              Math.cos(ang) * 0.25,
              bob,
              Math.sin(ang) * 0.25
            );
            rig.emotionSparks[s].scale.setScalar(0.95 + Math.sin(t * 8 + s) * 0.3);
            rig.emotionSparks[s].rotation.y = t * 7;
          }
        }
      }

      // Smooth natural hair graying from age 48 -> full silver at 62+ (zero allocations!)
      const grayFactor =
        cit.age < 48 ? 0 : cit.age >= 62 ? 1 : (cit.age - 48) / 14;
      if (Math.abs(rig.lastHairGrayFactor - grayFactor) > 0.02 || rig.isElderHair !== isElder) {
        rig.lastHairGrayFactor = grayFactor;
        rig.isElderHair = isElder;
        _hairBaseColor.setHex(rig.baseHairHex).lerp(_hairSilverColor, grayFactor);
        rig.hairMat.color.copy(_hairBaseColor);
      }

      // Sync Owner-Bound 3D Companion Pet (Chó / Mèo walking & playing right alongside their owner!)
      if (cit.pet) {
        let petRig = this.companionPets.get(cit.id);
        if (
          !petRig ||
          petRig.type !== cit.pet.type ||
          petRig.colorHex !== cit.pet.colorHex
        ) {
          if (petRig) {
            this.scene.remove(petRig.root);
          }
          petRig = buildCompanionPetRig(
            cit.pet.type,
            cit.pet.colorHex,
            this.buildCtx.citizenShadowMat
          );
          this.companionPets.set(cit.id, petRig);
          this.scene.add(petRig.root);
        }
        petRig.root.visible = true;

        const isPlaying =
          (cit.petPlayTimer ?? 0) > 0 ||
          cit.activity.includes('chó') ||
          cit.activity.includes('mèo');
        const sideSign = cit.id % 2 === 0 ? 1 : -1;
        const ownerFwdX = Math.sin(cit.heading);
        const ownerFwdZ = Math.cos(cit.heading);
        const ownerRightX = Math.cos(cit.heading);
        const ownerRightZ = -Math.sin(cit.heading);

        // When playing, orbit playfully near owner; otherwise trot gently beside/slightly behind owner
        const playOrbitAngle = this.elapsed * 2.5 + cit.id;
        const desiredX = isPlaying
          ? _vec3.x + Math.cos(playOrbitAngle) * 0.92
          : _vec3.x + ownerRightX * (0.72 * sideSign) - ownerFwdX * 0.42;
        const desiredZ = isPlaying
          ? _vec3.z + Math.sin(playOrbitAngle) * 0.92
          : _vec3.z + ownerRightZ * (0.72 * sideSign) - ownerFwdZ * 0.42;

        if (!petRig.initialized) {
          petRig.wx = desiredX;
          petRig.wz = desiredZ;
          petRig.heading = cit.heading;
          petRig.initialized = true;
        } else {
          const stepDt = Math.max(0.016, dt);
          const followAlpha = 1 - Math.exp(-(isPlaying ? 5.2 : 3.8) * stepDt);
          const prevX = petRig.wx;
          const prevZ = petRig.wz;
          petRig.wx += (desiredX - petRig.wx) * followAlpha;
          petRig.wz += (desiredZ - petRig.wz) * followAlpha;
          const vx = petRig.wx - prevX;
          const vz = petRig.wz - prevZ;
          const moveSpeed = Math.hypot(vx, vz) / stepDt;
          if (moveSpeed > 0.08) {
            const targetHeading = Math.atan2(vx, vz);
            let diff = targetHeading - petRig.heading;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            petRig.heading += diff * Math.min(1, stepDt * 8);
          }

          const petTrotting = moveSpeed > 0.14 || isPlaying;
          const trotPhase = this.elapsed * (isPlaying ? 15 : 11.5) + cit.id * 2.1;
          const legSwing = petTrotting ? Math.sin(trotPhase) * 0.55 : 0;
          if (petRig.legs.length >= 4) {
            petRig.legs[0].rotation.x = legSwing;
            petRig.legs[1].rotation.x = -legSwing;
            petRig.legs[2].rotation.x = -legSwing;
            petRig.legs[3].rotation.x = legSwing;
          }
          const hop = isPlaying
            ? Math.abs(Math.sin(trotPhase * 0.65)) * 0.16
            : petTrotting
              ? Math.abs(Math.sin(trotPhase)) * 0.055
              : 0;
          petRig.bodyGroup.position.y = hop;
          petRig.tail.rotation.z = Math.sin(
            this.elapsed * (isPlaying ? 16 : petRig.type === 'Chó' ? 9.5 : 4.2) + cit.id
          ) * (petRig.type === 'Chó' ? 0.52 : 0.34);
          petRig.head.rotation.y = Math.sin(this.elapsed * 2.2 + cit.id) * 0.2;
        }

        const petY = groundHeightAt(petRig.wx, petRig.wz);
        petRig.root.position.set(petRig.wx, petY, petRig.wz);
        petRig.bodyGroup.rotation.y = petRig.heading;
      } else if (this.companionPets.has(cit.id)) {
        const oldPet = this.companionPets.get(cit.id)!;
        this.scene.remove(oldPet.root);
        this.companionPets.delete(cit.id);
      }
    }

    // Remove rigs & companion pets for citizens who passed away
    for (const [id, rig] of this.citizenRigs.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(rig.root);
        this.hitProxies = this.hitProxies.filter((p) => p !== rig.hitProxy);
        this.citizenRigs.delete(id);
        if (this.followTargetId === id) {
          this.stopFollowing();
        }
      }
    }
    for (const [id, petRig] of this.companionPets.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(petRig.root);
        this.companionPets.delete(id);
      }
    }
  }

  private buildSeasonalSkyMagic() {
    // 1. 3 Reusable Night Shooting Stars (Meteors)
    const meteorGeo = new THREE.ConeGeometry(0.14, 5.2, 6);
    meteorGeo.rotateX(Math.PI / 2);
    for (let i = 0; i < 3; i++) {
      const meteorMat = new THREE.MeshBasicMaterial({
        color: 0xdff6ff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      });
      const mesh = new THREE.Mesh(meteorGeo, meteorMat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.shootingStars.push({
        mesh,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1.4,
        cooldown: 3 + i * 4.5,
      });
    }

    // 2. 18 Floating Festival Sky Lanterns (Autumn Harvest & Winter Aurora nights!)
    const lanternGeo = new THREE.CylinderGeometry(0.18, 0.13, 0.34, 8);
    const lanternMat = new THREE.MeshBasicMaterial({
      color: 0xffc663,
      transparent: true,
      opacity: 0.92,
      fog: false,
    });
    for (let i = 0; i < 18; i++) {
      const angle = (i / 18) * Math.PI * 2 + Math.random() * 0.4;
      const dist = 2.5 + Math.random() * 14.5;
      const baseX = Math.cos(angle) * dist;
      const baseZ = Math.sin(angle) * dist;
      const mesh = new THREE.Mesh(lanternGeo, lanternMat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.skyLanterns.push({
        mesh,
        baseX,
        baseZ,
        y: 2.5 + Math.random() * 24,
        speed: 0.65 + Math.random() * 0.55,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  private updateAtmosphereAndSeason(world: WorldState, dt: number) {
    const h = (world.minuteOfDay / 60) % 24;

    // Daylight factor (0 = starry night, 1 = sunlit noon)
    let daylight = 0;
    let sunset = 0;
    if (h >= 5.6 && h <= 18.4) {
      const normalized = (h - 5.6) / 12.8;
      daylight = Math.sin(normalized * Math.PI);
      if (h < 7.8 || h > 16.0) {
        sunset = 1 - Math.min(1, Math.abs((h < 12 ? h - 6.7 : h - 17.3) / 1.5));
      }
    }

    // 4-Season Celestial Solar Arc (High blazing Summer sun vs Low crisp Winter sun!)
    const seasonIdx = world.seasonIndex ?? 0;
    const solarArcScale = seasonIdx === 1 ? 1.18 : seasonIdx === 2 ? 0.86 : seasonIdx === 3 ? 0.68 : 1.0;
    const sunDirZ = seasonIdx === 1 ? 0.28 : seasonIdx === 2 ? 0.54 : seasonIdx === 3 ? 0.66 : 0.42;

    const sunAngle = ((h - 6) / 12) * Math.PI;
    const sunDirX = Math.cos(sunAngle);
    const sunDirY = Math.sin(sunAngle) * solarArcScale;

    this.sunOrb.position.set(sunDirX * 135, sunDirY * 120, sunDirZ * 95);
    this.sunOrb.visible = sunDirY > -0.06;

    this.moonOrb.position.set(-sunDirX * 135, -sunDirY * 115, -sunDirZ * 85);
    this.moonOrb.visible = sunDirY < 0.14;

    // Update sky dome sun glow direction & animation time
    this.skyDomeMat.uniforms.uTime.value = this.elapsed;
    if (daylight > 0.08) {
      this.skyDomeMat.uniforms.uSunDir.value.set(sunDirX, Math.max(0.04, sunDirY), sunDirZ).normalize();
    } else {
      this.skyDomeMat.uniforms.uSunDir.value.set(-sunDirX, Math.max(0.1, -sunDirY), -sunDirZ).normalize();
    }

    // Update directional shadow light position periodically along the seasonal solar arc
    const sunBucket = Math.floor(world.minuteOfDay / 3) + seasonIdx * 1000;
    if (sunBucket !== this.lastSunBucket) {
      this.lastSunBucket = sunBucket;
      if (daylight > 0.1) {
        this.sunLight.position.set(
          sunDirX * 34,
          Math.max(8.5, sunDirY * 36),
          (seasonIdx === 3 ? 21 : seasonIdx === 2 ? 19 : 15) + (1 - daylight) * 8
        );
      } else {
        this.sunLight.position.set(-sunDirX * 30, Math.max(14, -sunDirY * 32), -15);
      }
      this.sunLight.shadow.camera.updateMatrixWorld();
    }

    // Vibrant 4-Season Solarpunk Sky & High-Contrast Environmental Lighting
    const isFogWeather = world.weather === 'fog';
    let targetSunGlow = 0.48;
    let targetAmbientIntensity = 0.16;
    let targetHemiIntensity = 0.6;
    let targetSunIntensity = 2.4;
    let targetRimIntensity = 0.3;
    let targetEnvIntensity = 0.36;
    let targetShadowIntensity = 1.0;
    let targetSkyCurve = 0.55;
    let targetHorizonWarmth = 0.14;
    let targetAuroraStrength = 0.0;
    const _warmHorizonTarget = new THREE.Color(0xffe4bd);

    if (daylight > 0.14) {
      if (isFogWeather) {
        // Dreamy Solarpunk dense valley mist tinted by season
        _zenithTarget.setHex(seasonIdx === 3 ? 0x8ea6bd : seasonIdx === 2 ? 0x9fa9b5 : 0x9bb7c4);
        _horizonTarget.setHex(sunset > 0.25 ? 0xe5d4c5 : seasonIdx === 3 ? 0xd9e6f0 : 0xd5e4e8);
        _bottomTarget.setHex(0xc6d8de);
        _sunGlowTarget.setHex(sunset > 0.25 ? 0xffe4b8 : 0xf4fbff);
        _sunColorTarget.setHex(sunset > 0.25 ? 0xffe2be : 0xeaf4f8);
        _hemiSkyTarget.setHex(0xd4e5eb);
        _hemiGroundTarget.setHex(0x6c8276);
        _ambientTarget.setHex(0xbcd0d8);
        _rimColorTarget.setHex(0xd4e6ee);
        _fogParticleTarget.setHex(sunset > 0.25 ? 0xf5e5d5 : 0xe4f1f5);
        _cloudTarget.setHex(0xdbe6eb);
        targetSunGlow = 0.28;
        targetSunIntensity = 0.92 + daylight * 0.42;
        targetHemiIntensity = 0.68;
        targetAmbientIntensity = 0.26;
        targetRimIntensity = 0.22;
        targetEnvIntensity = 0.3;
        targetShadowIntensity = 0.38;
        targetHorizonWarmth = sunset > 0.25 ? 0.22 : 0.05;
      } else if (sunset > 0.22) {
        // Season-specific Golden Hour & Sunsets (Crimson-Gold Autumn, Pastel Rose Winter, Blazing Amber Summer)
        if (seasonIdx === 3) {
          _zenithTarget.setHex(0x30487a);
          _horizonTarget.setHex(0xdba7b8);
          _bottomTarget.setHex(0x9ea8c4);
          _sunGlowTarget.setHex(0xffd0c4);
          _sunColorTarget.setHex(0xffbfa8);
          _warmHorizonTarget.setHex(0xf2b5c4);
          targetHorizonWarmth = 0.32;
        } else if (seasonIdx === 2) {
          _zenithTarget.setHex(0x3a4382);
          _horizonTarget.setHex(0xff8e4f);
          _bottomTarget.setHex(0xd96b45);
          _sunGlowTarget.setHex(0xffb854);
          _sunColorTarget.setHex(0xff9642);
          _warmHorizonTarget.setHex(0xff9e54);
          targetHorizonWarmth = 0.46;
        } else {
          _zenithTarget.setHex(0x4256a1);
          _horizonTarget.setHex(0xffb26b);
          _bottomTarget.setHex(0xeb9867);
          _sunGlowTarget.setHex(0xffcf73);
          _sunColorTarget.setHex(0xffa954);
          _warmHorizonTarget.setHex(0xffc785);
          targetHorizonWarmth = 0.38;
        }
        _hemiSkyTarget.setHex(seasonIdx === 3 ? 0xd9b8d4 : 0xffbe82);
        _hemiGroundTarget.setHex(seasonIdx === 3 ? 0x45536b : 0x524b63);
        _ambientTarget.setHex(0x6c6fa8);
        _rimColorTarget.setHex(0x7d9be0);
        _fogParticleTarget.setHex(0xffdfc2);
        _cloudTarget.setHex(seasonIdx === 3 ? 0xeed4de : 0xffd8b8);
        targetSunGlow = 0.88;
        targetSunIntensity = 2.05 + daylight * 0.55;
        targetHemiIntensity = 0.48;
        targetAmbientIntensity = 0.16;
        targetRimIntensity = 0.38;
        targetEnvIntensity = 0.28;
        targetShadowIntensity = 0.94;
      } else if (world.weather === 'rain') {
        _zenithTarget.setHex(0x456275);
        _horizonTarget.setHex(0x83a3b8);
        _bottomTarget.setHex(0x698a9e);
        _sunGlowTarget.setHex(0xcce2ef);
        _sunColorTarget.setHex(0xd0e3f0);
        _hemiSkyTarget.setHex(0x8eb0c4);
        _hemiGroundTarget.setHex(0x425a4c);
        _ambientTarget.setHex(0x6d8ea3);
        _rimColorTarget.setHex(0x9fc2d9);
        _fogParticleTarget.setHex(0xcfe2ec);
        _cloudTarget.setHex(0x849aa8);
        targetSunGlow = 0.18;
        targetSunIntensity = 0.92 + daylight * 0.58;
        targetHemiIntensity = 0.62;
        targetAmbientIntensity = 0.22;
        targetRimIntensity = 0.25;
        targetEnvIntensity = 0.26;
        targetShadowIntensity = 0.45;
        targetHorizonWarmth = 0.04;
      } else if (world.weather === 'snow' || seasonIdx === 3) {
        // MÙA ĐÔNG (WINTER): Frigid pale arctic sky, frosty steel-blue zenith & crisp icy highlights!
        _zenithTarget.setHex(world.weather === 'snow' ? 0x6b8eb3 : 0x4b74a3);
        _horizonTarget.setHex(world.weather === 'snow' ? 0xd8e8f7 : 0xcce0f5);
        _bottomTarget.setHex(0xb4cfe6);
        _sunGlowTarget.setHex(0xf2f8ff);
        _sunColorTarget.setHex(0xe8f3ff);
        _hemiSkyTarget.setHex(0xc4dff7);
        _hemiGroundTarget.setHex(0x6f8ca1);
        _ambientTarget.setHex(0x8bb0d4);
        _rimColorTarget.setHex(0xcce5ff);
        _fogParticleTarget.setHex(0xeaf4fc);
        _cloudTarget.setHex(0xeaf3fc);
        _warmHorizonTarget.setHex(0xdbeaf7);
        targetSkyCurve = 0.44;
        targetHorizonWarmth = 0.12;
        targetSunGlow = world.weather === 'snow' ? 0.34 : 0.42;
        targetSunIntensity = (world.weather === 'snow' ? 1.45 : 1.72) + daylight * 0.72;
        targetHemiIntensity = 0.62;
        targetAmbientIntensity = 0.19;
        targetRimIntensity = 0.38;
        targetEnvIntensity = 0.34;
        targetShadowIntensity = world.weather === 'snow' ? 0.7 : 0.88;
      } else if (seasonIdx === 1) {
        // MÙA HÈ (SUMMER): Blazing radiant sapphire sky, tropical turquoise horizon & intense golden key sunlight!
        _zenithTarget.setHex(0x1064d4);
        _horizonTarget.setHex(0x9ce8ff);
        _bottomTarget.setHex(0x6ccfe8);
        _sunGlowTarget.setHex(0xfff5b0);
        _sunColorTarget.setHex(0xffefb0);
        _hemiSkyTarget.setHex(0x96dbff);
        _hemiGroundTarget.setHex(0x4b873c);
        _ambientTarget.setHex(0x5fa4db);
        _rimColorTarget.setHex(0x7ec9ff);
        _fogParticleTarget.setHex(0xf6fcff);
        _cloudTarget.setHex(0xffffff);
        _warmHorizonTarget.setHex(0xfff1c7);
        targetSkyCurve = 0.64;
        targetHorizonWarmth = 0.2;
        targetSunGlow = 0.7;
        targetSunIntensity = 1.85 + daylight * 1.2; // Vivid summer radiance up to 3.05!
        targetHemiIntensity = 0.58;
        targetAmbientIntensity = 0.15;
        targetRimIntensity = 0.34;
        targetEnvIntensity = 0.42;
        targetShadowIntensity = 1.0;
      } else if (seasonIdx === 2) {
        // MÙA THU (AUTUMN): Crisp slate-teal zenith, honey-apricot horizon & warm golden-amber sunlight!
        _zenithTarget.setHex(0x3669a3);
        _horizonTarget.setHex(0xfadbb2);
        _bottomTarget.setHex(0xdcb48a);
        _sunGlowTarget.setHex(0xffdf96);
        _sunColorTarget.setHex(0xffd48f);
        _hemiSkyTarget.setHex(0xf2d9b6);
        _hemiGroundTarget.setHex(0x7d613b);
        _ambientTarget.setHex(0x888ea8);
        _rimColorTarget.setHex(0xb8c8e8);
        _fogParticleTarget.setHex(0xfaecd9);
        _cloudTarget.setHex(0xfff2e0);
        _warmHorizonTarget.setHex(0xffcf96);
        targetSkyCurve = 0.52;
        targetHorizonWarmth = 0.36;
        targetSunGlow = 0.62;
        targetSunIntensity = 1.6 + daylight * 1.02;
        targetHemiIntensity = 0.54;
        targetAmbientIntensity = 0.15;
        targetRimIntensity = 0.34;
        targetEnvIntensity = 0.33;
        targetShadowIntensity = 0.96;
      } else {
        // MÙA XUÂN (SPRING): Fresh pastel cerulean sky, cherry-blossom air & crisp sunlit green contrast!
        _zenithTarget.setHex(0x3596e8);
        _horizonTarget.setHex(0xc6f0ff);
        _bottomTarget.setHex(0x94d9eb);
        _sunGlowTarget.setHex(0xfff4cc);
        _sunColorTarget.setHex(0xfff2cf);
        _hemiSkyTarget.setHex(0xb0e2ff);
        _hemiGroundTarget.setHex(0x528748);
        _ambientTarget.setHex(0x72aad6);
        _rimColorTarget.setHex(0x94cff5);
        _fogParticleTarget.setHex(0xf5fbfc);
        _cloudTarget.setHex(0xffffff);
        _warmHorizonTarget.setHex(0xffeef2); // subtle spring blossom horizon hint
        targetSkyCurve = 0.56;
        targetHorizonWarmth = 0.16;
        targetSunGlow = 0.52;
        targetSunIntensity = 1.68 + daylight * 1.1;
        targetHemiIntensity = 0.56;
        targetAmbientIntensity = 0.14;
        targetRimIntensity = 0.32;
        targetEnvIntensity = 0.36;
        targetShadowIntensity = 1.0;
      }
    } else {
      // 4-Season Starry Nights (with Shimmering Emerald-Cyan Aurora Borealis in Winter!)
      const isWinterNight = seasonIdx === 3;
      const isSummerNight = seasonIdx === 1;
      _zenithTarget.setHex(isWinterNight ? 0x050e24 : isSummerNight ? 0x0b1636 : 0x09122a);
      _horizonTarget.setHex(
        isFogWeather ? 0x263854 : isWinterNight ? 0x132b47 : isSummerNight ? 0x1c315c : 0x1a2c52
      );
      _bottomTarget.setHex(0x111d38);
      _sunGlowTarget.setHex(isWinterNight ? 0x7ef5d8 : 0x9bc4ff);
      _sunColorTarget.setHex(isWinterNight ? 0x80c2f2 : 0x78a9ea);
      _hemiSkyTarget.setHex(isWinterNight ? 0x224c6b : 0x284375);
      _hemiGroundTarget.setHex(0x162430);
      _ambientTarget.setHex(isWinterNight ? 0x1c3d59 : 0x1f355c);
      _rimColorTarget.setHex(isWinterNight ? 0x72e0d4 : 0x7cb0f2);
      _fogParticleTarget.setHex(0x7e99bd);
      _cloudTarget.setHex(0x273859);
      _warmHorizonTarget.setHex(isWinterNight ? 0x194754 : 0x1c2d4f);
      targetSkyCurve = 0.6;
      targetHorizonWarmth = 0.08;
      targetAuroraStrength = isWinterNight && !isFogWeather && world.weather !== 'rain' ? 0.92 : 0.0;
      targetSunGlow = 0.28;
      targetSunIntensity = isFogWeather ? 0.36 : 0.54;
      targetHemiIntensity = isFogWeather ? 0.32 : 0.25;
      targetAmbientIntensity = isFogWeather ? 0.16 : 0.11;
      targetRimIntensity = 0.48;
      targetEnvIntensity = 0.1;
      targetShadowIntensity = isFogWeather ? 0.32 : 0.62;
    }

    const lerpAmt = 1 - Math.exp(-3.0 * Math.max(0.016, dt));
    this.skyDomeMat.uniforms.uZenithColor.value.lerp(_zenithTarget, lerpAmt);
    this.skyDomeMat.uniforms.uHorizonColor.value.lerp(_horizonTarget, lerpAmt);
    this.skyDomeMat.uniforms.uBottomColor.value.lerp(_bottomTarget, lerpAmt);
    this.skyDomeMat.uniforms.uSunGlowColor.value.lerp(_sunGlowTarget, lerpAmt);
    this.skyDomeMat.uniforms.uHorizonWarmColor.value.lerp(_warmHorizonTarget, lerpAmt);
    this.skyDomeMat.uniforms.uSunGlowStrength.value = THREE.MathUtils.lerp(
      this.skyDomeMat.uniforms.uSunGlowStrength.value,
      targetSunGlow,
      lerpAmt
    );
    this.skyDomeMat.uniforms.uSkyCurve.value = THREE.MathUtils.lerp(
      this.skyDomeMat.uniforms.uSkyCurve.value,
      targetSkyCurve,
      lerpAmt
    );
    this.skyDomeMat.uniforms.uHorizonWarmth.value = THREE.MathUtils.lerp(
      this.skyDomeMat.uniforms.uHorizonWarmth.value,
      targetHorizonWarmth,
      lerpAmt
    );
    this.skyDomeMat.uniforms.uAuroraStrength.value = THREE.MathUtils.lerp(
      this.skyDomeMat.uniforms.uAuroraStrength.value,
      targetAuroraStrength,
      lerpAmt
    );

    (this.scene.background as THREE.Color).copy(this.skyDomeMat.uniforms.uHorizonColor.value);
    this.fog.color.copy(this.skyDomeMat.uniforms.uHorizonColor.value);
    // Morning mist softly enriches dawn fog; winter adds crisp glacial air depth
    const dawnMistFactor = h >= 5.0 && h <= 8.0 ? Math.sin(((h - 5.0) / 3.0) * Math.PI) : 0;
    const duskMistFactor = h >= 17.5 && h <= 19.6 ? Math.sin(((h - 17.5) / 2.1) * Math.PI) : 0;
    const targetFogDensity = isFogWeather
      ? 0.0225
      : world.weather === 'rain'
        ? 0.0138
        : world.weather === 'snow'
          ? 0.0145
          : (seasonIdx === 3 ? 0.0102 : seasonIdx === 1 ? 0.0068 : 0.0078) +
            dawnMistFactor * 0.0042 +
            duskMistFactor * 0.0022;
    this.fog.density = THREE.MathUtils.lerp(this.fog.density, targetFogDensity, lerpAmt);

    this.sunLight.color.lerp(_sunColorTarget, lerpAmt);
    this.hemiLight.color.lerp(_hemiSkyTarget, lerpAmt);
    this.hemiLight.groundColor.lerp(_hemiGroundTarget, lerpAmt);
    this.ambientLight.color.lerp(_ambientTarget, lerpAmt);
    this.moonRimLight.color.lerp(_rimColorTarget, lerpAmt);
    this.cloudMat.color.lerp(_cloudTarget, lerpAmt);

    const nightStrength = Math.max(0, 1 - daylight * 2.15);

    this.scene.environmentIntensity = THREE.MathUtils.lerp(
      this.scene.environmentIntensity,
      targetEnvIntensity,
      lerpAmt
    );
    this.sunLight.intensity = THREE.MathUtils.lerp(this.sunLight.intensity, targetSunIntensity, lerpAmt);
    this.sunLight.shadow.intensity = THREE.MathUtils.lerp(
      this.sunLight.shadow.intensity,
      targetShadowIntensity,
      lerpAmt
    );
    this.hemiLight.intensity = THREE.MathUtils.lerp(
      this.hemiLight.intensity,
      targetHemiIntensity,
      lerpAmt
    );
    this.ambientLight.intensity = THREE.MathUtils.lerp(
      this.ambientLight.intensity,
      targetAmbientIntensity,
      lerpAmt
    );
    this.moonRimLight.intensity = THREE.MathUtils.lerp(
      this.moonRimLight.intensity,
      targetRimIntensity,
      lerpAmt
    );
    this.renderer.toneMappingExposure = THREE.MathUtils.lerp(
      this.renderer.toneMappingExposure,
      THREE.MathUtils.lerp(seasonIdx === 1 ? 1.12 : seasonIdx === 3 ? 1.03 : 1.08, 0.98, nightStrength),
      lerpAmt
    );

    // Animate Night Shooting Stars & Floating Seasonal Sky Lanterns!
    const clearNight = nightStrength > 0.45 && world.weather !== 'rain' && !isFogWeather;
    for (let i = 0; i < this.shootingStars.length; i++) {
      const m = this.shootingStars[i];
      if (!clearNight) {
        m.mesh.visible = false;
        continue;
      }
      if (m.life > 0) {
        m.life -= dt;
        m.pos.addScaledVector(m.vel, dt);
        m.mesh.position.copy(m.pos);
        const fade = Math.sin(Math.max(0, m.life / m.maxLife) * Math.PI);
        (m.mesh.material as THREE.MeshBasicMaterial).opacity = fade * 0.9;
        if (m.life <= 0) {
          m.mesh.visible = false;
          m.cooldown = 4 + Math.random() * 9;
        }
      } else {
        m.cooldown -= dt;
        if (m.cooldown <= 0) {
          const ang = Math.random() * Math.PI * 2;
          m.pos.set(Math.cos(ang) * 75, 42 + Math.random() * 28, Math.sin(ang) * 75);
          m.vel.set(
            -Math.cos(ang) * 32 + (Math.random() - 0.5) * 18,
            -14 - Math.random() * 10,
            -Math.sin(ang) * 32 + (Math.random() - 0.5) * 18
          );
          m.maxLife = 1.1 + Math.random() * 0.6;
          m.life = m.maxLife;
          m.mesh.position.copy(m.pos);
          m.mesh.lookAt(m.pos.clone().add(m.vel));
          m.mesh.visible = true;
        }
      }
    }

    const festivalLanternsOn =
      nightStrength > 0.25 &&
      (Boolean(world.activeFestival?.lanternsActive) ||
        world.activeLaws.some((l) => l.active && l.effect === 'firefly_festival'));
    for (let i = 0; i < this.skyLanterns.length; i++) {
      const lan = this.skyLanterns[i];
      lan.mesh.visible = festivalLanternsOn;
      if (!festivalLanternsOn) continue;
      lan.y += lan.speed * dt;
      if (lan.y > 30) lan.y = 2.4;
      const swayX = Math.sin(this.elapsed * 0.7 + lan.phase) * 1.1;
      const swayZ = Math.cos(this.elapsed * 0.55 + lan.phase) * 1.1;
      lan.mesh.position.set(lan.baseX + swayX, lan.y, lan.baseZ + swayZ);
      lan.mesh.rotation.y = this.elapsed * 0.4 + lan.phase;
    }

    // Dreamy Solarpunk Bloom modulation: seasonal sunlit radiance by day, glowing aurora & lanterns at night!
    if (this.bloomPass) {
      const targetBloomStrength =
        nightStrength > 0.35
          ? seasonIdx === 3
            ? 0.52
            : 0.46
          : sunset > 0.22
            ? 0.38
            : isFogWeather
              ? 0.34
              : seasonIdx === 1
                ? 0.3
                : 0.24;
      const targetBloomThreshold =
        nightStrength > 0.35
          ? 0.56
          : sunset > 0.22
            ? 0.72
            : isFogWeather
              ? 0.74
              : seasonIdx === 1
                ? 0.82
                : 0.85;
      const targetBloomRadius = sunset > 0.22 || nightStrength > 0.35 ? 0.66 : 0.56;
      this.bloomPass.strength = THREE.MathUtils.lerp(this.bloomPass.strength, targetBloomStrength, lerpAmt);
      this.bloomPass.threshold = THREE.MathUtils.lerp(this.bloomPass.threshold, targetBloomThreshold, lerpAmt);
      this.bloomPass.radius = THREE.MathUtils.lerp(this.bloomPass.radius, targetBloomRadius, lerpAmt);
    }

    // Warm Golden Village PointLights + Ground Halos glow smoothly at dusk, night & dense fog!
    const targetVillageGlow = nightStrength * 7.2 + sunset * 2.4 + (isFogWeather ? 1.8 : 0);
    for (let i = 0; i < this.villageLights.length; i++) {
      this.villageLights[i].intensity = THREE.MathUtils.lerp(
        this.villageLights[i].intensity,
        targetVillageGlow,
        lerpAmt
      );
    }

    // Night window glow, lanterns, ground halos & stars (dirty-checked!)
    const algaeUnlocked = Boolean(world.inventions[1]?.unlocked);
    if (
      Math.abs(nightStrength - this.lastNightStrength) > 0.015 ||
      algaeUnlocked !== this.lastAlgaeUnlocked
    ) {
      this.lastNightStrength = nightStrength;
      this.lastAlgaeUnlocked = algaeUnlocked;
      const winEmissive = 0.08 + nightStrength * 1.85;
      for (let i = 0; i < this.buildCtx.windowMaterials.length; i++) {
        this.buildCtx.windowMaterials[i].emissiveIntensity = winEmissive;
      }
      const lanternEmissive =
        (algaeUnlocked ? 0.55 : 0.25) + nightStrength * (algaeUnlocked ? 1.9 : 1.35);
      for (let i = 0; i < this.buildCtx.lanternMaterials.length; i++) {
        this.buildCtx.lanternMaterials[i].emissiveIntensity = lanternEmissive;
      }
      const haloOpacity = Math.max(0, nightStrength * 0.58 + sunset * 0.16);
      for (let i = 0; i < this.buildCtx.warmHaloMaterials.length; i++) {
        this.buildCtx.warmHaloMaterials[i].opacity = haloOpacity;
      }
      (this.starPoints.material as THREE.PointsMaterial).opacity = nightStrength * 0.95;
    }

    // Magical flickering fireflies at dusk/night
    this.fireflyPoints.visible = nightStrength > 0.05;
    if (this.fireflyPoints.visible) {
      (this.fireflyPoints.material as THREE.PointsMaterial).opacity =
        nightStrength * (0.68 + 0.32 * Math.sin(this.elapsed * 2.8));
      const fAttr = this.fireflyPoints.geometry.attributes.position as THREE.BufferAttribute;
      const fArr = fAttr.array as Float32Array;
      for (let i = 0; i < fAttr.count; i++) {
        const idx = i * 3;
        fArr[idx] += Math.sin(this.elapsed * 0.8 + i) * 0.25 * dt;
        fArr[idx + 1] += Math.cos(this.elapsed * 1.3 + i * 1.7) * 0.16 * dt;
      }
      fAttr.needsUpdate = true;
    }

    // Seasonal foliage palette with Cherry Blossoms in Spring & Fiery Maples in Autumn!
    if (world.seasonIndex !== this.lastSeasonIndex) {
      this.lastSeasonIndex = world.seasonIndex;
      const springGreens = [0x4eb85c, 0x64c762, 0x3ea356, 0x7fd164];
      const springBlossoms = [0xffb3c6, 0xffccd5, 0xff9ebb, 0xffe0e9];
      const summerGreens = [0x399c4e, 0x4db058, 0x2f8a4c, 0x62ba5e];
      const autumnWarm = [0xe87b35, 0xf2a93b, 0xd64933, 0xe09638];
      const winterTone = [0x679484, 0x7aa396, 0x5c8578, 0x89ada0];

      for (let i = 0; i < this.broadleafColorsBase.length; i++) {
        const isBlossom = this.broadleafIsBlossom[i];
        let hex: number;
        if (world.seasonIndex === 0) {
          hex = isBlossom
            ? springBlossoms[i % springBlossoms.length]
            : springGreens[i % springGreens.length];
        } else if (world.seasonIndex === 1) {
          hex = summerGreens[i % summerGreens.length];
        } else if (world.seasonIndex === 2) {
          hex = isBlossom ? 0xd9453a : autumnWarm[i % autumnWarm.length];
        } else {
          hex = winterTone[i % winterTone.length];
        }
        const shade = 0.9 + (i % 4) * 0.05;
        const c = this.broadleafColorsBase[i].setHex(hex).multiplyScalar(shade);
        this.broadleafInstanced.setColorAt(i, c);
      }
      if (this.broadleafInstanced.instanceColor) {
        this.broadleafInstanced.instanceColor.needsUpdate = true;
      }
    }

    // Terrain seasonal tint + snow cover blend
    if (world.snowCover > 0.2) {
      _terrainTarget.copy(_snowLow).lerp(_snowHigh, world.snowCover * 0.72);
    } else if (world.seasonIndex === 2) {
      _terrainTarget.setHex(0xd4d28a);
    } else {
      _terrainTarget.setHex(0xffffff);
    }
    this.terrainMat.color.lerp(_terrainTarget, lerpAmt);

    // Roof & tree snow caps — dirty-checked!
    if (Math.abs(world.snowCover - this.lastSnowCover) > 0.01) {
      this.lastSnowCover = world.snowCover;
      const snowVisible = world.snowCover > 0.08;
      this.broadleafSnowInstanced.visible = snowVisible;
      (this.broadleafSnowInstanced.material as THREE.MeshStandardMaterial).opacity =
        world.snowCover * 0.88;
      for (let i = 0; i < this.buildCtx.snowCapMeshes.length; i++) {
        const cap = this.buildCtx.snowCapMeshes[i];
        cap.visible = snowVisible;
        (cap.material as THREE.MeshStandardMaterial).opacity = world.snowCover * 0.9;
      }
    }

    // Animate ocean shader, weather-reactive tree & foliage vertex wind sway, water ripples, turbines, beacon & sailboat
    this.oceanShaderUniforms.uTime.value = this.elapsed;
    const targetWindStrength =
      world.weather === 'rain'
        ? 0.27
        : world.weather === 'snow'
          ? 0.18
          : world.weather === 'fog'
            ? 0.045
            : 0.095;
    const windSpeed =
      world.weather === 'rain'
        ? 3.35
        : world.weather === 'snow'
          ? 2.2
          : world.weather === 'fog'
            ? 0.85
            : 1.45;
    this.windUniforms.uWindStrength.value = THREE.MathUtils.lerp(
      this.windUniforms.uWindStrength.value,
      targetWindStrength,
      lerpAmt
    );
    this.windUniforms.uWindTime.value += dt * windSpeed;

    this.textures.waterBump.offset.x += dt * (world.weather === 'rain' ? 0.09 : 0.045);
    this.textures.waterBump.offset.y -= dt * (world.weather === 'rain' ? 0.08 : 0.05);

    const rotorSpin = dt * (world.weather === 'rain' ? 3.5 : 1.9);
    for (let i = 0; i < this.buildCtx.turbineRotors.length; i++) {
      this.buildCtx.turbineRotors[i].rotation.z -= rotorSpin;
    }
    for (let i = 0; i < this.buildCtx.ballotBeaconMeshes.length; i++) {
      const beacon = this.buildCtx.ballotBeaconMeshes[i];
      beacon.rotation.y += dt * 1.5;
      beacon.position.y = 3.24 + Math.sin(this.elapsed * 2.5) * 0.11;
    }

    if (this.sailboat) {
      const boatOrigin = gridToWorld(17.8, 10.6, _vec3);
      this.sailboat.position.x = boatOrigin.x + Math.sin(this.elapsed * 0.45) * 1.9;
      this.sailboat.position.z = boatOrigin.z + Math.cos(this.elapsed * 0.35) * 1.4;
      this.sailboat.rotation.z = Math.sin(this.elapsed * 1.6) * 0.06;
      this.sailboat.rotation.y = Math.cos(this.elapsed * 0.45) * 0.18;
    }

    if (this.civilization3D) {
      this.civilization3D.update(world, this.elapsed, 1 - daylight);
    }

    if (this.transportSystem) {
      this.transportSystem.update(
        world,
        dt,
        this.elapsed,
        1 - daylight,
        this.windUniforms.uWindStrength.value,
        this.citizenWorldPositions
      );
    }

    // Animate drifting fluffy clouds
    for (let i = 0; i < this.clouds.length; i++) {
      const c = this.clouds[i];
      c.group.position.x += c.speed * dt;
      if (c.group.position.x > 62) c.group.position.x = -62;
      c.group.position.y = c.baseY + Math.sin(this.elapsed * 0.4 + c.phase) * 0.45;
    }

    // Animate soaring daytime seabirds / swallows
    const birdsActive = daylight > 0.15 && world.weather !== 'rain';
    for (let i = 0; i < this.birds.length; i++) {
      const b = this.birds[i];
      b.group.visible = birdsActive;
      if (!birdsActive) continue;
      const a = this.elapsed * b.speed + b.phase;
      const nx = b.centerX + Math.cos(a) * b.orbitRadiusX;
      const nz = b.centerZ + Math.sin(a) * b.orbitRadiusZ;
      const ny = b.baseY + Math.sin(a * 2.0) * 0.9;
      const dx = -Math.sin(a) * b.orbitRadiusX;
      const dz = Math.cos(a) * b.orbitRadiusZ;
      b.group.position.set(nx, ny, nz);
      b.group.rotation.y = Math.atan2(dx, dz);
      const flap = Math.sin(this.elapsed * 7.5 + b.phase * 3.0) * 0.48;
      b.wingL.rotation.z = flap;
      b.wingR.rotation.z = -flap;
    }

    // Animate 3D Valley Livestock (Sheep & Chickens) + Companion Dogs & Cats
    for (let i = 0; i < this.valleyAnimals.length; i++) {
      const a = this.valleyAnimals[i];
      const t = this.elapsed * a.speed + a.phase;
      const nx = a.homeX + Math.cos(t) * a.radius;
      const nz = a.homeZ + Math.sin(t * 0.85) * a.radius;
      const dx = -Math.sin(t) * a.radius * a.speed;
      const dz = Math.cos(t * 0.85) * a.radius * a.speed * 0.85;
      const groundY = groundHeightAt(nx, nz);
      const hop =
        a.kind === 'chicken'
          ? Math.abs(Math.sin(this.elapsed * 7.5 + a.phase)) * 0.055
          : a.kind === 'dog'
            ? Math.abs(Math.sin(this.elapsed * 6.2 + a.phase)) * 0.045
            : Math.abs(Math.sin(this.elapsed * 3.8 + a.phase)) * 0.025;
      a.group.position.set(nx, groundY + hop, nz);
      a.group.rotation.y = Math.atan2(dx, dz);

      if (a.kind === 'sheep') {
        a.head.rotation.x = 0.25 + Math.sin(this.elapsed * 1.9 + a.phase) * 0.28;
      } else if (a.kind === 'chicken') {
        a.head.rotation.x = Math.max(0, Math.sin(this.elapsed * 5.2 + a.phase)) * 0.55;
      }
      if (a.tail) {
        a.tail.rotation.z = Math.sin(this.elapsed * (a.kind === 'dog' ? 11.0 : 4.2) + a.phase) * 0.45;
      }
    }

    // Animate cheerful daytime butterflies fluttering over flower meadows
    const isSunnyDay = world.weather === 'sunny' && daylight > 0.25;
    this.butterflyMesh.visible = isSunnyDay;
    if (isSunnyDay) {
      for (let i = 0; i < BUTTERFLY_COUNT; i++) {
        const bs = this.butterflyStates[i];
        const a = this.elapsed * bs.speed + bs.phase;
        const bx = bs.cx + Math.cos(a) * bs.radius;
        const bz = bs.cz + Math.sin(a * 1.3) * bs.radius;
        const by = bs.baseY + Math.sin(this.elapsed * 4.2 + bs.phase) * 0.28;
        const flutter = 0.35 + Math.abs(Math.sin(this.elapsed * 14 + i)) * 0.75;
        _quat.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, -a);
        _scale.set(flutter, 1, 1);
        _mat4.compose(_vec3.set(bx, by, bz), _quat, _scale);
        this.butterflyMesh.setMatrixAt(i, _mat4);
      }
      this.butterflyMesh.instanceMatrix.needsUpdate = true;
    }

    // Animate cozy rising cottage chimney smoke wisps
    if (this.chimneyWorldPos.length > 0) {
      const sAttr = this.smokePoints.geometry.attributes.position as THREE.BufferAttribute;
      const sArr = sAttr.array as Float32Array;
      for (let i = 0; i < SMOKE_PUFF_COUNT; i++) {
        const st = this.smokeStates[i];
        st.age += dt;
        if (st.age >= st.life) st.age -= st.life;
        const t = st.age / st.life;
        const origin = this.chimneyWorldPos[st.chimneyIndex];
        sArr[i * 3] = origin.x + t * st.driftX * 1.8 + Math.sin(this.elapsed * 1.5 + i) * 0.14 * t;
        sArr[i * 3 + 1] = origin.y + t * 2.4;
        sArr[i * 3 + 2] = origin.z + t * st.driftZ * 1.8;
      }
      sAttr.needsUpdate = true;
    }

    // --- VIVID MULTI-LAYER 3D WEATHER PARTICLE EFFECTS (Direct Float32Array updates + smooth cross-fade!) ---
    const isRain = world.weather === 'rain';
    const isSnow = world.weather === 'snow';
    this.rainBlend = THREE.MathUtils.damp(this.rainBlend, isRain ? 1 : 0, 2.8, dt);
    this.snowBlend = THREE.MathUtils.damp(this.snowBlend, isSnow ? 1 : 0, 2.4, dt);
    this.fogBlend = THREE.MathUtils.damp(this.fogBlend, isFogWeather ? 1 : 0, 2.0, dt);

    // 1. Multi-Layer Rain: Wind-Gusting Main Curtain + Foreground Fine Drizzle + Ground Splashes + Storm Mist
    const rainActive = this.rainBlend > 0.015;
    this.rainLines.visible = rainActive;
    this.rainFineLines.visible = rainActive;
    this.rainSplashes.visible = rainActive;
    this.rainMistPoints.visible = rainActive;
    if (rainActive) {
      const rainGust = Math.sin(this.elapsed * 0.85) * 0.14 + Math.cos(this.elapsed * 1.9) * 0.06;
      const slantFactor = -0.34 + rainGust;
      const windRate = (-7.2 + rainGust * 14) * dt;

      (this.rainLines.material as THREE.LineBasicMaterial).opacity = this.rainBlend * 0.82;
      (this.rainFineLines.material as THREE.LineBasicMaterial).opacity = this.rainBlend * 0.56;
      (this.rainSplashes.material as THREE.MeshBasicMaterial).opacity = this.rainBlend * 0.68;
      (this.rainMistPoints.material as THREE.PointsMaterial).opacity = this.rainBlend * 0.24;

      const posAttr = this.rainLines.geometry.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      for (let i = 0; i < RAIN_STREAK_COUNT; i++) {
        const idx = i * 6;
        const fall = this.rainSpeeds[i] * dt;
        let tipY = arr[idx + 4] - fall;
        let tipX = arr[idx + 3] + windRate;
        const len = this.rainLengths[i];
        const windDx = slantFactor * len;

        if (tipY < 0.05) {
          tipY = 22 + Math.random() * 5;
          tipX = (Math.random() - 0.5) * 46;
          arr[idx + 2] = (Math.random() - 0.5) * 46;
          arr[idx + 5] = arr[idx + 2];
        } else if (tipX < -24) {
          tipX += 48;
        } else if (tipX > 24) {
          tipX -= 48;
        }
        arr[idx] = tipX - windDx;
        arr[idx + 1] = tipY + len;
        arr[idx + 3] = tipX;
        arr[idx + 4] = tipY;
      }
      posAttr.needsUpdate = true;

      const fineAttr = this.rainFineLines.geometry.attributes.position as THREE.BufferAttribute;
      const fineArr = fineAttr.array as Float32Array;
      const fineWindRate = windRate * 1.32;
      for (let i = 0; i < RAIN_FINE_COUNT; i++) {
        const idx = i * 6;
        const fall = this.rainFineSpeeds[i] * dt;
        let tipY = fineArr[idx + 4] - fall;
        let tipX = fineArr[idx + 3] + fineWindRate;
        const len = this.rainFineLengths[i];
        const windDx = slantFactor * 1.25 * len;
        if (tipY < 0.05) {
          tipY = 16 + Math.random() * 4;
          tipX = (Math.random() - 0.5) * 34;
          fineArr[idx + 2] = (Math.random() - 0.5) * 34;
          fineArr[idx + 5] = fineArr[idx + 2];
        } else if (tipX < -18) {
          tipX += 36;
        } else if (tipX > 18) {
          tipX -= 36;
        }
        fineArr[idx] = tipX - windDx;
        fineArr[idx + 1] = tipY + len;
        fineArr[idx + 3] = tipX;
        fineArr[idx + 4] = tipY;
      }
      fineAttr.needsUpdate = true;

      for (let i = 0; i < RAIN_SPLASH_COUNT; i++) {
        const st = this.splashStates[i];
        st.age += dt;
        if (st.age >= st.life) {
          st.age = 0;
          st.x = (Math.random() - 0.5) * 38;
          st.z = (Math.random() - 0.5) * 38;
          st.y = Math.max(0.05, groundHeightAt(st.x, st.z) + 0.05);
        }
        const t = st.age / st.life;
        const r = 0.22 + t * 2.05;
        const s = r * (1 - t * 0.25) * this.rainBlend;
        _scale.set(s, s, 1);
        _vec3.set(st.x, st.y, st.z);
        _mat4.compose(_vec3, _flatRotX, _scale);
        this.rainSplashes.setMatrixAt(i, _mat4);
      }
      this.rainSplashes.instanceMatrix.needsUpdate = true;

      const mistAttr = this.rainMistPoints.geometry.attributes.position as THREE.BufferAttribute;
      const mArr = mistAttr.array as Float32Array;
      for (let i = 0; i < RAIN_MIST_COUNT; i++) {
        const idx = i * 3;
        let mx = mArr[idx] - this.rainMistDrifts[i] * dt;
        if (mx < -24) mx = 24;
        mArr[idx] = mx;
        mArr[idx + 2] += Math.sin(this.elapsed * 0.7 + i) * 0.35 * dt;
      }
      mistAttr.needsUpdate = true;
    }

    // 2. Multi-Layer Snowfall: Main Crystalline Snow + Foreground Flurries + Swirling Ground Snowdrifts
    const snowActive = this.snowBlend > 0.015;
    this.snowPoints.visible = snowActive;
    this.snowFlurryPoints.visible = snowActive;
    this.snowDriftPoints.visible = snowActive;
    if (snowActive) {
      const windGust = Math.sin(this.elapsed * 0.55) * 1.75 - 0.95;

      (this.snowPoints.material as THREE.PointsMaterial).opacity = this.snowBlend * 0.94;
      (this.snowFlurryPoints.material as THREE.PointsMaterial).opacity = this.snowBlend * 0.86;
      (this.snowDriftPoints.material as THREE.PointsMaterial).opacity = this.snowBlend * 0.26;

      const sAttr = this.snowPoints.geometry.attributes.position as THREE.BufferAttribute;
      const sArr = sAttr.array as Float32Array;
      for (let i = 0; i < SNOW_MAIN_COUNT; i++) {
        const idx = i * 3;
        const phase = this.snowPhases[i];
        let y = sArr[idx + 1] - this.snowSpeeds[i] * dt;
        let x = sArr[idx] + (windGust + Math.sin(this.elapsed * 1.6 + phase) * 1.45) * dt;
        let z = sArr[idx + 2] + Math.cos(this.elapsed * 1.2 + phase) * 0.9 * dt;
        if (y < 0.05) {
          y = 22 + Math.random() * 4;
          x = (Math.random() - 0.5) * 46;
          z = (Math.random() - 0.5) * 46;
        }
        if (x < -24) x += 48;
        else if (x > 24) x -= 48;
        sArr[idx] = x;
        sArr[idx + 1] = y;
        sArr[idx + 2] = z;
      }
      sAttr.needsUpdate = true;

      const fAttr = this.snowFlurryPoints.geometry.attributes.position as THREE.BufferAttribute;
      const fArr = fAttr.array as Float32Array;
      for (let i = 0; i < SNOW_FLURRY_COUNT; i++) {
        const idx = i * 3;
        let y = fArr[idx + 1] - this.snowFlurrySpeeds[i] * dt;
        let x = fArr[idx] + (windGust * 1.45 + Math.cos(this.elapsed * 2.1 + i) * 1.65) * dt;
        if (y < 0.05) {
          y = 19 + Math.random() * 4;
          x = (Math.random() - 0.5) * 38;
          fArr[idx + 2] = (Math.random() - 0.5) * 38;
        }
        if (x < -20) x += 40;
        else if (x > 20) x -= 40;
        fArr[idx] = x;
        fArr[idx + 1] = y;
      }
      fAttr.needsUpdate = true;

      const sdAttr = this.snowDriftPoints.geometry.attributes.position as THREE.BufferAttribute;
      const sdArr = sdAttr.array as Float32Array;
      for (let i = 0; i < SNOW_DRIFT_COUNT; i++) {
        const idx = i * 3;
        let dx = sdArr[idx] + (windGust * 1.15 - this.snowDriftSpeeds[i]) * dt;
        let dz = sdArr[idx + 2] + Math.sin(this.elapsed * 0.9 + i * 0.7) * 0.75 * dt;
        if (dx < -24) dx += 48;
        else if (dx > 24) dx -= 48;
        if (dz < -24) dz += 48;
        else if (dz > 24) dz -= 48;
        sdArr[idx] = dx;
        sdArr[idx + 1] = this.snowDriftBaseY[i] + Math.sin(this.elapsed * 1.3 + i) * 0.32;
        sdArr[idx + 2] = dz;
      }
      sdAttr.needsUpdate = true;
    }

    // 2C. Gentle Light Snowfall — drifts delicately in Winter (even when calm) & layers with heavy snow
    const lightSnowTarget = isSnow ? 0.74 : world.seasonIndex === 3 && !isRain ? 0.58 : 0.0;
    const lightSnowMat = this.lightSnowPoints.material as THREE.PointsMaterial;
    lightSnowMat.opacity = THREE.MathUtils.lerp(lightSnowMat.opacity, lightSnowTarget, lerpAmt);
    this.lightSnowPoints.visible = lightSnowMat.opacity > 0.02;
    if (this.lightSnowPoints.visible) {
      const lsAttr = this.lightSnowPoints.geometry.attributes.position as THREE.BufferAttribute;
      const lsArr = lsAttr.array as Float32Array;
      for (let i = 0; i < LIGHT_SNOW_COUNT; i++) {
        const idx = i * 3;
        const ph = this.lightSnowPhases[i];
        let y = lsArr[idx + 1] - this.lightSnowSpeeds[i] * dt;
        let x = lsArr[idx] + Math.sin(this.elapsed * 0.85 + ph) * 0.62 * dt;
        let z = lsArr[idx + 2] + Math.cos(this.elapsed * 0.72 + ph) * 0.48 * dt;
        if (y < 0.08) {
          y = 20 + Math.random() * 3;
          x = (Math.random() - 0.5) * 44;
          z = (Math.random() - 0.5) * 44;
        }
        lsArr[idx] = x;
        lsArr[idx + 1] = y;
        lsArr[idx + 2] = z;
      }
      lsAttr.needsUpdate = true;
    }

    // 2D. 3-Tier Volumetric Dense Valley Fog + Suspended Micro-Droplets (ground blanket, mid curtains, high shroud!)
    const targetLowFogOpacity = Math.max(
      this.fogBlend * 0.44,
      dawnMistFactor * 0.18,
      duskMistFactor * 0.13
    );
    const targetMidFogOpacity = Math.max(this.fogBlend * 0.34, dawnMistFactor * 0.11);
    const targetHighFogOpacity = Math.max(this.fogBlend * 0.28, dawnMistFactor * 0.08);
    const targetDropletOpacity = Math.max(this.fogBlend * 0.52, dawnMistFactor * 0.16);

    const vFogMat = this.valleyFogPoints.material as THREE.PointsMaterial;
    const mFogMat = this.midFogPoints.material as THREE.PointsMaterial;
    const hFogMat = this.highFogPoints.material as THREE.PointsMaterial;
    const dropMat = this.fogDropletPoints.material as THREE.PointsMaterial;

    vFogMat.color.lerp(_fogParticleTarget, lerpAmt);
    mFogMat.color.lerp(_fogParticleTarget, lerpAmt);
    hFogMat.color.lerp(_fogParticleTarget, lerpAmt);
    dropMat.color.lerp(_fogParticleTarget, lerpAmt);

    vFogMat.opacity = THREE.MathUtils.lerp(vFogMat.opacity, targetLowFogOpacity, lerpAmt);
    mFogMat.opacity = THREE.MathUtils.lerp(mFogMat.opacity, targetMidFogOpacity, lerpAmt);
    hFogMat.opacity = THREE.MathUtils.lerp(hFogMat.opacity, targetHighFogOpacity, lerpAmt);
    dropMat.opacity = THREE.MathUtils.lerp(dropMat.opacity, targetDropletOpacity, lerpAmt);

    this.valleyFogPoints.visible = vFogMat.opacity > 0.012;
    if (this.valleyFogPoints.visible) {
      const vfAttr = this.valleyFogPoints.geometry.attributes.position as THREE.BufferAttribute;
      const vfArr = vfAttr.array as Float32Array;
      for (let i = 0; i < VALLEY_FOG_COUNT; i++) {
        const idx = i * 3;
        let fx = vfArr[idx] + this.valleyFogDrifts[i] * dt;
        if (fx > 26) fx = -26;
        vfArr[idx] = fx;
        vfArr[idx + 1] = this.valleyFogBaseY[i] + Math.sin(this.elapsed * 0.42 + i) * 0.32;
        vfArr[idx + 2] += Math.cos(this.elapsed * 0.3 + i * 0.5) * 0.18 * dt;
      }
      vfAttr.needsUpdate = true;
    }

    this.midFogPoints.visible = mFogMat.opacity > 0.012;
    if (this.midFogPoints.visible) {
      const mfAttr = this.midFogPoints.geometry.attributes.position as THREE.BufferAttribute;
      const mfArr = mfAttr.array as Float32Array;
      for (let i = 0; i < MID_FOG_COUNT; i++) {
        const idx = i * 3;
        let mx = mfArr[idx] - this.midFogDrifts[i] * 0.72 * dt;
        let mz = mfArr[idx + 2] + this.midFogDrifts[i] * 0.38 * dt;
        if (mx < -27) mx = 27;
        if (mz > 27) mz = -27;
        mfArr[idx] = mx;
        mfArr[idx + 1] = this.midFogBaseY[i] + Math.cos(this.elapsed * 0.36 + i) * 0.42;
        mfArr[idx + 2] = mz;
      }
      mfAttr.needsUpdate = true;
    }

    this.highFogPoints.visible = hFogMat.opacity > 0.012;
    if (this.highFogPoints.visible) {
      const hfAttr = this.highFogPoints.geometry.attributes.position as THREE.BufferAttribute;
      const hfArr = hfAttr.array as Float32Array;
      for (let i = 0; i < HIGH_FOG_COUNT; i++) {
        const idx = i * 3;
        let hx = hfArr[idx] - this.highFogDrifts[i] * dt;
        if (hx < -30) hx = 30;
        hfArr[idx] = hx;
      }
      hfAttr.needsUpdate = true;
    }

    this.fogDropletPoints.visible = dropMat.opacity > 0.015;
    if (this.fogDropletPoints.visible) {
      const drAttr = this.fogDropletPoints.geometry.attributes.position as THREE.BufferAttribute;
      const drArr = drAttr.array as Float32Array;
      for (let i = 0; i < FOG_DROPLET_COUNT; i++) {
        const idx = i * 3;
        const ph = this.fogDropletPhases[i];
        let dx = drArr[idx] + (0.45 + Math.sin(this.elapsed * 0.6 + ph) * 0.32) * dt;
        let dy = drArr[idx + 1] + Math.cos(this.elapsed * 0.55 + ph) * 0.16 * dt;
        if (dx > 21) dx = -21;
        if (dy < 0.5) dy = 9.5;
        else if (dy > 10.2) dy = 0.7;
        drArr[idx] = dx;
        drArr[idx + 1] = dy;
      }
      drAttr.needsUpdate = true;
    }

    // 3. Warm Sunny Golden Pollen Motes
    this.sunMotePoints.visible = isSunnyDay;
    if (isSunnyDay) {
      const mAttr = this.sunMotePoints.geometry.attributes.position as THREE.BufferAttribute;
      const mArr = mAttr.array as Float32Array;
      for (let i = 0; i < SUN_MOTE_COUNT; i++) {
        const idx = i * 3;
        mArr[idx] += Math.sin(this.elapsed * 0.7 + i) * 0.32 * dt;
        mArr[idx + 1] += Math.cos(this.elapsed * 0.9 + i * 1.7) * 0.22 * dt;
        if (mArr[idx + 1] > 9) mArr[idx + 1] = 1.5;
        else if (mArr[idx + 1] < 1.2) mArr[idx + 1] = 8.5;
      }
      mAttr.needsUpdate = true;
    }
  }

  private updateCameraTransitions(dt: number) {
    const k = 6.0;
    const alpha = 1 - Math.exp(-k * Math.max(0.016, dt));

    if (this.followSelected) {
      const targetId = this.followTargetId ?? this.callbacks.getSelectedCitizenId();
      const rig = targetId ? this.citizenRigs.get(targetId) : null;
      if (rig) {
        const curPos = rig.root.position;
        if (this.activeCameraGoal) {
          // Smooth initial glide into a flattering close follow view while updating goal with live walking position!
          _vec3.copy(curPos).add(_followTargetOffset);
          this.controls.target.lerp(_vec3, alpha);
          _vec3b.copy(curPos).add(this.activeCameraGoal.pos);
          this.camera.position.lerp(_vec3b, alpha);
          this.followPrevPos.copy(curPos);
          this.followHasPrev = true;
          if (
            this.camera.position.distanceTo(_vec3b) < 0.25 &&
            this.controls.target.distanceTo(_vec3) < 0.18
          ) {
            this.activeCameraGoal = null;
          }
        } else {
          // Live delta-based Follow-Cam: tracks every step the citizen walks while letting the user freely orbit & zoom!
          if (!this.followHasPrev) {
            this.followPrevPos.copy(curPos);
            this.followHasPrev = true;
          }
          _vec3.subVectors(curPos, this.followPrevPos);
          this.camera.position.add(_vec3);
          this.controls.target.add(_vec3);
          this.followPrevPos.copy(curPos);

          // Gently pull target back onto citizen center so they never drift off-frame
          _vec3b.copy(curPos).add(_followTargetOffset);
          this.controls.target.lerp(_vec3b, alpha * 0.65);
        }
      } else {
        this.stopFollowing();
      }
    } else if (this.activeCameraGoal) {
      this.camera.position.lerp(this.activeCameraGoal.pos, alpha);
      this.controls.target.lerp(this.activeCameraGoal.target, alpha);
      if (
        this.camera.position.distanceTo(this.activeCameraGoal.pos) < 0.15 &&
        this.controls.target.distanceTo(this.activeCameraGoal.target) < 0.15
      ) {
        this.activeCameraGoal = null;
      }
    }
  }

  private projectSelectedCitizenTag(world: WorldState) {
    const selectedId = this.callbacks.getSelectedCitizenId();
    if (selectedId === null) {
      if (this.tagFrame.visible) {
        this.tagFrame.visible = false;
        this.callbacks.onSelectedTagFrame(this.tagFrame);
      }
      return;
    }

    const rig = this.citizenRigs.get(selectedId);
    const cit = rig ? world.citizens.find((c) => c.id === selectedId) : undefined;
    if (!rig || !cit) {
      if (this.tagFrame.visible) {
        this.tagFrame.visible = false;
        this.callbacks.onSelectedTagFrame(this.tagFrame);
      }
      return;
    }

    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    _projVec.copy(rig.root.position);
    const tagScale = Math.max(0.42, rig.currentScale || 1.0);
    _projVec.y += 2.15 * tagScale;
    _projVec.project(this.camera);

    const sx = ((_projVec.x + 1) / 2) * width;
    const sy = ((-_projVec.y + 1) / 2) * height;
    const inView =
      _projVec.z <= 1 && sx >= -80 && sx <= width + 80 && sy >= -50 && sy <= height + 50;

    if (!inView) {
      if (this.tagFrame.visible) {
        this.tagFrame.visible = false;
        this.callbacks.onSelectedTagFrame(this.tagFrame);
      }
      return;
    }

    this.tagFrame.visible = true;
    this.tagFrame.x = sx;
    this.tagFrame.y = sy;
    this.tagFrame.name = cit.name;
    this.tagFrame.subtitle =
      cit.speechTimer > 0 && cit.speech ? cit.speech : cit.activity;
    this.callbacks.onSelectedTagFrame(this.tagFrame);
  }

  public stopFollowing() {
    if (this.followSelected || this.followTargetId !== null) {
      this.followSelected = false;
      this.followTargetId = null;
      this.followHasPrev = false;
      this.activeCameraGoal = null;
      this.callbacks.onFollowChange?.(null);
    }
  }

  public setCameraPreset(preset: CameraPreset) {
    if (preset === 'follow') {
      const sel = this.callbacks.getSelectedCitizenId();
      if (sel && this.citizenRigs.has(sel)) {
        this.focusCitizen(sel);
        return;
      }
    }
    this.stopFollowing();
    if (preset === 'overview') {
      this.activeCameraGoal = {
        pos: new THREE.Vector3(28, 22.5, 32),
        target: new THREE.Vector3(0, 1.2, 2.5),
      };
    } else if (preset === 'plaza') {
      const p = gridToWorld(9.6, 8.8, new THREE.Vector3());
      this.activeCameraGoal = {
        pos: new THREE.Vector3(p.x + 10.5, p.y + 8.8, p.z + 11.0),
        target: new THREE.Vector3(p.x, p.y + 1.3, p.z),
      };
    } else if (preset === 'bay') {
      const p = gridToWorld(15.2, 9.8, new THREE.Vector3());
      this.activeCameraGoal = {
        pos: new THREE.Vector3(p.x + 18.0, p.y + 9.5, p.z + 14.0),
        target: new THREE.Vector3(p.x + 6.0, p.y + 0.6, p.z),
      };
    } else if (preset === 'airport') {
      this.activeCameraGoal = {
        pos: new THREE.Vector3(12.0, 14.5, 48.0),
        target: new THREE.Vector3(-4.0, 1.8, 31.0),
      };
    } else if (preset === 'harbor') {
      this.activeCameraGoal = {
        pos: new THREE.Vector3(39.0, 12.0, 16.5),
        target: new THREE.Vector3(25.5, 1.0, 4.5),
      };
    } else if (preset === 'spaceport') {
      this.activeCameraGoal = {
        pos: new THREE.Vector3(24.5, 11.5, -1.2),
        target: new THREE.Vector3(14.4, 5.2, -10.8),
      };
    }
  }

  public focusCitizen(citizenId: number) {
    const rig = this.citizenRigs.get(citizenId);
    if (!rig) return;
    this.followSelected = true;
    this.followTargetId = citizenId;
    this.followPrevPos.copy(rig.root.position);
    this.followHasPrev = true;
    // Relative camera offset stored in activeCameraGoal.pos for smooth live approach
    this.activeCameraGoal = {
      pos: new THREE.Vector3(5.2, 4.1, 6.0),
      target: _followTargetOffset.clone(),
    };
    this.callbacks.onFollowChange?.(citizenId);
  }

  public captureDataUrl(): string {
    if (this.composer && !this.qualityDegraded) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
    return this.renderer.domElement.toDataURL('image/png');
  }

  private onPointerDown = (e: PointerEvent) => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    // Right-click pan cleanly releases Follow-Cam so user can pan freely across the valley
    if (e.button === 2 && this.followSelected) {
      this.stopFollowing();
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    const moveDist = Math.hypot(
      e.clientX - this.pointerDownPos.x,
      e.clientY - this.pointerDownPos.y
    );
    if (moveDist > 7) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.hitProxies, false);
    if (hits.length > 0) {
      const cid = hits[0].object.userData?.citizenId;
      if (typeof cid === 'number') {
        this.callbacks.onSelectCitizen(cid);
        this.focusCitizen(cid);
      }
    }
  };

  private onResize = () => {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    if (this.composer) {
      this.composer.setSize(width, height);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(
        Math.max(1, Math.floor(width / 2)),
        Math.max(1, Math.floor(height / 2))
      );
    }
  };

  private onVisibilityChange = () => {
    if (!document.hidden) {
      this.lastTime = performance.now();
    }
  };

  private bindEvents() {
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('resize', this.onResize);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;

    if (document.hidden) {
      this.frameId = window.setTimeout(this.tick, 250);
      return;
    }

    const now = performance.now();
    const rawMs = now - this.lastTime;
    const dt = Math.min(0.1, Math.max(0.001, rawMs / 1000));
    this.lastTime = now;
    this.elapsed += dt;

    // Adaptive GPU protection: gracefully step down DPR & shadows on slow laptops
    if (!this.isSoftwareGl && !this.qualityDegraded && rawMs > 46 && rawMs < 400) {
      this.slowFrameStreak += 1;
      if (this.slowFrameStreak >= 28) {
        this.qualityDegraded = true;
        this.renderer.setPixelRatio(1);
        this.renderer.shadowMap.enabled = false;
        this.sunLight.castShadow = false;
      }
    } else if (this.slowFrameStreak > 0) {
      this.slowFrameStreak = Math.max(0, this.slowFrameStreak - 1);
    }

    try {
      this.callbacks.onStep(dt);
      const world = this.callbacks.getWorld();

      this.syncCitizens(world, dt);
      this.updateActivityFx(dt);
      this.updateAtmosphereAndSeason(world, dt);
      this.updateFireworks(world, dt);
      this.updateCameraTransitions(dt);
      this.controls.update();

      if (this.composer && !this.qualityDegraded) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }
      this.projectSelectedCitizenTag(world);
    } catch (err) {
      console.error('ValleyScene frame error:', err);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.removeEventListener('pointerup', this.onPointerUp);
    this.controls.dispose();
    if (this.composer) {
      this.composer.dispose();
      this.composer = null;
      this.bloomPass = null;
    }
    const disposeParticleObj = (
      obj: THREE.Points | THREE.LineSegments | THREE.InstancedMesh | undefined
    ) => {
      if (!obj) return;
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
      else obj.material.dispose();
    };
    disposeParticleObj(this.rainLines);
    disposeParticleObj(this.rainFineLines);
    disposeParticleObj(this.rainSplashes);
    disposeParticleObj(this.rainMistPoints);
    disposeParticleObj(this.snowPoints);
    disposeParticleObj(this.snowFlurryPoints);
    disposeParticleObj(this.lightSnowPoints);
    disposeParticleObj(this.snowDriftPoints);
    disposeParticleObj(this.valleyFogPoints);
    disposeParticleObj(this.midFogPoints);
    disposeParticleObj(this.highFogPoints);
    disposeParticleObj(this.fogDropletPoints);
    disposeParticleObj(this.sunMotePoints);
    disposeParticleObj(this.fireflyPoints);
    disposeParticleObj(this.starPoints);
    disposeParticleObj(this.fireworkSparkPoints);
    disposeParticleObj(this.fireworkRocketPoints);
    disposeParticleObj(this.activityFxPoints);
    if (this.transportSystem) {
      this.transportSystem.dispose();
    }
    this.buildCtx.citizenShadowMat.dispose();
    this.buildCtx.citizenFaceMat.dispose();
    this.buildCtx.warmHaloMaterials.forEach((m) => m.dispose());
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode) {
      this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
    }
  }
}
