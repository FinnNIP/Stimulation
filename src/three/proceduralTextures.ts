import * as THREE from 'three';

export interface ValleyTextures {
  grassMap: THREE.CanvasTexture;
  grassBump: THREE.CanvasTexture;
  stoneMap: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
  plasterTimberMap: THREE.CanvasTexture;
  roofTileMap: THREE.CanvasTexture;
  awningStripeMap: THREE.CanvasTexture;
  waterBump: THREE.CanvasTexture;
  citizenFaceMap: THREE.CanvasTexture;
  citizenFaceVariants: THREE.CanvasTexture[];
  contactShadow: THREE.CanvasTexture;
  warmHaloTex: THREE.CanvasTexture;
  snowflakeTex: THREE.CanvasTexture;
  softGlowTex: THREE.CanvasTexture;
  fogPuffTex: THREE.CanvasTexture;
  dispose: () => void;
}

function makeSeededRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function configureColorTexture(
  tex: THREE.CanvasTexture,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1
) {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function configureDataTexture(
  tex: THREE.CanvasTexture,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1
) {
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

export function createValleyTextures(renderer: THREE.WebGLRenderer): ValleyTextures {
  const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const rand = makeSeededRng(20261127);

  // 1. Painterly Ghibli-style lush meadow grass texture (512x512)
  const grassCanvas = document.createElement('canvas');
  grassCanvas.width = 512;
  grassCanvas.height = 512;
  const gCtx = grassCanvas.getContext('2d')!;
  gCtx.fillStyle = '#6db358';
  gCtx.fillRect(0, 0, 512, 512);

  // Soft sunlit painterly mottling patches
  for (let i = 0; i < 160; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 18 + rand() * 44;
    const g = gCtx.createRadialGradient(x, y, 2, x, y, r);
    const warm = rand() > 0.48;
    g.addColorStop(0, warm ? 'rgba(154, 206, 98, 0.24)' : 'rgba(68, 134, 62, 0.24)');
    g.addColorStop(1, 'rgba(109, 179, 88, 0)');
    gCtx.fillStyle = g;
    gCtx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Fine directional grass brushstrokes
  for (let i = 0; i < 4200; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const len = 4 + rand() * 7;
    const tilt = (rand() - 0.5) * 4;
    const shade = rand();
    gCtx.strokeStyle =
      shade < 0.34
        ? 'rgba(66, 128, 58, 0.34)'
        : shade < 0.72
          ? 'rgba(138, 198, 92, 0.32)'
          : 'rgba(192, 224, 114, 0.26)';
    gCtx.lineWidth = 1.2 + rand() * 1.4;
    gCtx.beginPath();
    gCtx.moveTo(x, y);
    gCtx.lineTo(x + tilt, y - len);
    gCtx.stroke();
  }

  // Tiny cheerful daisy/clover flecks woven into the meadow
  for (let i = 0; i < 140; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    gCtx.fillStyle =
      rand() > 0.45 ? 'rgba(255, 250, 210, 0.55)' : 'rgba(255, 215, 115, 0.5)';
    gCtx.beginPath();
    gCtx.arc(x, y, 1.3 + rand() * 1.4, 0, Math.PI * 2);
    gCtx.fill();
  }
  const grassMap = configureColorTexture(new THREE.CanvasTexture(grassCanvas), maxAniso, 7, 7);

  // 2. Grass micro-bump map
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 256;
  bumpCanvas.height = 256;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const v = 96 + Math.floor(rand() * 68);
    bCtx.fillStyle = `rgb(${v},${v},${v})`;
    bCtx.fillRect(x, y, 2, 3);
  }
  const grassBump = configureDataTexture(new THREE.CanvasTexture(bumpCanvas), maxAniso, 7, 7);

  // 3. Warm Mediterranean limestone & mossy cobblestone texture (256x256)
  const stoneCanvas = document.createElement('canvas');
  stoneCanvas.width = 256;
  stoneCanvas.height = 256;
  const sCtx = stoneCanvas.getContext('2d')!;
  sCtx.fillStyle = '#9b9681';
  sCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const offset = (row % 2) * 16;
      const x = (col * 32 + offset) % 256;
      const y = row * 32;
      const warmShift = Math.floor((rand() - 0.5) * 24);
      const r = 224 + warmShift;
      const g = 212 + Math.floor(warmShift * 0.9);
      const b = 186 + Math.floor(warmShift * 0.8);
      sCtx.fillStyle = `rgb(${r}, ${g}, ${b})`;
      sCtx.beginPath();
      sCtx.roundRect(x + 2, y + 2, 28, 28, 5);
      sCtx.fill();

      // Soft top highlight & bottom bevel
      sCtx.strokeStyle = 'rgba(255, 250, 236, 0.35)';
      sCtx.lineWidth = 1.2;
      sCtx.stroke();
    }
  }
  // Subtle moss touches in mortar seams
  for (let i = 0; i < 120; i++) {
    sCtx.fillStyle = 'rgba(104, 148, 86, 0.22)';
    sCtx.beginPath();
    sCtx.arc(rand() * 256, rand() * 256, 1.5 + rand() * 3.5, 0, Math.PI * 2);
    sCtx.fill();
  }
  const stoneMap = configureColorTexture(new THREE.CanvasTexture(stoneCanvas), maxAniso, 3, 3);

  // 4. Warm honey-cedar wood plank texture (256x256)
  const woodCanvas = document.createElement('canvas');
  woodCanvas.width = 256;
  woodCanvas.height = 256;
  const wCtx = woodCanvas.getContext('2d')!;
  wCtx.fillStyle = '#9c683d';
  wCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 12; i++) {
    const y = Math.floor((i * 256) / 12);
    const h = Math.ceil(256 / 12);
    const delta = Math.floor((rand() - 0.5) * 22);
    wCtx.fillStyle = `rgb(${156 + delta}, ${104 + Math.floor(delta * 0.8)}, ${62 + Math.floor(delta * 0.6)})`;
    wCtx.fillRect(0, y, 256, h - 1);

    // Subtle organic wood grain streaks
    for (let g = 0; g < 6; g++) {
      wCtx.strokeStyle =
        g % 2 === 0 ? 'rgba(84, 46, 22, 0.16)' : 'rgba(218, 168, 114, 0.14)';
      wCtx.lineWidth = 1.2;
      wCtx.beginPath();
      const gy = y + 2 + rand() * (h - 4);
      wCtx.moveTo(0, gy);
      wCtx.quadraticCurveTo(128, gy + (rand() - 0.5) * 3, 256, gy);
      wCtx.stroke();
    }
    wCtx.fillStyle = 'rgba(54, 28, 12, 0.34)';
    wCtx.fillRect(0, y + h - 1, 256, 1.5);
  }
  const woodMap = configureColorTexture(new THREE.CanvasTexture(woodCanvas), maxAniso, 2, 2);

  // 5. Storybook Half-Timbered Warm Plaster Wall Texture (256x256)
  const wallCanvas = document.createElement('canvas');
  wallCanvas.width = 256;
  wallCanvas.height = 256;
  const pCtx = wallCanvas.getContext('2d')!;
  pCtx.fillStyle = '#fbf1dc';
  pCtx.fillRect(0, 0, 256, 256);

  // Warm stucco trowel texture so walls feel handcrafted, never flat white boxes
  for (let i = 0; i < 900; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 3 + rand() * 9;
    pCtx.fillStyle =
      rand() > 0.5 ? 'rgba(232, 214, 182, 0.22)' : 'rgba(255, 250, 238, 0.28)';
    pCtx.beginPath();
    pCtx.arc(x, y, r, 0, Math.PI * 2);
    pCtx.fill();
  }

  // Subtle stone/warm bottom dado band
  pCtx.fillStyle = '#d8cab1';
  pCtx.fillRect(0, 218, 256, 38);

  // Cozy cedar half-timber beams (top, bottom, corner posts, mid crossbeam)
  pCtx.fillStyle = '#7e5230';
  pCtx.fillRect(0, 0, 256, 14); // top fascia beam
  pCtx.fillRect(0, 212, 256, 11); // waist sill beam
  pCtx.fillRect(0, 0, 14, 256); // left timber post
  pCtx.fillRect(242, 0, 14, 256); // right timber post
  pCtx.fillRect(122, 0, 11, 218); // center stud

  // Diagonal cottage timber braces
  pCtx.strokeStyle = '#7e5230';
  pCtx.lineWidth = 9;
  pCtx.beginPath();
  pCtx.moveTo(12, 62);
  pCtx.lineTo(62, 12);
  pCtx.moveTo(244, 62);
  pCtx.lineTo(194, 12);
  pCtx.stroke();

  // Warm timber highlight edge
  pCtx.strokeStyle = 'rgba(215, 166, 112, 0.28)';
  pCtx.lineWidth = 1.5;
  pCtx.strokeRect(14, 14, 228, 198);

  const plasterTimberMap = configureColorTexture(
    new THREE.CanvasTexture(wallCanvas),
    maxAniso,
    1,
    1
  );

  // 6. Scalloped Shingle / Terracotta Roof Tile Texture (256x256, neutral-warm for tinting)
  const roofCanvas = document.createElement('canvas');
  roofCanvas.width = 256;
  roofCanvas.height = 256;
  const rCtx = roofCanvas.getContext('2d')!;
  rCtx.fillStyle = '#d9d4cb';
  rCtx.fillRect(0, 0, 256, 256);
  const rows = 8;
  const cols = 8;
  const tileW = 256 / cols;
  const tileH = 256 / rows;
  for (let row = 0; row < rows; row++) {
    const xOffset = (row % 2) * (tileW * 0.5);
    for (let col = -1; col <= cols; col++) {
      const tx = col * tileW + xOffset;
      const ty = row * tileH;
      const v = 205 + Math.floor((rand() - 0.5) * 34);
      rCtx.fillStyle = `rgb(${v + 8}, ${v + 2}, ${v - 6})`;
      rCtx.beginPath();
      rCtx.moveTo(tx + 1, ty);
      rCtx.lineTo(tx + tileW - 1, ty);
      rCtx.lineTo(tx + tileW - 1, ty + tileH * 0.68);
      rCtx.quadraticCurveTo(
        tx + tileW * 0.5,
        ty + tileH * 1.06,
        tx + 1,
        ty + tileH * 0.68
      );
      rCtx.closePath();
      rCtx.fill();

      rCtx.strokeStyle = 'rgba(42, 26, 16, 0.28)';
      rCtx.lineWidth = 2;
      rCtx.stroke();
    }
  }
  const roofTileMap = configureColorTexture(new THREE.CanvasTexture(roofCanvas), maxAniso, 3, 2);

  // 7. Festive Striped Market Awning Texture (256x256, tintable)
  const awningCanvas = document.createElement('canvas');
  awningCanvas.width = 256;
  awningCanvas.height = 256;
  const aCtx = awningCanvas.getContext('2d')!;
  const stripes = 8;
  const sw = 256 / stripes;
  for (let i = 0; i < stripes; i++) {
    aCtx.fillStyle = i % 2 === 0 ? '#ffffff' : '#f4ecd9';
    aCtx.fillRect(i * sw, 0, sw, 256);
    if (i % 2 === 0) {
      // Subtle tint band that stays rich when multiplied by material color
      aCtx.fillStyle = 'rgba(180, 180, 180, 0.08)';
      aCtx.fillRect(i * sw, 0, sw, 256);
    } else {
      // Crisp cream contrast stripe
      aCtx.fillStyle = 'rgba(255, 252, 244, 0.85)';
      aCtx.fillRect(i * sw, 0, sw, 256);
    }
  }
  // Darker weave lines for fabric depth
  for (let i = 0; i < stripes; i += 2) {
    aCtx.fillStyle = 'rgba(110, 110, 110, 0.32)';
    aCtx.fillRect(i * sw, 0, sw, 256);
  }
  const awningStripeMap = configureColorTexture(
    new THREE.CanvasTexture(awningCanvas),
    maxAniso,
    1,
    1
  );

  // 8. Smooth layered water ripple bump texture
  const waterCanvas = document.createElement('canvas');
  waterCanvas.width = 256;
  waterCanvas.height = 256;
  const waCtx = waterCanvas.getContext('2d')!;
  waCtx.fillStyle = '#808080';
  waCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 7) {
    waCtx.strokeStyle = 'rgba(225, 225, 225, 0.36)';
    waCtx.lineWidth = 2.6;
    waCtx.beginPath();
    for (let x = 0; x <= 256; x += 12) {
      const wy =
        y +
        Math.sin((x / 256) * Math.PI * 4 + y * 0.09) * 3.2 +
        Math.cos((x / 256) * Math.PI * 2 - y * 0.05) * 1.6;
      if (x === 0) waCtx.moveTo(x, wy);
      else waCtx.lineTo(x, wy);
    }
    waCtx.stroke();
  }
  const waterBump = configureDataTexture(new THREE.CanvasTexture(waterCanvas), maxAniso, 12, 12);

  // 9. High-Resolution (512x256) Charming Studio-Ghibli / Cozy Stylized Citizen Face Variants
  // Centered cleanly at u=0.5 (x=256) with 2:1 equirectangular aspect so eyes & smiles stay
  // perfectly round and crisp even up close in Follow-Cam mode!
  const createStylizedFaceTexture = (opts: {
    skinTop: string;
    skinBottom: string;
    irisTop: string;
    irisBottom: string;
    browColor: string;
    blushRgba: string;
    lipColor: string;
    lashStyle: 'soft' | 'bright' | 'gentle' | 'bold';
    smileStyle: 'sweet' | 'cheerful' | 'serene';
  }): THREE.CanvasTexture => {
    const faceCanvas = document.createElement('canvas');
    faceCanvas.width = 512;
    faceCanvas.height = 256;
    const fCtx = faceCanvas.getContext('2d')!;

    // Smooth luminous porcelain-peach skin gradient
    const skinGrad = fCtx.createLinearGradient(0, 64, 0, 210);
    skinGrad.addColorStop(0, opts.skinTop);
    skinGrad.addColorStop(0.58, opts.skinBottom);
    skinGrad.addColorStop(1, opts.skinTop);
    fCtx.fillStyle = skinGrad;
    fCtx.fillRect(0, 0, 512, 256);

    // Subtle soft ambient warmth across nose bridge & cheeks
    const centerGlow = fCtx.createRadialGradient(256, 134, 8, 256, 134, 68);
    centerGlow.addColorStop(0, 'rgba(255, 246, 236, 0.28)');
    centerGlow.addColorStop(1, 'rgba(255, 246, 236, 0)');
    fCtx.fillStyle = centerGlow;
    fCtx.fillRect(170, 72, 172, 130);

    // Feathered soft watercolor cheek blush (never hard pink circles)
    const drawBlush = (bx: number, by: number) => {
      const blush = fCtx.createRadialGradient(bx, by, 2, bx, by, 18);
      blush.addColorStop(0, opts.blushRgba);
      blush.addColorStop(0.6, opts.blushRgba.replace(/[\d.]+\)$/, '0.16)'));
      blush.addColorStop(1, 'rgba(244, 146, 138, 0)');
      fCtx.fillStyle = blush;
      fCtx.save();
      fCtx.translate(bx, by);
      fCtx.scale(1.28, 0.78);
      fCtx.beginPath();
      fCtx.arc(0, 0, 18, 0, Math.PI * 2);
      fCtx.fill();
      fCtx.restore();
    };
    drawBlush(216, 146);
    drawBlush(296, 146);

    // Expressive glossy anime/Ghibli eyes
    const drawBeautifulEye = (cx: number, cy: number, side: -1 | 1) => {
      fCtx.save();
      fCtx.translate(cx, cy);

      // Subtle soft eyelid crease shadow above eye
      fCtx.strokeStyle = 'rgba(138, 86, 62, 0.34)';
      fCtx.lineWidth = 1.6;
      fCtx.lineCap = 'round';
      fCtx.beginPath();
      fCtx.arc(0, 2, 13.5, Math.PI * 1.15, Math.PI * 1.85);
      fCtx.stroke();

      // Soft almond sclera
      fCtx.fillStyle = '#fffdf9';
      fCtx.beginPath();
      fCtx.ellipse(0, 1, 10.6, 11.2, 0, 0, Math.PI * 2);
      fCtx.fill();

      // Clip inside eye for jewel-like gradient iris
      fCtx.save();
      fCtx.beginPath();
      fCtx.ellipse(0, 1, 10.2, 10.8, 0, 0, Math.PI * 2);
      fCtx.clip();

      const irisGrad = fCtx.createLinearGradient(0, -9, 0, 11);
      irisGrad.addColorStop(0, opts.irisTop);
      irisGrad.addColorStop(0.58, opts.irisBottom);
      irisGrad.addColorStop(1, '#f4d3a4');
      fCtx.fillStyle = irisGrad;
      fCtx.beginPath();
      fCtx.ellipse(side * -0.5, 1.4, 8.2, 9.4, 0, 0, Math.PI * 2);
      fCtx.fill();

      // Deep velvety pupil
      fCtx.fillStyle = '#1d1414';
      fCtx.beginPath();
      fCtx.ellipse(side * -0.5, 1.2, 4.2, 5.0, 0, 0, Math.PI * 2);
      fCtx.fill();

      // Luminous lower iris crescent glow
      fCtx.fillStyle = 'rgba(255, 240, 210, 0.38)';
      fCtx.beginPath();
      fCtx.ellipse(side * -0.5, 6.2, 5.2, 2.5, 0, 0, Math.PI * 2);
      fCtx.fill();

      // Crisp upper-left starlight catchlight + tiny lower sparkle
      fCtx.fillStyle = '#ffffff';
      fCtx.beginPath();
      fCtx.ellipse(-3.1, -3.2, 3.0, 2.6, -0.3, 0, Math.PI * 2);
      fCtx.fill();
      fCtx.beginPath();
      fCtx.arc(3.0, 4.0, 1.35, 0, Math.PI * 2);
      fCtx.fill();
      fCtx.restore();

      // Elegant tapered upper eyelash arc
      fCtx.strokeStyle = '#251816';
      fCtx.lineWidth = opts.lashStyle === 'bold' ? 3.2 : 2.8;
      fCtx.lineCap = 'round';
      fCtx.beginPath();
      fCtx.moveTo(-11.2, -1.0);
      fCtx.quadraticCurveTo(0, -13.2, 11.2, -1.0);
      fCtx.stroke();

      // Delicate outer eyelash wing for charm
      if (opts.lashStyle === 'soft' || opts.lashStyle === 'bright') {
        fCtx.lineWidth = 2.0;
        fCtx.beginPath();
        fCtx.moveTo(side * 10.0, -2.0);
        fCtx.quadraticCurveTo(side * 12.6, -4.4, side * 14.0, -6.2);
        fCtx.stroke();
      }

      // Whisper-soft lower lash hint
      fCtx.strokeStyle = 'rgba(72, 46, 38, 0.38)';
      fCtx.lineWidth = 1.2;
      fCtx.beginPath();
      fCtx.arc(0, 1.5, 10.0, Math.PI * 0.22, Math.PI * 0.78);
      fCtx.stroke();

      fCtx.restore();
    };

    drawBeautifulEye(229, 128, -1);
    drawBeautifulEye(283, 128, 1);

    // Graceful thin arched eyebrows
    fCtx.strokeStyle = opts.browColor;
    fCtx.lineWidth = opts.lashStyle === 'bold' ? 2.6 : 2.0;
    fCtx.lineCap = 'round';
    fCtx.beginPath();
    fCtx.moveTo(217, 110);
    fCtx.quadraticCurveTo(229, 104.5, 241, 109);
    fCtx.stroke();
    fCtx.beginPath();
    fCtx.moveTo(271, 109);
    fCtx.quadraticCurveTo(283, 104.5, 295, 110);
    fCtx.stroke();

    // Delicate cute nose bridge highlight & tiny shadow
    fCtx.fillStyle = 'rgba(255, 248, 240, 0.55)';
    fCtx.beginPath();
    fCtx.ellipse(256, 136, 2.0, 3.2, 0, 0, Math.PI * 2);
    fCtx.fill();
    fCtx.strokeStyle = 'rgba(176, 112, 82, 0.55)';
    fCtx.lineWidth = 1.6;
    fCtx.beginPath();
    fCtx.arc(256, 139.5, 2.6, 0.15 * Math.PI, 0.85 * Math.PI);
    fCtx.stroke();

    // Sweet natural smile with soft coral-rose lip sheen
    fCtx.strokeStyle = opts.lipColor;
    fCtx.lineCap = 'round';
    if (opts.smileStyle === 'cheerful') {
      fCtx.fillStyle = '#e58a7e';
      fCtx.beginPath();
      fCtx.moveTo(246, 152);
      fCtx.quadraticCurveTo(256, 161, 266, 152);
      fCtx.quadraticCurveTo(256, 154.5, 246, 152);
      fCtx.fill();
      fCtx.lineWidth = 2.0;
      fCtx.beginPath();
      fCtx.moveTo(245.5, 151.8);
      fCtx.quadraticCurveTo(256, 158.5, 266.5, 151.8);
      fCtx.stroke();
    } else if (opts.smileStyle === 'serene') {
      fCtx.lineWidth = 2.1;
      fCtx.beginPath();
      fCtx.moveTo(247, 153);
      fCtx.quadraticCurveTo(256, 158, 265, 153);
      fCtx.stroke();
    } else {
      fCtx.lineWidth = 2.2;
      fCtx.beginPath();
      fCtx.moveTo(246, 152.5);
      fCtx.quadraticCurveTo(256, 159.5, 266, 152.5);
      fCtx.stroke();
    }
    // Delicate lower lip highlight dot
    fCtx.fillStyle = 'rgba(255, 232, 224, 0.65)';
    fCtx.beginPath();
    fCtx.ellipse(256, 158.5, 3.6, 1.3, 0, 0, Math.PI * 2);
    fCtx.fill();

    const tex = new THREE.CanvasTexture(faceCanvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    tex.needsUpdate = true;
    return tex;
  };

  const citizenFaceVariants = [
    createStylizedFaceTexture({
      skinTop: '#fde3cc',
      skinBottom: '#f7cfa8',
      irisTop: '#2f1d18',
      irisBottom: '#7c4c34',
      browColor: '#4b2f21',
      blushRgba: 'rgba(245, 138, 132, 0.42)',
      lipColor: '#b95a4d',
      lashStyle: 'soft',
      smileStyle: 'sweet',
    }),
    createStylizedFaceTexture({
      skinTop: '#f9dbbe',
      skinBottom: '#f1c298',
      irisTop: '#1d2d2a',
      irisBottom: '#3c7a66',
      browColor: '#3a261c',
      blushRgba: 'rgba(240, 146, 128, 0.34)',
      lipColor: '#ad584b',
      lashStyle: 'bold',
      smileStyle: 'serene',
    }),
    createStylizedFaceTexture({
      skinTop: '#fee7d4',
      skinBottom: '#f8d4b4',
      irisTop: '#232842',
      irisBottom: '#4e6fa8',
      browColor: '#563928',
      blushRgba: 'rgba(247, 142, 146, 0.44)',
      lipColor: '#c4625c',
      lashStyle: 'bright',
      smileStyle: 'cheerful',
    }),
    createStylizedFaceTexture({
      skinTop: '#f5d2b2',
      skinBottom: '#eab88d',
      irisTop: '#2a1c14',
      irisBottom: '#8c5a32',
      browColor: '#382319',
      blushRgba: 'rgba(236, 138, 120, 0.32)',
      lipColor: '#a65346',
      lashStyle: 'gentle',
      smileStyle: 'sweet',
    }),
  ];
  const citizenFaceMap = citizenFaceVariants[0];

  // 10. Radial soft contact shadow texture
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const shCtx = shadowCanvas.getContext('2d')!;
  const grad = shCtx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(18, 32, 22, 0.5)');
  grad.addColorStop(0.55, 'rgba(18, 32, 22, 0.22)');
  grad.addColorStop(1, 'rgba(18, 32, 22, 0)');
  shCtx.fillStyle = grad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shadowCanvas);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  contactShadow.needsUpdate = true;

  // 11. Warm golden lantern ground halo texture (for cozy nighttime light pools)
  const haloCanvas = document.createElement('canvas');
  haloCanvas.width = 128;
  haloCanvas.height = 128;
  const hCtx = haloCanvas.getContext('2d')!;
  const hGrad = hCtx.createRadialGradient(64, 64, 4, 64, 64, 62);
  hGrad.addColorStop(0, 'rgba(255, 220, 130, 0.85)');
  hGrad.addColorStop(0.4, 'rgba(255, 192, 92, 0.36)');
  hGrad.addColorStop(0.75, 'rgba(240, 155, 65, 0.1)');
  hGrad.addColorStop(1, 'rgba(240, 155, 65, 0)');
  hCtx.fillStyle = hGrad;
  hCtx.fillRect(0, 0, 128, 128);
  const warmHaloTex = new THREE.CanvasTexture(haloCanvas);
  warmHaloTex.colorSpace = THREE.SRGBColorSpace;
  warmHaloTex.needsUpdate = true;

  // 12. Crisp 6-pointed crystalline snowflake sprite (64x64)
  const snowCanvas = document.createElement('canvas');
  snowCanvas.width = 64;
  snowCanvas.height = 64;
  const snCtx = snowCanvas.getContext('2d')!;
  const snGlow = snCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  snGlow.addColorStop(0, 'rgba(255, 255, 255, 1)');
  snGlow.addColorStop(0.45, 'rgba(235, 246, 255, 0.85)');
  snGlow.addColorStop(0.8, 'rgba(215, 236, 255, 0.25)');
  snGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  snCtx.fillStyle = snGlow;
  snCtx.fillRect(0, 0, 64, 64);

  snCtx.save();
  snCtx.translate(32, 32);
  snCtx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
  snCtx.lineWidth = 2.4;
  snCtx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    snCtx.rotate(Math.PI / 3);
    snCtx.beginPath();
    snCtx.moveTo(0, 0);
    snCtx.lineTo(0, -24);
    snCtx.moveTo(0, -13);
    snCtx.lineTo(-6, -18);
    snCtx.moveTo(0, -13);
    snCtx.lineTo(6, -18);
    snCtx.stroke();
  }
  snCtx.restore();
  const snowflakeTex = new THREE.CanvasTexture(snowCanvas);
  snowflakeTex.colorSpace = THREE.SRGBColorSpace;
  snowflakeTex.needsUpdate = true;

  // 13. Soft radial glow orb sprite (fireflies, stars, rain mist, sun motes, smoke)
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = 64;
  glowCanvas.height = 64;
  const glCtx = glowCanvas.getContext('2d')!;
  const orbGrad = glCtx.createRadialGradient(32, 32, 1, 32, 32, 31);
  orbGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  orbGrad.addColorStop(0.35, 'rgba(255, 255, 255, 0.72)');
  orbGrad.addColorStop(0.7, 'rgba(255, 255, 255, 0.18)');
  orbGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  glCtx.fillStyle = orbGrad;
  glCtx.fillRect(0, 0, 64, 64);
  const softGlowTex = new THREE.CanvasTexture(glowCanvas);
  softGlowTex.colorSpace = THREE.SRGBColorSpace;
  softGlowTex.needsUpdate = true;

  // 14. Organic multi-lobed billowing volumetric fog & storm-mist puff sprite (128x128)
  const fogCanvas = document.createElement('canvas');
  fogCanvas.width = 128;
  fogCanvas.height = 128;
  const fgCtx = fogCanvas.getContext('2d')!;
  const lobes: Array<[number, number, number, number]> = [
    [64, 66, 46, 0.42],
    [46, 62, 34, 0.34],
    [82, 60, 36, 0.32],
    [58, 48, 32, 0.28],
    [74, 74, 30, 0.26],
  ];
  for (const [lx, ly, lr, alpha] of lobes) {
    const lGrad = fgCtx.createRadialGradient(lx, ly, 2, lx, ly, lr);
    lGrad.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
    lGrad.addColorStop(0.5, `rgba(246, 252, 255, ${alpha * 0.55})`);
    lGrad.addColorStop(0.85, `rgba(235, 246, 252, ${alpha * 0.14})`);
    lGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    fgCtx.fillStyle = lGrad;
    fgCtx.fillRect(0, 0, 128, 128);
  }
  const fogPuffTex = new THREE.CanvasTexture(fogCanvas);
  fogPuffTex.colorSpace = THREE.SRGBColorSpace;
  fogPuffTex.needsUpdate = true;

  return {
    grassMap,
    grassBump,
    stoneMap,
    woodMap,
    plasterTimberMap,
    roofTileMap,
    awningStripeMap,
    waterBump,
    citizenFaceMap,
    citizenFaceVariants,
    contactShadow,
    warmHaloTex,
    snowflakeTex,
    softGlowTex,
    fogPuffTex,
    dispose: () => {
      grassMap.dispose();
      grassBump.dispose();
      stoneMap.dispose();
      woodMap.dispose();
      plasterTimberMap.dispose();
      roofTileMap.dispose();
      awningStripeMap.dispose();
      waterBump.dispose();
      citizenFaceVariants.forEach((t) => t.dispose());
      contactShadow.dispose();
      warmHaloTex.dispose();
      snowflakeTex.dispose();
      softGlowTex.dispose();
      fogPuffTex.dispose();
    },
  };
}
