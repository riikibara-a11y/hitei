// The two short films: how the building used to be, and who stayed behind. Shot in the game's own rooms with its own people.
import * as THREE from 'three';
import { Character, cleanPerson } from './character.js';
import { KEEPER } from './ground.js';
import { FLATS } from './flats.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), { sin, cos, min, max, PI } = Math, ease = k => k * k * (3 - 2 * k), clamp = (v, a, b) => max(a, min(b, v));
// The narrator is the caretaker. One recording per film; from and to are the seconds of each line in it.
export const LINES = {
  story: [
    [0, 6.95, 'Ben bu apartmanda otuz yıl kapıcılık yaptım. Kim girdi, kim çıktı, hepsini deftere yazardım.'],
    [7.2, 13.2, 'Yedinci katın kapıları akşama kadar açık dururdu. Kimin yemeği pişse kokusu bütün kata yayılırdı.'],
    [13.38, 17.05, 'Otuz bir numarada akşamları çay içilir, televizyon izlenirdi.'],
    [17.18, 21.8, 'Dördüncü katta santral vardı. Telefon çaldı mı, arayanı sesinden tanırdık.'],
    [21.94, 26.9, 'Sonra asansörü yenilediler. Kaç kişi binse sayıp söylüyordu. Pek sevdik.'],
    [27.75, 31.2, 'Bir akşam üç kişi bindik. Asansör dört dedi.'],
    [31.4, 35.25, 'Ertesi gün yedinci katta aynı komşuya iki kere selam verdim.'],
    [35.4, 40.5, 'Daireler birer birer boşaldı. Gözlerim de söndü. Artık kulağımla sayıyorum.'],
    [40.76, 43, 'Bu gece asansöre yine birileri bindi.']],
  ending: [
    [0, 3.6, 'Kapıyı açıp çıktılar. Saydım, tamdı.'], [4.65, 8.25, 'Çıkışlarını deftere yazdım. İçerisi boş kalmalıydı.'],
    [9.24, 12, 'Sonra asansör kendiliğinden yukarı çıktı.'], [12.88, 15.88, 'Binada biri kaldı. Yüzünü de sizden almış.']],
  copy: [[0, 1.9, 'Beni yukarıda unuttunuz.'], [3.25, 4.9, 'Bir dahaki sefere doğru sayın.']]
};
// The title card: five blows, five letters, and the copy a few steps nearer with each. The music, started at its second `from`, lands on the first and the last blow;
// the three between are the game's own slam. The strings peak at `off` and the lights die.
export const CARD = { from: 2, hits: [3.95, 5.6, 7.2, 8.8, 11.4], off: 17.5, len: 21.6 };
const FOLK = {
  aydin: { body: 0, age: .55, skin: '#d6a27c', weight: .6, hair: 'short3', hairC: '#4f311d', beard: 'moustache', brow: 4, top: 'sweater', topC: '#8c2f2a', low: 'slacks', lowC: '#2b2b2d', shoe: 'loafer', shoeC: '#2b2b2d' },
  korkmaz: { body: 1, age: .4, skin: '#e8bd9c', hair: 'bun', hairC: '#2e1c12', brow: 2, lash: 1, top: 'blouse', topF: 'flower', topC: '#c9b98a', low: 'skirt', lowC: '#34466b', shoe: 'loafer', shoeC: '#5b3a55' },
  saygin: { body: 1, age: .95, skin: '#e8bd9c', weight: .65, height: .3, hair: 'none', hairC: '#8f8a84', brow: 1, hat: 'yazma', hatC: '#e4dfd2', top: 'sweater', topC: '#55683f', low: 'slacks', lowC: '#5b3a55', shoe: 'loafer', shoeC: '#2b2b2d' },
  genc: { body: 0, age: .2, skin: '#ba845c', hair: 'curls', hairC: '#17110e', brow: 6, top: 'shirt', topF: 'plaid', topC: '#2f5d62', low: 'jeans', lowC: '#34466b', shoe: 'trainer', shoeC: '#e4dfd2' }
};
export function createFilm(c) {
  const { w3, scene, camera, play, lift, say, front, me, other, renderer, calm } = c, B = w3.ground, S4 = w3.four;
  const bars = Object.assign(document.createElement('div'), { id: 'bars', hidden: true, innerHTML: '<i></i><i></i><p></p><svg width="0" height="0"><filter id="rot" x="-10%" y="-20%" width="120%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".035 .09" numOctaves="3" seed="3"/><feDisplacementMap in="SourceGraphic" scale="14"/></filter></svg><h2 aria-label="Hitei">' + [...'HİTEİ'].map(x => `<span>${x}</span>`).join('') + '</h2>' }); document.body.append(bars); const hint = bars.querySelector('p'), title = bars.querySelector('h2'), letters = [...title.children], noise = bars.querySelector('feTurbulence'), warp = bars.querySelector('feDisplacementMap'), black = document.querySelector('#black');
  let on = null, cast = {}, shots = [], i = -1, t = 0, len = 1, done = null, score = null, face = null, amb = null, voice = null, keep = null, dark = 0, tv = 0, F = null;
  const lamps = (list, v) => { for (const l of list) l.set(v); };
  const actor = (n, x, z, yaw, o = {}) => { const a = cast[n]; a.g.visible = true; a.g.position.set(x, 0, z); a.g.rotation.y = yaw; return Object.assign(a, { act: { x, z, yaw, phase: 0, ...o } }); };
  const extra = (n, ch, x, z, yaw, o) => { cast[n] = ch; return actor(n, x, z, yaw, o); };
  const clear = () => { for (const n in cast) cast[n].g.visible = false; };
  const cam = (from, to, look0, look1 = look0, fov = 50) => k => { const e = ease(k); camera.position.lerpVectors(from, to, e); camera.lookAt(look0.clone().lerp(look1, e)); if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); } };
  const light = (x, y, z, color, v) => { front.position.set(x, y, z); front.color.set(color); front.intensity = v; F = v; };
  // Then: warm, lit, no fog. Now: what the players know.
  const mood = (day, fog = .055) => { scene.environmentIntensity = .035 + day * .3; scene.fog.density = fog * (1 - day * .7); renderer.toneMappingExposure = keep.exposure * (1 + day * .35); };
  const hall = (n, lampV) => { w3.use(n); w3.shaft.visible = false; lamps(w3.lamps, n === 7 ? lampV : 0); lamps(S4.lamps, n === 4 ? lampV : 0); lamps(B.lamps, n === 0 ? lampV : 0); };
  const gate = v => { for (const { a, s } of B.leaves) a.rotation.y = s * v * 1.45; B.lock.visible = !v; };
  const doors = (v, list = FLATS) => { for (const f of list) f.door.hinge.rotation.y = v * 1.72; };
  const speak = (film, n, o = {}) => { const [a, b, text] = LINES[film][n]; voice = play(film, { vol: 1.5, reverb: false, at: a, dur: b - a - .02, ...o }); score?.fade(.2, .6); say(text, b - a + .4); return b - a; };
  // Sitting: thighs level, shins down, the seat under them.
  const sit = (a, h = .5) => { const b = a.bones; for (const s of 'LR') { b['thigh' + s].rotation.x = -1.5; b['shin' + s].rotation.x = 1.5; } a.g.position.y = h - a.J[a.id.thighL][0].y + .07; };
  const picture = () => { const g = w3.flats.tv.canvas.getContext('2d'); g.fillStyle = '#2c5a86'; g.fillRect(0, 0, 96, 72); g.fillStyle = '#7fb0cf'; for (let k = 0; k < 4; k++) g.fillRect((t * 9 + k * 27) % 108 - 12, 8 + k * 6, 14, 3); g.fillStyle = '#3a2418'; g.beginPath(); g.arc(48, 27, 10, 0, 7); g.fill(); g.fillStyle = '#d9a98a'; g.beginPath(); g.ellipse(48, 30, 7.5, 9, 0, 0, 7); g.fill(); g.fillStyle = '#5a1f22'; g.fillRect(43, 34 + (Math.sin(t * 9) > 0 ? 1 : 0), 10, 1.6); g.fillStyle = '#23262e'; g.fillRect(28, 43, 40, 20); g.fillStyle = '#b3261e'; g.fillRect(0, 60, 96, 12); g.fillStyle = '#fff'; g.font = '700 9px Arial'; g.fillText('HABERLER', 6, 69); w3.flats.tv.tex.needsUpdate = true; w3.flats.tv.mat.color.set('#fff'); };
  const people = () => [me, ...c.friends()];
  const STORY = [
    { line: 0, pad: 1.6, wait: 1, set() { hall(0, 1.5); mood(1); gate(1); amb = play('ring', { vol: 0 }); actor('kapici', -.7, -3.7, PI / 2 + .25); actor('korkmaz', 4.6, -2.95, -PI / 2, { walk: 1.05, dir: -1, axis: 'x', until: 1.0 }); actor('saygin', -1.9, -4.55, .3, { sit: .48 }); light(1.6, 2.3, -2.4, '#ffe2b8', 3.4); }, cam: cam(V(-2.5, 1.65, -.7), V(-1.9, 1.55, -1.0), V(1.2, 1.15, -3.3), V(1.4, 1.2, -3.2), 58) },
    { line: 1, pad: .9, set() { hall(7, 1.35); mood(1); doors(1); actor('korkmaz', .52, -5.5, -PI / 2 - .35, { talk: 1 }); actor('saygin', -.55, -5.25, PI / 2 + .1, { talk: .4 }); actor('genc', .1, -14.5, 0, { walk: 1.35, dir: 1, axis: 'z', until: -7.6 }); light(-.2, 2.2, -4, '#ffd9a0', 2.6); }, cam: cam(V(.35, 1.55, -1.2), V(.1, 1.5, -2.7), V(0, 1.25, -7), V(0, 1.3, -7), 52) },
    { line: 2, pad: 1.8, set() { hall(7, 1.2); mood(1); doors(0); actor('aydin', -3.05, -2.18, PI, { sit: .53 }); actor('saygin', -3.98, -2.18, PI, { sit: .53, talk: .7 }); light(-3.7, 2.2, -3.5, '#ffc885', 3.2); tv = 1; }, frame: picture, cam: cam(V(-5.55, 1.5, -3.5), V(-5.45, 1.4, -4.2), V(-3.9, 1.0, -5.1), V(-3.45, .85, -2.3), 58) },
    { line: 3, pad: 1, set() { hall(4, 1.3); mood(1); actor('korkmaz', -.35, -9.35, PI, { talk: .8, aim: V(-.55, 1.38, -9.9) }); actor('genc', 1.75, -8.8, -2.5, { talk: 0 }); play('ring', { vol: .5, reverb: false, at: 0, dur: 1.4 }); light(.4, 2.3, -8.2, '#ffe0ae', 3.4); }, frame() { S4.jacks.forEach((j, k) => { j.lamp.emissiveIntensity = sin(t * (2 + k * .37) + k * 2) > .3 ? 2.4 : 0; }); }, cam: cam(V(2.7, 1.65, -7.0), V(2.1, 1.6, -7.3), V(-.1, 1.25, -9.7), V(-.2, 1.3, -9.7), 54) },
    { line: 4, pad: 1.8, set() { hall(7, 1.3); mood(.8); w3.setFloor('7'); c.door(1, 1); actor('kapici', -.48, 1.15, PI); actor('aydin', .5, 1.2, PI - .1); actor('korkmaz', .05, 1.55, PI); light(0, 2.1, -1.4, '#ffe0b0', 1.6); lift('', 'v_three', { chime: false, late: 2.6 }); }, frame() { if (t > len - 2.1) c.door(0); }, cam: cam(V(.25, 1.55, -3.2), V(.05, 1.5, -2.2), V(0, 1.25, 1), V(0, 1.25, 1), 46) },
    { line: 5, pad: 5.2, set() { hall(7, 0); mood(.25); w3.shaft.visible = true; c.door(0, 1); c.shake(1); play('hum', { vol: .35, reverb: false, at: 0, dur: 9 }); actor('kapici', -.5, .95, PI + .2); actor('aydin', .52, 1.05, PI - .25); actor('korkmaz', -.02, 1.3, PI); light(0, 1.9, .2, '#ffe6c4', 1.1); }, frame() { const a = len - 5; if (t > a && !this.said) { this.said = 1; lift('Kabinde dört kişi var.', 'v_4', { chime: false }); } if (t > a + 2.4 && !this.dip) { this.dip = 1; c.cab(.04); play('switch', { vol: .6, reverb: false }); } if (t > a + 2.75 && this.dip === 1) { this.dip = 2; c.cab(.7); extra('kopya', other, .5, 1.68, PI + .12); play('mur1', { vol: .6, reverb: false, at: .2, dur: 1.2, rate: .8 }); } light(0, 1.9, .2, '#ffe6c4', t > a + 2.4 && t < a + 2.75 ? 0 : 1.1); }, end() { this.said = this.dip = 0; c.cab(1); c.shake(0); }, cam: cam(V(.12, 1.62, -.0), V(.02, 1.6, .12), V(.05, 1.42, 1.4), V(.12, 1.45, 1.5), 68) },
    { line: 6, pad: 3.4, set() { hall(7, .55); mood(.12); doors(1, [FLATS[0]]); c.door(1, 1); actor('aydin', -.72, -3.9, .5); extra('kopya', other, .12, -13.05, .05); light(-.4, 1.9, -2.8, '#ffcf98', 1.3); play('corridor', { vol: .5, reverb: false, at: 1, dur: 8 }); }, frame(k) { if (k > .74 && !this.off) { this.off = 1; w3.lamps[0].set(.12); w3.lamps[1].set(.12); play('switch', { vol: .7, rate: .7 }); front.intensity = 0; } }, end() { this.off = 0; }, cam(k) { const a = ease(clamp((k - .32) / .4, 0, 1)); camera.position.lerpVectors(V(.42, 1.58, -1.6), V(.3, 1.52, -6.6), ease(clamp((k - .2) / .8, 0, 1))); camera.lookAt(V(-.68, 1.5, -3.9).lerp(V(.1, 1.3, -13), a)); lens(48); } },
    { line: 7, pad: 1.2, set() { hall(0, 0); B.lamps[2].set(.35); mood(0, .05); gate(0); actor('kor', .06, -10.4, 0); light(-.5, 1.1, -9.3, '#ffb070', .9); play('floor4', { vol: .5, reverb: false, at: 2, dur: 9 }); play('steam', { vol: .12, at: 0, dur: 3 }); }, cam: cam(V(.34, 1.55, -8.5), V(.12, 1.6, -9.35), V(.05, 1.45, -10.4), V(.05, 1.6, -10.4), 44) },
    { line: 8, pad: 4.6, wait: .5, set() { hall(7, 0); mood(0); w3.setFloor('9'); c.door(1, 1); people().slice(0, 4).forEach((p, k) => extra('oyuncu' + k, p, [0, -.52, .52, 0][k], [.75, 1.2, 1.2, 1.6][k], PI + [0, -.2, .2, 0][k])); light(-.75, 1.95, -.75, '#ffeedb', 1.7); }, frame() { if (t > len - 4.2) c.door(0); if (t > len - 1.9 && !this.off) { this.off = 1; black.style.opacity = 1; play('slam', { vol: .8, reverb: false }); } }, end() { this.off = 0; }, cam: cam(V(0, 1.45, -3.1), V(0, 1.42, -1.9), V(0, 1.2, .75), V(0, 1.2, .75), 60) },
    { card: 1, j: 0, set() {
      hall(7, 0); mood(0, .05); other.as(face, { wrong: true }); extra('kopya', other, 0, -13, 0, { still: 1 }); this.j = 0; black.style.transition = 'none'; black.style.opacity = 1; title.className = 'on'; light(0, 2, -12, '#ffb58a', 0);
      const old = score; old?.fade(0, .3); setTimeout(() => { try { old?.stop(); } catch { } }, 900); score = play('title', { vol: 1.15, reverb: false, at: CARD.from, dur: 22.9 }); cast.kopya.g.visible = false;
    }, frame() {
      const { hits, off } = CARD, j = hits.filter(h => h <= t).length, last = j === hits.length, z = [-13, -9.4, -6.4, -4, -2.3][j - 1];
      if (j !== this.j) { this.j = j; letters[j - 1]?.classList.add('on'); cast.kopya.g.visible = true; if (j > 1 && !last) play('slam', { vol: .75 + j * .1, rate: .5, reverb: true }); noise.setAttribute('seed', j * 7); const a = cast.kopya; a.act.z = z; a.act.pitch = last ? -.06 : .12 - j * .03; if (last) light(.3, 1.35, z + .75, '#ff7a52', 0); else light(j % 2 ? .5 : -.5, 2.1, z + 1.1, '#ffb58a', 0); }
      const s = j ? t - hits[j - 1] : 9, flick = !calm() && last && s > .5 && sin(t * 47) * sin(t * 13.7) > .55 ? .45 : 1, v = t > off ? 0 : !j ? .16 * clamp((t - 1) / 2, 0, 1) * (calm() || sin(t * 23) * sin(t * 5.1) < .5 ? 1 : .2) : last ? min(1, s * 14) * flick : Math.exp(-max(0, s - .35) * (calm() ? 1.6 : 2.6));
      F = v * (last ? 1.5 : 3.4); black.style.opacity = 1 - min(1, v * 1.4); warp.setAttribute('scale', (5 + 46 * Math.exp(-s * 6)).toFixed(1)); this.shake = calm() ? 0 : Math.exp(-s * 5) * .02 + (last && t < off ? ((t - hits[4]) / (off - hits[4])) ** 2 * .006 : 0);
      title.classList.toggle('dead', t > off); title.style.opacity = t > CARD.len - 1.4 ? max(0, (CARD.len - .3 - t) / 1.1) : !calm() && t > off && sin(t * 31) * sin(t * 7.3) > .72 ? .25 : 1;
    }, end() { black.style.transition = ''; title.className = ''; title.style.opacity = ''; letters.forEach(l => l.classList.remove('on')); }, cam() {
      const last = this.j === 5, y = other.eyeY, q = this.shake || 0, a = last ? min(1, (t - CARD.hits[4]) / (CARD.off - CARD.hits[4])) : 0; camera.position.set(sin(t * 61) * q, (last ? y - .02 : 1.5) + sin(t * 53) * q, last ? -1.5 - a * .32 : -.9); camera.lookAt(0, last ? y - .07 : 1.32, last ? -2.3 : -13); lens(last ? 40 : 38);
    } }
  ];
  const END = [
    { line: 0, pad: 1.7, wait: .8, set() { hall(0, .5); mood(.12); gate(1); people().slice(0, 4).forEach((p, k) => extra('oyuncu' + k, p, 1.2 - k * .85, -3 + (k % 2 ? .28 : -.2) * (k ? 1 : 0), PI / 2, { walk: 1.0, dir: 1, axis: 'x', until: 5.0 - k * .3 })); light(2.2, 2.1, -3, '#bcd6ea', 1.6); }, cam: cam(V(-1.7, 1.55, -2.7), V(-1.1, 1.5, -2.75), V(4, 1.15, -3), V(4, 1.2, -3), 48) },
    { line: 1, pad: 1.3, set() { hall(0, 0); mood(.05); gate(0); actor('kor', -3.4, -6.42, 0, { sit: .5, pitch: .3 }); light(-2.7, 1.5, -5.75, '#ffc184', 2.3); play('tick', { vol: .3, reverb: false }); }, cam: cam(V(-1.75, 1.5, -5.6), V(-2.05, 1.42, -5.65), V(-3.4, 1.05, -6.1), V(-3.4, 1.1, -6.1), 48) },
    { line: 2, pad: 4.8, set() { hall(7, 0); mood(0); w3.shaft.visible = true; c.door(0, 1); c.shake(1); c.cab(.8); w3.setFloor('Z'); play('hum', { vol: .5, reverb: false, at: 0, dur: 8 }); light(0, 1.8, 1.2, '#ffe0b0', .25); this.n = 0; }, frame(k) { const n = min(7, t * 1.75 | 0); if (n !== this.n) { this.n = n; w3.setFloor(String(n)); play('tick', { vol: .25, reverb: false }); } if (t > len - 4 && !this.said) { this.said = 1; c.shake(0); lift('Kabinde bir kişi var.', 'v_one', { chime: false }); } }, end() { this.said = 0; c.shake(0); }, cam: cam(V(-.55, 1.5, 1.8), V(-.2, 1.6, 1.35), V(.1, 1.6, 0), V(.02, 1.95, 0), 62) },
    { line: 3, pad: .8, set() { hall(7, .7); mood(.04); c.door(1, 1); doors(1, [FLATS[1], FLATS[2]]); extra('kopya', other, 0, -13.2, 0, { still: 1 }); light(0, 2, -12, '#ffcf98', .5); play('switch', { vol: .6 }); amb = play('corridor', { vol: .6, reverb: false, at: 1, dur: 12 }); }, cam: cam(V(.1, 1.5, -1.2), V(0, 1.52, -9.6), V(0, 1.3, -13.2), V(0, 1.45, -13.2), 46) },
    { line: 0, film: 'copy', both: 1, pad: 2.6, wait: .6, set() { hall(7, .45); w3.lamps[2].set(.7); mood(0); extra('kopya', other, 0, -13.2, 0, { still: 1 }); light(.35, 1.75, -12.3, '#d8c3a0', .75); score?.fade(.3, .4); }, frame() { if (t > len - 1.7 && !this.off) { this.off = 1; lamps(w3.lamps, 0); front.intensity = 0; black.style.transition = 'none'; black.style.opacity = 1; play('switch', { vol: .9, rate: .7, reverb: false }); score?.fade(0, 1.4); setTimeout(() => { black.style.transition = ''; }, 60); } }, end() { this.off = 0; }, cam(k) { const y = other.eyeY; camera.position.lerpVectors(V(.1, y + .02, -12.25), V(.03, y, -12.62), ease(k)); camera.lookAt(0, y - .03, -13.2); lens(40); } }
  ];
  const lens = f => { if (camera.fov !== f) { camera.fov = f; camera.updateProjectionMatrix(); } };
  const cut = n => {
    const old = shots[i]; old?.end?.(); amb?.fade?.(0, .3); amb = null; i = n; t = 0; clear(); const s = shots[i]; if (!s) return finish();
    if (s.card) { len = CARD.len; s.spoken = 1; s.set(); return; } const L = LINES[s.film || on][s.line], len0 = s.both ? LINES.copy[1][1] : L[1] - L[0]; len = (s.wait || .35) + len0 + s.pad; s.spoken = 0; s.set(); score?.fade(.5, .8);
  };
  const finish = () => { const f = done; stop(); f?.(); };
  // Puts the building back the way the game left it.
  const stop = () => {
    if (!on) return; shots[i]?.end?.(); on = null; for (const x of [score, voice, amb]) { x?.fade?.(0, .25); const y = x; setTimeout(() => { try { y?.stop(); } catch { } }, 700); } score = voice = amb = null; clear(); bars.hidden = true; document.body.classList.remove('film');
    for (const n of Object.keys(FOLK).concat('kapici', 'kor')) { const a = cast[n]; if (!a) continue; scene.remove(a.g); for (const p in a.parts) a.parts[p].geometry.dispose(); } cast = {};
    scene.environmentIntensity = keep.env; scene.fog.density = keep.fog; renderer.toneMappingExposure = keep.exposure; camera.fov = 72; camera.updateProjectionMatrix(); camera.rotation.order = 'YXZ'; hall(7, 0); doors(0); gate(0); c.cab(1); c.shake(0); w3.flats.tv.mat.color.set('#111'); S4.jacks.forEach(j => { j.lamp.emissiveIntensity = 0; }); front.intensity = 0; front.color.set('#ffeedb'); document.querySelector('#sub').textContent = ''; for (const p of [me, other]) p.g.position.y = 0;
  };
  const start = (film, { onDone, skip, copy } = {}) => {
    if (on) stop(); on = film; done = onDone; face = copy; keep = { env: .035, fog: .055, exposure: renderer.toneMappingExposure }; shots = film === 'story' ? STORY : END; cast = {};
    const need = film === 'story' ? { ...FOLK, kapici: { ...KEEPER, hat: 'cap', age: .8 } } : {}; for (const n in need) { cast[n] = new Character(cleanPerson(need[n])); scene.add(cast[n].g); }
    cast.kor = new Character(cleanPerson(KEEPER)); cast.kor.as(KEEPER, { blind: true }); scene.add(cast.kor.g); if (film === 'story') other.as({ v: 2, ...FOLK.aydin }, { wrong: true }); else other.as(copy, { wrong: true });
    clear(); me.g.visible = other.g.visible = false; bars.hidden = false; hint.textContent = skip || ''; document.body.classList.add('film'); score = play('score', film === 'story' ? { vol: .5, reverb: false } : { vol: .5, reverb: false, at: 35, dur: 39.5 }); black.style.background = ''; cut(0); black.style.transition = 'none'; black.style.opacity = 1; setTimeout(() => { black.style.transition = ''; black.style.opacity = 0; }, 80);
  };
  const update = dt => {
    if (!on) return; t += dt; const s = shots[i], k = min(1, t / len); front.intensity = F;
    if (!s.spoken && t > (s.wait || .35)) { s.spoken = 1; if (s.both) { const [a, b] = LINES.copy; voice = play('copy', { vol: 1.9, reverb: true }); say(a[2], a[1] - a[0]); c.after(b[0], () => on && say(b[2], b[1] - b[0] + .5)); } else speak(s.film || on, s.line); }
    s.frame?.(k); if (!on) return; const speaking = s.spoken && t < len - s.pad;
    for (const n in cast) { const a = cast[n], q = a.act; if (!a.g.visible || !q) continue; const far = q.until === undefined ? 0 : (q.until - q[q.axis]) * q.dir; let sp = 0; if (q.walk && far > .02) { sp = q.walk; q[q.axis] += q.dir * min(far, sp * dt); q.phase += sp * dt / .74; const st = Math.floor(q.phase); if (st !== q.step) { q.step = st; play('step', { vol: .3, pos: V(q.x, .1, q.z) }); } }
      a.g.position.set(q.x, 0, q.z); a.g.rotation.y = q.yaw; if (q.aim) { /* hands stay down: the board does the talking */ } else a.release(); a.release(); a.headless(false); const mouth = n === 'kopya' ? (s.both && speaking && (t - s.wait < 1.55 || t - s.wait > 3.3) ? .35 + .35 * sin(t * 13) * sin(t * 5) : 0) : q.talk ? max(0, sin(t * 11 + q.x * 9) * sin(t * 3.1 + q.x * 5)) * q.talk : 0; a.update(dt, { phase: q.phase, speed: sp, talk: mouth, pitch: q.pitch || 0 }); if (q.sit) sit(a, q.sit); }
    typeof s.cam === 'function' && s.cam(k); if (t >= len) cut(i + 1);
  };
  return { start, stop, update, end: finish, get on() { return on; }, get shot() { return i; }, jump(n, at = 0) { cut(n); t = at; }, get len() { return shots.map(s => { const L = LINES[s.film || on]?.[s.line]; return s.card ? CARD.len : L ? (s.wait || .35) + (s.both ? LINES.copy[1][1] : L[1] - L[0]) + s.pad : 0; }).reduce((a, b) => a + b, 0); } };
}
