import * as THREE from 'three';

export interface ProceduralTextureSet {
  asphalt: THREE.CanvasTexture;
  sidewalk: THREE.CanvasTexture;
  techFacade: THREE.CanvasTexture;
  techFacadeEmissive: THREE.CanvasTexture;
  popularFacade: THREE.CanvasTexture;
  nexusWall: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  holoBanners: THREE.CanvasTexture[];
  dispose: () => void;
}

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createAsphaltTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#141923';
  ctx.fillRect(0, 0, 512, 512);

  // Fine asphalt grain
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 18 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgb(${v},${v + 4},${v + 10})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle futuristic glowing lane dashes
  ctx.fillStyle = '#06b6d4';
  for (let y = 16; y < 512; y += 64) {
    ctx.fillRect(252, y, 8, 34);
  }

  // Edge guide strips
  ctx.fillStyle = 'rgba(37, 99, 235, 0.55)';
  ctx.fillRect(14, 0, 4, 512);
  ctx.fillRect(494, 0, 4, 512);

  return finalizeColorTexture(canvas, maxAnisotropy, 1, 1);
}

function createSidewalkTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1d2432';
  ctx.fillRect(0, 0, 512, 512);

  // Kuba-inspired geometric tile grid
  ctx.strokeStyle = '#2c374b';
  ctx.lineWidth = 2;
  const step = 64;
  for (let x = 0; x <= 512; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  for (let y = 0; y <= 512; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(245, 158, 11, 0.14)';
  ctx.lineWidth = 1.5;
  for (let x = 0; x < 512; x += step) {
    for (let y = 0; y < 512; y += step) {
      ctx.beginPath();
      ctx.moveTo(x + step / 2, y + 8);
      ctx.lineTo(x + step - 8, y + step / 2);
      ctx.lineTo(x + step / 2, y + step - 8);
      ctx.lineTo(x + 8, y + step / 2);
      ctx.closePath();
      ctx.stroke();
    }
  }

  return finalizeColorTexture(canvas, maxAnisotropy, 24, 24);
}

function createTechFacadeTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = 512;
  colorCanvas.height = 512;
  const cCtx = colorCanvas.getContext('2d')!;

  const emCanvas = document.createElement('canvas');
  emCanvas.width = 512;
  emCanvas.height = 512;
  const eCtx = emCanvas.getContext('2d')!;

  cCtx.fillStyle = '#121a2a';
  cCtx.fillRect(0, 0, 512, 512);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, 512, 512);

  // Architectural glass & metal mullions
  const cols = 8;
  const rows = 16;
  const cw = 512 / cols;
  const rh = 512 / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const lit = ((r * 7 + c * 13) % 5) !== 0;
      const warm = ((r + c * 3) % 9) === 0;
      cCtx.fillStyle = lit ? (warm ? '#2c3d55' : '#1b2c44') : '#0d1420';
      cCtx.fillRect(c * cw + 5, r * rh + 4, cw - 10, rh - 8);

      if (lit) {
        eCtx.fillStyle = warm ? '#d97706' : (c % 2 === 0 ? '#0891b2' : '#1d4ed8');
        eCtx.fillRect(c * cw + 7, r * rh + 6, cw - 14, rh - 12);
      }
    }
    // Horizontal accent band every 4 floors
    if (r % 4 === 0) {
      cCtx.fillStyle = '#25334a';
      cCtx.fillRect(0, r * rh, 512, 4);
      eCtx.fillStyle = '#06b6d4';
      eCtx.fillRect(0, r * rh + 1, 512, 2);
    }
  }

  return {
    map: finalizeColorTexture(colorCanvas, maxAnisotropy, 1, 2),
    emissiveMap: finalizeColorTexture(emCanvas, maxAnisotropy, 1, 2),
  };
}

function createPopularFacadeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#2b2220';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle concrete/plaster texture + vibrant Kinshasa geometric trim
  for (let i = 0; i < 2500; i++) {
    ctx.fillStyle = `rgba(255, 220, 190, ${Math.random() * 0.05})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
  }

  // Painted geometric frieze
  ctx.fillStyle = '#d97706';
  ctx.fillRect(0, 0, 512, 18);
  ctx.fillStyle = '#0891b2';
  for (let x = 0; x < 512; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 18);
    ctx.lineTo(x + 16, 4);
    ctx.lineTo(x + 32, 18);
    ctx.fill();
  }

  // Windows with warm shutters
  for (let row = 0; row < 5; row++) {
    const y = 44 + row * 94;
    for (let col = 0; col < 4; col++) {
      const x = 28 + col * 120;
      ctx.fillStyle = '#111827';
      ctx.fillRect(x, y, 64, 58);
      const isWarm = (row + col) % 2 === 0;
      ctx.fillStyle = isWarm ? '#f59e0b' : '#22d3ee';
      ctx.fillRect(x + 6, y + 6, 52, 46);
      ctx.fillStyle = '#1f2937';
      ctx.fillRect(x + 30, y + 6, 4, 46);
      ctx.fillRect(x + 6, y + 28, 52, 4);
    }
  }

  return finalizeColorTexture(canvas, maxAnisotropy, 1, 1);
}

function createNexusWallTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#10121c';
  ctx.fillRect(0, 0, 512, 512);

  // Heavy armor plates
  ctx.strokeStyle = '#1e2438';
  ctx.lineWidth = 4;
  for (let y = 0; y < 512; y += 128) {
    for (let x = 0; x < 512; x += 128) {
      ctx.strokeRect(x + 4, y + 4, 120, 120);
      ctx.fillStyle = '#161a28';
      ctx.fillRect(x + 10, y + 10, 108, 108);
    }
  }

  // Violet & crimson NEXUS security circuit lines
  ctx.strokeStyle = '#8b5cf6';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 256);
  ctx.lineTo(180, 256);
  ctx.lineTo(220, 216);
  ctx.lineTo(292, 216);
  ctx.lineTo(332, 256);
  ctx.lineTo(512, 256);
  ctx.stroke();

  return finalizeColorTexture(canvas, maxAnisotropy, 2, 1);
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.32)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHoloBannerTexture(
  title: string,
  subtitle: string,
  primaryHex: string,
  accentHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#050a14';
  ctx.fillRect(0, 0, 512, 256);

  // Subtle scanlines
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  for (let y = 0; y < 256; y += 6) {
    ctx.fillRect(0, y, 512, 2);
  }

  // Border frame
  ctx.strokeStyle = primaryHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 492, 236);

  // Geometric African cyber motif on left
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(56, 64);
  ctx.lineTo(96, 128);
  ctx.lineTo(56, 192);
  ctx.lineTo(16, 128);
  ctx.closePath();
  ctx.stroke();

  ctx.fillStyle = primaryHex;
  ctx.font = 'bold 46px "Chakra Petch", sans-serif';
  ctx.fillText(title, 124, 118);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(subtitle, 124, 166);

  return finalizeColorTexture(canvas, maxAnisotropy, 1, 1);
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const asphalt = createAsphaltTexture(maxAnisotropy);
  const sidewalk = createSidewalkTexture(maxAnisotropy);
  const tech = createTechFacadeTextures(maxAnisotropy);
  const popularFacade = createPopularFacadeTexture(maxAnisotropy);
  const nexusWall = createNexusWallTexture(maxAnisotropy);
  const contactShadow = createContactShadowTexture();

  const holoBanners = [
    createHoloBannerTexture('KIN-TECH 2077', 'RÉSEAU NEURAL DU CONGO', '#06b6d4', '#f59e0b', maxAnisotropy),
    createHoloBannerTexture('NEXUS IA', 'SÉCURITÉ URBAINE INTÉGRÉE', '#8b5cf6', '#ef4444', maxAnisotropy),
    createHoloBannerTexture('MATONGE HUB', 'ÉNERGIE SOLAIRE & LIBERTÉ', '#f59e0b', '#06b6d4', maxAnisotropy),
    createHoloBannerTexture('KOBRA-K77', 'MOBILITÉ ÉLECTRIQUE KINSHASA', '#3b82f6', '#22d3ee', maxAnisotropy),
  ];

  return {
    asphalt,
    sidewalk,
    techFacade: tech.map,
    techFacadeEmissive: tech.emissiveMap,
    popularFacade,
    nexusWall,
    contactShadow,
    holoBanners,
    dispose: () => {
      asphalt.dispose();
      sidewalk.dispose();
      tech.map.dispose();
      tech.emissiveMap.dispose();
      popularFacade.dispose();
      nexusWall.dispose();
      contactShadow.dispose();
      holoBanners.forEach((t) => t.dispose());
    },
  };
}
