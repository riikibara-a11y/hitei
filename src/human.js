// The body: MakeHuman's CC0 base mesh, morphed on the CPU, with clothes and hair refitted to every shape.
// Units in the data are decimetres, y up, facing +z, the left side is +x.
import * as THREE from 'three';
const { abs, min, max, hypot, exp } = Math, clamp = THREE.MathUtils.clamp, smooth = THREE.MathUtils.smoothstep;
export const H = { ready: false };
const url = f => window.__A?.['char/' + f] || './char/' + f;
let bin; const TYPE = { u1: Uint8Array, u2: Uint16Array, i2: Int16Array, u4: Uint32Array, f4: Float32Array }, view = ([o, n, t]) => new TYPE[t](bin, o, n);
export async function loadHuman() {
  const [m, r] = await Promise.all([fetch(url('human.json')).then(r => r.json()), fetch(url('human.dat'))]);
  bin = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  H.n = m.n; H.base = view(m.base); H.bones = m.bones; H.ground = m.ground; H.tone = m.tone; H.ctex = m.ctex; H.skinI = view(m.skin.i); H.skinW = view(m.skin.w); const surf = e => ({ pos: view(e.pos), uv: view(e.uv), tri: view(e.tri) });
  H.body = surf(m.body); H.t = {}; for (const k in m.t) H.t[k] = m.t[k].map(view); H.fit = {}; for (const k in m.fit) { const f = m.fit[k]; H.fit[k] = { key: k, n: f.n, ref: view(f.ref), wt: view(f.wt), off: view(f.off), sc: f.sc, del: f.del ? view(f.del) : null, ...surf(f) }; }
  H.ready = true;
}
// ---- shape
const tri = v => ({ min: max(0, 1 - 2 * v), ave: 1 - abs(2 * v - 1), max: max(0, 2 * v - 1) });
const add = (P, n, w) => { const t = H.t[n]; if (!t || abs(w) < 1e-4) return; const [i, d] = t, k = w / 1000; for (let j = 0, q = 0; j < i.length; j++) { const a = i[j] * 3; P[a] += d[q++] * k; P[a + 1] += d[q++] * k; P[a + 2] += d[q++] * k; } };
export function morph(c) {
  const P = new Float32Array(H.base), g = c.body ? 'f' : 'm', mu = tri(c.muscle), we = tri(c.weight), old = c.age;
  for (const b in we) { for (const a in mu) add(P, `${g}.y.${a}.${b}`, mu[a] * we[b] * (1 - old)); add(P, `${g}.o.ave.${b}`, we[b] * old); }
  const ea = c.ea || 0, ef = min(c.ef || 0, 1 - ea); add(P, g + '.e.asi', ea); add(P, g + '.e.afr', ef); add(P, g + '.e.cau', 1 - ea - ef);
  add(P, `${g}.height${c.height < .5 ? '-' : '+'}`, abs(c.height * 2 - 1) * .55); add(P, g + '.ideal', .35); if (!c.body) add(P, 'shoulder-', .45);
  for (const k in c.m) { const v = c.m[k]; if (!v) continue; if (k.startsWith('h.')) add(P, k, max(0, v)); else add(P, k + (v < 0 ? '-' : '+'), abs(v)); } return P;
}
const at = (P, l) => { const o = [0, 0, 0]; for (const i of l) for (let a = 0; a < 3; a++) o[a] += P[i * 3 + a] / l.length; return o; };
export const joints = P => H.bones.map(([, , h, t]) => [at(P, h), at(P, t)]);
export function fitted(f, P) {
  const o = new Float32Array(f.n * 3), s = f.sc.map(([a, b, r], x) => a === b ? 1 : abs(P[a * 3 + x] - P[b * 3 + x]) / r), { ref, wt, off } = f;
  for (let i = 0; i < f.n * 3; i += 3) for (let x = 0; x < 3; x++) o[i + x] = P[ref[i] * 3 + x] * wt[i] + P[ref[i + 1] * 3 + x] * wt[i + 1] + P[ref[i + 2] * 3 + x] * wt[i + 2] + off[i + x] * s[x];
  return o;
}
// Bone weights of a garment come from the skin it hangs on.
function weights(f) {
  if (f.si) return; const n = f.n, si = f.si = new Uint16Array(n * 4), sw = f.sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const m = new Map(); for (let j = 0; j < 3; j++) { const r = f.ref[i * 3 + j] * 4, k = clamp(f.wt[i * 3 + j], 0, 1); for (let q = 0; q < 4; q++) { const w = H.skinW[r + q] * k; if (w) m.set(H.skinI[r + q], (m.get(H.skinI[r + q]) || 0) + w); } } const l = [...m].sort((a, b) => b[1] - a[1]).slice(0, 4), t = l.reduce((a, b) => a + b[1], 0) || 1; l.forEach(([b, w], q) => { si[i * 4 + q] = b; sw[i * 4 + q] = w / t; }); if (!l.length) sw[i * 4] = 1; }
}
let bodySW; const bodyWeights = () => bodySW ||= Float32Array.from(H.skinW, v => v / 255);
export function normals(V, e, T = e.tri) {
  const N = new Float32Array(V.length), p = e.pos; for (let i = 0; i < T.length; i += 3) { const a = p[T[i]] * 3, b = p[T[i + 1]] * 3, c = p[T[i + 2]] * 3, ux = V[b] - V[a], uy = V[b + 1] - V[a + 1], uz = V[b + 2] - V[a + 2], vx = V[c] - V[a], vy = V[c + 1] - V[a + 1], vz = V[c + 2] - V[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const q of [a, b, c]) { N[q] += x; N[q + 1] += y; N[q + 2] += z; } }
  for (let i = 0; i < N.length; i += 3) { const l = hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; } return N;
}
const pickN = (src, pos, w, k = 1) => { const o = new Float32Array(pos.length * w); for (let i = 0; i < pos.length; i++) for (let x = 0; x < w; x++) o[i * w + x] = src[pos[i] * w + x] * k; return o; };
const F32 = (a, n) => new THREE.BufferAttribute(a, n);
const FACE = ['x.blink', 'x.open', 'x.smile', 'x.fear'];
let faceD; const faceDelta = () => faceD ||= FACE.map(k => { const d = new Float32Array(H.n * 3); add(d, k, 1); return d; });
// Turn per-vertex positions into a skinned geometry in metres, standing on y = 0.
function geometry(V, N, e, si, sw, dy, idx, deltas) {
  const g = new THREE.BufferGeometry(), P = pickN(V, e.pos, 3, .1); for (let i = 1; i < P.length; i += 3) P[i] += dy; const I = new Uint16Array(e.pos.length * 4); for (let i = 0; i < e.pos.length; i++) for (let q = 0; q < 4; q++) I[i * 4 + q] = si[e.pos[i] * 4 + q];
  g.setAttribute('position', F32(P, 3)); g.setAttribute('normal', F32(pickN(N, e.pos, 3), 3)); g.setAttribute('uv', F32(e.uv, 2)); g.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); g.setAttribute('skinWeight', F32(pickN(sw, e.pos, 4), 4)); g.setIndex(new THREE.BufferAttribute(idx || e.tri, 1));
  if (deltas) { g.morphTargetsRelative = true; g.morphAttributes.position = deltas.map(d => F32(pickN(d, e.pos, 3, .1), 3)); } return g;
}
export const garment = (f, P, dy, { face = false, V = fitted(f, P) } = {}) => {
  weights(f); let ds; if (face) ds = faceDelta().map(d => { const o = new Float32Array(f.n * 3); for (let i = 0; i < f.n * 3; i++) { const j = i / 3 | 0, x = i % 3; for (let q = 0; q < 3; q++) o[i] += d[f.ref[j * 3 + q] * 3 + x] * f.wt[j * 3 + q]; } return o; });
  return geometry(V, normals(V, f), f, f.si, f.sw, dy, null, ds);
};
// Skin under clothes is left out so it can never poke through. Suits share one list for the whole outfit: cut it at the hems.
const yOf = f => { if (f.y) return f.y; const v = fitted(f, H.base); let lo = 99, hi = -99; for (let i = 1; i < v.length; i += 3) { lo = min(lo, v[i]); hi = max(hi, v[i]); } return f.y = [lo, hi]; };
const hides = f => { if (f.hid) return f.hid; const [lo, hi] = yOf(f), kind = f.key.split('.')[0], B = H.base; return f.hid = (f.del ? [...f.del] : []).filter(i => { const x = abs(B[i * 3]), y = B[i * 3 + 1]; return kind === 'top' ? y > lo + .45 : kind === 'low' ? x < 3.1 && y < hi - .4 && y > lo + .4 : true; }); };
const bodyCache = new Map();
function bodyIndex(fits) {
  const key = fits.map(f => f.key).join(); if (bodyCache.has(key)) return bodyCache.get(key); const off = new Uint8Array(H.n); for (const f of fits) for (const i of hides(f)) off[i] = 1;
  const { pos, tri: T } = H.body, a = [], h = []; for (let i = 0; i < T.length; i += 3) { const v = [pos[T[i]], pos[T[i + 1]], pos[T[i + 2]]]; if (v.every(q => off[q])) continue; const y = min(...v.map(q => H.base[q * 3 + 1])), x = max(...v.map(q => abs(H.base[q * 3]))); (y > 5.55 && x < 1.1 ? h : a).push(T[i], T[i + 1], T[i + 2]); }
  const r = { idx: Uint16Array.from([...a, ...h]), rest: a.length }; bodyCache.set(key, r); return r;
}
export function bodyGeometry(P, dy, fits) {
  const e = H.body, N = normals(P, e), { idx, rest } = bodyIndex(fits), g = geometry(P, N, e, H.skinI, bodyWeights(), dy, idx, faceDelta()); g.userData.rest = rest; H.bp ||= pickN(H.base, e.pos, 3); g.setAttribute('bp', F32(H.bp, 3));
  if (!H.lip) { const s = new Float32Array(H.n); for (const k of ['ulip+', 'llip+']) { const [i, d] = H.t[k]; let top = 0; for (let j = 0; j < d.length; j++) top = max(top, abs(d[j])); for (let j = 0; j < i.length; j++) s[i[j]] = max(s[i[j]], smooth(hypot(d[j * 3], d[j * 3 + 1], d[j * 3 + 2]) / top, .16, .42)); } H.lip = pickN(s, e.pos, 1); } g.setAttribute('lip', F32(H.lip, 1)); return { g, N };
}
export const lowest = (V, from = 1e9) => { let y = from; for (let i = 1; i < V.length; i += 3) y = min(y, V[i]); return y; };
// ---- short hair and beards: thin shells over the skin, thinning out towards the tips
const S = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
const G = (x, y, z, X, Y, Z, r) => exp(-((abs(x) - X) ** 2 + (y - Y) ** 2 + (z - Z) ** 2) / (r * r));
export const REGION = {
  moustache: (x, y, z) => { const t = min(1.4, abs(x) / .37), k = t * t; return S(1.06, .9, t) * S(6.70 - .13 * k, 6.735 - .12 * k, y) * S(6.885 - .15 * k, 6.835 - .15 * k, y) * S(1.2, 1.35, z); },
  chin: (x, y, z) => S(.34, .22, abs(x)) * S(6.50, 6.46, y) * S(6.02, 6.16, y) * S(.8, 1.1, z),
  soul: (x, y, z) => S(.10, .05, abs(x)) * S(6.51, 6.47, y) * S(6.3, 6.34, y) * S(1.2, 1.4, z),
  cheeks: (x, y, z) => { const a = abs(x), up = 6.50 + .62 * S(.34, .78, a); return S(up + .05, up - .05, y) * S(5.98, 6.18, y + (1 - S(.5, 1.05, z)) * .12) * S(.36, .52, z) * S(.2, .32, a + (y < 6.45 ? .3 : 0)); },
  scalp: (x, y, z) => { const a = abs(x), line = z > 1.0 ? 7.98 - .05 * S(.3, 0, a) + .1 * S(.25, .5, a) * S(.72, .5, a) : z > .72 ? 7.55 + S(.72, 1.0, z) * .43 : z > .5 ? 7.02 + S(.5, .72, z) * .53 : z > .22 ? 7.42 : 6.62 + S(-.02, .22, z) * .8; return S(line - .05, line + .1, y) * (z > .5 && z < .78 && y < 7.45 ? S(.5, .56, z) * .9 : 1); }
};
const BEARD = { moustache: ['moustache'], goatee: ['moustache', 'chin'], soul: ['soul'], chinstrap: ['cheeks', 'chin'], full: ['moustache', 'chin', 'cheeks'], buzz: ['scalp'] };
const shellCache = {};
function shellMap(kind) {
  return shellCache[kind] ||= (() => { const e = H.body, B = H.base, m = new Float32Array(e.pos.length); for (let i = 0; i < m.length; i++) { const j = e.pos[i] * 3; for (const r of BEARD[kind]) m[i] = max(m[i], REGION[r](B[j], B[j + 1], B[j + 2])); } const T = []; const hit = (x, y, z) => BEARD[kind].some(r => REGION[r](x, y, z) > .01), mix = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [.5, .5, 0], [0, .5, .5], [.5, 0, .5], [.34, .33, .33]]; for (let i = 0; i < e.tri.length; i += 3) { const v = [0, 1, 2].map(q => e.pos[e.tri[i + q]] * 3); if (B[v[0] + 1] < 5.8) continue; if (mix.some(w => hit(...[0, 1, 2].map(a => w[0] * B[v[0] + a] + w[1] * B[v[1] + a] + w[2] * B[v[2] + a])))) T.push(e.tri[i], e.tri[i + 1], e.tri[i + 2]); } const used = [...new Set(T)], re = new Map(used.map((v, i) => [v, i])); return { used, T: T.map(v => re.get(v)), m }; })();
}
export function shells(kind, P, N, dy, len, layers, chin = false) {
  const { used, T, m } = shellMap(kind), e = H.body, n = used.length, g = new THREE.BufferGeometry(), pos = new Float32Array(n * layers * 3), nor = new Float32Array(n * layers * 3), uv = new Float32Array(n * layers * 2), si = new Uint16Array(n * layers * 4), sw = new Float32Array(n * layers * 4), sh = new Float32Array(n * layers * 2), bp = new Float32Array(n * layers * 3), idx = new Uint32Array(T.length * layers), W = bodyWeights(), D = faceDelta(), mo = D.map(() => new Float32Array(n * layers * 3)), beard = kind !== 'buzz';
  for (let l = 0; l < layers; l++) { const h = (l + 1) / layers; for (let i = 0; i < n; i++) { const v = used[i], q = e.pos[v], o = l * n + i, L = len * h * (.45 + .55 * m[v]) * (chin ? .16 + .84 * S(.72, .2, abs(H.base[q * 3])) * S(6.62, 6.4, H.base[q * 3 + 1]) : 1); for (let x = 0; x < 3; x++) { bp[o * 3 + x] = H.base[q * 3 + x]; pos[o * 3 + x] = (P[q * 3 + x] + N[q * 3 + x] * L * (beard ? .55 : 1)) * .1; nor[o * 3 + x] = N[q * 3 + x]; for (let k = 0; k < D.length; k++) mo[k][o * 3 + x] = D[k][q * 3 + x] * .1; } pos[o * 3 + 1] += dy - (beard ? L * h * (chin ? .13 : .085) : L * h * .02); uv[o * 2] = e.uv[v * 2]; uv[o * 2 + 1] = e.uv[v * 2 + 1]; for (let k = 0; k < 4; k++) { si[o * 4 + k] = H.skinI[q * 4 + k]; sw[o * 4 + k] = W[q * 4 + k]; } sh[o * 2] = h; sh[o * 2 + 1] = m[v]; } for (let i = 0; i < T.length; i++) idx[l * T.length + i] = T[i] + l * n; }
  g.setAttribute('position', F32(pos, 3)); g.setAttribute('normal', F32(nor, 3)); g.setAttribute('uv', F32(uv, 2)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', F32(sw, 4)); g.setAttribute('sh', F32(sh, 2)); g.setAttribute('bp', F32(bp, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.morphTargetsRelative = true; g.morphAttributes.position = mo.map(a => F32(a, 3)); return g;
}
// A cap of skin lifted off the head: woollen hats, headscarves.
export const REGION_GLSL = `float S(float a,float b,float x){float t=clamp((x-a)/(b-a),0.,1.);return t*t*(3.-2.*t);}
float rMous(vec3 p){float t=min(1.4,abs(p.x)/.37),k=t*t;return S(1.06,.9,t)*S(6.70-.13*k,6.735-.12*k,p.y)*S(6.885-.15*k,6.835-.15*k,p.y)*S(1.2,1.35,p.z);}
float rChin(vec3 p){return S(.34,.22,abs(p.x))*S(6.50,6.46,p.y)*S(6.02,6.16,p.y)*S(.8,1.1,p.z);}
float rSoul(vec3 p){return S(.10,.05,abs(p.x))*S(6.51,6.47,p.y)*S(6.3,6.34,p.y)*S(1.2,1.4,p.z);}
float rCheek(vec3 p){float a=abs(p.x),u=6.50+.62*S(.34,.78,a);return S(u+.05,u-.05,p.y)*S(5.98,6.18,p.y+(1.-S(.5,1.05,p.z))*.12)*S(.36,.52,p.z)*S(.2,.32,a+(p.y<6.45?.3:0.));}
float rScalp(vec3 p){float a=abs(p.x),z=p.z,l=z>1.?7.98-.05*S(.3,0.,a)+.1*S(.25,.5,a)*S(.72,.5,a):z>.72?7.55+S(.72,1.,z)*.43:z>.5?7.02+S(.5,.72,z)*.53:z>.22?7.42:6.62+S(-.02,.22,z)*.8;return S(l-.05,l+.1,p.y);}`;
export function lifted(test, lift, P, N, dy) {
  const e = H.body, B = H.base, T = []; const ok = e.pos.length, keep = new Uint8Array(ok); for (let i = 0; i < ok; i++) { const j = e.pos[i] * 3; keep[i] = test(B[j], B[j + 1], B[j + 2]) ? 1 : 0; } for (let i = 0; i < e.tri.length; i += 3) if (keep[e.tri[i]] && keep[e.tri[i + 1]] && keep[e.tri[i + 2]]) T.push(e.tri[i], e.tri[i + 1], e.tri[i + 2]);
  // Smooth out ears and brow so cloth lies over them.
  const V = new Float32Array(P), near = new Map(); for (let i = 0; i < T.length; i += 3) for (let a = 0; a < 3; a++) { const p = e.pos[T[i + a]], q = e.pos[T[i + (a + 1) % 3]]; (near.get(p) || near.set(p, new Set()).get(p)).add(q); (near.get(q) || near.set(q, new Set()).get(q)).add(p); }
  for (const p of near.keys()) { const j = p * 3, l = lift(B[j], B[j + 1], B[j + 2]); for (let x = 0; x < 3; x++) V[j + x] += N[j + x] * l; }
  for (let k = 0; k < 14; k++) for (const [p, s] of near) { if (s.size < 4) continue; let a = 0, b = 0, c = 0; for (const q of s) { a += V[q * 3]; b += V[q * 3 + 1]; c += V[q * 3 + 2]; } const j = p * 3, n = s.size; const nx = a / n, ny = b / n, nz = c / n, out = (nx - P[j]) * N[j] + (ny - P[j + 1]) * N[j + 1] + (nz - P[j + 2]) * N[j + 2]; if (out > .035) { V[j] = nx; V[j + 1] = ny; V[j + 2] = nz; } }
  const f = { pos: e.pos, tri: Uint16Array.from(T), uv: e.uv }; const g = geometry(V, normals(V, f), f, H.skinI, bodyWeights(), dy, f.tri); g.setAttribute('bp', F32(H.bp, 3)); return g;
}
export const nearest = (x, y, z) => { const B = H.base; let b = 0, d = 1e9; const seen = H.body.pos; for (let i = 0; i < seen.length; i++) { const j = seen[i] * 3, q = (B[j] - x) ** 2 + (B[j + 1] - y) ** 2 + (B[j + 2] - z) ** 2; if (q < d) { d = q; b = seen[i]; } } return b; };
