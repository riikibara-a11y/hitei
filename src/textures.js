import * as THREE from 'three';
const rnd = (s => () => ((s = Math.imul(s ^ s >>> 15, 1 | s) + 0x6d2b79f5 | 0) >>> 0) / 4294967296)(77);
export const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; };
const speck = (g, w, h, n, cols, max) => { for (let i = 0; i < n; i++) { g.fillStyle = cols[rnd() * cols.length | 0]; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, rnd() * max + .5, rnd() * max * .7 + .5, rnd() * 3, 0, 7); g.fill(); } };
// Stand-ins used only when the generated image is missing.
const fallback = {
  wall: (g, w, h) => { g.fillStyle = '#c9b98a'; g.fillRect(0, 0, w, h); g.fillStyle = '#6d8a6c'; g.fillRect(0, h / 2, w, h / 2); g.fillStyle = '#4a2c1c'; g.fillRect(0, h / 2 - 8, w, 16); speck(g, w, h, 900, ['#0001', '#ffffff10', '#3a200c12'], 14); },
  floor: (g, w, h) => { g.fillStyle = '#8f877a'; g.fillRect(0, 0, w, h); speck(g, w, h, 7000, ['#5b544b', '#b8afa0', '#7a4a34', '#33302c'], 4); g.strokeStyle = '#4d483f'; g.lineWidth = 2; for (let i = 0; i <= 4; i++) { g.strokeRect(i * w / 4, -5, 0, h + 9); g.strokeRect(-5, i * h / 4, w + 9, 0); } },
  wood: (g, w, h) => { g.fillStyle = '#4a2a17'; g.fillRect(0, 0, w, h); for (let i = 0; i < 700; i++) { g.fillStyle = rnd() > .5 ? '#2a150a30' : '#7a482520'; g.fillRect(rnd() * w, 0, rnd() * 4, h); } },
  door: (g, w, h) => { g.fillStyle = '#5a321b'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2c160a'; g.lineWidth = 10; [[.15, .06, .7, .34], [.15, .44, .7, .14], [.15, .63, .7, .31]].forEach(r => g.strokeRect(r[0] * w, r[1] * h, r[2] * w, r[3] * h)); g.fillStyle = '#c69a48'; g.fillRect(w * .87, h * .48, w * .08, h * .05); },
  ceiling: (g, w, h) => { g.fillStyle = '#cfcab8'; g.fillRect(0, 0, w, h); speck(g, w, h, 400, ['#7a5a2010', '#0000000c'], 30); },
  steel: (g, w, h) => { g.fillStyle = '#8b8e90'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { g.fillStyle = rnd() > .5 ? '#ffffff12' : '#00000014'; g.fillRect(rnd() * w, 0, 1.5, h); } },
  rug: (g, w, h) => { g.fillStyle = '#6e1f1c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c2a068'; g.lineWidth = 8; g.strokeRect(24, 24, w - 48, h - 48); for (let y = 90; y < h - 60; y += 90) { g.beginPath(); g.moveTo(w / 2, y - 40); g.lineTo(w * .8, y); g.lineTo(w / 2, y + 40); g.lineTo(w * .2, y); g.closePath(); g.stroke(); } },
  paper: (g, w, h) => { g.fillStyle = '#cbb98a'; g.fillRect(0, 0, w, h); g.fillStyle = '#a77b32'; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.beginPath(); g.arc((x + .5) * w / 4, (y + .5) * h / 4, 34, 0, 7); g.fill(); } },
  board: (g, w, h) => { g.fillStyle = '#55554f'; g.fillRect(0, 0, w, h); g.fillStyle = '#0d0c0a'; for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { g.beginPath(); g.arc((x + .5) * w / 16, (y + .5) * h / 16, 8, 0, 7); g.fill(); } },
  lino: (g, w, h) => { g.fillStyle = '#4b6350'; g.fillRect(0, 0, w, h); speck(g, w, h, 3000, ['#6d8570', '#334537'], 3); },
  door4: (g, w, h) => { g.fillStyle = '#264a3a'; g.fillRect(0, 0, w, h); g.fillStyle = '#77776c'; g.fillRect(w * .18, h * .08, w * .64, h * .44); g.fillStyle = '#b08a45'; g.fillRect(w * .06, h * .5, w * .05, h * .1); },
  painting: (g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#a59a72'); l.addColorStop(.5, '#6c7a63'); l.addColorStop(1, '#2d3a35'); g.fillStyle = l; g.fillRect(0, 0, w, h); g.fillStyle = '#1d1711'; g.beginPath(); g.ellipse(w * .5, h * .68, 70, 14, 0, 0, Math.PI); g.fill(); }
};
// The generated painting sits on a building facade; keep only the picture itself.
const crop = { steel: [.37, .21, .26, .58], painting: [.46, .1, .37, .68], door: [.02, .015, .96, .985] };
const normalFrom = (img, k) => {
  const n = 512, src = canvas(n, n, g => g.drawImage(img, 0, 0, n, n)).getContext('2d').getImageData(0, 0, n, n).data;
  const L = (x, y) => { const i = ((y + n) % n * n + (x + n) % n) * 4; return (src[i] + src[i + 1] + src[i + 2]) / 765; };
  return canvas(n, n, g => { const o = g.createImageData(n, n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4; o.data[i] = 128 + (L(x - 1, y) - L(x + 1, y)) * 127 * k; o.data[i + 1] = 128 + (L(x, y + 1) - L(x, y - 1)) * 127 * k; o.data[i + 2] = 255; o.data[i + 3] = 255; } g.putImageData(o, 0, 0); });
};
const tex = (src, srgb) => { const t = new THREE.Texture(src); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
export const canvasTex = (w, h, draw) => tex(canvas(w, h, draw), true);
export const missing = [];
export async function loadTextures() {
  const out = {};
  await Promise.all(Object.keys(fallback).map(async k => {
    const img = new Image(); img.src = window.__A?.[`tex/${k}.jpg`] || `./tex/${k}.jpg`;
    let source;
    try { await img.decode(); const [cx, cy, cw, ch] = crop[k] || [0, 0, 1, 1], sw = img.width * cw, sh = img.height * ch, m = Math.min(1, 1024 / Math.max(sw, sh)); source = canvas(sw * m | 0, sh * m | 0, (g, w, h) => g.drawImage(img, img.width * cx, img.height * cy, sw, sh, 0, 0, w, h)); }
    catch { missing.push(k); source = canvas(512, k.startsWith('door') || k === 'rug' ? 910 : 512, fallback[k]); }
    out[k] = tex(source, true); out[k + 'N'] = tex(normalFrom(source, 1.6), false);
  }));
  for (const k of ['steel', 'steelN', 'wood', 'woodN']) out[k].wrapS = out[k].wrapT = THREE.MirroredRepeatWrapping;
  return out;
}
