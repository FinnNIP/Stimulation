import * as THREE from 'three';
import { WorldState } from '../sim/types';

export interface Civilization3DController {
  root: THREE.Group;
  update: (world: WorldState, elapsed: number, nightFactor: number) => void;
}

export function createCivilization3D(
  groundHeightAt: (x: number, z: number) => number
): Civilization3DController {
  const root = new THREE.Group();
  root.name = 'civilization_milestones';

  // Shared materials for crisp Solarpunk aesthetic
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x8d5b34, roughness: 0.82 });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x2f3b47,
    roughness: 0.35,
    metalness: 0.72,
  });
  const whiteHullMat = new THREE.MeshStandardMaterial({
    color: 0xf7f9fa,
    roughness: 0.32,
    metalness: 0.12,
  });
  const tealAccentMat = new THREE.MeshStandardMaterial({
    color: 0x169c88,
    roughness: 0.38,
    metalness: 0.25,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xd98643,
    roughness: 0.35,
    metalness: 0.68,
  });
  const goldFoilMat = new THREE.MeshStandardMaterial({
    color: 0xf4c44e,
    roughness: 0.26,
    metalness: 0.85,
  });
  const solarMat = new THREE.MeshStandardMaterial({
    color: 0x183c78,
    emissive: 0x0d2b5c,
    emissiveIntensity: 0.35,
    roughness: 0.2,
    metalness: 0.65,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xaef1ff,
    emissive: 0x56d8f2,
    emissiveIntensity: 0.28,
    roughness: 0.14,
    metalness: 0.1,
    transparent: true,
    opacity: 0.82,
  });

  // ---------------------------------------------------------------------------
  // 1. ERA I: ECO-QUARRY & TIMBER MILL (resource_mining)
  // ---------------------------------------------------------------------------
  const miningGroup = new THREE.Group();
  miningGroup.visible = false;
  const mineX = -10.8;
  const mineZ = -10.6;
  const mineY = groundHeightAt(mineX, mineZ);
  miningGroup.position.set(mineX, mineY, mineZ);

  const quarryPad = new THREE.Mesh(
    new THREE.CylinderGeometry(2.3, 2.6, 0.24, 16),
    new THREE.MeshStandardMaterial({ color: 0xb7aa92, roughness: 0.92 })
  );
  quarryPad.position.y = 0.08;
  quarryPad.receiveShadow = true;
  miningGroup.add(quarryPad);

  // Glittering crystal & iron ore outcrops
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0x67d8e8,
    emissive: 0x1f8da0,
    emissiveIntensity: 0.35,
    roughness: 0.22,
    metalness: 0.3,
  });
  const oreMat = new THREE.MeshStandardMaterial({
    color: 0x636b73,
    roughness: 0.72,
    metalness: 0.48,
  });
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2 + 0.4;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42 + (i % 2) * 0.15, 0), oreMat);
    rock.position.set(Math.cos(angle) * 1.35, 0.35, Math.sin(angle) * 1.35);
    rock.castShadow = true;
    miningGroup.add(rock);

    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), crystalMat);
    crystal.position.set(Math.cos(angle) * 1.15, 0.65, Math.sin(angle) * 1.15);
    crystal.rotation.set(0.3, angle, 0.2);
    miningGroup.add(crystal);
  }

  // Stacked eco-timber logs
  for (let i = 0; i < 3; i++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.35, 8), woodMat);
    log.rotation.z = Math.PI / 2;
    log.position.set(-0.9, 0.3 + i * 0.22, 0.85 - (i % 2) * 0.18);
    log.castShadow = true;
    miningGroup.add(log);
  }

  // Timber A-frame & spinning solar ore-crusher wheel
  const frameL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.2, 8), woodMat);
  frameL.position.set(-0.55, 1.1, -0.2);
  frameL.rotation.z = -0.2;
  const frameR = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.2, 8), woodMat);
  frameR.position.set(0.55, 1.1, -0.2);
  frameR.rotation.z = 0.2;
  const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.14, 0.14), copperMat);
  crossBeam.position.set(0, 1.95, -0.2);
  const mineSolar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 0.72), solarMat);
  mineSolar.position.set(0, 2.15, -0.2);
  mineSolar.rotation.x = 0.35;
  miningGroup.add(frameL, frameR, crossBeam, mineSolar);

  const quarryWheel = new THREE.Group();
  quarryWheel.position.set(0, 1.15, 0.05);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.07, 8, 16), copperMat);
  quarryWheel.add(rim);
  for (let i = 0; i < 4; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.07, 0.07), woodMat);
    spoke.rotation.z = (i * Math.PI) / 4;
    quarryWheel.add(spoke);
  }
  miningGroup.add(quarryWheel);
  root.add(miningGroup);

  // ---------------------------------------------------------------------------
  // 2. ERA IIa: OCEAN EXPLORER SOLAR-TRIMARAN (explorer_ship)
  // ---------------------------------------------------------------------------
  const shipGroup = new THREE.Group();
  shipGroup.visible = false;

  const mainHull = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.42, 3.1), whiteHullMat);
  mainHull.position.y = 0.22;
  const bowCone = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.1, 4), tealAccentMat);
  bowCone.rotation.x = Math.PI / 2;
  bowCone.rotation.y = Math.PI / 4;
  bowCone.position.set(0, 0.24, 2.05);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.45, 1.2), glassMat);
  cabin.position.set(0, 0.62, -0.15);

  // Trimaran side outriggers + solar wing decks
  for (const side of [-1, 1]) {
    const outrigger = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.2, 8), tealAccentMat);
    outrigger.rotation.x = Math.PI / 2;
    outrigger.position.set(side * 1.15, 0.14, 0.05);
    const wingSolar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.06, 1.05), solarMat);
    wingSolar.position.set(side * 0.72, 0.35, -0.05);
    shipGroup.add(outrigger, wingSolar);
  }

  // Tall mast + bright expedition sail + pennant
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 3.2, 8), copperMat);
  mast.position.set(0, 1.85, 0.35);
  const sailGeo = new THREE.BufferGeometry();
  const sailVerts = new Float32Array([
    0, 0.75, 0.38,
    0, 3.2, 0.38,
    0, 1.0, -1.35,
  ]);
  sailGeo.setAttribute('position', new THREE.BufferAttribute(sailVerts, 3));
  sailGeo.computeVertexNormals();
  const sailMat = new THREE.MeshStandardMaterial({
    color: 0xfff8e7,
    emissive: 0xffe4b5,
    emissiveIntensity: 0.12,
    side: THREE.DoubleSide,
    roughness: 0.6,
  });
  const sail = new THREE.Mesh(sailGeo, sailMat);
  const shipBeacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffe07d })
  );
  shipBeacon.position.set(0, 3.45, 0.35);

  shipGroup.add(mainHull, bowCone, cabin, mast, sail, shipBeacon);
  root.add(shipGroup);

  // ---------------------------------------------------------------------------
  // 3. ERA IIb: SOLAR ELECTRIC TRAM & RING TRACK (solar_tram)
  // ---------------------------------------------------------------------------
  const tramSystemGroup = new THREE.Group();
  tramSystemGroup.visible = false;
  const tramRadius = 9.05;

  // Build ring track conforming gently to valley terrain height
  const railPtsOuter: THREE.Vector3[] = [];
  const railPtsInner: THREE.Vector3[] = [];
  const trackSegs = 64;
  for (let i = 0; i <= trackSegs; i++) {
    const a = (i / trackSegs) * Math.PI * 2;
    const cx = Math.cos(a) * tramRadius;
    const cz = Math.sin(a) * tramRadius;
    const y = Math.max(0.42, groundHeightAt(cx, cz) + 0.14);
    railPtsOuter.push(new THREE.Vector3(Math.cos(a) * (tramRadius + 0.24), y, Math.sin(a) * (tramRadius + 0.24)));
    railPtsInner.push(new THREE.Vector3(Math.cos(a) * (tramRadius - 0.24), y, Math.sin(a) * (tramRadius - 0.24)));
  }
  const outerCurve = new THREE.CatmullRomCurve3(railPtsOuter, true);
  const innerCurve = new THREE.CatmullRomCurve3(railPtsInner, true);
  const outerRail = new THREE.Mesh(new THREE.TubeGeometry(outerCurve, 96, 0.045, 6, true), copperMat);
  const innerRail = new THREE.Mesh(new THREE.TubeGeometry(innerCurve, 96, 0.045, 6, true), copperMat);
  tramSystemGroup.add(outerRail, innerRail);

  // Sleek Solarpunk Electric Tram Carriage
  const tramCar = new THREE.Group();
  const tramBody = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.62, 2.25), whiteHullMat);
  tramBody.position.y = 0.45;
  tramBody.castShadow = true;
  const tramStripe = new THREE.Mesh(new THREE.BoxGeometry(0.89, 0.18, 2.28), tealAccentMat);
  tramStripe.position.y = 0.24;
  const tramWindows = new THREE.Mesh(new THREE.BoxGeometry(0.89, 0.26, 1.85), glassMat);
  tramWindows.position.y = 0.56;
  const tramSolarRoof = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.07, 1.9), solarMat);
  tramSolarRoof.position.y = 0.8;
  const headlightMat = new THREE.MeshBasicMaterial({ color: 0xfff0aa });
  const headL = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), headlightMat);
  headL.position.set(-0.24, 0.32, 1.14);
  const headR = headL.clone();
  headR.position.x = 0.24;
  tramCar.add(tramBody, tramStripe, tramWindows, tramSolarRoof, headL, headR);
  tramSystemGroup.add(tramCar);
  root.add(tramSystemGroup);

  // ---------------------------------------------------------------------------
  // 4. ERA III: BIOMIMETIC TELECOM TOWER & RADIO PULSE RINGS (valley_phone)
  // ---------------------------------------------------------------------------
  const telecomGroup = new THREE.Group();
  telecomGroup.visible = false;
  const telX = -4.6;
  const telZ = -6.2;
  const telY = groundHeightAt(telX, telZ);
  telecomGroup.position.set(telX, telY, telZ);

  const telBase = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.05, 0.45, 12), whiteHullMat);
  telBase.position.y = 0.22;
  const telSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.42, 5.4, 10), whiteHullMat);
  telSpire.position.y = 2.95;
  telSpire.castShadow = true;
  telecomGroup.add(telBase, telSpire);

  // Three curved copper-leaf antenna petals
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const petal = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.8, 0.36), tealAccentMat);
    petal.position.set(Math.cos(a) * 0.36, 4.35, Math.sin(a) * 0.36);
    petal.rotation.y = -a;
    petal.rotation.z = 0.24;
    telecomGroup.add(petal);
  }

  const telecomBeacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 12, 12),
    new THREE.MeshBasicMaterial({ color: 0x38f9d7 })
  );
  telecomBeacon.position.y = 5.75;
  telecomGroup.add(telecomBeacon);

  // Animated expanding radio-wave rings
  const waveRings: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x3ef7d6,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.52, 24), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 5.75;
    telecomGroup.add(ring);
    waveRings.push(ring);
  }
  root.add(telecomGroup);

  // ---------------------------------------------------------------------------
  // 5. ERA IV: ORBITAL SATELLITES IN THE SKY (orbital_satellite)
  // ---------------------------------------------------------------------------
  const satelliteGroup = new THREE.Group();
  satelliteGroup.visible = false;
  const satellites: Array<{ mesh: THREE.Group; radius: number; height: number; speed: number; phase: number; tilt: number }> = [];

  for (let i = 0; i < 3; i++) {
    const sat = new THREE.Group();
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), goldFoilMat);
    const wingL = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.06, 0.72), solarMat);
    wingL.position.x = -1.45;
    const wingR = wingL.clone();
    wingR.position.x = 1.45;
    const dish = new THREE.Mesh(
      new THREE.ConeGeometry(0.36, 0.28, 12, 1, true),
      new THREE.MeshStandardMaterial({ color: 0xeaf7ff, side: THREE.DoubleSide, metalness: 0.6 })
    );
    dish.position.y = -0.58;

    // Gentle glowing cyan telemetry beam downward
    const beam = new THREE.Mesh(
      new THREE.ConeGeometry(1.8, 9.5, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x45f3ff,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    beam.position.y = -5.4;

    const satGlow = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0x7df9ff })
    );
    satGlow.position.y = -0.68;

    sat.add(core, wingL, wingR, dish, beam, satGlow);
    satelliteGroup.add(sat);
    satellites.push({
      mesh: sat,
      radius: 17 + i * 5.5,
      height: 24 + i * 3.8,
      speed: 0.18 - i * 0.03,
      phase: (i * Math.PI * 2) / 3,
      tilt: 0.22 * (i - 1),
    });
  }
  root.add(satelliteGroup);

  // ---------------------------------------------------------------------------
  // 6. ERA V: SOLARPUNK SPACEPORT & REUSABLE STARSHIP (starship_program)
  // ---------------------------------------------------------------------------
  const spaceportGroup = new THREE.Group();
  spaceportGroup.visible = false;
  const padX = 14.4;
  const padZ = -10.8;
  const padY = Math.max(0.35, groundHeightAt(padX, padZ));
  spaceportGroup.position.set(padX, padY, padZ);

  // Launchpad terrace + safety ring
  const padBase = new THREE.Mesh(
    new THREE.CylinderGeometry(2.8, 3.25, 0.36, 20),
    new THREE.MeshStandardMaterial({ color: 0xd6dce0, roughness: 0.72 })
  );
  padBase.position.y = 0.18;
  padBase.receiveShadow = true;
  const padRing = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.09, 8, 28), copperMat);
  padRing.rotation.x = Math.PI / 2;
  padRing.position.y = 0.38;
  spaceportGroup.add(padBase, padRing);

  // Launch gantry tower
  const gantry = new THREE.Mesh(new THREE.BoxGeometry(0.55, 6.2, 0.55), darkMetalMat);
  gantry.position.set(-1.65, 3.3, -0.35);
  gantry.castShadow = true;
  const gantryArm = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.18, 0.28), copperMat);
  gantryArm.position.set(-0.9, 4.9, -0.2);
  const gantryBeacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xff9f43 })
  );
  gantryBeacon.position.set(-1.65, 6.55, -0.35);
  spaceportGroup.add(gantry, gantryArm, gantryBeacon);

  // Reusable Solarpunk Starship Rocket
  const rocketGroup = new THREE.Group();
  rocketGroup.position.set(0, 0.4, 0);

  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 3.9, 16), whiteHullMat);
  fuselage.position.y = 2.2;
  fuselage.castShadow = true;
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.35, 16), tealAccentMat);
  nose.position.y = 4.82;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.32, 16), copperMat);
  collar.position.y = 3.45;
  const porthole = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 10), glassMat);
  porthole.position.set(0, 3.85, 0.38);
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 0.45, 12), darkMetalMat);
  nozzle.position.y = 0.22;

  rocketGroup.add(fuselage, nose, collar, porthole, nozzle);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.25, 0.62), tealAccentMat);
    fin.position.set(Math.cos(a) * 0.62, 0.85, Math.sin(a) * 0.62);
    fin.rotation.y = -a + Math.PI / 2;
    rocketGroup.add(fin);
  }

  // Dynamic Launch Plume (golden-cyan plasma exhaust!)
  const plumeMat = new THREE.MeshBasicMaterial({
    color: 0xffb84d,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const plumeOuter = new THREE.Mesh(new THREE.ConeGeometry(0.62, 3.8, 12), plumeMat);
  plumeOuter.rotation.x = Math.PI;
  plumeOuter.position.y = -1.75;
  const plumeCore = new THREE.Mesh(
    new THREE.ConeGeometry(0.28, 2.6, 10),
    new THREE.MeshBasicMaterial({
      color: 0xaef9ff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  plumeCore.rotation.x = Math.PI;
  plumeCore.position.y = -1.2;
  const exhaustGroup = new THREE.Group();
  exhaustGroup.add(plumeOuter, plumeCore);
  exhaustGroup.visible = false;
  rocketGroup.add(exhaustGroup);

  spaceportGroup.add(rocketGroup);
  root.add(spaceportGroup);

  const _tmpPos = new THREE.Vector3();
  const _tmpNext = new THREE.Vector3();

  return {
    root,
    update(world: WorldState, elapsed: number, nightFactor: number) {
      const civ = world.civilization;
      if (!civ) return;

      const unlocked = new Set(civ.techTree.filter((n) => n.unlocked).map((n) => n.id));

      // 1. Eco-Quarry & Timber Mill
      miningGroup.visible = unlocked.has('resource_mining');
      if (miningGroup.visible) {
        quarryWheel.rotation.z = -elapsed * 1.15;
      }

      // 2. Ocean Explorer Solar-Trimaran gliding on outer bay voyage
      shipGroup.visible = unlocked.has('explorer_ship');
      if (shipGroup.visible) {
        const voyageAngle = elapsed * 0.14;
        const rX = 21.8 + Math.sin(voyageAngle * 2) * 1.4;
        const rZ = 20.6 + Math.cos(voyageAngle * 3) * 1.2;
        const x = Math.cos(voyageAngle) * rX;
        const z = Math.sin(voyageAngle) * rZ;
        const nx = Math.cos(voyageAngle + 0.02) * rX;
        const nz = Math.sin(voyageAngle + 0.02) * rZ;
        shipGroup.position.set(x, 0.06 + Math.sin(elapsed * 2.2) * 0.05, z);
        shipGroup.lookAt(nx, shipGroup.position.y, nz);
        shipGroup.rotation.z = Math.sin(elapsed * 1.8) * 0.045;
      }

      // 3. Solarpunk Electric Tram gliding on ring track
      tramSystemGroup.visible = unlocked.has('solar_tram');
      if (tramSystemGroup.visible) {
        const t = (elapsed * 0.036) % 1;
        const tNext = (t + 0.008) % 1;
        // Centerline between outer & inner curve
        outerCurve.getPointAt(t, _tmpPos);
        innerCurve.getPointAt(t, _tmpNext);
        _tmpPos.lerp(_tmpNext, 0.5);

        const nextOuter = outerCurve.getPointAt(tNext, new THREE.Vector3());
        const nextInner = innerCurve.getPointAt(tNext, new THREE.Vector3());
        nextOuter.lerp(nextInner, 0.5);

        tramCar.position.copy(_tmpPos);
        tramCar.lookAt(nextOuter);
        glassMat.emissiveIntensity = 0.25 + nightFactor * 0.95;
      }

      // 4. Telecom Tower pulsing radio wave rings
      telecomGroup.visible = unlocked.has('valley_phone');
      if (telecomGroup.visible) {
        for (let i = 0; i < waveRings.length; i++) {
          const cycle = (elapsed * 0.55 + i / waveRings.length) % 1;
          const scale = 1 + cycle * 6.5;
          waveRings[i].scale.setScalar(scale);
          (waveRings[i].material as THREE.MeshBasicMaterial).opacity = (1 - cycle) * (0.48 + nightFactor * 0.28);
        }
      }

      // 5. Orbital Satellites circling high across the sky
      satelliteGroup.visible = unlocked.has('orbital_satellite');
      if (satelliteGroup.visible) {
        const activeCount = Math.max(1, Math.min(satellites.length, civ.satellitesInOrbit || 1));
        for (let i = 0; i < satellites.length; i++) {
          const s = satellites[i];
          s.mesh.visible = i < activeCount;
          if (!s.mesh.visible) continue;
          const a = elapsed * s.speed + s.phase;
          const sx = Math.cos(a) * s.radius;
          const sz = Math.sin(a) * s.radius;
          const sy = s.height + Math.sin(a * 1.5) * 2.2;
          s.mesh.position.set(sx, sy, sz);
          s.mesh.rotation.y = -a + Math.PI / 2;
          s.mesh.rotation.z = s.tilt;
        }
      }

      // 6. Solarpunk Spaceport & Animated Starship Launch!
      spaceportGroup.visible = unlocked.has('starship_program');
      if (spaceportGroup.visible) {
        const timer = civ.rocketLaunchTimer || 0;
        if (timer > 19) {
          // Ignition phase (22s -> 19s): roar & tremble on pad
          const shake = 0.06;
          rocketGroup.position.set(
            (Math.random() - 0.5) * shake,
            0.4,
            (Math.random() - 0.5) * shake
          );
          rocketGroup.rotation.set(0, 0, 0);
          exhaustGroup.visible = true;
          const flicker = 0.75 + Math.sin(elapsed * 40) * 0.22;
          exhaustGroup.scale.set(0.85, flicker, 0.85);
        } else if (timer > 7) {
          // Accelerating ascent (19s -> 7s)
          const u = (19 - timer) / 12; // 0..1
          const alt = 0.4 + Math.pow(u, 2.35) * 105;
          const driftX = Math.pow(u, 2.1) * 18;
          rocketGroup.position.set(driftX, alt, -Math.pow(u, 2.1) * 10);
          rocketGroup.rotation.z = -u * 0.26;
          exhaustGroup.visible = true;
          const pulse = 1.25 + Math.sin(elapsed * 32) * 0.25;
          exhaustGroup.scale.set(1.1, pulse * (1 + u * 0.9), 1.1);
        } else if (timer > 0) {
          // Propulsive return landing for next mission (7s -> 0s)
          const u = timer / 7; // 1 -> 0
          rocketGroup.position.set(0, 0.4 + Math.pow(u, 2.0) * 48, 0);
          rocketGroup.rotation.set(0, 0, 0);
          exhaustGroup.visible = true;
          exhaustGroup.scale.set(0.75, 0.65 + u * 0.4, 0.75);
        } else {
          // Ready on pad
          rocketGroup.position.set(0, 0.4, 0);
          rocketGroup.rotation.set(0, 0, 0);
          exhaustGroup.visible = false;
        }
      }
    },
  };
}
