// What every floor shares: the people on it, the thing that walks in the dark, doors, and using things.
// One player's machine (the host) runs sim(); everybody runs view() on the same state, so friends see one world.
import * as THREE from 'three';
export const clamp = THREE.MathUtils.clamp, $ = s => document.querySelector(s), V = (x, y, z) => new THREE.Vector3(x, y, z), pick = a => a.splice(Math.random() * a.length | 0, 1)[0], any = a => a[Math.random() * a.length | 0];
export const RULES = { battery: 110, lives: 3, walk: 1.2, hunt: 2.0, rage: .22 };
// The disguise: seconds before the first one, between two, how long it walks beside someone, and how long a torch must stay on its face.
export const BLEND = { first: 30, gap: [34, 60], stay: [18, 30], stare: 2.2 };
const turnTo = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
// c: play, cast(name, ...args) to all, tell(id, name, ...args) to one, after, players(), me(), host(), other, camera, fwd, clear, key(), act(i)
// F: floor: s, things, doors, spawn, route, lit, wander, room, hud. Optional: think (a floor's own creature), hear, steps and voice (how far walking and talking carry), mute, jingle
export function createCore(c, F) {
  const { s, doors } = F, n = { pos: F.spawn.clone(), goal: null, see: 0, wait: 3, step: 0, stuck: 0, frozen: false, yaw: 0, sp: 0, phase: 0, lastDoor: null, prey: null, dist: 99, hum: 6, pound: 0, mask: null, near: null, cool: BLEND.first, left: 0, look: 0, hush: 0, echo: 5 }; let told = false;
  let act = null, hold = null, heart = 0;
  const at = p => [+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2)], snd = (name, pos, o = {}) => c.cast('snd', name, { ...o, pos: pos && at(pos) }), say = (t, h) => c.cast('say', t, h), tell = (p, t, h) => c.tell(p.id, 'say', t, h);
  const noise = (pos, range) => { if (!s.awake) return; if (F.hear) return F.hear(pos, range); if (n.wait > 6) return; if (Math.hypot(pos.x - n.pos.x, pos.z - n.pos.z) < range) n.goal = V(pos.x, 0, pos.z); };
  const live = () => c.players().filter(p => !p.out);
  const doorPos = d => V(d.x, 1, d.z);
  const toggle = d => { d.goal = d.goal ? 0 : 1; snd(d.goal ? 'creak' : 'shut', doorPos(d), { vol: .75 }); noise(doorPos(d), d.goal ? 6 : 8); };
  const beamOn = (p, o) => { if (!p.torch || p.bat <= 0) return false; const e = p.eye, d = V(o.x - e.x, 1.25 - e.y, o.z - e.z), l = d.length(); return l < 9.5 && d.normalize().dot(p.fwd) > (l < 2 ? .7 : .9) && c.clear(e, V(o.x, 1.3, o.z)); };
  // One step along the route, or a shut door to lean on. Returns true while a door holds it.
  const walk = (dt, sp, onEdge) => {
    const to = F.route(n.pos, n.goal), tx = to.x - n.pos.x, tz = to.z - n.pos.z, l = Math.hypot(tx, tz) || 1; n.sp = sp;
    const door = doors.find(d => d.open < .6 && Math.hypot(n.pos.x - d.x, n.pos.z - d.z) < .85 && (d.nx ? Math.sign(tx) === -Math.sign(n.pos.x - d.x) && Math.abs(tx) > .2 && Math.abs(n.pos.z - d.z) < .5 : Math.sign(tz) === -Math.sign(n.pos.z - d.z) && Math.abs(tz) > .2 && Math.abs(n.pos.x - d.x) < .5));
    if (door) {
      // A shut door: it leans on the wood and pounds until the frame gives.
      n.sp = 0; if (n.lastDoor !== door) { n.lastDoor = door; n.stuck = 4.6 - Math.min(2, s.rage * .4); n.pound = 0; } n.stuck -= dt; n.pound -= dt; n.yaw = Math.atan2(tx, tz); if (n.pound <= 0) { const part = Math.random() * 1.6; snd('pound', doorPos(door), { vol: 1.5, at: part, dur: .9 }); snd('rattle', doorPos(door), { vol: .5 }); n.pound = .8 + Math.random() * .5; }
      if (n.stuck <= 0) { if (door.locked) { n.goal = null; n.lastDoor = null; } else { door.goal = 1; n.lastDoor = null; snd('break', doorPos(door), { vol: 1.2 }); } }
      return true;
    }
    const st = Math.min(l, n.sp * dt); n.pos.x += tx / l * st; n.pos.z += tz / l * st; if (n.pos.z > -.45) { n.pos.z = -.45; onEdge?.(); } n.yaw = Math.atan2(tx, tz); n.phase += st / .62; return false;
  };
  // It takes a friend's face while nobody is looking, then walks along with someone else. Light doesn't stop it like this. A torch held on the face does.
  // What gives it away: no torch, no breathing, lips that stay shut when it speaks.
  const between = ([a, b]) => a + Math.random() * (b - a), flat = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);
  const seen = p => { const dx = n.pos.x - p.eye.x, dz = n.pos.z - p.eye.z, l = Math.hypot(dx, dz) || 1, f = Math.hypot(p.fwd.x, p.fwd.z) || 1; return l < 17 && (l < 1.5 || (dx * p.fwd.x + dz * p.fwd.z) / l / f > .4) && c.clear(V(n.pos.x, 1.4, n.pos.z), p.eye); };
  const echo = id => c.cast('echo', id, Math.random() * 997 | 0, at(V(n.pos.x, 1.55, n.pos.z)));
  const disguise = P => { let best = null, top = 2.5; for (const t of P) if (t.eye.z < .1) for (const x of c.players()) { if (x === t || x.out) continue; const v = flat(t.eye, x.eye) + (c.clear(t.eye, x.eye) ? 0 : 6); if (v > top) { top = v; best = [t, x]; } } if (!best) { n.cool = 4; return; } n.near = best[0].id; n.mask = best[1].id; n.left = between(BLEND.stay); n.look = n.see = n.hush = 0; n.prey = null; n.echo = 4 + Math.random() * 4; c.cast('mask', n.mask, true); };
  const unmask = loud => { const id = n.mask; n.mask = n.near = null; n.look = n.hush = 0; n.cool = between(BLEND.gap); c.cast('mask', id, false); if (loud) { snd('mur2', V(n.pos.x, 1.55, n.pos.z), { vol: 1.6, at: .4, dur: 1.6, rate: .8 }); snd('scare', V(n.pos.x, 1.5, n.pos.z), { vol: .6, rate: .7 }); } };
  // Returns true while the disguise decides what it does.
  const beside = (dt, P) => {
    const t = P.find(p => p.id === n.near), x = c.players().find(p => p.id === n.mask), o = P.some(seen); n.frozen = false; if (!t || !x || s.hunt) { unmask(o); return false; }
    const d = flat(t.eye, n.pos), lift = t.eye.z > .1, face = V(n.pos.x, 1.6, n.pos.z), who = P.find(p => { if (!p.torch || p.bat <= 0) return false; const v = face.clone().sub(p.eye), l = v.length(); return l < 5 && v.normalize().dot(p.fwd) > .965 && c.clear(p.eye, face); });
    n.look = clamp(n.look + (who ? dt / BLEND.stare : -dt / 3), 0, 1); if (n.look >= 1) { unmask(true); n.wait = 2.2; n.sp = 0; n.see = 5; n.prey = who.id; if (!told) { told = true; c.after(1.6, () => say('Kılığınıza girebiliyor. Şüphelenirseniz feneri yüzüne tutun.', 5)); } return true; }
    if (d < 3.8) n.left -= dt; n.echo -= dt; if (n.echo < 0) { n.echo = 8 + Math.random() * 8; if (n.dist < 10) echo(n.mask); }
    if (n.left <= 0) { if (lift) { if (!o) unmask(false); } else if (n.hush || !F.lit(n.pos)) { // it can't strike in the light, so it waits for the dark
      if (!n.hush) { n.hush = 1.4; snd('breath', face, { vol: 1.3 }); } n.hush -= dt; n.sp = 0; n.yaw = Math.atan2(t.eye.x - n.pos.x, t.eye.z - n.pos.z); if (n.hush <= 0) { unmask(true); n.wait = 1.1; n.see = 5; n.prey = t.id; n.goal = V(t.eye.x, 0, t.eye.z); } return true; } }
    if (d < (n.sp ? 1.7 : 2.3) || (lift && n.pos.z > -.6)) { n.sp = 0; n.yaw = Math.atan2(t.eye.x - n.pos.x, t.eye.z - n.pos.z); return true; }
    const door = doors.find(q => q.open < .6 && Math.hypot(n.pos.x - q.x, n.pos.z - q.z) < 1); if (door && !door.locked) { if (!door.goal) { door.goal = 1; snd('creak', doorPos(door), { vol: .75 }); } if (door.open < .45) { n.sp = 0; return true; } }
    n.goal = V(t.eye.x, 0, t.eye.z); walk(dt, d > 5 ? 2.6 : d > 3 ? 2.1 : 1.7); return true;
  };
  const think = dt => {
    const P = live(), prey = []; let held = false; n.dist = 99;
    for (const p of P) { const d = Math.hypot(p.eye.x - n.pos.x, p.eye.z - n.pos.z), lift = p.eye.z > .15; n.dist = Math.min(n.dist, d); if (!n.mask && beamOn(p, n.pos)) { held = true; p.bat = Math.max(0, p.bat - dt * 100 / RULES.battery * 1.3); } if (!lift && d < (p.torch ? 13 : 7) && c.clear(V(n.pos.x, 1.4, n.pos.z), p.eye)) prey.push({ p, d }); }
    prey.sort((a, b) => a.d - b.d); const t = prey[0]; if (n.mask) { if (beside(dt, P)) return; } else n.cool -= dt; n.frozen = !!(held || F.lit(n.pos));
    if (n.wait > 0) { n.wait -= dt; n.sp = 0; if (n.wait > 0) return; }
    if (n.cool <= 0 && P.length > 1 && !s.hunt && n.see <= 0 && !P.some(seen)) { disguise(P); if (n.mask) return; }
    if (n.frozen) { n.sp = 0; if (t && t.d < 6) { n.see = 4; n.prey = t.p.id; } }
    else {
      if (t) { n.see = 5; n.prey = t.p.id; n.goal = V(t.p.eye.x, 0, t.p.eye.z); } else n.see -= dt; if (s.hunt) { const q = P.filter(p => p.eye.z < .15).sort((a, b) => a.eye.distanceTo(n.pos) - b.eye.distanceTo(n.pos))[0]; if (q) n.goal = V(q.eye.x, 0, q.eye.z); }
      if (!n.goal || Math.hypot(n.goal.x - n.pos.x, n.goal.z - n.pos.z) < .35) { n.goal = F.wander(P.length ? any(P).eye : n.pos); n.wait = .6 + Math.random() * 2; }
      walk(dt, (n.see > 0 ? RULES.hunt : RULES.walk) + s.rage * RULES.rage, () => { if (!t) n.goal = null; });
      const g = prey.find(q => q.d < .85 && Math.abs(q.p.eye.y - 1.5) < .7); if (g) grab(g.p);
    }
    // It tries to talk. The lips are sewn, so only the shape of a sentence comes out.
    n.hum -= dt; if (n.hum < 0) { n.hum = 7 + Math.random() * 9; const voices = P.length > 1 && !n.frozen && n.dist > 4.5 && n.dist < 18 && Math.random() < .45 ? c.voices() : []; if (voices.length) echo(any(voices)); else if (n.dist < 11) snd(any(['mur1', 'mur2']), V(n.pos.x, 1.55, n.pos.z), { vol: n.frozen ? 1.5 : 1.15, at: Math.random() * 2.6, dur: 1.3 + Math.random() * 1.3, rate: .86 + Math.random() * .1 }); else if (n.dist < 16) snd('breath', V(n.pos.x, 1.5, n.pos.z), { vol: 1 }); }
  };
  const grab = p => { if (p.out || c.god?.()) return; p.out = true; s.lives--; const lost = F.dropped?.(p) || 0, end = s.lives <= 0, from = at(n.pos); n.goal = null; n.see = 0; n.prey = null; c.cast('caught', p.id, from, end); n.wait = 3.2; n.sp = 0; c.after(2.6, () => { n.pos.copy(F.spawn); n.wait = 7; if (!F.think) c.cast('mask', p.id); }); c.after(3.4, () => { if (end) return c.cast('finish', F.over || 'Bir daire daha doldu.', summary()); p.out = false; p.bat = Math.max(p.bat, 35); c.tell(p.id, 'back', typeof lost === 'string' ? lost : lost ? 'Asansörde uyandın. Taşıdığın sigortalar yine dairelerde.' : 'Asansörde uyandın.'); }); };
  const summary = () => ({ time: Math.round(s.time), lives: s.lives, floor: s.floor });
  // Everything below runs on every machine.
  const show = dt => {
    const g = c.other.g; if (c.holding()) return; g.visible = !!s.awake; if (!g.visible) return; g.position.set(n.pos.x, 0, n.pos.z); const prey = c.players().find(p => p.id === n.prey), ya = prey && (n.frozen || n.see > 0) ? Math.atan2(prey.eye.x - n.pos.x, prey.eye.z - n.pos.z) : n.yaw; if (!n.frozen) g.rotation.y += turnTo(g.rotation.y, ya) * (1 - Math.exp(-dt * 7)); c.other.grab = 0; if (n.mask) c.other.reveal(n.look * .85); c.other.update(dt, { phase: n.phase + .5, speed: n.frozen ? 0 : Math.min(n.sp, 1.9) });
    if (Math.floor(n.phase) !== n.step) { n.step = Math.floor(n.phase); if (n.sp > .1) { c.play('step', { vol: n.mask ? .34 : .55, pos: V(n.pos.x, .1, n.pos.z), rate: n.mask ? .9 : .74 }); F.jingle?.(n); } }
    const e = c.camera.position, d = Math.hypot(e.x - n.pos.x, e.z - n.pos.z), near = clamp(1 - d / 6.5, 0, 1); heart -= dt; if (near > .05 && !n.frozen && !n.mask && heart <= 0) { heart = 1.05 - near * .55; c.play('heart', { vol: near * .9, reverb: false }); }
  };
  const swing = dt => { for (const f of doors) { f.open += clamp(f.goal - f.open, -dt * 2.4, dt * 1.5); const e = f.open * f.open * (3 - 2 * f.open); f.hinge.rotation.y = e * (f.swing || 1.72); f.col.setEnabled(f.open < .45); } };
  const choose = () => { const me = c.me(), e = c.camera.position, here = F.room(e.x, e.z)?.no; let best = null, top = .84; for (const t of F.things) { if (!t.when(me)) continue; const p = t.at ? t.at() : t.pos, d = V(p.x - e.x, p.y - e.y, p.z - e.z), l = d.length(); if (l > (p.y < .75 ? 2.25 : t.r || 1.8)) continue; if (t.flat !== undefined && t.flat !== here) continue; const a = d.normalize().dot(c.fwd) + (t.pr || 0); if (a > top && (l < .9 || c.clear(e, p, t.slack || (t.x && !t.x.hide ? .95 : .35)))) { top = a; best = t; } } return best; };
  const drop = () => { if (hold?.t.x) hold.t.x.k = 0; hold = null; };
  const run = (i, id, a) => { const p = c.players().find(q => q.id === id), t = F.things[i]; if (p && t && !p.out && s.on && t.when(p)) t.do(p, a); };
  const ui = dt => {
    const me = c.me(); if (!s.on || me.out) { act = null; drop(); $('#prompt').classList.remove('on'); $('#tasks').hidden = $('#gear').hidden = true; return; } $('#tasks').hidden = $('#gear').hidden = false;
    act = choose(); if (hold && (hold.t !== act || !c.key())) drop(); if (hold) { hold.k += dt / hold.len; hold.t.prog?.(Math.min(1, hold.k) * (hold.t.x ? .55 : 1), dt); if (hold.k >= 1) { const t = hold.t; hold = null; c.act(F.things.indexOf(t)); } }
    const p = $('#prompt'); p.classList.toggle('on', !!act); p.classList.toggle('hold', !!hold); if (act) { const tx = act.label(me); if (p.children[1].textContent !== tx) p.children[1].textContent = tx; } p.lastElementChild.firstElementChild.style.transform = `scaleX(${hold ? Math.min(1, hold.k) : 0})`; hud(me);
  };
  let shown = ''; const hud = me => {
    const [list, carry] = F.hud(me), key = JSON.stringify([list, s.lives, carry]); if (key !== shown) { shown = key; $('#tasks').replaceChildren(...list.map(([k, t]) => Object.assign(document.createElement('li'), { className: k, textContent: t }))); $('#lives').replaceChildren(...[0, 1, 2].map(i => Object.assign(document.createElement('u'), { className: i < s.lives ? '' : 'off' }))); $('#carry').textContent = carry; }
    $('#batt b').style.transform = `scaleX(${me.bat / 100})`; $('#batt').classList.toggle('low', me.bat < 22);
  };
  const use = () => { if (!s.on || !act || hold) return; const me = c.me(); if (act.local?.()) return; const len = typeof act.hold === 'function' ? act.hold(me) : act.hold; if (len) { hold = { t: act, k: 0, len }; if (act.x) c.play('rummage', { vol: .5, pos: act.pos }); } else c.act(F.things.indexOf(act)); };
  const people = dt => { for (const p of live()) { if (p.torch) p.bat = Math.max(0, p.bat - dt * 100 / RULES.battery); if (p.run || p.loud) noise(p.eye, p.run ? 9 : 11); else if (p.pant) noise(p.eye, 5); else if (F.steps && p.speed > .7 && !p.quiet && !p.air) noise(p.eye, F.steps); if (F.voice && c.talking(p) > .55) noise(p.eye, F.voice); } };
  const pack = () => ({ s, d: doors.map(d => [d.goal, d.locked ? 1 : 0]), p: Object.fromEntries(c.players().map(p => [p.id, [Math.round(p.bat), p.fuses, p.out ? 1 : 0]])), ...F.pack?.() });
  const unpack = o => { for (const k in o.s) s[k] = o.s[k]; o.d.forEach(([g, l], i) => { doors[i].goal = g; doors[i].locked = !!l; }); for (const p of c.players()) if (o.p[p.id]) [p.bat, p.fuses] = o.p[p.id], p.out = !!o.p[p.id][2]; F.unpack?.(o); };
  const packN = () => [+n.pos.x.toFixed(2), +n.pos.z.toFixed(2), +n.yaw.toFixed(2), +n.phase.toFixed(2), +n.sp.toFixed(1), n.frozen ? 1 : 0, n.see > 0 ? 1 : 0, n.prey, n.mask, +n.look.toFixed(2)]; let goal = null;
  const unpackN = a => { goal = a; n.frozen = !!a[5]; n.see = a[6]; n.prey = a[7]; n.mask = a[8] || null; n.look = a[9] || 0; n.sp = a[4]; n.yaw = a[2]; if (Math.hypot(a[0] - n.pos.x, a[1] - n.pos.z) > 3) { n.pos.x = a[0]; n.pos.z = a[1]; n.phase = a[3]; } };
  const follow = dt => { if (!goal) return; const k = 1 - Math.exp(-dt * 12); n.pos.x += (goal[0] - n.pos.x) * k; n.pos.z += (goal[1] - n.pos.z) * k; n.phase += (goal[3] - n.phase) * k; };
  const update = dt => { swing(dt); F.view(dt); if (c.host()) { if (s.on) { s.time += dt; people(dt); F.sim(dt); if (s.awake && s.on) (F.think || think)(dt); } } else follow(dt); if (s.on) show(dt); ui(dt); };
  return { s, n, snd, say, tell, noise, toggle, live, grab, walk, use, update, run, pack, unpack, packN, unpackN, summary, wakeAt: (p, w) => { n.pos.copy(p); n.goal = null; n.wait = w; }, get act() { return act; }, get holding() { return !!hold; }, drop };
}
