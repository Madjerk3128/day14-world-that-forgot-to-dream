import * as THREE from 'three';

/**
 * Deterministic value noise & FBM utilities for high-resolution procedural PBR textures.
 */
function hash2(x: number, y: number, seed = 1337): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function smoothNoise(x: number, y: number, period: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;

  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);

  const x0 = ((xi % period) + period) % period;
  const x1 = (x0 + 1) % period;
  const y0 = ((yi % period) + period) % period;
  const y1 = (y0 + 1) % period;

  const a = hash2(x0, y0, seed);
  const b = hash2(x1, y0, seed);
  const c = hash2(x0, y1, seed);
  const d = hash2(x1, y1, seed);

  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbmTile(u: number, v: number, baseFreq: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let freq = baseFreq;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * smoothNoise(u * freq, v * freq, freq, seed + i * 31);
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

function createCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function heightToNormalTexture(heightData: Float32Array, size: number, strength = 2.4): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const ym = (y - 1 + size) % size;
      const yp = (y + 1) % size;

      const dx = (heightData[y * size + xp] - heightData[y * size + xm]) * strength;
      const dy = (heightData[yp * size + x] - heightData[ym * size + x]) * strength;

      let nx = -dx;
      let ny = -dy;
      let nz = 1.0;
      const len = Math.hypot(nx, ny, nz);
      nx /= len;
      ny /= len;
      nz /= len;

      const idx = (y * size + x) * 4;
      data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function configureTexture(tex: THREE.Texture, repeatX = 1, repeatY = 1, srgb = false): THREE.Texture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (srgb) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

export interface PBRTextureSet {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
  emissiveMap?: THREE.Texture;
}

let cachedCrackedPlanet: PBRTextureSet | null = null;
export function getCrackedPlanetTextures(): PBRTextureSet {
  if (cachedCrackedPlanet) return cachedCrackedPlanet;

  const size = 512;
  const [albedoCanvas, albedoCtx] = createCanvas(size);
  const [roughCanvas, roughCtx] = createCanvas(size);
  const [emissiveCanvas, emissiveCtx] = createCanvas(size);

  const albedoImg = albedoCtx.createImageData(size, size);
  const roughImg = roughCtx.createImageData(size, size);
  const emissiveImg = emissiveCtx.createImageData(size, size);
  const heights = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const base = fbmTile(u, v, 5, 5, 101);
      const detail = fbmTile(u, v, 16, 4, 211);
      const crackRaw = Math.abs(fbmTile(u + base * 0.08, v + detail * 0.08, 6, 4, 409) - 0.5) * 2.0;
      const crackMask = Math.max(0, 1.0 - crackRaw / 0.09);
      const glowMask = Math.pow(crackMask, 1.8);

      const idx = (y * size + x) * 4;
      const rock = 28 + base * 56 + detail * 28;
      const h = base * 0.7 + detail * 0.3 - crackMask * 0.65;
      heights[y * size + x] = h;

      albedoImg.data[idx] = Math.min(255, rock * 0.92 + glowMask * 145);
      albedoImg.data[idx + 1] = Math.min(255, rock * 0.96 + glowMask * 95);
      albedoImg.data[idx + 2] = Math.min(255, rock * 1.15 + glowMask * 45);
      albedoImg.data[idx + 3] = 255;

      const rough = Math.round((0.68 + (1 - detail) * 0.25 - glowMask * 0.3) * 255);
      roughImg.data[idx] = rough;
      roughImg.data[idx + 1] = rough;
      roughImg.data[idx + 2] = rough;
      roughImg.data[idx + 3] = 255;

      emissiveImg.data[idx] = Math.round(glowMask * 255);
      emissiveImg.data[idx + 1] = Math.round(glowMask * 175);
      emissiveImg.data[idx + 2] = Math.round(glowMask * 85);
      emissiveImg.data[idx + 3] = 255;
    }
  }

  albedoCtx.putImageData(albedoImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);
  emissiveCtx.putImageData(emissiveImg, 0, 0);

  cachedCrackedPlanet = {
    map: configureTexture(new THREE.CanvasTexture(albedoCanvas), 1, 1, true),
    normalMap: heightToNormalTexture(heights, size, 3.2),
    roughnessMap: configureTexture(new THREE.CanvasTexture(roughCanvas), 1, 1, false),
    emissiveMap: configureTexture(new THREE.CanvasTexture(emissiveCanvas), 1, 1, true)
  };
  return cachedCrackedPlanet;
}

let cachedCityFacade: PBRTextureSet | null = null;
export function getCityFacadeTextures(): PBRTextureSet {
  if (cachedCityFacade) return cachedCityFacade;

  const size = 512;
  const [albedoCanvas, albedoCtx] = createCanvas(size);
  const [roughCanvas, roughCtx] = createCanvas(size);
  const [emissiveCanvas, emissiveCtx] = createCanvas(size);

  const albedoImg = albedoCtx.createImageData(size, size);
  const roughImg = roughCtx.createImageData(size, size);
  const emissiveImg = emissiveCtx.createImageData(size, size);
  const heights = new Float32Array(size * size);

  const cols = 16;
  const rows = 32;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const row = Math.floor(v * rows);
    const rv = (v * rows) % 1;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const col = Math.floor(u * cols);
      const cu = (u * cols) % 1;

      const isFrame = cu < 0.16 || cu > 0.84 || rv < 0.22 || rv > 0.88;
      const noise = fbmTile(u, v, 8, 3, 77);
      const litSeed = hash2(col, row, 909);
      const isLitWindow = !isFrame && litSeed > 0.42;

      const idx = (y * size + x) * 4;
      if (isFrame) {
        const stone = 36 + noise * 30;
        albedoImg.data[idx] = stone;
        albedoImg.data[idx + 1] = stone + 4;
        albedoImg.data[idx + 2] = stone + 12;
        heights[y * size + x] = 0.72 + noise * 0.15;
        const r = Math.round((0.55 + noise * 0.25) * 255);
        roughImg.data[idx] = r;
        roughImg.data[idx + 1] = r;
        roughImg.data[idx + 2] = r;
      } else {
        // Reflective architectural glass
        albedoImg.data[idx] = 24 + litSeed * 18;
        albedoImg.data[idx + 1] = 34 + litSeed * 26;
        albedoImg.data[idx + 2] = 56 + litSeed * 34;
        heights[y * size + x] = 0.2;
        roughImg.data[idx] = 28;
        roughImg.data[idx + 1] = 28;
        roughImg.data[idx + 2] = 28;
      }
      albedoImg.data[idx + 3] = 255;
      roughImg.data[idx + 3] = 255;

      if (isLitWindow) {
        const warm = litSeed > 0.65;
        emissiveImg.data[idx] = warm ? 255 : 140;
        emissiveImg.data[idx + 1] = warm ? 210 : 205;
        emissiveImg.data[idx + 2] = warm ? 120 : 255;
      } else {
        emissiveImg.data[idx] = 0;
        emissiveImg.data[idx + 1] = 0;
        emissiveImg.data[idx + 2] = 0;
      }
      emissiveImg.data[idx + 3] = 255;
    }
  }

  albedoCtx.putImageData(albedoImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);
  emissiveCtx.putImageData(emissiveImg, 0, 0);

  cachedCityFacade = {
    map: configureTexture(new THREE.CanvasTexture(albedoCanvas), 2, 4, true),
    normalMap: heightToNormalTexture(heights, size, 2.2),
    roughnessMap: configureTexture(new THREE.CanvasTexture(roughCanvas), 2, 4, false),
    emissiveMap: configureTexture(new THREE.CanvasTexture(emissiveCanvas), 2, 4, true)
  };
  return cachedCityFacade;
}

let cachedBrushedMetal: PBRTextureSet | null = null;
export function getBrushedMetalTextures(): PBRTextureSet {
  if (cachedBrushedMetal) return cachedBrushedMetal;

  const size = 512;
  const [albedoCanvas, albedoCtx] = createCanvas(size);
  const [roughCanvas, roughCtx] = createCanvas(size);

  const albedoImg = albedoCtx.createImageData(size, size);
  const roughImg = roughCtx.createImageData(size, size);
  const heights = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // Anisotropic radial + linear micro-scratches
      const brush = fbmTile(u * 0.25, v * 4.0, 12, 3, 503);
      const wear = fbmTile(u, v, 6, 4, 617);
      const panelEdge = (u % 0.25 < 0.008 || v % 0.25 < 0.008) ? 1 : 0;

      const idx = (y * size + x) * 4;
      const base = 165 + brush * 42 - wear * 28 - panelEdge * 55;
      albedoImg.data[idx] = Math.max(0, Math.min(255, base * 1.04));
      albedoImg.data[idx + 1] = Math.max(0, Math.min(255, base * 0.96));
      albedoImg.data[idx + 2] = Math.max(0, Math.min(255, base * 0.88));
      albedoImg.data[idx + 3] = 255;

      const rough = Math.round(Math.min(1, Math.max(0.14, 0.24 + wear * 0.35 + (1 - brush) * 0.12 + panelEdge * 0.25)) * 255);
      roughImg.data[idx] = rough;
      roughImg.data[idx + 1] = rough;
      roughImg.data[idx + 2] = rough;
      roughImg.data[idx + 3] = 255;

      heights[y * size + x] = brush * 0.4 + wear * 0.25 - panelEdge * 0.55;
    }
  }

  albedoCtx.putImageData(albedoImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);

  cachedBrushedMetal = {
    map: configureTexture(new THREE.CanvasTexture(albedoCanvas), 2, 2, true),
    normalMap: heightToNormalTexture(heights, size, 2.0),
    roughnessMap: configureTexture(new THREE.CanvasTexture(roughCanvas), 2, 2, false)
  };
  return cachedBrushedMetal;
}

let cachedBarkTextures: PBRTextureSet | null = null;
export function getAncientBarkTextures(): PBRTextureSet {
  if (cachedBarkTextures) return cachedBarkTextures;

  const size = 512;
  const [albedoCanvas, albedoCtx] = createCanvas(size);
  const [roughCanvas, roughCtx] = createCanvas(size);

  const albedoImg = albedoCtx.createImageData(size, size);
  const roughImg = roughCtx.createImageData(size, size);
  const heights = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const furrow = fbmTile(u * 2.5, v * 0.45, 10, 4, 823);
      const moss = Math.max(0, fbmTile(u, v, 5, 4, 911) - 0.56) * 2.2;
      const idx = (y * size + x) * 4;

      const barkR = 46 + furrow * 48;
      const barkG = 38 + furrow * 36 + moss * 55;
      const barkB = 34 + furrow * 28 + moss * 22;

      albedoImg.data[idx] = Math.min(255, barkR);
      albedoImg.data[idx + 1] = Math.min(255, barkG);
      albedoImg.data[idx + 2] = Math.min(255, barkB);
      albedoImg.data[idx + 3] = 255;

      const rough = Math.round((0.76 + (1 - furrow) * 0.18) * 255);
      roughImg.data[idx] = rough;
      roughImg.data[idx + 1] = rough;
      roughImg.data[idx + 2] = rough;
      roughImg.data[idx + 3] = 255;

      heights[y * size + x] = furrow * 0.85 + moss * 0.15;
    }
  }

  albedoCtx.putImageData(albedoImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);

  cachedBarkTextures = {
    map: configureTexture(new THREE.CanvasTexture(albedoCanvas), 2, 4, true),
    normalMap: heightToNormalTexture(heights, size, 3.6),
    roughnessMap: configureTexture(new THREE.CanvasTexture(roughCanvas), 2, 4, false)
  };
  return cachedBarkTextures;
}

let cachedGlowSprite: THREE.CanvasTexture | null = null;
export function getGlowSpriteTexture(): THREE.CanvasTexture {
  if (cachedGlowSprite) return cachedGlowSprite;
  const size = 128;
  const [canvas, ctx] = createCanvas(size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0.0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.2, 'rgba(255,248,225,0.85)');
  grad.addColorStop(0.5, 'rgba(255,220,160,0.28)');
  grad.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  cachedGlowSprite = new THREE.CanvasTexture(canvas);
  cachedGlowSprite.colorSpace = THREE.SRGBColorSpace;
  cachedGlowSprite.needsUpdate = true;
  return cachedGlowSprite;
}

let cachedClockDialTexture: THREE.CanvasTexture | null = null;
export function getClockDialTexture(): THREE.CanvasTexture {
  if (cachedClockDialTexture) return cachedClockDialTexture;
  const size = 1024;
  const [canvas, ctx] = createCanvas(size);
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  // Outer celestial rings
  ctx.strokeStyle = 'rgba(243, 201, 105, 0.9)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(cx, cy, 480, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(243, 201, 105, 0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 430, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 310, 0, Math.PI * 2);
  ctx.stroke();

  // Minute & hour ticks
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const isHour = i % 5 === 0;
    const r0 = isHour ? 435 : 458;
    const r1 = 476;
    ctx.strokeStyle = isHour ? 'rgba(255, 229, 153, 0.95)' : 'rgba(255, 229, 153, 0.45)';
    ctx.lineWidth = isHour ? 6 : 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }

  // Roman numerals
  const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  ctx.fillStyle = 'rgba(255, 232, 175, 0.95)';
  ctx.font = '600 44px "Playfair Display", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  numerals.forEach((num, idx) => {
    const a = (idx / 12) * Math.PI * 2 - Math.PI / 2;
    const x = cx + Math.cos(a) * 372;
    const y = cy + Math.sin(a) * 372;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillText(num, 0, 0);
    ctx.restore();
  });

  // Inner astrolabe star pattern
  ctx.strokeStyle = 'rgba(130, 200, 255, 0.32)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 90, cy + Math.sin(a) * 90);
    ctx.lineTo(cx + Math.cos(a) * 305, cy + Math.sin(a) * 305);
    ctx.stroke();
  }

  cachedClockDialTexture = new THREE.CanvasTexture(canvas);
  cachedClockDialTexture.colorSpace = THREE.SRGBColorSpace;
  cachedClockDialTexture.anisotropy = 8;
  cachedClockDialTexture.needsUpdate = true;
  return cachedClockDialTexture;
}
