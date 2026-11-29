import * as THREE from 'three';

function setupTexture(canvas: HTMLCanvasElement, maxAnisotropy: number, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createTerrainTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#4e6b38';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle turf patches and soil speckle
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const size = 2 + Math.random() * 8;
    const shade = Math.random();
    if (shade < 0.35) ctx.fillStyle = 'rgba(62, 88, 42, 0.45)';
    else if (shade < 0.7) ctx.fillStyle = 'rgba(95, 124, 62, 0.35)';
    else ctx.fillStyle = 'rgba(116, 102, 72, 0.22)';
    ctx.fillRect(x, y, size, size);
  }

  return setupTexture(canvas, maxAnisotropy, 36, 36);
}

export function createDesertTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#c48b51';
  ctx.fillRect(0, 0, 512, 512);

  // Wind-swept sand ripples & red-rock grit
  for (let y = 0; y < 512; y += 16) {
    ctx.fillStyle = y % 32 === 0 ? 'rgba(235, 194, 134, 0.22)' : 'rgba(138, 88, 46, 0.16)';
    ctx.fillRect(0, y, 512, 6);
  }
  for (let i = 0; i < 3600; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const size = 2 + Math.random() * 6;
    const shade = Math.random();
    if (shade < 0.35) ctx.fillStyle = 'rgba(163, 102, 54, 0.38)';
    else if (shade < 0.7) ctx.fillStyle = 'rgba(224, 174, 114, 0.32)';
    else ctx.fillStyle = 'rgba(112, 64, 34, 0.25)';
    ctx.fillRect(x, y, size, size);
  }

  return setupTexture(canvas, maxAnisotropy, 34, 34);
}

export function createSnowTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#dde7f2';
  ctx.fillRect(0, 0, 512, 512);

  // Frost drift patches & slate rock grain
  for (let i = 0; i < 3800; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const size = 2 + Math.random() * 7;
    const shade = Math.random();
    if (shade < 0.45) ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    else if (shade < 0.8) ctx.fillStyle = 'rgba(186, 206, 228, 0.35)';
    else ctx.fillStyle = 'rgba(118, 136, 158, 0.22)';
    ctx.fillRect(x, y, size, size);
  }

  return setupTexture(canvas, maxAnisotropy, 34, 34);
}

export function createRoadTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#333842';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.12)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }

  // Subtle dashed center line
  ctx.fillStyle = '#e5b84b';
  ctx.fillRect(124, 16, 8, 92);
  ctx.fillRect(124, 144, 8, 92);

  return setupTexture(canvas, maxAnisotropy, 1, 18);
}

export function createPlasterWallTexture(maxAnisotropy: number, baseColor = '#d6cfc2'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 256, 256);

  // Weathering streaks & masonry grid
  ctx.strokeStyle = 'rgba(40, 35, 30, 0.12)';
  ctx.lineWidth = 2;
  for (let y = 0; y < 256; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.04)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }

  return setupTexture(canvas, maxAnisotropy, 2, 1);
}

export function createContainerTexture(maxAnisotropy: number, baseColor = '#b8422b'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 256, 256);

  // Corrugated steel vertical ribs
  for (let x = 0; x < 256; x += 16) {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(x, 0, 6, 256);
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.fillRect(x + 6, 0, 3, 256);
  }

  return setupTexture(canvas, maxAnisotropy, 2, 1);
}

export function createCrateTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#9c7143';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#5c3f21';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 242, 242);

  // Diagonal brace
  ctx.beginPath();
  ctx.moveTo(14, 14);
  ctx.lineTo(242, 242);
  ctx.stroke();

  // Plank lines
  ctx.lineWidth = 2;
  for (let y = 32; y < 256; y += 32) {
    ctx.beginPath();
    ctx.moveTo(14, y);
    ctx.lineTo(242, y);
    ctx.stroke();
  }

  return setupTexture(canvas, maxAnisotropy, 1, 1);
}

export function createGlooTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#38bdf8');
  grad.addColorStop(0.5, '#0284c7');
  grad.addColorStop(1, '#1e3a8a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Hexagonal tactical crystal pattern
  ctx.strokeStyle = 'rgba(224, 242, 254, 0.45)';
  ctx.lineWidth = 2;
  const r = 22;
  for (let row = 0; row < 10; row++) {
    for (let col = 0; col < 10; col++) {
      const cx = col * r * 1.7 + (row % 2 ? r * 0.85 : 0);
      const cy = row * r * 1.5;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const ang = (Math.PI / 3) * k;
        const px = cx + Math.cos(ang) * r * 0.88;
        const py = cy + Math.sin(ang) * r * 0.88;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  }

  return setupTexture(canvas, maxAnisotropy, 2, 1);
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
  grad.addColorStop(0.6, 'rgba(0, 0, 0, 0.22)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
