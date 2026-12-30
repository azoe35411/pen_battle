import * as THREE from 'three';
import { ArenaDef, ARENAS, ArenaId } from './types';

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface TechTextureBundle {
  deskTopMaps: Record<ArenaId, THREE.CanvasTexture>;
  deskTopRoughness: THREE.CanvasTexture;
  deskTopBump: THREE.CanvasTexture;
  deskEdgeMap: THREE.CanvasTexture;
  floorMap: THREE.CanvasTexture;
  carbonMap: THREE.CanvasTexture;
  rubberBumpMap: THREE.CanvasTexture;
  dispose: () => void;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  isColor: boolean,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.max(1, anisotropy);
  tex.needsUpdate = true;
  return tex;
}

function buildArenaTopTexture(arena: ArenaDef, anisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 682;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rng = seededRand(arena.id === 'standard' ? 101 : arena.id === 'glide' ? 202 : 303);

  // Base anodized obsidian/slate surface
  ctx.fillStyle = arena.surfaceTint;
  ctx.fillRect(0, 0, w, h);

  // Subtle brushed metal micro-striations
  for (let i = 0; i < 240; i++) {
    const y = rng() * h;
    ctx.strokeStyle =
      rng() > 0.5
        ? 'rgba(255, 255, 255, 0.022)'
        : 'rgba(0, 0, 0, 0.09)';
    ctx.lineWidth = 0.8 + rng() * 1.4;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Subtle radial overhead spotlight sheen
  const sheen = ctx.createRadialGradient(w / 2, h / 2, h * 0.08, w / 2, h / 2, w * 0.62);
  if (arena.id === 'glide') {
    sheen.addColorStop(0, 'rgba(34, 211, 238, 0.14)');
  } else if (arena.id === 'grip') {
    sheen.addColorStop(0, 'rgba(251, 146, 60, 0.11)');
  } else {
    sheen.addColorStop(0, 'rgba(56, 189, 248, 0.09)');
  }
  sheen.addColorStop(1, 'rgba(0, 0, 0, 0.28)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);

  // Precision CNC coordinate grid
  const majorStep = 64;
  const minorStep = 32;

  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.055)';
  for (let x = 0; x <= w; x += minorStep) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y <= h; y += minorStep) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  ctx.strokeStyle = arena.gridColor;
  ctx.lineWidth = 1.25;
  for (let x = 0; x <= w; x += majorStep) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y <= h; y += majorStep) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Grip arena: subtle diagonal high-friction micro-chevrons
  if (arena.id === 'grip') {
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.075)';
    ctx.lineWidth = 2;
    for (let x = -h; x < w + h; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + h * 0.5, h);
      ctx.stroke();
    }
  }

  // Central precision arena reticle
  const cx = w / 2;
  const cy = h / 2;
  ctx.strokeStyle = arena.id === 'grip' ? 'rgba(251, 146, 60, 0.42)' : 'rgba(34, 211, 238, 0.42)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 86, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(226, 232, 240, 0.16)';
  ctx.lineWidth = 1.2;
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.arc(cx, cy, 138, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Center horizontal combat line
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.25)';
  ctx.lineWidth = 1.8;
  ctx.setLineDash([14, 10]);
  ctx.beginPath();
  ctx.moveTo(40, cy);
  ctx.lineTo(w - 40, cy);
  ctx.stroke();
  ctx.setLineDash([]);

  // P1 cyan deployment line (bottom / +Z side)
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.55)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(96, h * 0.78);
  ctx.lineTo(w - 96, h * 0.78);
  ctx.stroke();

  // P2 amber-coral deployment line (top / -Z side)
  ctx.strokeStyle = 'rgba(249, 115, 22, 0.55)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(96, h * 0.22);
  ctx.lineTo(w - 96, h * 0.22);
  ctx.stroke();

  // Perimeter safety margin frame + corner brackets
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.16)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(20, 20, w - 40, h - 40);

  const drawCorner = (x: number, y: number, dx: number, dy: number) => {
    ctx.strokeStyle = arena.id === 'grip' ? 'rgba(251, 146, 60, 0.75)' : 'rgba(34, 211, 238, 0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + dx * 34, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + dy * 34);
    ctx.stroke();
  };
  drawCorner(18, 18, 1, 1);
  drawCorner(w - 18, 18, -1, 1);
  drawCorner(18, h - 18, 1, -1);
  drawCorner(w - 18, h - 18, -1, -1);

  return finalizeTexture(canvas, anisotropy, true);
}

export function createTechTextures(maxAnisotropy: number): TechTextureBundle {
  const created: THREE.Texture[] = [];

  const deskTopMaps = {} as Record<ArenaId, THREE.CanvasTexture>;
  for (const arena of ARENAS) {
    const tex = buildArenaTopTexture(arena, maxAnisotropy);
    deskTopMaps[arena.id] = tex;
    created.push(tex);
  }

  // Brushed anodized roughness & subtle bump
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 512;
  roughCanvas.height = 512;
  const rctx = roughCanvas.getContext('2d')!;
  rctx.fillStyle = '#5c5c5c';
  rctx.fillRect(0, 0, 512, 512);
  const rng = seededRand(8842);
  for (let i = 0; i < 360; i++) {
    const v = Math.round(70 + rng() * 65);
    rctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    rctx.fillRect(0, rng() * 512, 512, 1 + rng() * 2);
  }
  const deskTopRoughness = finalizeTexture(roughCanvas, maxAnisotropy, false);
  created.push(deskTopRoughness);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 512;
  bumpCanvas.height = 512;
  const bctx = bumpCanvas.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 512);
  bctx.strokeStyle = 'rgba(200,200,200,0.28)';
  bctx.lineWidth = 1;
  for (let i = 0; i <= 512; i += 32) {
    bctx.beginPath();
    bctx.moveTo(i, 0);
    bctx.lineTo(i, 512);
    bctx.stroke();
    bctx.beginPath();
    bctx.moveTo(0, i);
    bctx.lineTo(512, i);
    bctx.stroke();
  }
  const deskTopBump = finalizeTexture(bumpCanvas, maxAnisotropy, false);
  created.push(deskTopBump);

  // Dark anodized edge trim texture
  const edgeCanvas = document.createElement('canvas');
  edgeCanvas.width = 512;
  edgeCanvas.height = 64;
  const ectx = edgeCanvas.getContext('2d')!;
  ectx.fillStyle = '#141a24';
  ectx.fillRect(0, 0, 512, 64);
  ectx.fillStyle = 'rgba(56, 189, 248, 0.25)';
  ectx.fillRect(0, 12, 512, 2);
  ectx.fillStyle = 'rgba(148, 163, 184, 0.14)';
  for (let x = 0; x < 512; x += 32) {
    ectx.fillRect(x, 26, 14, 10);
  }
  const deskEdgeMap = finalizeTexture(edgeCanvas, maxAnisotropy, true);
  created.push(deskEdgeMap);

  // Extended dark architectural grid floor
  const floorCanvas = document.createElement('canvas');
  floorCanvas.width = 512;
  floorCanvas.height = 512;
  const fctx = floorCanvas.getContext('2d')!;
  fctx.fillStyle = '#0c1119';
  fctx.fillRect(0, 0, 512, 512);
  fctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
  fctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 64) {
    fctx.beginPath();
    fctx.moveTo(i, 0);
    fctx.lineTo(i, 512);
    fctx.stroke();
    fctx.beginPath();
    fctx.moveTo(0, i);
    fctx.lineTo(512, i);
    fctx.stroke();
  }
  fctx.strokeStyle = 'rgba(148, 163, 184, 0.035)';
  fctx.lineWidth = 1;
  for (let i = 0; i <= 512; i += 16) {
    fctx.beginPath();
    fctx.moveTo(i, 0);
    fctx.lineTo(i, 512);
    fctx.stroke();
    fctx.beginPath();
    fctx.moveTo(0, i);
    fctx.lineTo(512, i);
    fctx.stroke();
  }
  const floorMap = finalizeTexture(floorCanvas, maxAnisotropy, true);
  floorMap.wrapS = THREE.RepeatWrapping;
  floorMap.wrapT = THREE.RepeatWrapping;
  floorMap.repeat.set(14, 14);
  created.push(floorMap);

  // Woven carbon fiber texture for Carbon Drafting Pencil
  const cCanvas = document.createElement('canvas');
  cCanvas.width = 256;
  cCanvas.height = 256;
  const cctx = cCanvas.getContext('2d')!;
  cctx.fillStyle = '#141920';
  cctx.fillRect(0, 0, 256, 256);
  const cell = 16;
  for (let y = 0; y < 256; y += cell) {
    for (let x = 0; x < 256; x += cell) {
      const alt = ((x / cell) + (y / cell)) % 2 === 0;
      const g = cctx.createLinearGradient(x, y, x + cell, y + cell);
      if (alt) {
        g.addColorStop(0, '#27303d');
        g.addColorStop(0.5, '#19202a');
        g.addColorStop(1, '#27303d');
      } else {
        g.addColorStop(0, '#10151c');
        g.addColorStop(0.5, '#202833');
        g.addColorStop(1, '#10151c');
      }
      cctx.fillStyle = g;
      cctx.fillRect(x, y, cell, cell);
    }
  }
  const carbonMap = finalizeTexture(cCanvas, maxAnisotropy, true);
  carbonMap.wrapS = THREE.RepeatWrapping;
  carbonMap.wrapT = THREE.RepeatWrapping;
  carbonMap.repeat.set(3, 1);
  created.push(carbonMap);

  // Knurled diamond silicone rubber bump texture
  const rbCanvas = document.createElement('canvas');
  rbCanvas.width = 128;
  rbCanvas.height = 128;
  const rb = rbCanvas.getContext('2d')!;
  rb.fillStyle = '#707070';
  rb.fillRect(0, 0, 128, 128);
  rb.strokeStyle = '#d4d4d4';
  rb.lineWidth = 2.5;
  for (let i = -128; i < 256; i += 12) {
    rb.beginPath();
    rb.moveTo(i, 0);
    rb.lineTo(i + 128, 128);
    rb.stroke();
    rb.beginPath();
    rb.moveTo(i + 128, 0);
    rb.lineTo(i, 128);
    rb.stroke();
  }
  const rubberBumpMap = finalizeTexture(rbCanvas, maxAnisotropy, false);
  rubberBumpMap.wrapS = THREE.RepeatWrapping;
  rubberBumpMap.wrapT = THREE.RepeatWrapping;
  rubberBumpMap.repeat.set(2, 2);
  created.push(rubberBumpMap);

  return {
    deskTopMaps,
    deskTopRoughness,
    deskTopBump,
    deskEdgeMap,
    floorMap,
    carbonMap,
    rubberBumpMap,
    dispose: () => {
      created.forEach((t) => t.dispose());
    },
  };
}
