import * as THREE from 'three';

// Glyph outlines shared with the 2D stage (SVG path strings, drawn on canvas via Path2D).
export const GLYPHS = [
  'M0 -7 A4 4 0 1 1 0.1 -7 M0 -3 V8 M-6 -1 H6', // ankh
  'M-7 0 Q0 -8 7 0 Q0 6 -7 0 M0 -2 A2 2 0 1 1 0.1 -2 M-2 4 L-4 9', // eye
  'M-7 6 H7 M-5 6 V-6 H5 V6', // djed-ish
  'M0 8 V-2 M0 -2 Q-7 -6 -6 -10 Q0 -6 0 -2 Q0 -6 6 -10 Q7 -6 0 -2', // lotus
  'M-6 -6 A6 6 0 1 0 6 -6 M-8 0 H8', // sun
];

const EXTRA = [
  'M-6 6 L0 -7 L6 6 Z', // pyramid
  'M-7 0 H7 M-4 -5 V5 M4 -5 V5', // reeds
  'M-6 -4 Q0 -9 6 -4 V6 H-6 Z', // shrine
  'M-7 3 Q-3 -6 0 0 Q3 6 7 -3', // water
];

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
}

function toTexture(c: HTMLCanvasElement, repeatX = 1, repeatY = 1) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.anisotropy = 4;
  return t;
}

function glyph(ctx: CanvasRenderingContext2D, d: string, x: number, y: number, s: number, stroke: string, lw = 1.6) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke(new Path2D(d));
  ctx.restore();
}

/** Light carved-stone panel with registers of glyphs. Tinted by material.color. */
export function carvedPanelTexture(w = 1024, h = 360, seed = 1) {
  const [c, ctx] = canvas(w, h);
  ctx.fillStyle = '#f2ece2';
  ctx.fillRect(0, 0, w, h);
  // grain
  let s = seed;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = `rgba(90,60,30,${rnd() * 0.08})`;
    ctx.fillRect(rnd() * w, rnd() * h, 2, 2);
  }
  // borders
  ctx.fillStyle = 'rgba(70,45,20,.55)';
  ctx.fillRect(0, 14, w, 6);
  ctx.fillRect(0, h - 20, w, 6);
  ctx.fillRect(0, h / 2 - 2, w, 3);
  const all = [...GLYPHS, ...EXTRA];
  for (const row of [h * 0.28, h * 0.72]) {
    for (let x = 40, i = 0; x < w - 20; x += 54, i++) {
      glyph(ctx, all[Math.floor(rnd() * all.length)], x, row, 2.6, 'rgba(60,38,18,.75)', 1.5);
    }
  }
  return toTexture(c);
}

/** Horizontal stripe texture (nemes headdress, collar, beard). */
export function stripeTexture(a: string, b: string, stripes = 10, vertical = false) {
  const [c, ctx] = canvas(256, 256);
  const n = stripes * 2;
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = i % 2 ? b : a;
    if (vertical) ctx.fillRect((i * 256) / n, 0, 256 / n + 1, 256);
    else ctx.fillRect(0, (i * 256) / n, 256, 256 / n + 1);
  }
  return toTexture(c);
}

/** A single glowing seal glyph on a dark disc. Used as emissive map. */
export function sealTexture(index: number) {
  const [c, ctx] = canvas(128, 128);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, 128, 128);
  ctx.beginPath();
  ctx.arc(64, 64, 58, 0, Math.PI * 2);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 5;
  ctx.stroke();
  glyph(ctx, GLYPHS[index % GLYPHS.length], 64, 64, 4, '#fff', 2.2);
  const t = toTexture(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

/** Winged sun crest drawn white on black, used as an emissive decal on the lid. */
export function crestTexture() {
  const [c, ctx] = canvas(512, 256);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, 512, 256);
  ctx.translate(256, 128);
  ctx.strokeStyle = '#fff';
  ctx.lineCap = 'round';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(0, 0, 42, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 5; i++) {
    const y = -18 + i * 12;
    const len = 190 - i * 26;
    ctx.beginPath();
    ctx.moveTo(-52, y);
    ctx.quadraticCurveTo(-52 - len * 0.5, y - 40 + i * 6, -52 - len, y - 10 + i * 4);
    ctx.moveTo(52, y);
    ctx.quadraticCurveTo(52 + len * 0.5, y - 40 + i * 6, 52 + len, y - 10 + i * 4);
    ctx.stroke();
  }
  glyph(ctx, GLYPHS[0], 0, 0, 3.4, '#fff', 2.4);
  const t = toTexture(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}
