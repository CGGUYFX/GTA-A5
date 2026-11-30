import * as THREE from 'three';

export interface ProceduralTextures {
  asphalt: THREE.CanvasTexture;
  sidewalk: THREE.CanvasTexture;
  towerFacade: THREE.CanvasTexture;
  stuccoFacade: THREE.CanvasTexture;
  warehouseFacade: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  sand: THREE.CanvasTexture;
  waterNormal: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  const aniso = Math.min(maxAnisotropy || 1, 8);

  // 1. Asphalt Road Texture (with double yellow center line & dashed white lane edge)
  const asphaltCanvas = document.createElement('canvas');
  asphaltCanvas.width = 256;
  asphaltCanvas.height = 256;
  const actx = asphaltCanvas.getContext('2d')!;
  actx.fillStyle = '#2d3138';
  actx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    const v = 38 + ((i * 29) % 22);
    actx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    actx.fillRect(x, y, 2, 2);
  }
  // Subtle tire wear tracks
  actx.fillStyle = 'rgba(15, 18, 22, 0.28)';
  actx.fillRect(42, 0, 32, 256);
  actx.fillRect(182, 0, 32, 256);
  // Double yellow center line
  actx.fillStyle = '#eab308';
  actx.fillRect(122, 0, 4, 256);
  actx.fillRect(130, 0, 4, 256);
  // Crisp white edge lines
  actx.fillStyle = 'rgba(241, 245, 249, 0.85)';
  actx.fillRect(10, 0, 4, 256);
  actx.fillRect(242, 0, 4, 256);

  const asphalt = new THREE.CanvasTexture(asphaltCanvas);
  asphalt.colorSpace = THREE.SRGBColorSpace;
  asphalt.wrapS = THREE.RepeatWrapping;
  asphalt.wrapT = THREE.RepeatWrapping;
  asphalt.anisotropy = aniso;

  // 2. Sidewalk Concrete Slabs
  const sidewalkCanvas = document.createElement('canvas');
  sidewalkCanvas.width = 256;
  sidewalkCanvas.height = 256;
  const sctx = sidewalkCanvas.getContext('2d')!;
  sctx.fillStyle = '#8b8780';
  sctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    const x = (i * 53) % 256;
    const y = (i * 97) % 256;
    const v = 128 + ((i * 17) % 22);
    sctx.fillStyle = `rgb(${v},${v - 4},${v - 10})`;
    sctx.fillRect(x, y, 2, 2);
  }
  sctx.strokeStyle = 'rgba(56, 54, 48, 0.45)';
  sctx.lineWidth = 2;
  for (let p = 0; p < 256; p += 64) {
    sctx.beginPath();
    sctx.moveTo(p, 0);
    sctx.lineTo(p, 256);
    sctx.stroke();
    sctx.beginPath();
    sctx.moveTo(0, p);
    sctx.lineTo(256, p);
    sctx.stroke();
  }
  const sidewalk = new THREE.CanvasTexture(sidewalkCanvas);
  sidewalk.colorSpace = THREE.SRGBColorSpace;
  sidewalk.wrapS = THREE.RepeatWrapping;
  sidewalk.wrapT = THREE.RepeatWrapping;
  sidewalk.anisotropy = aniso;

  // 3. Downtown Skyscraper Glass & Mullion Facade
  const towerCanvas = document.createElement('canvas');
  towerCanvas.width = 256;
  towerCanvas.height = 512;
  const tctx = towerCanvas.getContext('2d')!;
  tctx.fillStyle = '#8d99a6';
  tctx.fillRect(0, 0, 256, 512);
  const cols = 8;
  const rows = 16;
  const cw = 256 / cols;
  const rh = 512 / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const seed = (r * 17 + c * 31) % 10;
      if (seed < 2) {
        tctx.fillStyle = '#406582';
      } else if (seed < 6) {
        tctx.fillStyle = '#243f57';
      } else if (seed === 7) {
        tctx.fillStyle = '#b99858'; // warm interior reflection
      } else {
        tctx.fillStyle = '#2f526f';
      }
      tctx.fillRect(c * cw + 3, r * rh + 4, cw - 6, rh - 8);
      // Subtle top glass reflection sheen
      tctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
      tctx.fillRect(c * cw + 3, r * rh + 4, cw - 6, (rh - 8) * 0.32);
    }
  }
  const towerFacade = new THREE.CanvasTexture(towerCanvas);
  towerFacade.colorSpace = THREE.SRGBColorSpace;
  towerFacade.wrapS = THREE.RepeatWrapping;
  towerFacade.wrapT = THREE.RepeatWrapping;
  towerFacade.anisotropy = aniso;

  // 4. Stucco Commercial & Coastal Building Facade
  const stuccoCanvas = document.createElement('canvas');
  stuccoCanvas.width = 256;
  stuccoCanvas.height = 256;
  const stctx = stuccoCanvas.getContext('2d')!;
  stctx.fillStyle = '#bfb7aa';
  stctx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const x = c * 64 + 10;
      const y = r * 64 + 12;
      stctx.fillStyle = '#223142';
      stctx.fillRect(x, y, 44, 34);
      stctx.fillStyle = 'rgba(186, 224, 245, 0.2)';
      stctx.fillRect(x + 2, y + 2, 18, 30);
      // Window sill
      stctx.fillStyle = '#999186';
      stctx.fillRect(x - 2, y + 34, 48, 5);
    }
  }
  const stuccoFacade = new THREE.CanvasTexture(stuccoCanvas);
  stuccoFacade.colorSpace = THREE.SRGBColorSpace;
  stuccoFacade.wrapS = THREE.RepeatWrapping;
  stuccoFacade.wrapT = THREE.RepeatWrapping;
  stuccoFacade.anisotropy = aniso;

  // 5. Industrial Warehouse Facade
  const whCanvas = document.createElement('canvas');
  whCanvas.width = 256;
  whCanvas.height = 256;
  const wctx = whCanvas.getContext('2d')!;
  wctx.fillStyle = '#cfd4da';
  wctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 8) {
    wctx.fillStyle = x % 16 === 0 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.08)';
    wctx.fillRect(x, 0, 4, 256);
  }
  // Upper clerestory industrial windows
  wctx.fillStyle = '#293545';
  for (let x = 16; x < 240; x += 56) {
    wctx.fillRect(x, 28, 40, 26);
  }
  // Loading bay roll-up door accent
  wctx.fillStyle = '#5c6470';
  wctx.fillRect(88, 130, 80, 126);
  for (let y = 142; y < 252; y += 14) {
    wctx.fillStyle = 'rgba(0,0,0,0.25)';
    wctx.fillRect(88, y, 80, 2);
  }
  const warehouseFacade = new THREE.CanvasTexture(whCanvas);
  warehouseFacade.colorSpace = THREE.SRGBColorSpace;
  warehouseFacade.wrapS = THREE.RepeatWrapping;
  warehouseFacade.wrapT = THREE.RepeatWrapping;
  warehouseFacade.anisotropy = aniso;

  // 6. Soft Radial Contact Shadow Disc
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const shctx = shadowCanvas.getContext('2d')!;
  const grad = shctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.65)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.3)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  shctx.fillStyle = grad;
  shctx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shadowCanvas);
  contactShadow.colorSpace = THREE.SRGBColorSpace;

  // 7. California Beach Sand
  const sandCanvas = document.createElement('canvas');
  sandCanvas.width = 256;
  sandCanvas.height = 256;
  const snd = sandCanvas.getContext('2d')!;
  snd.fillStyle = '#e8d5a7';
  snd.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3000; i++) {
    const x = (i * 47) % 256;
    const y = (i * 89) % 256;
    snd.fillStyle = i % 2 === 0 ? 'rgba(210,185,130,0.35)' : 'rgba(255,244,210,0.35)';
    snd.fillRect(x, y, 2, 2);
  }
  const sand = new THREE.CanvasTexture(sandCanvas);
  sand.colorSpace = THREE.SRGBColorSpace;
  sand.wrapS = THREE.RepeatWrapping;
  sand.wrapT = THREE.RepeatWrapping;
  sand.repeat.set(16, 24);

  // 8. Water Shimmer Bump Map (linear space)
  const waterCanvas = document.createElement('canvas');
  waterCanvas.width = 128;
  waterCanvas.height = 128;
  const wtr = waterCanvas.getContext('2d')!;
  wtr.fillStyle = '#808080';
  wtr.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 4) {
    for (let x = 0; x < 128; x += 4) {
      const wave = Math.sin(x * 0.2 + Math.cos(y * 0.15) * 2) * 45 + 128;
      wtr.fillStyle = `rgb(${wave},${wave},${wave})`;
      wtr.fillRect(x, y, 4, 4);
    }
  }
  const waterNormal = new THREE.CanvasTexture(waterCanvas);
  waterNormal.wrapS = THREE.RepeatWrapping;
  waterNormal.wrapT = THREE.RepeatWrapping;
  waterNormal.repeat.set(14, 24);

  return {
    asphalt,
    sidewalk,
    towerFacade,
    stuccoFacade,
    warehouseFacade,
    contactShadow,
    sand,
    waterNormal,
    dispose: () => {
      asphalt.dispose();
      sidewalk.dispose();
      towerFacade.dispose();
      stuccoFacade.dispose();
      warehouseFacade.dispose();
      contactShadow.dispose();
      sand.dispose();
      waterNormal.dispose();
    },
  };
}
