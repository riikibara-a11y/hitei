import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTex, canvas } from './textures.js';
import { buildFlats, FLATS } from './flats.js';
import { buildFour } from './four.js';
import { buildGround } from './ground.js';
export const H = 2.8, W = 1.2, END = -20, BRANCH = -17.6, ALC = 4.2, NEWZ = -6.5;

export function buildWorld(scene, T, rawBox) {
  // Each floor has its own group and colliders; the lift belongs to all of them.
  const root = scene, halls = { 7: new THREE.Group(), 4: new THREE.Group(), 0: new THREE.Group() }, cols = { 7: [], 4: [], 0: [] }; let bag = cols[7]; const addBox = (...a) => { const c = rawBox(...a); bag?.push(c); return c; }; root.add(halls[7], halls[4], halls[0]); scene = halls[7];
  const std = o => new THREE.MeshStandardMaterial(o), V = THREE.Vector2;
  const gloss = new THREE.CanvasTexture(canvas(4, 64, (g, w, h) => { g.fillStyle = 'rgb(0,225,0)'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgb(0,95,0)'; g.fillRect(0, h / 2, w, h / 2); })); gloss.wrapS = THREE.RepeatWrapping;
  const M = {
    wall: std({ map: T.wall, normalMap: T.wallN, normalScale: new V(.5, .5), roughnessMap: gloss }),
    floor: std({ map: T.floor, normalMap: T.floorN, normalScale: new V(.25, .25), roughness: .38 }),
    ceil: std({ map: T.ceiling, normalMap: T.ceilingN, roughness: .95, color: '#b9b4a6' }),
    wood: std({ map: T.wood, normalMap: T.woodN, normalScale: new V(.4, .4), roughness: .36 }),
    steel: std({ map: T.steel, normalMap: T.steelN, normalScale: new V(.3, .3), roughness: .55, metalness: .55, color: '#85888a' }),
    door: std({ map: T.door, normalMap: T.doorN, normalScale: new V(.8, .8), roughness: .45 }),
    trim: std({ color: '#2f1a0f', roughness: .5 }), brass: std({ color: '#b08a45', roughness: .32, metalness: .9 }),
    black: new THREE.MeshBasicMaterial({ color: 0 }), dark: std({ color: '#191715', roughness: .7 }),
    pipe: std({ color: '#a39a80', roughness: .6 }), white: std({ color: '#c9c3ae', roughness: .55 }), glass: std({ color: '#91a39a', roughness: .1, transparent: true, opacity: .22 })
  };
  const add = (geo, mat, x, y, z, parent = scene, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  const box = (w, h, d, mat, x, y, z, parent, ry) => {
    const g = new THREE.BoxGeometry(w, h, d);
    if (mat === M.steel) { const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (x + (Math.abs(n.getX(i)) > .5 ? p.getZ(i) : p.getX(i))) / .9, (y + (Math.abs(n.getY(i)) > .5 ? p.getZ(i) : p.getY(i))) / 2); }
    return add(g, mat, x, y, z, parent, ry);
  };
  const rbox = (w, h, d, mat, x, y, z, parent, ry, r = .012) => add(new RoundedBoxGeometry(w, h, d, 2, r), mat, x, y, z, parent, ry);
  // Plane whose UVs are in metres, so neighbouring pieces line up.
  const quad = (w, h, mat, scale, u0 = 0, v0 = 0) => { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (u0 + uv.getX(i) * w) / scale, (v0 + uv.getY(i) * h) / scale); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; scene.add(m); return m; };
  const wall = (len, x, z, ry, u0 = 0, y0 = 0, h = H) => { const m = quad(len, h, M.wall, H, u0, y0); m.position.set(x, y0 + h / 2, z); m.rotation.y = ry; if (y0 === 0) { const s = box(len, .1, .025, M.trim, x, .05, z); s.rotation.y = ry; } return m; };
  const F = -.3, P = Math.PI / 2;
  // Corridor sides, cut where a flat can be entered.
  const spans = (side, zFar) => { const holes = FLATS.filter(f => f.side === side).map(f => f.z).sort((a, b) => b - a), out = []; let from = F; for (const z of holes) { out.push([from, z + .47]); from = z - .47; } out.push([from, zFar]); return { out, holes }; };
  const sides = [[-1, END], [1, BRANCH]].map(([side, far]) => ({ side, ...spans(side, far) }));
  for (const { side, out, holes } of sides) { const u = (a, b) => side < 0 ? F - a : .7 + b - BRANCH; for (const [a, b] of out) wall(a - b, side * W, (a + b) / 2, -side * P, u(a, b)); for (const z of holes) wall(.94, side * W, z, -side * P, u(z + .47, z - .47), 2.1, .7); }
  wall(ALC + W, (ALC - W) / 2, END, 0); wall(ALC - W, (ALC + W) / 2, BRANCH, Math.PI, .4); wall(BRANCH - END, ALC, (BRANCH + END) / 2, -P, .9);
  wall(.6, -.9, F, Math.PI); wall(.6, .9, F, Math.PI, 1.8); wall(1.2, 0, F, Math.PI, .6, 2.1, .7);
  for (const [mat, y, r, s] of [[M.floor, 0, -P, 2], [M.ceil, H, P, 2.6]]) { const a = quad(2 * W, F - END, mat, s); a.rotation.x = r; a.position.set(0, y, (F + END) / 2); const b = quad(ALC - W, BRANCH - END, mat, s, 2.4, .3); b.rotation.x = r; b.position.set((ALC + W) / 2, y, (BRANCH + END) / 2); }
  // Soft contact shading where walls meet floor and ceiling.
  const aoT = new THREE.CanvasTexture(canvas(4, 128, (g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, 'rgba(0,0,0,0)'); l.addColorStop(1, 'rgba(0,0,0,.62)'); g.fillStyle = l; g.fillRect(0, 0, w, h); }));
  const aoM = new THREE.MeshBasicMaterial({ map: aoT, transparent: true, depthWrite: false });
  const ao = (len, x, y, z, rx, ry, d = .55) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(len, d), aoM); m.rotation.set(rx, ry, 0, 'YXZ'); m.position.set(x, y, z); scene.add(m); };
  const L = F - END, zc = (F + END) / 2, R = F - BRANCH, rc = (F + BRANCH) / 2;
  ao(L, -W + .275, .004, zc, -P, -P); ao(R, W - .275, .004, rc, -P, P); ao(L, -W + .275, H - .004, zc, P, -P + Math.PI); ao(R, W - .275, H - .004, rc, P, P + Math.PI);
  for (const { side, out } of sides) for (const [a, b] of out) ao(a - b, side * (W - .004), .28, (a + b) / 2, 0, -side * P); ao(ALC + W, (ALC - W) / 2, .28, END + .004, 0, 0);
  const cb = (x1, y1, z1, x2, y2, z2) => addBox((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2, Math.abs(x2 - x1) / 2, Math.abs(y2 - y1) / 2, Math.abs(z2 - z1) / 2);
  bag = null; cb(-9, -.4, 4, 9, 0, -24); bag = cols[7]; for (const { side, out } of sides) for (const [a, b] of out) cb(side * W, 0, a, side * (W + .15), 3, b); cb(-W, 0, END - .3, ALC, 3, END); cb(W, 0, BRANCH, ALC, 3, BRANCH + .3); cb(ALC, 0, END, ALC + .3, 3, BRANCH);
  bag = null; cb(-W, 0, F, -.55, 3, 0); cb(.55, 0, F, W, 3, 0); cb(-1.4, 0, 0, -1, 3, 2.3); cb(1, 0, 0, 1.4, 3, 2.3); cb(-1, 0, 2, 1, 3, 2.3); bag = cols[7];
  // Apartment doors
  const plate = (txt, w, h, size, bg = '#23201b', fg = '#e3cf9b') => std({ map: canvasTex(256, 256 * h / w | 0, (g, a, b) => { g.fillStyle = bg; g.fillRect(0, 0, a, b); g.fillStyle = fg; g.font = `700 ${size}px "PT Sans", Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, a / 2, b / 2 + 4); }), roughness: .4 });
  const doorUV = new THREE.PlaneGeometry(.94, 2.08);
  const aptDoor = (side, z, no, name) => {
    const g = new THREE.Group(); g.position.set(side * W, 0, z); g.rotation.y = -side * P; scene.add(g);
    const back = add(new THREE.PlaneGeometry(.96, 2.1), M.black, 0, 1.05, .006, g);
    const hinge = new THREE.Group(); hinge.position.set(-.47, 1.04, .03); g.add(hinge);
    box(.94, 2.08, .04, M.trim, .47, 0, 0, hinge); add(doorUV, M.door, .47, 0, .0215, hinge);
    box(.09, 2.2, .1, M.trim, -.525, 1.1, .04, g); box(.09, 2.2, .1, M.trim, .525, 1.1, .04, g); box(1.14, .1, .1, M.trim, 0, 2.15, .04, g); box(1, .03, .12, M.floor, 0, .015, .05, g);
    if (no) add(new THREE.PlaneGeometry(.12, .12), plate(no, 1, 1, 150), .47, .62, .024, hinge);
    if (name) { rbox(.2, .07, .012, M.brass, .74, 1.52, .01, g); add(new THREE.PlaneGeometry(.18, .052), plate(name, .18, .052, 50, '#c9b27a', '#1f1810'), .74, 1.52, .018, g); }
    rbox(.07, .1, .025, M.white, .74, 1.36, .012, g); add(new THREE.CylinderGeometry(.014, .014, .02, 12).rotateX(P), M.dark, .74, 1.36, .028, g);
    if (FLATS.some(f => f.no === no)) { back.visible = false; const b = add(doorUV, M.door, .47, 0, -.0215, hinge, Math.PI); b.scale.x = -1; b.material = inner; for (const x of [-1, 1]) box(.05, 2.12, .2, M.trim, x * .495, 1.06, -.08, g); box(1.04, .05, .2, M.trim, 0, 2.115, -.08, g); for (const sx of [1, -1]) box(.1, .02, .03, M.brass, .86, -.06, sx * .045, hinge); }
    return { g, hinge, back };
  };
  const inner = M.door.clone(); inner.side = THREE.DoubleSide; const doors = {};
  const hides = [], hide = (at, label, set) => hides.push({ at, label, set, hide: true, k: 0, pos: at.getWorldPosition(new THREE.Vector3()) });
  const mat = (side, z, c) => { const m = box(.4, .018, .66, std({ color: c, roughness: 1 }), side * .93, .01, z); m.rotation.y = .04 * side; hide(m, 'Paspasın altına bak', k => { m.rotation.z = side * k * .75; m.position.y = .01 + k * .12; }); };
  const shoe = (x, z, ry, c) => { const g = new THREE.Group(), m = std({ color: c, roughness: .5 }); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g); const s = new THREE.SphereGeometry(1, 14, 10); const toe = add(s, m, 0, .035, .07, g); toe.scale.set(.048, .038, .085); const heel = add(s, m, 0, .05, -.05, g); heel.scale.set(.042, .055, .07); const hole = add(s, M.black, 0, .088, -.045, g); hole.scale.set(.028, .02, .045); rbox(.09, .016, .28, M.dark, 0, .008, .01, g); return g; };
  const pair = (side, z, c) => { const a = shoe(side * .98, z, -side * P + .1, c); shoe(side * .97, z + .13, -side * P - .16, c); a.updateMatrixWorld(); hide(a, 'Ayakkabının içine bak', k => { a.rotation.z = k * .7; a.position.y = k * .08; }); };
  for (const [sd, z, no, nm] of [[-1, -4, '31', 'AYDIN'], [1, -6, '32', 'KORKMAZ'], [-1, -9.2, '33', 'TEZEL'], [1, -11.4, '34', ''], [-1, -14.4, '35', 'SAYGIN']]) doors[no] = aptDoor(sd, z, no, nm);
  mat(-1, -4, '#4b3a26'); mat(1, -6, '#3c4430'); mat(-1, -9.2, '#5a2822'); mat(-1, -14.4, '#37342e');
  pair(-1, -4.75, '#2b1a12'); pair(1, -5.2, '#17181b'); pair(1, -4.9, '#6b2c26'); pair(-1, -13.6, '#3a3632');
  const extra = aptDoor(-1, NEWZ, '', ''); extra.g.visible = false;
  // Painting that hides the place of the sixth door
  const painting = new THREE.Group(); scene.add(painting); painting.position.set(-W + .02, 1.62, NEWZ); painting.rotation.y = P;
  rbox(1.0, .78, .04, M.brass, 0, 0, 0, painting); add(new THREE.PlaneGeometry(.88, .66), std({ map: T.painting, roughness: .55 }), 0, 0, .022, painting);
  // Rug, pipes, radiator, plant, extinguisher, stairs door
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 5.6), std({ map: T.rug, normalMap: T.rugN, roughness: 1 })); rug.rotation.x = -P; rug.position.set(.02, .008, -9.4); rug.receiveShadow = true; scene.add(rug);
  for (const [x, y, r] of [[1.08, 2.66, .035], [1.0, 2.7, .018]]) { const p = add(new THREE.CylinderGeometry(r, r, R, 12).rotateX(P), M.pipe, x, y, rc); p.castShadow = false; }
  for (let z = -2; z > BRANCH; z -= 3) box(.16, .03, .03, M.dark, 1.08, 2.7, z);
  const rad = new THREE.Group(); rad.position.set(1.12, 0, -14.6); scene.add(rad); for (let i = 0; i < 12; i++) rbox(.09, .6, .055, M.white, 0, .45, i * .07 - .4, rad, 0, .02); cb(1.05, 0, -14.1, 1.2, .8, -15.1);
  const plant = new THREE.Group(); plant.position.set(-.86, 0, -19.55); scene.add(plant); add(new THREE.CylinderGeometry(.19, .14, .32, 20), std({ color: '#7b3f28', roughness: .8 }), 0, .16, 0, plant); add(new THREE.CylinderGeometry(.17, .17, .01, 20), M.dark, 0, .31, 0, plant);
  const leaf = new THREE.Shape(); leaf.moveTo(0, 0); leaf.quadraticCurveTo(.09, .3, 0, .75); leaf.quadraticCurveTo(-.09, .3, 0, 0); const lg = new THREE.ShapeGeometry(leaf, 8), lp = lg.attributes.position; for (let i = 0; i < lp.count; i++) lp.setZ(i, lp.getY(i) ** 2 * .55); lg.computeVertexNormals();
  const lm = std({ color: '#3d4a2a', roughness: .7, side: THREE.DoubleSide }); for (let i = 0; i < 15; i++) { const l = add(lg, lm, 0, .3, 0, plant, i * 2.4); l.scale.setScalar(.75 + (i % 4) * .16); }
  cb(-1.1, 0, -19.8, -.62, 1, -19.3);
  const ext = new THREE.Group(); ext.position.set(1.1, .95, -1.5); scene.add(ext); add(new THREE.CapsuleGeometry(.07, .34, 6, 18), std({ color: '#8e1d17', roughness: .35 }), 0, 0, 0, ext); box(.05, .06, .1, M.dark, 0, .28, 0, ext); add(new THREE.TorusGeometry(.09, .012, 8, 18, 2.6), M.dark, -.02, .2, .05, ext, P);
  // Stair-light buttons: glowing, and only good for a short while.
  const otomat = [[-W, -1.55, 1], [W, -8.7, -1], [-W, -16.2, 1], [2.4, BRANCH, 0]].map(([x, z, k]) => { const g = new THREE.Group(); g.position.set(x, 1.22, z); g.rotation.y = k ? k * P : Math.PI; scene.add(g); rbox(.1, .1, .02, M.white, 0, 0, .01, g); const m = std({ color: '#5a2408', emissive: '#ff7a1e', emissiveIntensity: 2.2, roughness: .4 }), b = add(new THREE.CylinderGeometry(.022, .022, .014, 20).rotateX(P), m, 0, 0, .026, g); return { g, m, b, pos: new THREE.Vector3(x, 1.22, z) }; });
  const flats = buildFlats({ scene, T, M, std, add, box, rbox, addBox, doors, H, W });
  // Floor sign opposite the elevator exit
  add(new THREE.PlaneGeometry(.62, .3), std({ map: canvasTex(620, 300, (g, w, h) => { g.fillStyle = '#1f3a4a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#d9d2bd'; g.lineWidth = 6; g.strokeRect(14, 14, w - 28, h - 28); g.fillStyle = '#d9d2bd'; g.textAlign = 'center'; g.font = '700 130px "PT Sans", Arial'; g.fillText('7. KAT', w / 2, 150); g.font = '400 68px "PT Sans", Arial'; g.fillText('Daire 31 – 35', w / 2, 240); }), roughness: .35 }), -W + .006, 1.75, -2.3, scene, P);
  // Fuse box
  const fuse = new THREE.Group(); fuse.position.set(ALC - .07, 1.45, (BRANCH + END) / 2); fuse.rotation.y = -P; scene.add(fuse);
  box(.62, .82, .12, std({ color: '#59605a', roughness: .5, metalness: .4 }), 0, 0, 0, fuse); box(.54, .74, .02, M.dark, 0, 0, .06, fuse);
  for (let r = 0; r < 2; r++) for (let i = 0; i < 5; i++) { add(new THREE.CylinderGeometry(.032, .036, .05, 16).rotateX(P), M.white, -.2 + i * .1, .24 - r * .13, .09, fuse); }
  const fuses = [-.1, 0, .1].map(x => { const f = add(new THREE.CylinderGeometry(.024, .024, .07, 16).rotateX(P), std({ color: '#b9782a', roughness: .3 }), x, .11, .11, fuse); f.visible = false; return f; }); for (const x of [-.1, 0, .1]) add(new THREE.CylinderGeometry(.034, .034, .012, 16).rotateX(P), M.black, x, .11, .085, fuse);
  const lidH = new THREE.Group(); lidH.position.set(-.31, 0, .07); lidH.rotation.y = -1.95; fuse.add(lidH); box(.6, .8, .015, std({ color: '#59605a', roughness: .5, metalness: .4 }), .3, 0, 0, lidH);
  const lever = new THREE.Group(); lever.position.set(0, -.14, .08); lever.rotation.x = .9; fuse.add(lever); box(.05, .2, .03, M.dark, 0, .1, 0, lever); add(new THREE.SphereGeometry(.035, 16, 12), std({ color: '#a32018', roughness: .35 }), 0, .21, 0, lever);
  const led = add(new THREE.SphereGeometry(.013, 10, 8), new THREE.MeshBasicMaterial({ color: '#ff3a20' }), .2, -.28, .08, fuse);
  for (const x of [-.12, .05, .16]) { const c = add(new THREE.CylinderGeometry(.012, .012, H - 1.86, 8), M.dark, x, .41 + (H - 1.86) / 2, 0, fuse); c.castShadow = false; }
  // Ceiling lamps
  const lamps = [[0, -3], [0, -8], [0, -13], [0, -18.6], [3, -18.8]].map(([x, z]) => { const m = std({ color: '#d8ceb0', emissive: '#ffcf87', emissiveIntensity: 0, roughness: .4 }); const d = add(new THREE.SphereGeometry(.15, 24, 10, 0, 7, P, P), m, x, H - .03, z); d.castShadow = false; add(new THREE.CylinderGeometry(.17, .17, .03, 24), M.brass, x, H - .015, z).castShadow = false; const l = new THREE.PointLight('#ffc27a', 0, 8.5, 1.7); l.position.set(x, H - .38, z); scene.add(l); return { m, l, set(v) { m.emissiveIntensity = v * 1.5; l.intensity = v * 2.7; } }; });
  scene = halls[4]; bag = cols[4]; const four = buildFour({ hall: halls[4], T, M, std, add, box, rbox, addBox }); scene = halls[0]; bag = cols[0]; const ground = buildGround({ hall: halls[0], T, M, std, add, box, rbox, addBox }); scene = root; bag = null; for (const c of [...cols[4], ...cols[0]]) c.setEnabled(false);
  // Elevator cabin
  const cab = new THREE.Group(); scene.add(cab);
  const panel = (w, h, x, y, z, ry) => { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 1.4 + x * .3 + z * .4, (y - h / 2 + uv.getY(i) * h) / 2.4); return add(g, M.wood, x, y, z, cab, ry); };
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { panel(.64, 2.2, s, 1.2, .335 + i * .665, -s * P); if (i) box(.014, 2.2, .02, M.brass, s * .995, 1.2, i * .665 + .003, cab); }
  panel(2, 1.0, 0, .5, 2, Math.PI); panel(2, .4, 0, 2.2, 2, Math.PI);
  for (const s of [-1, 1]) { panel(.16, 1.0, s * .92, 1.5, 1.999, Math.PI); box(.45, 2.4, .06, M.steel, s * .775, 1.2, .03, cab); }
  box(1.1, .3, .06, M.steel, 0, 2.25, .03, cab);
  const lino = add(new THREE.PlaneGeometry(2, 2.3), std({ map: T.floor, color: '#5c4c42', roughness: .5 }), 0, .003, .85, cab); lino.rotation.x = -P;
  const cc = add(new THREE.PlaneGeometry(2, 2.1), M.steel, 0, 2.4, 1, cab); cc.rotation.x = P;
  for (const s of [-1, 1]) { const r = add(new THREE.CylinderGeometry(.018, .018, 1.7, 12).rotateX(P), M.brass, s * .93, .95, 1, cab); r.castShadow = false; for (const z of [.3, 1.7]) box(.07, .02, .02, M.brass, s * .965, .95, z, cab); }
  const br = add(new THREE.CylinderGeometry(.018, .018, 1.7, 12).rotateZ(P), M.brass, 0, .95, 1.93, cab); br.castShadow = false;
  const cabGlow = std({ color: '#000', emissive: '#ffe0a8', emissiveIntensity: 1.1 }); box(.9, .03, .5, cabGlow, 0, 2.385, 1, cab).castShadow = false;
  for (const z of [.74, 1.26]) box(.96, .05, .03, M.brass, 0, 2.38, z, cab).castShadow = false;
  const cabLight = new THREE.PointLight('#ffd596', 5, 7, 1.7); cabLight.position.set(0, 2.2, 1); cabLight.castShadow = true; cabLight.shadow.mapSize.set(512, 512); cabLight.shadow.bias = -.002; cabLight.shadow.normalBias = .03; cabLight.shadow.radius = 4; scene.add(cabLight);
  // Mirror
  const mirror = new Reflector(new THREE.PlaneGeometry(1.68, 1), { textureWidth: 1024, textureHeight: 610, color: '#6c6f69', multisample: 2 }); mirror.position.set(0, 1.5, 1.985); mirror.rotation.y = Math.PI; scene.add(mirror);
  for (const y of [.99, 2.01]) box(1.74, .03, .03, M.brass, 0, y, 1.985, cab);
  const smear = add(new THREE.PlaneGeometry(1.68, 1), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: canvasTex(512, 300, (g, w, h) => { for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(18,14,8,${Math.random() * .3})`; const e = Math.random() < .5 ? Math.random() * 40 : w - Math.random() * 40; g.beginPath(); g.arc(e, Math.random() * h, Math.random() * 9, 0, 7); g.fill(); } }) }), 0, 1.5, 1.98, cab, Math.PI); smear.castShadow = false;
  // Button panel, floor display, capacity plate
  const pg = new THREE.Group(); pg.position.set(.985, 1.35, .42); pg.rotation.y = -P; cab.add(pg); rbox(.24, .74, .02, M.steel, 0, 0, 0, pg);
  const btns = []; for (let i = 0; i < 10; i++) { const m = std({ map: canvasTex(64, 64, g => { g.fillStyle = '#d8ceb4'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#1b1712'; g.font = '700 44px "PT Sans", Arial'; g.textAlign = 'center'; g.fillText(i ? i : 'Z', 32, 47); }), emissive: '#ff9a2e', emissiveIntensity: 0, roughness: .4 }); const x = i % 2 ? .05 : -.05, y = -.26 + (i >> 1) * .095; add(new THREE.CylinderGeometry(.034, .034, .014, 24).rotateX(P), M.brass, x, y, .013, pg); add(new THREE.CircleGeometry(.028, 24), m, x, y, .021, pg); btns.push(m); }
  const dispC = canvas(128, 96, () => { }), dispT = new THREE.CanvasTexture(dispC); dispT.colorSpace = THREE.SRGBColorSpace;
  const setFloor = t => { const g = dispC.getContext('2d'); g.fillStyle = '#120402'; g.fillRect(0, 0, 128, 96); g.fillStyle = '#ff4a1c'; g.font = '700 84px "PT Sans", Arial'; g.textAlign = 'center'; g.fillText(t, 64, 78); dispT.needsUpdate = true; };
  add(new THREE.PlaneGeometry(.13, .095), new THREE.MeshBasicMaterial({ map: dispT }), 0, .28, .012, pg); add(new THREE.PlaneGeometry(.2, .15), new THREE.MeshBasicMaterial({ map: dispT }), 0, 2.25, .062, cab);
  add(new THREE.PlaneGeometry(.3, .19), std({ map: canvasTex(300, 190, (g, w, h) => { g.fillStyle = '#b89a58'; g.fillRect(0, 0, w, h); g.fillStyle = '#1c150b'; g.textAlign = 'center'; g.font = '700 66px "PT Sans", Arial'; g.fillText('4 KİŞİ', w / 2, 80); g.font = '400 44px "PT Sans", Arial'; g.fillText('320 kg', w / 2, 145); }), roughness: .35, metalness: .5 }), -.985, 1.65, .42, cab, P);
  // Speaker grille the announcements come from
  const sg = new THREE.Group(); sg.position.set(.985, 1.98, .42); sg.rotation.y = -P; cab.add(sg); rbox(.17, .17, .016, M.steel, 0, 0, 0, sg); add(new THREE.CircleGeometry(.066, 32), M.black, 0, 0, .0095, sg).castShadow = false;
  for (let i = -3; i < 4; i++) box(2 * Math.sqrt(.0044 - (i * .018) ** 2) || .02, .006, .005, M.brass, 0, i * .018, .011, sg).castShadow = false;
  // Sliding doors with a narrow window
  const leaf2 = s => { const g = new THREE.Group(); g.position.set(s * .275, 0, -.1); cab.add(g); box(.2, 2.1, .04, M.steel, s * .175 - s * .0, 1.05, 0, g); box(.2, 2.1, .04, M.steel, -s * .175, 1.05, 0, g); box(.15, 1.05, .04, M.steel, 0, .525, 0, g); box(.15, .3, .04, M.steel, 0, 1.95, 0, g); const gl = box(.15, .75, .01, M.glass, 0, 1.425, 0, g); gl.castShadow = false; return g; };
  const leaves = [leaf2(-1), leaf2(1)]; box(1.12, .012, .3, M.steel, 0, .004, -.15, cab); for (const s of [-1, 1]) box(.06, 2.12, .32, M.steel, s * .58, 1.06, -.15, scene); box(1.22, .08, .32, M.steel, 0, 2.14, -.15, scene);
  const doorCol = addBox(0, 1.05, -.1, .56, 1.05, .04);
  const shaftT = canvasTex(64, 512, (g, w, h) => { g.fillStyle = '#0c0a08'; g.fillRect(0, 0, w, h); g.fillStyle = '#2a241b'; for (let y = 0; y < h; y += 32) g.fillRect(0, y, w, 2); const l = g.createLinearGradient(0, 380, 0, 500); l.addColorStop(0, '#0000'); l.addColorStop(.5, '#8a6a3a'); l.addColorStop(1, '#0000'); g.fillStyle = l; g.fillRect(0, 380, w, 120); });
  const shaft = add(new THREE.PlaneGeometry(1.1, 2.1), new THREE.MeshBasicMaterial({ map: shaftT }), 0, 1.05, -.2, cab); shaft.castShadow = false;
  const use = n => { for (const k of [7, 4, 0]) { halls[k].visible = +k === n; for (const c of cols[k]) c.setEnabled(+k === n); } }; halls[4].visible = halls[0].visible = false;
  return { four, ground, use, halls, hides, fuses, otomat, flats, doors, lamps, cabLight, cabGlow, leaves, doorCol, shaft, shaftT, setFloor, btns, lever, led, extra, painting, mirror, cab,
    fusePos: new THREE.Vector3(ALC - .1, 1.4, (BRANCH + END) / 2), panelPos: new THREE.Vector3(.97, 1.3, .42), extraPos: new THREE.Vector3(-W, 1.3, NEWZ), speakerPos: new THREE.Vector3(.98, 1.98, .42),
    setDoors(o) { leaves.forEach((l, i) => l.position.x = (i ? 1 : -1) * (.275 + o * .53)); doorCol.setEnabled(o < .8); } };
}
