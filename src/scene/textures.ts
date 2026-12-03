import * as THREE from 'three';
import { FLAVOURS, FlavourSpec, LABEL_SHEET_URL } from '../data/products';

function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a 512x512 droplet normal map with 340 seeded radial-gradient drops (radius 2-15px)
 * converted to normals with strength 2.2, repeat 3 x 2.4.
 */
export function createDropletNormalMap(): THREE.CanvasTexture {
  const size = 512;
  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hctx = hCanvas.getContext('2d')!;
  hctx.fillStyle = '#000';
  hctx.fillRect(0, 0, size, size);

  const rand = mulberry32(94721);
  for (let i = 0; i < 340; i++) {
    const r = 2 + Math.pow(rand(), 1.9) * 13;
    const x = rand() * size;
    const y = rand() * size;
    const stretchY = 1.0 + rand() * 0.35;

    // Tile across edges so the normal map wraps seamlessly
    for (let ox = -1; ox <= 1; ox++) {
      for (let oy = -1; oy <= 1; oy++) {
        const cx = x + ox * size;
        const cy = y + oy * size;
        if (cx + r < 0 || cx - r > size || cy + r * stretchY < 0 || cy - r * stretchY > size) continue;
        hctx.save();
        hctx.translate(cx, cy);
        hctx.scale(1, stretchY);
        const grad = hctx.createRadialGradient(0, 0, 0, 0, 0, r);
        grad.addColorStop(0, 'rgba(255,255,255,0.95)');
        grad.addColorStop(0.55, 'rgba(210,210,210,0.65)');
        grad.addColorStop(0.85, 'rgba(90,90,90,0.28)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        hctx.fillStyle = grad;
        hctx.beginPath();
        hctx.arc(0, 0, r, 0, Math.PI * 2);
        hctx.fill();
        hctx.restore();
      }
    }
  }

  const src = hctx.getImageData(0, 0, size, size).data;
  const nCanvas = document.createElement('canvas');
  nCanvas.width = size;
  nCanvas.height = size;
  const nctx = nCanvas.getContext('2d')!;
  const dstImg = nctx.createImageData(size, size);
  const dst = dstImg.data;

  const strength = 2.2;
  const getH = (x: number, y: number) => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return src[(wy * size + wx) * 4] / 255;
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const hL = getH(x - 1, y);
      const hR = getH(x + 1, y);
      const hU = getH(x, y - 1);
      const hD = getH(x, y + 1);
      let nx = (hL - hR) * strength;
      let ny = (hU - hD) * strength;
      let nz = 1.0;
      const invLen = 1.0 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;
      const idx = (y * size + x) * 4;
      dst[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  nctx.putImageData(dstImg, 0, 0);

  const tex = new THREE.CanvasTexture(nCanvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2.4);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Draws the cream brush-edged banner shape onto a canvas context.
 */
function drawBrushBanner(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  topY: number,
  bottomY: number,
  tilt = 0
) {
  ctx.save();
  ctx.fillStyle = '#FFF3EC';
  const rand = mulberry32(4123);
  const left = w * 0.04;
  const right = w * 0.96;

  ctx.beginPath();
  const steps = 28;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = left + (right - left) * t;
    const jitter = (rand() - 0.5) * 14 + Math.sin(t * 17) * 5;
    const y = topY + (0.5 - t) * tilt + jitter;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  // Right ragged brush edge
  for (let i = 1; i <= 8; i++) {
    const t = i / 8;
    const y = topY - 0.5 * tilt + (bottomY - topY) * t;
    const x = right + (rand() - 0.35) * 22;
    ctx.lineTo(x, y);
  }
  // Bottom edge
  for (let i = steps; i >= 0; i--) {
    const t = i / steps;
    const x = left + (right - left) * t;
    const jitter = (rand() - 0.5) * 14 + Math.cos(t * 15) * 5;
    const y = bottomY + (0.5 - t) * tilt + jitter;
    ctx.lineTo(x, y);
  }
  // Left ragged brush edge
  for (let i = 7; i >= 1; i--) {
    const t = i / 8;
    const y = topY + 0.5 * tilt + (bottomY - topY) * t;
    const x = left - (rand() - 0.35) * 22;
    ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function createFallbackFrontLabel(flavour: FlavourSpec, maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  drawBrushBanner(ctx, w, h, 86, 434, 52);

  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(-0.045);
  ctx.translate(-w / 2, -h / 2);

  ctx.fillStyle = flavour.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'italic 900 220px "Barlow Condensed", Impact, sans-serif';
  ctx.fillText('SUNFIZZ', w / 2, 278);

  ctx.font = '700 62px "Aref Ruqaa", "Cairo", sans-serif';
  ctx.fillText(flavour.arName, w / 2, 378);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Loads the 2048x2048 2x4 front-label artwork sheet and slices into 8 individual 1024x512 CanvasTextures.
 * Falls back cleanly to procedural canvas labels if the sheet fails to load.
 */
export function loadFrontLabelTextures(maxAnisotropy: number): Promise<THREE.CanvasTexture[]> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    let settled = false;

    const finishFallback = () => {
      if (settled) return;
      settled = true;
      resolve(FLAVOURS.map((f) => createFallbackFrontLabel(f, maxAnisotropy)));
    };

    const timer = window.setTimeout(finishFallback, 7000);

    img.onload = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      try {
        const textures = FLAVOURS.map((flavour, i) => {
          const col = i % 2;
          const row = Math.floor(i / 2);
          const cw = 1024;
          const ch = 512;
          const c = document.createElement('canvas');
          c.width = cw;
          c.height = ch;
          const ctx = c.getContext('2d')!;
          const sw = img.naturalWidth / 2;
          const sh = img.naturalHeight / 4;
          ctx.drawImage(img, col * sw, row * sh, sw, sh, 0, 0, cw, ch);

          // Add a tasteful subtle Arabic flavour ribbon underneath in Ruq'ah calligraphy
          ctx.save();
          ctx.fillStyle = flavour.ink;
          ctx.font = '700 34px "Aref Ruqaa", "Cairo", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.globalAlpha = 0.88;
          ctx.fillText(flavour.arName, cw * 0.5, ch * 0.855);
          ctx.restore();

          const tex = new THREE.CanvasTexture(c);
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = maxAnisotropy;
          tex.needsUpdate = true;
          return tex;
        });
        resolve(textures);
      } catch {
        resolve(FLAVOURS.map((f) => createFallbackFrontLabel(f, maxAnisotropy)));
      }
    };

    img.onerror = () => {
      window.clearTimeout(timer);
      finishFallback();
    };

    img.src = LABEL_SHEET_URL;
  });
}

function drawRowIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, kind: 0 | 1 | 2, color: string) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // 80px outlined circle
  ctx.beginPath();
  ctx.arc(cx, cy, 40, 0, Math.PI * 2);
  ctx.stroke();

  if (kind === 0) {
    // Leaf
    ctx.beginPath();
    ctx.moveTo(cx - 14, cy + 14);
    ctx.quadraticCurveTo(cx - 18, cy - 12, cx + 16, cy - 16);
    ctx.quadraticCurveTo(cx + 14, cy + 16, cx - 14, cy + 14);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 16, cy + 16);
    ctx.lineTo(cx + 6, cy - 6);
    ctx.stroke();
  } else if (kind === 1) {
    // Bubbles
    ctx.beginPath();
    ctx.arc(cx - 10, cy + 8, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 11, cy - 8, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 10, cy + 12, 4.5, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    // Fruit / Peach
    ctx.beginPath();
    ctx.arc(cx - 5, cy + 5, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 6, cy + 5, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, cy - 8);
    ctx.quadraticCurveTo(cx + 4, cy - 20, cx + 14, cy - 18);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Generates the 1024x700 Arabic Ruq'ah back label canvas texture for a given flavour.
 * Three rows at canvas y 175, 325, 475 (each 140px tall, x 150..874).
 */
export function createBackLabelTexture(flavour: FlavourSpec, maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 700;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  drawBrushBanner(ctx, w, h, 26, 682, 0);

  // Header
  ctx.fillStyle = flavour.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 88px "Aref Ruqaa", serif';
  ctx.fillText('صن فيز', w / 2, 92);

  ctx.fillStyle = '#4A1E17';
  ctx.font = '700 26px "Cairo", sans-serif';
  ctx.fillText('صودا فاكهة طبيعية فوارة', w / 2, 150);

  const rows = [
    {
      y: 175,
      title: 'فاكهة طبيعية',
      detail: `١٨٪ عصير ${flavour.fruitAr} طبيعي غير مركز`,
    },
    {
      y: 325,
      title: 'فوران ناعم',
      detail: 'فقاعات دقيقة ومنعشة بنعومة طبيعية',
    },
    {
      y: 475,
      title: 'بدون سكر مضاف',
      detail: '٤.٢ جم سكر لكل ١٠٠ مل، كله من الفاكهة',
    },
  ];

  // Subtle horizontal rules between rows
  ctx.strokeStyle = 'rgba(74, 30, 23, 0.16)';
  ctx.lineWidth = 2;
  [175, 320, 470, 620].forEach((lineY) => {
    ctx.beginPath();
    ctx.moveTo(150, lineY);
    ctx.lineTo(874, lineY);
    ctx.stroke();
  });

  rows.forEach((row, idx) => {
    const centerY = row.y + 70;
    // Icon on the right (RTL reading flow)
    drawRowIcon(ctx, 804, centerY, idx as 0 | 1 | 2, flavour.ink);

    // Heading in Ruq'ah
    ctx.fillStyle = '#4A1E17';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.direction = 'rtl';
    ctx.font = '700 54px "Aref Ruqaa", serif';
    ctx.fillText(row.title, 738, centerY - 18);

    // Detail line in Cairo
    ctx.fillStyle = '#5B2A22';
    ctx.font = '600 24px "Cairo", sans-serif';
    ctx.fillText(row.detail, 738, centerY + 32);
  });

  // Footer
  ctx.fillStyle = '#4A1E17';
  ctx.textAlign = 'center';
  ctx.font = '700 22px "Cairo", sans-serif';
  ctx.fillText(`٣٣٠ مل  ·  ${flavour.calories} سعرة حرارية  ·  تُقدّم باردة`, w / 2, 654);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates sharp (blur 5px) and soft (blur 26px) 2048x1024 Arabic Ruq'ah Manifesto textures.
 */
export function createManifestoTextures(): { sharp: THREE.CanvasTexture; soft: THREE.CanvasTexture } {
  const make = (blurPx: number) => {
    const w = 2048;
    const h = 1024;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;

    ctx.clearRect(0, 0, w, h);
    ctx.filter = `blur(${blurPx}px)`;
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.direction = 'rtl';
    ctx.font = '700 320px "Aref Ruqaa", serif';

    // Fit cleanly inside 1880px width
    const line1 = 'فاكهة طبيعية';
    const line2 = 'فوران منعش';
    ctx.fillText(line1, w / 2, h * 0.31, 1880);
    ctx.fillText(line2, w / 2, h * 0.72, 1880);

    const tex = new THREE.CanvasTexture(canvas);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  };

  return {
    sharp: make(5),
    soft: make(26),
  };
}

/**
 * Feathered horizontal/vertical white glow texture for the back-label row glow cylinder.
 */
export function createRowGlowTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const gradY = ctx.createLinearGradient(0, 0, 0, h);
  gradY.addColorStop(0, 'rgba(255,255,255,0)');
  gradY.addColorStop(0.5, 'rgba(255,255,255,1)');
  gradY.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradY;
  ctx.fillRect(0, 0, w, h);

  ctx.globalCompositeOperation = 'destination-in';
  const gradX = ctx.createLinearGradient(0, 0, w, 0);
  gradX.addColorStop(0, 'rgba(255,255,255,0)');
  gradX.addColorStop(0.22, 'rgba(255,255,255,1)');
  gradX.addColorStop(0.78, 'rgba(255,255,255,1)');
  gradX.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradX;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Radial glow plane texture for the Hero disc.
 */
export function createRadialGlowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  grad.addColorStop(0.7, 'rgba(255,255,255,0.12)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}
