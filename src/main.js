import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadTextures, missing, canvas } from './textures.js';
import { buildWorld, NEWZ, W } from './world.js';
import { initAudio, resume, play, listen, setReverb, announce, muffle, setVolume, missingSounds, debugLengths, voiceFrom, levelOf } from './audio.js';
import { createNet, cleanCode } from './net.js';
import { createFour } from './four.js';
import { createGround, KEEPER } from './ground.js';
import { createGame } from './game.js';
import { createFilm } from './film.js';
import { admin, createAdmin } from './admin.js';
import { FLATS } from './flats.js';
import { Character, settled, cleanPerson } from './character.js';
import { loadHuman } from './human.js';
import { initMenu, settings, ui, shot, pickPart } from './menu.js';
const $ = s => document.querySelector(s), clamp = THREE.MathUtils.clamp;
const renderer = new THREE.WebGLRenderer({ canvas: $('#c'), powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene(); scene.background = new THREE.Color('#020202'); scene.fog = new THREE.FogExp2('#050504', .055);
const camera = new THREE.PerspectiveCamera(72, 1, .04, 60); camera.rotation.order = 'YXZ'; scene.add(camera);
const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .035;
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 2 }));
composer.addPass(new RenderPass(scene, camera)); composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), .35, .6, .85)); composer.addPass(new OutputPass());
const film = new ShaderPass({ uniforms: { tDiffuse: { value: null }, t: { value: 0 }, bad: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform sampler2D tDiffuse;uniform float t,bad;varying vec2 u;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+t)*43758.5453);}
void main(){vec2 c=u-.5;float r=dot(c,c);vec2 q=u;q.x+=bad*.012*(h(vec2(floor(u.y*90.),1.))-.5);vec2 o=c*r*(.012+bad*.03);vec3 k=vec3(texture2D(tDiffuse,q+o).r,texture2D(tDiffuse,q).g,texture2D(tDiffuse,q-o).b);float g=h(floor(gl_FragCoord.xy/1.5));k+=(g-.5)*(.05+bad*.12);k*=1.-r*1.15;gl_FragColor=vec4(k,1.);}` });
composer.addPass(film);
let ratio = Math.min(devicePixelRatio, 1.5), low = false;
// Low graphics: fewer pixels, no bloom, no edge smoothing, a small mirror and no torch shadow.
const setLow = v => { if (v === low) return; low = v; ratio = Math.min(devicePixelRatio, 1.5) * (v ? .6 : 1); composer.passes[1].enabled = !v; for (const t of [composer.renderTarget1, composer.renderTarget2]) { t.samples = v ? 0 : 2; t.dispose(); } torch.castShadow = !v; const m = w3.mirror.getRenderTarget(); setLow.mirror ||= [m.width, m.height]; m.setSize(...setLow.mirror.map(x => v ? x / 2 : x)); size(); };
const size = () => { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); composer.setPixelRatio(ratio); composer.setSize(w, h); camera.aspect = w / h; aside(); };
// In the menu the lift sits right of the panels.
const aside = () => { const w = innerWidth, h = innerHeight; if (state !== 'menu') camera.clearViewOffset(); else if (w > 860 || (w > 640 && ui.view === 'person')) camera.setViewOffset(w, h, -(ui.view === 'person' ? $('#person').getBoundingClientRect().right / 2 : w * .17), 0, w, h); else camera.setViewOffset(w, h, 0, h * .2, w, h); camera.updateProjectionMatrix(); };
addEventListener('resize', size);
// Flashlight
const cookie = new THREE.CanvasTexture(canvas(256, 256, g => { g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256); const l = g.createRadialGradient(128, 128, 4, 128, 128, 126); l.addColorStop(0, '#fff'); l.addColorStop(.3, '#d8d2c4'); l.addColorStop(.42, '#8d8778'); l.addColorStop(.5, '#a49d8c'); l.addColorStop(1, '#000'); g.fillStyle = l; g.fillRect(0, 0, 256, 256); }));
const torch = new THREE.SpotLight('#ffeacb', 0, 24, .52, .5, 1.5); torch.map = cookie; torch.castShadow = true; torch.shadow.mapSize.set(1024, 1024); torch.shadow.camera.near = .5; torch.shadow.bias = -.0006; torch.shadow.normalBias = .02; scene.add(torch, torch.target);
const frontLight = new THREE.PointLight('#ffeedb', 0, 5, 1.6); frontLight.position.set(-.75, 1.95, -.75); scene.add(frontLight);
const aimT = new THREE.Vector3(), handF = new THREE.Vector3(), up = new THREE.Vector3(), pole = new THREE.Vector3();
// State
const V3 = THREE.Vector3; let world, body, col, kcc, w3, state = 'menu', time = 0, torchOn = false, doorT = 0, doorGoal = 0, cabV = 1, shaking = 0, glitch = 0, humS, corS;
let me, other, phase = 0, run = 0, spin = 0, turn = 0, haunt = 11, two = false, amp = 0, holdY = -.3, beam = 1, menuZ = -1.95, menuY = 1.32, aimY = 1.2;
const vel = new V3(), keys = {}, look = { x: Math.PI, y: 0 }, fwd = new V3(), tmp = new V3(), tdir = new V3(0, 0, -1);
let result = null, grabT = null, wantJump = 0, air = 0, grounded = true, thud = 0, dipY = 0, game, games = {}, level = 7, breath = 1, spent = false, rest = 0, puff = 0, puffs = 0, stamHud = 1, reach, sight, fov = 72, guest = false, sneak = false, duck = 0, myVoice = null;
const timers = []; const after = (s, f) => timers.push({ at: time + s, f });
const say = (text, hold = 2.8) => { $('#sub').textContent = text; after(hold, () => { if ($('#sub').textContent === text) $('#sub').textContent = ''; }); };
const lift = (text, clip, o) => { const p = announce(clip, w3.speakerPos, o); after(p?.delay || 0, () => say(text, Math.max((p?.duration || 0) + .7, 2.4))); };
// ---- people. P holds everyone in the room, me included; the host's copy is the true one.
const P = new Map(), mine = { id: 'solo', name: '', cfg: ui.person, eye: new V3(0, 1.6, 1.2), fwd: new V3(0, 0, -1), torch: false, run: false, loud: false, pant: false, out: false, bat: 100, fuses: 0 }; P.set('solo', mine);
const SPOTS = [[0, 1.2], [-.5, .8], [.5, .8], [0, .55]], LOBBY = [[-.52, 1.2], [.52, 1.2], [0, 1.62]], index = () => Math.max(0, [...P.keys()].indexOf(mine.id));
const addPerson = (id, cfg, name) => { if (P.has(id)) return P.get(id); const p = { id, name, cfg, eye: new V3(0, 1.6, 1.2), fwd: new V3(0, 0, -1), torch: false, run: false, loud: false, pant: false, out: false, bat: 100, fuses: 0, foot: new V3(0, 0, 1.2), to: new V3(0, 0, 1.2), yaw: 0, yawTo: 0, pitch: 0, phase: 0, phaseTo: 0, speed: 0, air: 0, talk: 0, step: 0, voice: null, ch: new Character(cfg) }; scene.add(p.ch.g); const l = p.spot = new THREE.SpotLight('#ffeacb', 0, 20, .5, .55, 1.5); l.map = cookie; scene.add(l, l.target); P.set(id, p); return p; };
const dropPerson = id => { const p = P.get(id); if (!p || p === mine) return; scene.remove(p.ch.g, p.spot, p.spot.target); p.voice?.stop(); P.delete(id); };
const net = createNet({
  open: id => { P.delete(mine.id); mine.id = id; P.set(id, mine); if (!net.host) net.send({ k: 'hi', name: ui.person.name, cfg: ui.person }); room.draw(); },
  join: () => { }, left: id => { const p = P.get(id); if (!p) return; dropPerson(id); roster(); if (state !== 'menu') H.say(`${p.name || 'Biri'} koptu.`); },
  lost: why => { if (state === 'menu') { for (const id of [...P.keys()]) dropPerson(id); net.online = false; net.host = true; room.error(why); } else if (state !== 'end') finish('Bağlantı koptu.'); },
  voice: (id, s) => { const p = P.get(id); if (p) { p.voice?.stop(); p.voice = voiceFrom(s); } else pendingVoice.set(id, s); }, hush: id => { const p = P.get(id); p?.voice?.stop(); if (p) p.voice = null; },
  msg: (from, m) => {
    if (net.host) {
      if (m.k === 'hi') { if (state !== 'menu' || P.size >= 4) { net.to(from, { k: 'no', t: state !== 'menu' ? 'Oyun başlamış. Bitince gir.' : 'Oda dolu.' }); after(1, () => net.kick(from)); return; } const cfg = cleanPerson(m.cfg); addPerson(from, cfg, cfg.name); roster(); }
      const p = P.get(from); if (!p || p === mine) return; if (m.k === 'look') { const cfg = cleanPerson(m.cfg); p.cfg = cfg; p.name = cfg.name; p.ch.set(cfg); roster(); } if (m.k === 'p') pose(p, m.a); if (m.k === 'do' && Number.isInteger(m.i)) game?.run(m.i, from, typeof m.a === 'string' ? m.a.slice(0, 8) : undefined); return;
    }
    if (m.k === 'no') { net.lostWhy = m.t; room.error(m.t); }
    if (m.k === 'room') { const ids = new Set(m.l.map(q => q[0])); for (const id of [...P.keys()]) if (!ids.has(id)) dropPerson(id); for (const [id, cfg] of m.l) { if (id === mine.id) continue; const c = cleanPerson(cfg), old = P.get(id); if (!old) { const p = addPerson(id, c, c.name); if (pendingVoice.has(id)) { p.voice = voiceFrom(pendingVoice.get(id)); pendingVoice.delete(id); } } else if (JSON.stringify(old.cfg) !== JSON.stringify(c)) { old.cfg = c; old.name = c.name; old.ch.set(c); } } const order = new Map(m.l.map(([id]) => [id, P.get(id)])); P.clear(); for (const [id, p] of order) if (p) P.set(id, p); net.talkTo(P.keys()); room.draw(); }
    if (m.k === 't') { for (const id in m.p) { const p = P.get(id); if (p && p !== mine) pose(p, m.p[id]); } if (m.n && m.l === level) game.unpackN(m.n); } if (m.k === 's' && m.o.s.floor === level && game) game.unpack(m.o); if (m.k === 'e' && Object.hasOwn(H, m.n)) H[m.n](...m.a);
  }
}), pendingVoice = new Map();
const roster = () => { if (net.online && net.host) net.cast({ k: 'room', l: [...P.values()].map(p => [p.id, p.cfg]) }); net.talkTo(P.keys()); room.draw(); };
const pose = (p, a) => { if (!Array.isArray(a) || a.slice(0, 7).some(v => !Number.isFinite(v))) return; p.to.set(clamp(a[0], -9, 9), clamp(a[1], 0, 3), clamp(a[2], -24, 3)); if (p.to.distanceTo(p.foot) > 2.5) p.foot.copy(p.to); p.yawTo = a[3]; p.pitch = a[4]; p.phaseTo = a[5]; p.speed = a[6]; const f = a[7] | 0; p.torch = !!(f & 1); p.run = !!(f & 2); p.loud = !!(f & 4); p.pant = !!(f & 8); p.air = f & 16 ? 1 : 0; p.quiet = !!(f & 32); };
const myPose = () => { const b = body.translation(); return [+b.x.toFixed(3), +Math.max(0, b.y - .9).toFixed(3), +b.z.toFixed(3), +look.x.toFixed(3), +look.y.toFixed(3), +phase.toFixed(3), +(amp * 1.9 + run * 1.2).toFixed(2), (torchOn ? 1 : 0) | (mine.run ? 2 : 0) | (mine.loud ? 4 : 0) | (mine.pant ? 8 : 0) | (!grounded && air > .06 ? 16 : 0) | (mine.quiet ? 32 : 0)]; };
let sendT = 0, stateT = 0; const talk = dt => { if (!net.online) return; sendT -= dt; stateT -= dt; const playing = state !== 'menu' && state !== 'end'; if (sendT <= 0 && playing) { sendT = 1 / 15; if (net.host) { const o = {}; for (const p of P.values()) o[p.id] = p === mine ? myPose() : p.last || (p.last = [0, 0, 1.2, 0, 0, 0, 0, 0]); for (const p of P.values()) if (p !== mine) o[p.id] = [p.to.x, p.to.y, p.to.z, p.yawTo, p.pitch, p.phaseTo, p.speed, (p.torch ? 1 : 0) | (p.run ? 2 : 0) | (p.air ? 16 : 0) | (p.quiet ? 32 : 0)]; net.cast({ k: 't', p: o, n: game?.s.awake ? game.packN() : null, l: level }); } else net.send({ k: 'p', a: myPose() }); } if (net.host && stateT <= 0 && playing && game) { stateT = .2; net.cast({ k: 's', o: game.pack() }); } };
// Friends as this screen shows them.
const friends = (dt, lobby) => { let i = 0; for (const p of P.values()) { if (p === mine) continue; const g = p.ch.g; if (lobby) { const [x, z] = LOBBY[i++ % 3]; g.visible = true; g.position.set(x, 0, z); g.rotation.y = Math.PI + x * .3; p.ch.release(); p.ch.update(dt, { talk: p.voice?.level || 0 }); p.spot.intensity = 0; continue; }
  const k = 1 - Math.exp(-dt * 13); p.foot.lerp(p.to, k); let d = (p.yawTo - p.yaw) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; p.yaw += d * k; p.phase += (p.phaseTo - p.phase) * k; p.eye.set(p.foot.x, p.foot.y + p.ch.eyeY, p.foot.z); p.fwd.set(-Math.sin(p.yaw) * Math.cos(p.pitch), Math.sin(p.pitch), -Math.cos(p.yaw) * Math.cos(p.pitch)); g.visible = !p.out; g.position.copy(p.foot); g.rotation.y = p.yaw + Math.PI; p.ch.update(dt, { phase: p.phase + .5, speed: p.speed, pitch: -p.pitch, air: p.air, talk: p.voice?.level || 0 });
  const side = tmp.set(Math.cos(p.yaw), 0, -Math.sin(p.yaw)), hand = aimT.copy(p.eye).addScaledVector(side, .2).addScaledVector(p.fwd, .36); hand.y -= p.torch ? .26 : .5; p.ch.aim(hand, p.fwd, up.set(0, 1, 0), pole.copy(side).setY(-.75)); p.ch.lens.material.emissiveIntensity = p.torch ? 3 : 0; p.spot.intensity = p.torch && !p.out && p.bat > 0 ? 34 : 0; p.spot.position.copy(hand).addScaledVector(p.fwd, .16); p.spot.target.position.copy(p.spot.position).addScaledVector(p.fwd, 4);
  if (Math.floor(p.phase) !== p.step) { p.step = Math.floor(p.phase); if (p.speed > .3 && !p.air && !p.out) play('step', { vol: .3 + (p.run ? .2 : 0), pos: { x: p.foot.x, y: .1, z: p.foot.z }, rate: .92 + Math.random() * .12 }); } if (p.voice) p.voice.at(p.eye, !sight(p.eye, camera.position)); } };
// ---- what the host can make happen on every screen
const COUNT = [, ['bir', 'v_one'], ['iki', 'v_two'], ['üç', 'v_three'], ['dört', 'v_4'], ['beş', 'v_5']];
const H = {
  snd: (name, o = {}) => play(name, { ...o, pos: o.pos ? new V3(...o.pos) : undefined, reverb: !!o.pos }), say, lift,
  count: extra => { const [t, clip] = COUNT[clamp(P.size + extra, 1, 5)]; lift(`Kabinde ${t} kişi var.`, clip, { chime: false }); },
  start: id => start(id), leave: (b, res) => leave(b, res), heard: i => games[4].heard(i), mask: id => { const p = P.get(id); if (p && level) other.set(p.cfg); }, finish: (msg, res) => { result = res; finish(msg); },
  win: res => { result = res; state = 'out'; $('#black').style.background = '#c4d2da'; $('#black').style.opacity = 1; corS?.fade(0, 1); $('#hud').hidden = true; after(2.2, () => reel('ending', () => finish('Dışarı çıktınız.'))); },
  film: () => { if (state === 'menu') reel('story', () => { if (net.host) cast('start', anyone()); else { $('#black').style.opacity = 1; } }); },
  caught: (id, from, end) => { const p = P.get(id); if (p) p.out = true; if (id === mine.id) caught(new V3(...from)); else { play('catch', { vol: .7, pos: new V3(...from).setY(1.5) }); if (!end) say(`${p?.name || 'Biri'} yakalandı.`, 3); } }, back: text => wakeUp(text)
};
const cast = (n, ...a) => { if (net.online && net.host) net.cast({ k: 'e', n, a }); H[n](...a); }, tell = (id, n, ...a) => id === mine.id ? H[n](...a) : net.to(id, { k: 'e', n, a });
const act = (i, a) => net.host ? game.run(i, mine.id, a) : net.send({ k: 'do', i, a });
// ---- the ride
const place = (z = 1.2) => { const [x, zz] = SPOTS[index() % 4]; body.setTranslation({ x, y: .9, z: P.size > 1 ? zz : z }, true); body.setNextKinematicTranslation({ x, y: .9, z: P.size > 1 ? zz : z }); vel.set(0, 0, 0); };
const anyone = () => [...P.keys()][Math.random() * P.size | 0];
// The opening film plays by itself the first time; later it waits in the help sheet.
const SEEN = 'hitei.film', seen = () => { try { return !!localStorage.getItem(SEEN); } catch { return true; } };
const board = () => { if (!seen()) cast('film'); else cast('start', anyone()); };
let movie, rewatch = false, sharp = 0; const sharpen = () => { if (sharp && ratio !== sharp) { ratio = sharp; size(); } sharp = 0; }, reel = (name, then, again = false) => {
  sharp = ratio; rewatch = again; if (name === 'story') { try { localStorage.setItem(SEEN, 1); } catch { } } if (state === 'menu') { menu.go('bells'); ghost(false); } state = 'film'; $('#menu').hidden = true; tip.hidden = true; aside(); torchOn = false; torch.intensity = 0; me.release();
  for (const p of P.values()) if (p !== mine) p.spot.intensity = 0; movie.start(name, { skip: net.host || again || name === 'ending' ? 'Geçmek için boşluk tuşu' : 'Kurucu geçebilir', copy: mine.cfg, onDone: () => { me.g.visible = false; sharpen(); then(); } });
};
const skipFilm = () => { if (net.host || rewatch || movie.on === 'ending') movie.end(); };
const toMenu = () => { state = 'menu'; $('#menu').hidden = false; $('#black').style.opacity = 0; w3.setFloor('9'); doorT = doorGoal = 1; other.as(mine.cfg, { wrong: true }); other.g.visible = false; menu.go('bells'); aside(); };
const watch = (name = 'story') => { if (state === 'menu') reel(name, toMenu, true); };
// Private shortcuts (admin.js). A floor that has already been played starts over with a fresh page.
const AMB = { 7: 'corridor', 4: 'floor4', 0: 'floor0' }, reopen = v => { const u = new URL(location.href); u.search = '?yonetici=' + v; location.href = u; };
const hop = to => {
  if (state === 'end' || state === 'out' || games[to].s.time > 0) return reopen(to); if (movie.on) { movie.stop(); sharpen(); } timers.length = 0; humS?.stop(); corS?.stop(); game.s.on = false; if (state === 'menu') { menu.go('bells'); ghost(false); } state = 'explore'; $('#menu').hidden = true; tip.hidden = true; aside(); $('#hud').hidden = false; $('#black').style.background = ''; $('#black').style.opacity = 0; $('#sub').textContent = '';
  w3.use(to); level = to; game = games[to]; result = grabT = null; guest = mine.out = spent = false; breath = 1; shaking = 0; cabV = 1; frontLight.intensity = 0; w3.shaft.visible = false; w3.setFloor(to ? String(to) : 'Z'); look.x = look.y = 0; place(); doorT = 0; doorGoal = 1; other.g.visible = false; other.as(to ? mine.cfg : KEEPER, to ? { wrong: true } : { blind: true }); corS = play(AMB[to], { vol: 0, loop: true, reverb: false }); corS?.fade(.6); game.enter(); RIDES[{ 4: 7, 0: 4 }[to]]?.open();
};
const skipFloor = () => { if (state !== 'explore') return; const res = game.summary(); game.s.on = false; if (level) cast('leave', false, res); else cast('win', res); };
const start = id => { if (state === 'film') { movie.stop(); sharpen(); state = 'menu'; $('#black').style.opacity = 0; w3.setFloor('9'); doorT = doorGoal = 1; aside(); } if (state !== 'menu') return; menu.go('bells'); other.as((P.get(id) || mine).cfg, { wrong: true }); state = 'close'; $('#menu').hidden = true; tip.hidden = true; ghost(false); doorGoal = 0; play('door', { vol: .8, pos: w3.speakerPos }); lift('Lütfen kapıdan uzaklaşınız.', 'v_door', { chime: false }); after(2.5, () => { $('#black').style.opacity = 1; }); after(3.1, ride); };
const ride = () => { state = 'ride'; aside(); frontLight.intensity = 0; w3.shaft.visible = true; doorT = 0; place(); $('#hud').hidden = false; $('#black').style.opacity = 0; look.x = 0; look.y = 0; w3.setFloor('9'); w3.btns[0].emissiveIntensity = 1.6; shaking = 1; humS = play('hum', { vol: .5, loop: true, reverb: false }); corS = play('corridor', { vol: 0, loop: true, reverb: false });
  after(.6, () => lift('Zemin kata iniliyor.', 'v_down')); after(4.4, () => w3.setFloor('8')); after(5, () => H.count(0)); after(8.5, () => w3.setFloor('7'));
  after(9.2, () => { shaking = 0; humS?.fade(.06); cabV = .25; }); after(9.6, () => { cabV = 1; lift('Yedinci kat.', 'v_floor'); }); after(12.6, () => { w3.shaft.visible = false; doorGoal = 1; play('door', { vol: .9 }); corS?.fade(.6); state = 'explore'; game = games[7]; game.enter(); after(1.2, () => lift('Arıza nedeniyle bekleniyor.', 'v_fault', { chime: false })); after(5.5, () => { if (!torchOn) say('F ile feneri aç. Turuncu düğme koridoru aydınlatır.', 5); }); }); };
// Menu scare: the light dips and there is one more person in the cabin.
const led = () => { $('#led').textContent = `${P.size + (two ? 1 : 0)} KİŞİ`; };
const ghost = on => { two = on; other.g.visible = on; led(); };
const dip = f => { if (settings.calm) { f(); return; } cabV = .45; after(.1, () => { f(); cabV = .8; }); after(.18, () => { cabV = .55; }); after(.28, () => { cabV = 1; }); };
// Between floors. If it slipped in before the doors shut, the lift counts one too many, and someone pays for it.
const leave = (boarded, res) => { result = { ...res, floor: level }; state = 'leave'; other.g.visible = false; doorGoal = 0; torchOn = false; play('door', { vol: .9 }); lift('Lütfen kapıdan uzaklaşınız.', 'v_door', { chime: false }); after(2.6, () => { shaking = 1; humS?.fade(.5); corS?.fade(0); w3.shaft.visible = true; }); descend(RIDES[level], boarded, res); };
const RIDES = {
  7: { to: 4, leds: ['6', '5', '4'], text: 'Dördüncü kat.', clip: 'v_four', amb: 'floor4', open() { after(1.4, () => lift('Lütfen dört haneli kodu giriniz.', 'v_code', { chime: false })); after(6.5, () => say(P.size > 1 ? 'Biriniz santrale otursun. Lambası yanan hattı bağlasın.' : 'Santral bu katın ortasında. Lambası yanan hattı bağla.', 5)); } },
  4: { to: 0, leds: ['3', '2', '1', 'Z'], text: 'Zemin kat.', clip: 'v_ground', amb: 'floor0', open() { after(1.6, () => say('Çıkış kapısı bu katta. Sayı ve anahtar istiyor.', 4.5)); after(6.6, () => say('Kapıcı kördür ama her sesi duyar. C ile sessiz yürü.', 5)); } }
};
const descend = (R, boarded, res) => {
  let t = 4.6; after(t, () => { H.count(boarded ? 1 : 0); corS?.stop(); w3.use(R.to); level = R.to; game = games[level]; result = null; if (body.translation().z < .3) place(); const lives = res.lives - (boarded ? 1 : 0); if (net.host) { game.s.lives = lives; game.s.rage = boarded ? 1 : 0; } });
  if (boarded) { after(t + .3, () => { guest = true; w3.placed = 0; dipLight(.55); }); after(t + 6.5, () => { cabV = 0; play('mur2', { vol: 1.1, reverb: false, at: .4, dur: 1.8, rate: .85 }); }); after(t + 8.2, () => { play('catch', { vol: 1.2, reverb: false }); guest = false; other.g.visible = false; glitch = settings.calm ? .1 : .5; }); after(t + 9.6, () => { cabV = 1; H.count(0); }); after(t + 12.2, () => { if (res.lives - 1 <= 0) { result = { ...res, lives: 0 }; finish('Aşağı inemediniz.'); } else say('Bir can gitti. Kapı kapanmadan yakınında olmasın.', 4); }); t += 11; }
  if (R.to === 0) after(t + 1.6, () => other.as(KEEPER, { blind: true }));
  R.leds.forEach((f, i) => after(t + 2.4 + i * (5 / (R.leds.length - 1)), () => { if (state === 'end') return; w3.setFloor(f); if (i === R.leds.length - 2) { cabV = .4; after(.2, () => { cabV = 1; }); } }));
  after(t + 7.4, () => { if (state === 'end') return; shaking = 0; humS?.fade(.06); lift(R.text, R.clip); }); after(t + 10.6, () => { if (state === 'end') return; w3.shaft.visible = false; doorGoal = 1; play('door', { vol: .9 }); corS = play(R.amb, { vol: 0, loop: true, reverb: false }); corS?.fade(.7); state = 'explore'; game.enter(); R.open(); });
};
const dipLight = v => { cabV = .05; after(.2, () => { cabV = v; }); };
// Being caught: it is suddenly there, grips you, and the thread in its mouth gives way.
let hadTorch = false; const caught = pos => { state = 'caught'; hadTorch = torchOn; torchOn = false; $('#sub').textContent = ''; const e = camera.position, from = look.x, to = Math.atan2(-(pos.x - e.x), -(pos.z - e.z)); let d = (to - from) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; if (Math.hypot(pos.x - e.x, pos.z - e.z) < .05) pos.z -= .8; grabT = { from, d, y: look.y, t: 0, pos: pos.clone(), hit: 0, roll: Math.random() < .5 ? 1 : -1 }; play('mur1', { vol: 1, reverb: false, at: .2, dur: .5, rate: 1.25 }); };
const wakeUp = text => { grabT = null; other.grab = 0; other.scream = 0; fov = 72; $('#black').style.background = ''; breath = 1; spent = false; mine.out = false; place(); look.x = 0; look.y = 0; if (state === 'caught') { state = 'explore'; torchOn = hadTorch; } $('#black').style.opacity = 0; after(1, () => say(text, 4)); };
const clockText = t => `${t / 60 | 0} dk ${Math.round(t % 60)} sn`;
const finish = msg => { if (state === 'end') return; state = 'end'; if (game) game.s.on = false; cabV = 0; glitch = .6; humS?.fade(0, .1); corS?.fade(0, .1); play('slam', { vol: 1, reverb: false }); after(.35, () => { $('#black').style.opacity = 1; $('#hud').hidden = true; $('#sub').textContent = ''; }); after(2.4, () => { document.exitPointerLock?.(); $('#menu').hidden = false; $('#menu').classList.add('over'); const r = result || game?.summary() || {}; $('#note strong').textContent = msg; $('#lead').textContent = `Son kat: ${(r.floor ?? level) || 'zemin'}. Bu katta geçen süre: ${clockText(r.time || 0)}. Kalan can: ${r.lives ?? 0}.`; led(); $('#play em').textContent = 'Yeniden oyna'; $('#play').disabled = false; $('#play').onclick = () => { const u = new URL(location.href); u.search = net.code ? (net.host ? '?kur=' : '?oda=') + net.code : ''; net.close(); location.href = u; }; menu.go('bells'); document.querySelectorAll('#bells [data-go]').forEach(b => { b.hidden = true; }); }); };
addEventListener('keydown', e => { if (e.repeat) return; if (e.target.matches?.('input')) return; if (e.code === 'KeyM' && net.mic) { net.setMuted(!net.muted); room.draw(); } keys[e.code] = 1; if (state === 'film') { if (e.code === 'Space' || e.code === 'Escape') { e.preventDefault(); skipFilm(); } return; } if (['menu', 'close', 'end', 'caught'].includes(state)) return; if (state === 'explore' && game?.key?.(e.code)) return; if (e.code === 'KeyC') sneak = !sneak; if (e.code === 'KeyF') { torchOn = !torchOn; play('fuse', { vol: .12, rate: 2.2, reverb: false }); } if (e.code === 'KeyE') game?.use(); if (e.code === 'Space') { e.preventDefault(); wantJump = .14; } });
addEventListener('keyup', e => { keys[e.code] = 0; }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
let drag = false; const cv = $('#c'), lock = () => { try { cv.requestPointerLock()?.catch?.(() => { }); } catch { } };
cv.addEventListener('mousedown', e => { drag = true; if (state !== 'menu') return lock(); if (ui.view === 'person') { const h = hover(e); if (h) { const f = Math.cos(turn - Math.PI) < -.2 ? -1 : 1; held = { x: e.clientX, y: e.clientY }; menu.pull.grab(h.part, -h.side * f * -1); drag = false; } } }); addEventListener('mouseup', () => { drag = false; held = null; });
let held = null, menu = null, zoom = 0; const ray = new THREE.Raycaster(), tip = Object.assign(document.createElement('div'), { id: 'part', hidden: true }); document.body.append(tip);
const hover = e => { ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), camera); return pickPart(me, ray, !!ui.person.body); };
let tipAt = 0; cv.addEventListener('mousemove', e => { if (state !== 'menu' || ui.view !== 'person' || drag || held) return; const n = performance.now(); if (n - tipAt < 70) return; tipAt = n; const h = hover(e); tip.hidden = !h; cv.style.cursor = h ? 'grab' : ''; if (h) { tip.textContent = h.part.name; tip.style.left = e.clientX + 'px'; tip.style.top = e.clientY + 'px'; } }); cv.addEventListener('mouseleave', () => { tip.hidden = true; });
cv.addEventListener('wheel', e => { if (state === 'menu' && ui.view === 'person') zoom = clamp(zoom - e.deltaY * .0006, -.5, .6); }, { passive: true });
addEventListener('mousemove', e => { if (state === 'menu') { if (held) { menu.pull.move(e.clientX - held.x, e.clientY - held.y); return; } if (drag) spin += e.movementX * .01; return; } if (state === 'close' || !(document.pointerLockElement || drag)) return; look.x -= clamp(e.movementX, -200, 200) * .0021 * settings.mouse; look.y = clamp(look.y - clamp(e.movementY, -200, 200) * .0021 * settings.mouse, -1.45, 1.45); });
function move(dt) {
  const f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0), s = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), sprint = !!keys.ShiftLeft && !spent && (f || s), sp = (admin.on && admin.fast && !net.online ? 2.2 : 1) * (sprint ? 3.5 : sneak ? 1.05 : spent ? 1.55 : 1.9), n = Math.hypot(f, s) || 1;
  const tx = (-Math.sin(look.x) * f + Math.cos(look.x) * s) / n * sp, tz = (-Math.cos(look.x) * f - Math.sin(look.x) * s) / n * sp, k = 1 - Math.exp(-dt * 11);
  vel.x += (tx - vel.x) * k; vel.z += (tz - vel.z) * k; wantJump -= dt; if (sprint) sneak = false; duck += ((sneak ? 1 : 0) - duck) * (1 - Math.exp(-dt * 9));
  // Breath: about 7 s of running. It comes back after a short pause, faster when standing still. Running dry means no running until it is 40% back.
  if (sprint && run > .3 && !(admin.on && !net.online)) { breath -= dt / 7; rest = .9; } else { rest -= dt; if (rest <= 0) breath += dt / (amp < .2 ? 6 : 10.5); } if (breath <= 0 && !spent) { spent = true; rest = 1.4; } breath = Math.min(1, Math.max(0, breath)); if (spent && breath > .4) spent = false;
  // Heard only near the end of the breath, softly, and at most three times per run: the bar on screen says the rest.
  puff -= dt; if (breath > .6) puffs = 0; if (breath < .3 && puff <= 0 && puffs < 3) { const w = 1 - breath / .3; play('pant', { vol: .1 + w * .14, rate: .92 + Math.random() * .1, reverb: false }); puffs++; puff = 1.7; }
  if (wantJump > 0 && grounded && !spent) { breath = Math.max(0, breath - .16); rest = .9; vel.y = 3.25; grounded = false; wantJump = 0; air = 0; dipY = -.03; play(Math.random() < .5 ? 'jump1' : 'jump2', { vol: .5, rate: .95 + Math.random() * .1, reverb: false }); } vel.y = Math.max(vel.y - 12 * dt, -6); if (vel.y > 0) kcc.disableSnapToGround(); else kcc.enableSnapToGround(.2);
  kcc.computeColliderMovement(col, { x: vel.x * dt, y: vel.y * dt, z: vel.z * dt }); const m = kcc.computedMovement(); const g0 = grounded; grounded = vel.y <= 0 && kcc.computedGrounded(); if (vel.y > 0 && m.y < vel.y * dt * .5) vel.y = 0; if (grounded) { if (!g0 && air > .25) { thud = .3; dipY = -.09; play('step', { vol: .8, rate: .74 }); after(.045, () => play('step', { vol: .5, rate: .82 })); } vel.y = 0; air = 0; } else air += dt; thud -= dt; dipY *= Math.exp(-dt * 9);
  const p = body.translation(); body.setNextKinematicTranslation({ x: p.x + m.x, y: p.y + m.y, z: p.z + m.z }); world.step();
  // One stride counter drives the sound, the head, the arm and the legs.
  const real = Math.hypot(m.x, m.z), sps = real / dt, was = Math.floor(phase); run += ((sps > 2.4 ? 1 : 0) - run) * (1 - Math.exp(-dt * 8)); amp += (Math.min(1, sps / 1.6) - amp) * (1 - Math.exp(-dt * 9)); phase += real / (.74 + run * .3); if (amp < .06 && sps < .05) phase += (Math.round(phase) - phase) * dt * 4;
  if (Math.floor(phase) > was && sps > .3 && grounded) play('step', { vol: sneak ? .07 : .32 + run * .22, rate: .94 + Math.random() * .12 - run * .04 });
  move.speed = sps;
}
const reelTick = dt => {
  movie.update(dt); if (state !== 'film') return; camera.getWorldDirection(fwd); listen(camera.position, fwd); muffle(Math.max(0, -camera.position.z) * .4, 0); torch.intensity = 0; torch.shadow.autoUpdate = false; $('#sub').style.opacity = 1; setReverb(.2);
  doorT += clamp(doorGoal - doorT, -dt / 2.1, dt / 2.1); w3.setDoors(doorT * doorT * (3 - 2 * doorT)); if (shaking) { w3.shaftT.offset.y += dt * .55; camera.position.y += Math.sin(time * 31) * .0016 + Math.sin(time * 7.3) * .0022; }
  w3.cabLight.intensity = 5 * cabV; w3.cabGlow.emissiveIntensity = 1.1 * cabV; w3.cabLight.shadow.autoUpdate = false; if (++shadowTick % 2 === 0) w3.cabLight.shadow.needsUpdate = true; film.uniforms.t.value = time % 10; film.uniforms.bad.value = 0; w3.mirror.visible = camera.position.z > -7 && fwd.z > .2; talk(dt);
};
const clock = new THREE.Timer(); let slow = 0, frames = 0, shadowTick = 0;
export function tick(dt) {
  time += dt; for (let i = timers.length; i--;) if (timers[i].at <= time) timers.splice(i, 1)[0].f();
  if (state === 'film') { reelTick(dt); return; }
  const inMenu = state === 'menu' || state === 'close', playing = !inMenu && state !== 'end'; if (playing && state !== 'caught') move(dt); if (grabT) hold(dt); fov += ((grabT ? (grabT.t > .3 ? 46 : 62) : 72) - fov) * (1 - Math.exp(-dt * (grabT ? 22 : 9))); if (Math.abs(camera.fov - fov) > .05) { camera.fov = fov; camera.updateProjectionMatrix(); }
  const p = body.translation(), sh = shaking * (Math.sin(time * 31) * .0016 + Math.sin(time * 7.3) * .0022), A = amp * settings.sway, ph = phase * Math.PI, land = Math.abs(Math.cos(ph));
  if (inMenu) {
    const close = ui.view === 'person', E = me.eyeY, [Z, Yc] = !close ? [-1.95, 0] : { face: [-.17, E - .03], torso: [-.75, E - .42], legs: [-.95, E * .33], feet: [-.35, .14], body: [-1.45, E * .56] }[shot()], k = 1 - Math.exp(-dt * 5); menuZ += ((close ? .75 - (.75 - Z) * (1 - zoom) : Z) - menuZ) * k; menuY += ((close ? Yc + (shot() === 'feet' ? .35 : .04) : 1.42) - menuY) * k; aimY += ((close ? Yc : 1.2) - aimY) * k;
    camera.position.set(Math.sin(time * .21) * .04, menuY + Math.sin(time * .33) * .012, menuZ); camera.lookAt(0, aimY, .75);
    turn += (Math.PI + spin - turn) * (1 - Math.exp(-dt * 10)); me.g.visible = true; me.g.position.set(0, 0, .75); friends(dt, true); me.g.rotation.y = turn; me.headless(false); me.release(); me.update(dt, {}); frontLight.intensity += ((close ? 3.4 : 1.7) * cabV - frontLight.intensity) * .5; if (!close && state === 'menu') spin *= Math.exp(-dt * 2);
    if (state === 'menu') { haunt -= dt; if (ui.view !== 'bells') { if (two) dip(() => ghost(false)); haunt = Math.max(haunt, 6); } else if (haunt < 0) { haunt = two ? 40 + Math.random() * 25 : 5; const v = !two; dip(() => ghost(v)); } }
    if (two) { other.g.position.set(P.size > 2 ? 0 : .42, 0, P.size > 3 ? 1.85 : 1.55); other.g.rotation.y = Math.PI + .2; other.update(dt, {}); }
  } else {
    camera.position.set(p.x + (Math.cos(look.x) * Math.sin(ph) * (.016 + run * .014)) * A, p.y - .9 + Math.min(1.8, Math.max(1.42, me.eyeY)) + dipY - duck * .3 - (land - .5) * (.036 + run * .042) * A + sh, p.z - Math.sin(look.x) * Math.sin(ph) * (.016 + run * .014) * A);
    camera.rotation.set(look.y - (land - .5) * (.007 + run * .012) * A, look.x, sh * .6 - Math.sin(ph) * (.0055 + run * .009) * A); if (grabT) { const j = grabT.hit * (settings.calm ? .006 : .02); camera.position.x += (Math.random() - .5) * j; camera.position.y += (Math.random() - .5) * j - Math.max(0, grabT.t - 1.05) * 1.1; camera.rotation.z += grabT.roll * (grabT.hit * .1 + Math.max(0, grabT.t - 1.05) * 1.3); }
    friends(dt, false);
  }
  camera.getWorldDirection(fwd); listen(camera.position, fwd); const far = camera.position.z > 0 ? 0 : -camera.position.z, shut = camera.position.z < 0 ? 1 - doorT : 0; muffle(far, shut); $('#sub').style.opacity = clamp(1.15 - far * .045, .35, 1);
  // Hand and torch trail the view a little.
  tdir.lerp(fwd, 1 - Math.exp(-dt * (run > .5 ? 8 : 12))).normalize(); const q = camera.quaternion, hx = .175 + Math.sin(ph) * (.013 + run * .03) * amp, hy = holdY - (land - .5) * (.02 + run * .045) * amp - run * .03; holdY += ((torchOn ? -.215 : -.34) - holdY) * (1 - Math.exp(-dt * 7));
  if (playing) {
    Object.assign(mine, { torch: torchOn, run: run > .6 && amp > .5, loud: thud > 0, pant: breath < .35, quiet: sneak && run < .5, speed: amp * 1.9 }); mine.eye.copy(camera.position); mine.fwd.copy(fwd);
    me.g.visible = true; me.g.position.set(p.x + Math.sin(look.x) * .15, p.y - .9 + .02, p.z + Math.cos(look.x) * .15); me.g.rotation.y = look.x + Math.PI; me.headless(true); me.update(dt, { phase: phase + .5, speed: amp * 1.9 + run * 1.2, pitch: -look.y, air: grounded || air < .06 ? 0 : 1, vy: vel.y, dip: clamp(-dipY * 8, 0, 1) });
    aimT.set(hx, hy, -.36).applyQuaternion(q).add(camera.position); handF.copy(tdir).addScaledVector(up.set(0, 1, 0), Math.sin(ph * 2) * .03 * amp * (1 + run)).normalize(); me.aim(aimT, handF, up.set(0, 1, 0).applyQuaternion(q), pole.set(1, -.75, .1).applyQuaternion(q)); me.lens.material.emissiveIntensity = torchOn ? 3 : 0;
  }
  torch.position.copy(camera.position).add(tmp.set(hx, hy + .05, -.46).applyQuaternion(q)); torch.target.position.copy(torch.position).addScaledVector(playing ? handF : tdir, 5); // Eyes adapt: a beam on a close wall must not burn out.
  const wall = (a, d, lo, hi) => Math.abs(d) < .001 ? 99 : ((d > 0 ? hi : lo) - a) / d, c = camera.position; let hit = Math.min(wall(c.y, fwd.y, 0, 2.8), reach ? reach(c, fwd) : 9);
  if (other.g.visible) { const o = other.g.position, dx = o.x - c.x, dz = o.z - c.z, l = Math.hypot(dx, dz); if (l < 5 && (dx * fwd.x + dz * fwd.z) / (l || 1) > .82) hit = Math.min(hit, l * .8); } beam += (clamp((Math.max(0, hit) / 4.2) ** 1.1, .16, 1) - beam) * (1 - Math.exp(-dt * 7));
  torch.intensity = torchOn && playing ? 60 * beam * (mine.bat > 0 ? 1 : .1) * (!settings.calm && mine.bat < 15 && Math.random() > .97 ? .5 : 1) : 0;
  // Shadows are the dearest part of a frame: none for a torch that is off, and the cabin's own only every other frame, or rarely from deep in the corridor.
  torch.shadow.autoUpdate = torch.intensity > 0; w3.cabLight.shadow.autoUpdate = false; if (++shadowTick % (camera.position.z < -8 ? 6 : 2) === 0) w3.cabLight.shadow.needsUpdate = true;
  doorT += clamp(doorGoal - doorT, -dt / 2.1, dt / 2.1); w3.setDoors(doorT * doorT * (3 - 2 * doorT));
  if (shaking) w3.shaftT.offset.y += dt * .55;
  const cv2 = cabV * (shaking ? 1 - .09 * (Math.sin(time * 9) * Math.sin(time * 23) > .55) : 1); w3.cabLight.intensity = 5 * cv2; w3.cabGlow.emissiveIntensity = 1.1 * cv2;
  if (playing) { const c = camera.position, f = c.z < 0 ? game?.room(c.x, c.z) : null; let glow = 0; if (f && state === 'explore') { const [tint, v] = game.glow(f); frontLight.position.copy(f.centre); frontLight.color.set(tint); glow = v; } if (grabT) { const o = other.g.position; frontLight.position.set((c.x * 2 + o.x) / 3, c.y - .42, (c.z * 2 + o.z) / 3); frontLight.color.set('#d8c3a0'); glow = grabT.hit ? .5 + (settings.calm ? 0 : Math.random() * .35) : .12; } frontLight.intensity += (glow - frontLight.intensity) * (1 - Math.exp(-dt * (grabT ? 30 : 9))); }
  setReverb(p.z > 0 ? .06 : .34);
  if (guest) { other.g.visible = true; const s = p.x > 0 ? -1 : 1, o = other.g; if (!w3.placed) { w3.placed = 1; o.position.set(s * .55, 0, .45); } o.rotation.y = Math.atan2(p.x - o.position.x, p.z - o.position.z); other.update(dt, {}); }
  if (glitch && state !== 'end') glitch *= Math.exp(-dt * 3); film.uniforms.t.value = time % 10; film.uniforms.bad.value = glitch; w3.mirror.visible = fwd.z > -.6 && camera.position.z > -7;
  if (game && state !== 'end') game.update(dt); talk(dt);
  if (Math.abs(stamHud - breath) > .003) { stamHud = breath; const b = $('#stam'); b.classList.toggle('on', breath < .985); b.classList.toggle('spent', spent); b.firstElementChild.style.transform = `scaleX(${breath})`; }
}
// ---- room sheet
const room = (() => { let busy = '', bad = ''; const box = $('#room'), mk = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; }, link = () => { const u = new URL(location.protocol === 'file:' ? 'https://riikibara-a11y.github.io/hitei/' : location.href); u.search = '?oda=' + net.code; u.hash = ''; return u.href; };
  const go = async (f, text) => { busy = text; bad = ''; draw(); try { await f(); busy = ''; } catch (e) { busy = ''; bad = e.message; } draw(); };
  const create = code => go(() => net.create(code || undefined), 'Oda kuruluyor'), join = code => code.length === 4 ? go(() => net.join(code), 'Odaya bağlanılıyor') : (bad = 'Oda kodu dört karakter.', draw());
  const mic = async () => { try { if (!net.mic) { await net.openMic(); net.talkTo(P.keys()); } else net.setMuted(!net.muted); bad = ''; } catch { bad = 'Mikrofona izin verilmedi. Oyunu sessiz de oynayabilirsin.'; } draw(); };
  const draw = () => { const b = mk('div', { className: 'body' }); if (net.online) { const copy = mk('button', { className: 'btn', textContent: 'Linki kopyala', onclick: async () => { try { await navigator.clipboard.writeText(link()); copy.textContent = 'Kopyalandı'; } catch { copy.replaceWith(mk('input', { type: 'text', value: link(), readOnly: true })); } } }); b.append(mk('div', { className: 'code' }, mk('strong', { textContent: net.code }), copy), mk('p', { className: 'row', textContent: net.host ? 'Linki arkadaşlarına gönder. En fazla dört kişi oynanır.' : 'Kurucu asansöre binince oyun başlar.' }), mk('ul', { className: 'folk' }, ...[...P.values()].map((p, i) => mk('li', {}, mk('span', { textContent: p.name || 'İsimsiz komşu' }), mk('i', { textContent: [i === 0 && 'kurucu', p === mine && 'sen', p.voice && 'sesli'].filter(Boolean).join(', ') }))))), b.append(mk('div', { className: 'row' }, mk('button', { className: 'btn', onclick: mic, textContent: !net.mic ? 'Mikrofonu aç' : net.muted ? 'Mikrofon kapalı' : 'Mikrofon açık' }))); }
    else { const i = mk('input', { type: 'text', id: 'oda', maxLength: 4, placeholder: 'Örn. K7TR', autocomplete: 'off' }), ok = () => { resume(); join(cleanCode(i.value)); }; i.onkeydown = e => { if (e.key === 'Enter') ok(); }; b.append(mk('p', { className: 'row', textContent: 'Oda kur, çıkan linki arkadaşlarına gönder. Birbirinizi oyunun içinden duyarsınız; uzaklaştıkça ses azalır.' }), mk('div', { className: 'row' }, mk('button', { className: 'btn main', textContent: 'Oda kur', disabled: !!busy, onclick: () => { resume(); create(); } })), mk('div', { className: 'row' }, mk('label', { htmlFor: 'oda', textContent: 'Ya da oda kodunu yaz' }), mk('div', { className: 'pair' }, i, mk('button', { className: 'btn', textContent: 'Katıl', disabled: !!busy, onclick: ok })))); }
    if (busy || bad) b.append(mk('p', { className: 'row ' + (bad ? 'bad' : ''), textContent: bad || busy + '...' })); const start = net.online && net.host ? mk('button', { className: 'btn main', textContent: 'Asansöre bin', onclick: () => { resume(); lock(); board(); } }) : null; box.replaceChildren(mk('header', {}, mk('h2', { textContent: 'Arkadaşlarla oyna' })), b, mk('footer', {}, mk('button', { className: 'btn', textContent: net.online ? 'Menü' : 'Geri', onclick: () => menu.go('bells') }), ...(start ? [start] : [])));
    const p = $('#play'); if (state === 'menu' && me) { p.disabled = !net.host; p.querySelector('em').textContent = net.host ? 'Asansöre bin' : 'Kurucu bekleniyor'; } $('#mic').textContent = net.mic ? net.muted ? 'Mikrofon kapalı (M)' : 'Mikrofon açık (M)' : ''; if (other) led(); };
  return { init: draw, draw, create, join, error: t => { bad = t; busy = ''; draw(); if (state === 'menu' && menu) menu.go('room'); } }; })();
// It lunges, holds on, and drops you.
function hold(dt) {
  const G = grabT, e = camera.position; G.t += dt; const k = Math.min(1, G.t / .2), z = k * k * (3 - 2 * k); look.x = G.from + G.d * z; look.y = G.y * (1 - z) - .15 * z;
  if (!G.hit && G.t > .3) { G.hit = 1; play('catch', { vol: 1.5, reverb: false }); play('scare', { vol: .7, reverb: false, rate: .62 }); play('slam', { vol: .9, reverb: false }); glitch = settings.calm ? .15 : .8; }
  if (G.t > 1.35 && !G.dark) { G.dark = 1; $('#black').style.transition = 'none'; $('#black').style.opacity = 1; play('slam', { vol: 1, reverb: false, rate: .8 }); after(.3, () => play('step', { vol: .5, rate: .5 })); after(1.1, () => play('mur2', { vol: .5, reverb: false, at: 1, dur: 1.2, rate: .8 })); setTimeout(() => { $('#black').style.transition = ''; }, 1500); }
  const dx = Math.sin(look.x), dz = Math.cos(look.x), lunge = Math.min(1, Math.max(0, (G.t - .24) / .1)), l = 1.35 - lunge * .93 - Math.max(0, G.t - .34) * .05, o = other.g; o.visible = true; o.position.set(e.x - dx * l, e.y - other.eyeY - .015, e.z - dz * l); o.rotation.y = look.x; other.grab = lunge; other.scream = Math.min(1, Math.max(0, (G.t - .36) / .35)); other.update(dt, { pitch: .04 }); other.bones.head.rotation.z = .16 * G.roll * lunge + (settings.calm ? 0 : Math.sin(G.t * 71) * .035 * G.hit); other.bones.head.rotation.x += Math.sin(G.t * 53) * .02 * G.hit;
}
// Hidden tabs get no frames, but friends still need this machine to keep the building running.
const pulse = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),33)'], { type: 'text/javascript' }))); let last = performance.now(), framed = last; const advance = () => { const n = performance.now(); let d = Math.min(.25, (n - last) / 1000); last = n; if (import.meta.env.DEV && window.__g?.pause) return; while (d > 1e-4) { tick(Math.min(d, .05)); d -= .05; } };
pulse.onmessage = () => { if (net.online && me && performance.now() - framed > 120) advance(); };
function loop(ts) { requestAnimationFrame(loop); clock.update(ts); const raw = clock.getDelta(); framed = performance.now(); advance(); if (import.meta.env.DEV && window.__g?.pause) return; composer.render(Math.min(raw, .05)); if (!document.hidden && raw < .5) { slow += raw; if (++frames === 90) { if (slow / 90 > 1 / 42 && ratio > (low ? .5 : .7)) { ratio = Math.max(low ? .5 : .7, ratio * .8); size(); } slow = frames = 0; } } }
(async () => {
  try {
    await Promise.all([RAPIER.init(), loadHuman(), document.fonts.load('700 20px "PT Sans"'), document.fonts.load('700 20px "Archivo Variable"', 'Aşİğı')]); const T = await loadTextures();
    T.ok = 1; world = new RAPIER.World({ x: 0, y: -9.8, z: 0 }); w3 = buildWorld(scene, T, (x, y, z, a, b, c) => world.createCollider(RAPIER.ColliderDesc.cuboid(a, b, c).setTranslation(x, y, z)));
    body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, .9, 1.2)); col = world.createCollider(RAPIER.ColliderDesc.capsule(.6, .26), body); kcc = world.createCharacterController(.02); kcc.enableAutostep(.2, .1, false); kcc.enableSnapToGround(.2); world.step();
    size(); w3.setFloor('9'); w3.shaft.visible = false; doorT = doorGoal = 1; w3.setDoors(1);
    me = new Character(ui.person); other = new Character(ui.person, { wrong: true }); other.g.visible = false; scene.add(me.g, other.g);
    // The mirror shows people whole; the player's own view leaves the head out.
    const reflect = w3.mirror.onBeforeRender; w3.mirror.onBeforeRender = function (...a) { const inside = state !== 'menu' && state !== 'close' && state !== 'film'; const seen0 = other.g.visible; if (inside) { me.headless(false); } const fl = frontLight.intensity, hall = w3.halls[7], h0 = hall.visible; frontLight.intensity = 0; if (!inside && ui.view === 'person') hall.visible = false; reflect.apply(this, a); frontLight.intensity = fl; hall.visible = h0; if (inside) { me.headless(true); other.g.visible = seen0; } };
    const ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }), clear = (a, b, slack = .2) => { const d = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) || 1; ray.origin = { x: a.x, y: a.y, z: a.z }; ray.dir = { x: (b.x - a.x) / d, y: (b.y - a.y) / d, z: (b.z - a.z) / d }; return !world.castRay(ray, Math.max(0, d - slack), true, undefined, undefined, col); };
    reach = (o, d) => { ray.origin = { x: o.x, y: o.y, z: o.z }; ray.dir = { x: d.x, y: d.y, z: d.z }; return world.castRay(ray, 9, true, undefined, undefined, col)?.timeOfImpact ?? 9; };
    sight = clear; const ctx = { w3, play, after, other, camera, fwd, clear, cast, tell, act, handle: (n, ...a) => H[n](...a), players: () => [...P.values()], me: () => mine, host: () => net.host, solo: () => P.size < 2, holding: () => !!grabT || guest, calm: () => settings.calm, god: () => admin.on && admin.god && !net.online, talking: p => p === mine ? (net.mic && !net.muted ? (myVoice ||= levelOf(net.mic))() : 0) : p.voice?.level || 0, key: () => keys.KeyE };
    games = { 7: createGame(ctx), 4: createFour(ctx), 0: createGround(ctx) }; game = games[7]; for (const l of [...w3.lamps, ...w3.four.lamps, ...w3.ground.lamps]) l.set(0);
    movie = createFilm({ w3, scene, camera, renderer, me, other, front: frontLight, play, after, say, calm: () => settings.calm, friends: () => [...P.values()].filter(p => p !== mine).map(p => p.ch), door: (v, now) => { doorGoal = v; if (now) doorT = v; }, cab: v => { cabV = v; }, shake: v => { shaking = v; }, lift: (text, clip, { late = 0, ...o } = {}) => { const f = () => state === 'film' && (text ? lift(text, clip, o) : announce(clip, w3.speakerPos, o)); late ? after(late, f) : f(); } });
    const apply = () => { setVolume(settings.vol); renderer.toneMappingExposure = settings.light; setLow(settings.low); }; let late, lookT; mine.name = ui.person.name;
    menu = initMenu({ onPerson: c => { me.set(c); mine.cfg = c; mine.name = c.name; clearTimeout(lookT); lookT = setTimeout(() => { if (!net.online) return; if (net.host) roster(); else net.send({ k: 'look', cfg: c }); }, 600); clearTimeout(late); late = setTimeout(() => other.set(ui.person), 500); }, onSettings: apply, onView: () => { spin = 0; zoom = 0; tip.hidden = true; aside(); } });
    document.documentElement.style.setProperty('--steel', `url(${window.__A?.['tex/steel.jpg'] || new URL('tex/steel.jpg', document.baseURI).href})`);
    await Promise.all([initAudio(), settled()]); apply(); const b = $('#play'); b.disabled = false; document.querySelectorAll('#bells [disabled]').forEach(x => { x.disabled = false; }); b.lastElementChild.lastElementChild.textContent = 'Asansöre bin'; b.onclick = () => { if (!net.host) return; resume(); lock(); board(); };
    room.init(); const q = new URLSearchParams(location.search); if (q.get('oda')) { menu.go('room'); room.join(cleanCode(q.get('oda'))); } else if (q.get('kur')) { menu.go('room'); room.create(cleanCode(q.get('kur'))); } addEventListener('pointerdown', resume); led(); $('#watch').onclick = () => { resume(); watch(); };
    createAdmin({ floor: hop, skip: skipFloor, film: n => state === 'menu' ? watch(n) : reopen(n), alone: () => !net.online, menu: () => state === 'menu', answers: () => ({ code: games[4].code.join(''), total: games[0].total() }) });
    requestAnimationFrame(loop);
    if (import.meta.env.DEV) window.__g = { get game() { return game; }, games, P, net, H, cast, place, movie, watch, hop, FLATS, caughtNow: () => cast('caught', mine.id, [camera.position.x, 0, camera.position.z - 1.5], false), leave, tick, get me() { return me; }, get other() { return other; }, dip, ghost, announce, camera, ui, debugLengths, missing, missingSounds, look, keys, w3, renderer, scene, composer, setRatio(r) { ratio = r; size(); }, get s() { return { level, state, time, act: game?.act?.label(mine), breath, spent, run, ratio, p: body.translation(), doorT }; }, skip(s) { for (let i = 0; i < s * 30; i++) tick(1 / 30); composer.render(.03); }, draw() { composer.render(.03); }, tp(x, z, a = look.x, y = 0) { body.setTranslation({ x, y: .9, z }, true); body.setNextKinematicTranslation({ x, y: .9, z }); world.step(); look.x = a; look.y = y; } };
  } catch (e) { console.error(e); $('#play em').textContent = 'Açılamadı: ' + e.message; }
})();
