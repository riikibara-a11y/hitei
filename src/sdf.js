// Smooth shapes described as distance functions, turned into skinned meshes.
import * as THREE from 'three';
const { sqrt, abs, min, max, hypot } = Math;
export const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
export const ell = (x, y, z, cx, cy, cz, a, b, c) => { x -= cx; y -= cy; z -= cz; const k = sqrt(x * x / (a * a) + y * y / (b * b) + z * z / (c * c)), q = sqrt(x * x / (a ** 4) + y * y / (b ** 4) + z * z / (c ** 4)); return q < 1e-6 ? -min(a, b, c) : k * (k - 1) / q; };
export const cap = (x, y, z, A, B, r, s = r) => { const ax = B[0] - A[0], ay = B[1] - A[1], az = B[2] - A[2], px = x - A[0], py = y - A[1], pz = z - A[2], t = max(0, min(1, (px * ax + py * ay + pz * az) / (ax * ax + ay * ay + az * az))); return hypot(px - ax * t, py - ay * t, pz - az * t) - (r + (s - r) * t); };
export const rbx = (x, y, z, cx, cy, cz, a, b, c, r) => { const X = abs(x - cx) - a + r, Y = abs(y - cy) - b + r, Z = abs(z - cz) - c + r; return hypot(max(X, 0), max(Y, 0), max(Z, 0)) + min(max(X, Y, Z), 0) - r; };

// Surface nets: one vertex per crossed cell, then pulled onto the true surface.
export function mesh(f, lo, hi, h, color) {
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / h) + 1), [X, Y, Z] = n, g = new Float32Array(X * Y * Z), id = new Int32Array(X * Y * Z).fill(-1), P = [], I = [];
  for (let k = 0, q = 0; k < Z; k++) for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++, q++) g[q] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
  const S = [1, X, X * Y], C = []; for (let c = 0; c < 8; c++) C.push([c & 1, c >> 1 & 1, c >> 2]);
  const edges = []; for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) edges.push([a, a | b]);
  const off = C.map(c => c[0] + c[1] * X + c[2] * X * Y);
  for (let k = 0; k < Z - 1; k++) for (let j = 0; j < Y - 1; j++) for (let i = 0; i < X - 1; i++) {
    const q = i + j * X + k * X * Y; let m = 0; for (let c = 0; c < 8; c++) if (g[q + off[c]] < 0) m |= 1 << c; if (!m || m === 255) continue;
    let x = 0, y = 0, z = 0, c = 0; for (const [a, b] of edges) { const u = g[q + off[a]], v = g[q + off[b]]; if (u < 0 === v < 0) continue; const t = u / (u - v), A = C[a], B = C[b]; x += A[0] + (B[0] - A[0]) * t; y += A[1] + (B[1] - A[1]) * t; z += A[2] + (B[2] - A[2]) * t; c++; }
    id[q] = P.length / 3; P.push(lo[0] + (i + x / c) * h, lo[1] + (j + y / c) * h, lo[2] + (k + z / c) * h);
  }
  for (let k = 1; k < Z - 1; k++) for (let j = 1; j < Y - 1; j++) for (let i = 1; i < X - 1; i++) { const q = i + j * X + k * X * Y, s = g[q] < 0; for (let a = 0; a < 3; a++) { if (g[q + S[a]] < 0 === s) continue; const u = S[(a + 1) % 3], v = S[(a + 2) % 3], A = id[q], B = id[q - u], D = id[q - u - v], E = id[q - v]; if (s) I.push(A, B, D, A, D, E); else I.push(A, D, B, A, E, D); } }
  const N = new Float32Array(P.length), U = new Float32Array(P.length / 3 * 2), K = new Float32Array(P.length), e = h * .4, c = new THREE.Color();
  for (let i = 0; i < P.length; i += 3) {
    let [x, y, z] = [P[i], P[i + 1], P[i + 2]], a, b, d, l;
    for (let r = 0; r < 2; r++) { a = f(x + e, y, z) - f(x - e, y, z); b = f(x, y + e, z) - f(x, y - e, z); d = f(x, y, z + e) - f(x, y, z - e); l = hypot(a, b, d) || 1; a /= l; b /= l; d /= l; if (!r) { const w = max(-h * .6, min(h * .6, f(x, y, z))); x -= a * w; y -= b * w; z -= d * w; } }
    P[i] = x; P[i + 1] = y; P[i + 2] = z; N[i] = a; N[i + 1] = b; N[i + 2] = d;
    U[i / 3 * 2] = (x + (abs(a) > abs(d) ? z : 0)) * 8; U[i / 3 * 2 + 1] = y * 8;
    color(c, x, y, z, b, d); K[i] = c.r; K[i + 1] = c.g; K[i + 2] = c.b;
  }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(N, 3)); G.setAttribute('uv', new THREE.BufferAttribute(U, 2)); G.setAttribute('color', new THREE.BufferAttribute(K, 3)); G.setIndex(I); return G;
}

// Weights from the distance to each allowed bone segment.
export function skin(G, segs, soft) {
  const p = G.attributes.position, si = new Uint16Array(p.count * 4), sw = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = segs.map(s => [s.i, s.side && x * s.side < -.005 && abs(x) > .01 ? 9 : cap(x, y, z, s.a, s.b, s.r)]).sort((a, b) => a[1] - b[1]).slice(0, 4); let t = 0;
    d.forEach((v, j) => { const w = max(0, 1 - (v[1] - d[0][1]) / soft) ** 2; si[i * 4 + j] = v[0]; sw[i * 4 + j] = w; t += w; }); for (let j = 0; j < 4; j++) sw[i * 4 + j] /= t;
  }
  G.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); G.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); return G;
}
