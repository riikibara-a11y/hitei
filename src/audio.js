const files = ['hum', 'corridor', 'door', 'steps', 'fuse', 'knock', 'ding', 'voice', 'jump1', 'jump2', 'mur1', 'mur2', 'pound', 'scare', 'ring', 'line', 'break', 'floor4', 'voice4', 'catch', 'story', 'ending', 'copy', 'score', 'title'];
let ctx, master, wet; const buf = {}; let steps = [];
export const missingSounds = [];
const synth = (sec, fn) => { const b = ctx.createBuffer(1, sec * ctx.sampleRate | 0, ctx.sampleRate), d = b.getChannelData(0); let lp = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; lp += (w - lp) * .04; d[i] = fn(i / ctx.sampleRate, w, lp); } return b; };
const S = Math.sin, E = Math.exp, T = Math.PI * 2;
const made = {
  hum: () => synth(4, (t, w, l) => S(T * 50 * t) * .16 + S(T * 100 * t) * .07 + l * .35),
  corridor: () => synth(4, (t, w, l) => S(T * 100 * t) * .02 + S(T * 42 * t) * .1 + l * .2),
  door: () => synth(1.6, (t, w, l) => l * 1.2 * Math.min(1, t * 5) * (t < 1.4 ? .6 : 0) + (t > 1.35 ? S(T * 70 * t) * E(-(t - 1.35) * 22) : 0)),
  steps: () => synth(3, (t, w, l) => { const p = t % .75; return (S(T * 85 * p) * .5 + l * 2) * E(-p * 38); }),
  fuse: () => synth(1, (t, w) => (w * .7 + S(T * 160 * t) * .5) * E(-t * 34)),
  knock: () => synth(2.4, (t, w, l) => { const p = t % .75; return (S(T * 125 * p) + l * 2) * E(-p * 30) * .8; }),
  switch: () => synth(.18, (t, w) => (w * E(-t * 190) + S(T * 1900 * t) * .3 * E(-t * 120) + (t > .05 ? w * .5 * E(-(t - .05) * 260) : 0)) * .8),
  tick: () => synth(.06, (t, w) => (S(T * 2300 * t) * .5 + w * .3) * E(-t * 150)),
  drawer: () => synth(.6, (t, w, l) => (l * 1.6 + w * .05) * Math.min(1, t * 14) * E(-t * 3.4) * (1 + .5 * S(T * 31 * t)) + (t > .42 ? S(T * 140 * t) * E(-(t - .42) * 55) * .5 : 0)),
  rummage: () => synth(1.3, (t, w, l) => (w * .1 + l * .9) * (S(T * 3.1 * t) ** 2) * (.4 + .6 * S(T * 7.7 * t) ** 2) * Math.min(1, (1.3 - t) * 6)),
  creak: () => synth(1.1, (t, w, l) => { const f = 210 + 130 * S(t * 4.2) + 40 * S(t * 23); return ((S(T * f * t) + .5 * S(T * f * 2.03 * t)) * (.5 + .5 * Math.sign(S(T * (17 + t * 14) * t))) * .16 + l * .3) * Math.min(1, t * 9) * Math.min(1, (1.1 - t) * 6); }),
  shut: () => synth(.7, (t, w, l) => (S(T * 78 * t) * .9 + l * 2.4 + w * .1) * E(-t * 13)),
  slam: () => synth(1.4, (t, w, l) => Math.tanh((S(T * 54 * t) * 1.5 + l * 5 + w * .3 * E(-t * 40)) * E(-t * 5.5)) * .95),
  rattle: () => synth(.7, (t, w, l) => { const p = t % .115; return (S(T * 310 * p) * .35 + w * .22 + l * 1.4) * E(-p * 62) * (t < .58 ? 1 : 0); }),
  squeak: () => synth(.35, t => S(T * (900 + 380 * S(t * 11)) * t) * .13 * Math.min(1, t * 30) * Math.min(1, (.35 - t) * 14)),
  water: () => synth(4, (t, w, l) => (w * .13 + l * .5) * (.75 + .25 * S(T * 1.75 * t)) + (S(T * 5.25 * t) > .97 ? S(T * 820 * t) * .1 : 0)),
  tv: () => synth(3, (t, w, l) => w * .34 + S(T * 50 * t) * .06 + (S(T * .667 * t) > .5 ? S(T * 1000 * t) * .05 : 0)),
  ring: () => synth(4, t => t < 1.6 ? (S(T * 1180 * t) + S(T * 1490 * t) * .8 + S(T * 2710 * t) * .35) * (.35 + .65 * Math.abs(S(T * 11 * t))) * .3 * Math.min(1, (1.6 - t) * 9) : 0),
  steam: () => synth(3, (t, w, l) => (w * .42 - l * 1.1) * (.86 + .14 * S(T * 2.3 * t)) * Math.min(1, t * 30)),
  keys: () => synth(.5, (t, w) => [0, .05, .11, .2, .26].reduce((a, s, i) => { const p = t - s; return p < 0 ? a : a + (S(T * (3100 + i * 730) * p) + S(T * (5230 + i * 410) * p) * .6 + w * .2) * E(-p * 34) * .16; }, 0)),
  heart: () => synth(.5, t => (S(T * 52 * t) * E(-t * 16) + (t > .19 ? S(T * 44 * t) * E(-(t - .19) * 19) * .8 : 0)) * 1.1),
  pant: () => synth(.75, (t, w, l) => (w * .16 + l * .5) * ((t < .3 ? S(Math.PI * t / .3) ** 2 * .55 : 0) + (t > .34 ? S(Math.PI * (t - .34) / .41) ** 2 : 0))),
  breath: () => synth(2.4, (t, w, l) => (w * .1 + l * .7) * (S(Math.PI * Math.min(1, t / 1)) ** 2 * (t < 1 ? 1 : 0) + S(Math.PI * Math.max(0, (t - 1.15) / 1.25)) ** 2 * 1.25) * (1 + .7 * S(T * 27 * t))),
  sting: () => synth(2.2, (t, w, l) => Math.tanh([311, 329, 466, 494, 698, 739].reduce((a, f, i) => a + S(T * f * (1 + .012 * S(t * (30 + i * 5))) * t), 0) * .34 + l * 2.2) * Math.min(1, t * 40) * E(-t * 1.5)),
  ding: () => synth(2, t => (S(T * 1040 * t) + S(T * 1571 * t) * .4) * E(-t * 3) * .4)
};
const slice = (b, a, z) => { const s = Math.max(0, a * b.sampleRate | 0), n = Math.min(b.length - s, (z - a) * b.sampleRate | 0), o = ctx.createBuffer(1, n, b.sampleRate), d = o.getChannelData(0); d.set(b.getChannelData(0).subarray(s, s + n)); for (let i = 0; i < 400 && i < n; i++) d[n - 1 - i] *= i / 400; return o; };
const mix = (sec, parts) => { const o = ctx.createBuffer(1, sec * ctx.sampleRate | 0, ctx.sampleRate), d = o.getChannelData(0); for (const [b, at, rate, vol] of parts) { if (!b) continue; const q = b.getChannelData(0), s = at * ctx.sampleRate | 0; for (let i = 0; s + i < d.length; i++) { const x = i * rate, k = x | 0; if (k + 1 >= q.length) break; d[s + i] += (q[k] + (q[k + 1] - q[k]) * (x - k)) * vol; } } for (let i = 0; i < 2000; i++) d[d.length - 1 - i] *= i / 2000; return o; };
// The loudest moment of a recording, with a fade at the end, brought to an even level.
const hit = (b, sec, level) => { const d = b.getChannelData(0); let at = 0, top = 0; for (let i = 0; i < d.length; i++) if (Math.abs(d[i]) > top) { top = Math.abs(d[i]); at = i; } const s = Math.max(0, at - b.sampleRate * .03 | 0), n = Math.min(d.length - s, sec * b.sampleRate | 0), o = ctx.createBuffer(1, n, b.sampleRate), q = o.getChannelData(0); for (let i = 0; i < n; i++) q[i] = d[s + i] / (top || 1) * level * Math.min(1, i / 200) * Math.min(1, (n - i) / n * 2.5); return o; };
const findSteps = b => { const d = b.getChannelData(0), w = b.sampleRate / 100 | 0, env = []; for (let i = 0; i + w < d.length; i += w) { let m = 0; for (let j = 0; j < w; j++) m = Math.max(m, Math.abs(d[i + j])); env.push(m); } const top = Math.max(...env), out = []; let last = -99; env.forEach((v, i) => { if (v > top * .35 && i - last > 40) { out.push(slice(b, i / 100 - .02, i / 100 + .38)); last = i; } }); return out; };
// One recording holds every announcement; cut it at its longest silences.
const LINES4 = ['v_four', 'v_code', 'v_ok', 'v_bad', 'v_three', 'v_4', 'v_5', 'v_over', 'v_ground'];
const LINES = ['v_down', 'v_one', 'v_floor', 'v_fault', 'v_two', 'v_door'];
const splitVoice = (b, LINES) => {
  const d = b.getChannelData(0), w = b.sampleRate / 50 | 0, loud = []; let top = 0;
  for (let i = 0; i + w < d.length; i += w) { let m = 0; for (let j = 0; j < w; j++) m = Math.max(m, Math.abs(d[i + j])); loud.push(m); top = Math.max(top, m); }
  const on = loud.map((v, i) => v > top * .04 ? i : -1).filter(i => i >= 0), gaps = on.slice(1).map((v, i) => ({ a: on[i], z: v, n: v - on[i] })).sort((x, y) => y.n - x.n).slice(0, LINES.length - 1).sort((x, y) => x.a - y.a);
  let from = on[0]; [...gaps, { a: on[on.length - 1], z: 0 }].forEach((g, i) => { buf[LINES[i]] = slice(b, from / 50 - .04, g.a / 50 + .16); from = g.z; });
};
export const debugLengths = () => Object.fromEntries(Object.entries(buf).map(([k, b]) => [k, +b.duration.toFixed(2)]).concat([['steps#', steps.length]]));
export async function initAudio() {
  ctx = new AudioContext(); master = ctx.createGain(); master.gain.value = .9;
  const comp = ctx.createDynamicsCompressor(); master.connect(comp).connect(ctx.destination);
  const ir = ctx.createBuffer(2, ctx.sampleRate * 2, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3.2); }
  const conv = ctx.createConvolver(); conv.buffer = ir; wet = ctx.createGain(); wet.gain.value = .3; wet.connect(conv).connect(master);
  await Promise.all(files.map(async f => { try { const r = await fetch(window.__A?.[`sfx/${f}.mp3`] || `./sfx/${f}.mp3`); buf[f] = await ctx.decodeAudioData(await r.arrayBuffer()); } catch { missingSounds.push(f); if (made[f]) buf[f] = made[f](); } }));
  // Door sounds come from the recorded hits, not from oscillators: a shut door is a soft thump, a slam is the frame breaking.
  if (!missingSounds.includes('pound')) { buf.shut = hit(buf.pound, .5, .8); buf.rattle = hit(buf.knock, .7, 1); }
  if (!missingSounds.includes('break')) { buf.slam = hit(buf.break, 1.6, 1); buf.creak = hit(buf.fuse, .35, .45); }
  // Until their own recordings arrive, the ground floor borrows from the others, slowed down and layered.
  buf.floor0 ||= buf.floor4; buf.oldman ||= mix(4, [[buf.mur1, 0, .74, .9]]); buf.gate ||= mix(3.2, [[buf.pound, 0, .6, .8], [buf.creak, .7, .5, 1], [buf.break, 1.1, .6, .9]]); buf.valve ||= mix(1.3, [0, .22, .43, .66, .9].map((t, i) => [buf.creak, t, .7 + i * .05, .8]));
  buf.catch ||= buf.scare;
  for (const k in made) if (!buf[k]) buf[k] = made[k](); steps = findSteps(buf.steps); if (buf.voice) splitVoice(buf.voice, LINES); if (buf.voice4) splitVoice(buf.voice4, LINES4);
}
// The lift's own loudspeaker: a small, tired cone in a steel box, somewhere in the cabin.
let spk;
const makeSpeaker = pos => {
  const bq = (type, f, q = .7, gain = 0) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.gain.value = gain; return n; };
  const input = ctx.createGain(), crush = ctx.createWaveShaper(), curve = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1; curve[i] = Math.tanh(x * 3.4 + .18) - Math.tanh(.18); } crush.curve = curve; crush.oversample = '2x';
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -26; comp.ratio.value = 9; comp.attack.value = .004; comp.release.value = .16;
  const wall = bq('lowpass', 9000, .4), pan = ctx.createPanner(), echo = ctx.createGain(); pan.panningModel = 'HRTF'; pan.refDistance = 1.1; pan.rolloffFactor = 1.15; pan.positionX.value = pos.x; pan.positionY.value = pos.y; pan.positionZ.value = pos.z; echo.gain.value = .02;
  const chain = [input, bq('highpass', 420, .9), bq('highpass', 380), comp, bq('peaking', 980, 2.2, 6), crush, bq('peaking', 2250, 3, 7), bq('notch', 1500, 4), bq('lowpass', 3300, .9), bq('lowpass', 3900), wall, pan, master]; chain.reduce((a, b) => (a.connect(b), b)); pan.connect(wet); wall.connect(echo).connect(wet);
  const hiss = ctx.createBufferSource(), hg = ctx.createGain(); hiss.buffer = synth(3, (t, w) => w * .5 + Math.sin(T * 50 * t) ** 15 * .7 + (Math.random() > .9994 ? w * 2 : 0)); hiss.loop = true; hg.gain.value = 0; hiss.connect(hg).connect(input); hiss.start(); spk = { input, wall, echo, hiss: hg };
};
// Chime, relay click, then the worn tape. Returns when the words start and how long they last.
export function announce(name, pos, { chime = true, level = 1 } = {}) {
  const b = buf[name]; if (!b) return null; if (!spk) makeSpeaker(pos); const t0 = ctx.currentTime + .05, at = t0 + (chime ? 1.25 : .22), end = at + b.duration / .965;
  spk.hiss.gain.cancelScheduledValues(t0); spk.hiss.gain.setValueAtTime(.05, t0); spk.hiss.gain.setValueAtTime(.05, end + .3); spk.hiss.gain.linearRampToValueAtTime(0, end + .34);
  for (const t of [t0, end + .3]) { const c = ctx.createBufferSource(), g = ctx.createGain(); c.buffer = synth(.05, (x, w) => w * E(-x * 260)); g.gain.value = .5 * level; c.connect(g).connect(spk.input); c.start(t); }
  if (chime) [[659, 0], [523, .42]].forEach(([f, d]) => [1, 2.01, 3.02].forEach((m, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f * m * .985; g.gain.setValueAtTime(0, t0 + .1 + d); g.gain.linearRampToValueAtTime([.3, .09, .04][i] * level, t0 + .108 + d); g.gain.exponentialRampToValueAtTime(.0004, t0 + 1.1 + d); o.connect(g).connect(spk.input); o.start(t0 + .1 + d); o.stop(t0 + 1.2 + d); }));
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.playbackRate.value = .965; g.gain.value = 1.5 * level; for (const [f, a] of [[.55, .009], [5.3, .0035]]) { const o = ctx.createOscillator(), k = ctx.createGain(); o.frequency.value = f; k.gain.value = a; o.connect(k).connect(s.playbackRate); o.start(at); o.stop(end + .5); }
  s.connect(g).connect(spk.input); s.start(at); return { delay: at - ctx.currentTime, duration: end - at };
}
// d: metres to the cabin, shut: 0 open door, 1 closed door between us.
export const muffle = (d, shut) => { if (!spk) return; const t = ctx.currentTime; spk.wall.frequency.setTargetAtTime(Math.max(420, 9000 * E(-d * .16) * (1 - shut * .9)), t, .12); spk.echo.gain.setTargetAtTime(d > 1.6 ? .055 * (1 - shut * .6) : .015, t, .3); };
export const setVolume = v => master && master.gain.setTargetAtTime(v, ctx.currentTime, .05);
export const resume = () => ctx.resume(), playing = () => ctx.state === 'running';
export function play(name, { vol = 1, pos, loop = false, rate = 1, reverb = true, at = 0, dur = 0 } = {}) {
  const b = name === 'step' ? steps[Math.random() * steps.length | 0] : buf[name]; if (!b) return null;
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.loop = loop; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g);
  let out = g; if (pos) { const p = ctx.createPanner(); p.panningModel = 'HRTF'; p.refDistance = 1.5; p.rolloffFactor = 1.1; p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z; g.connect(p); out = p; }
  out.connect(master); if (reverb) out.connect(wet); if (dur && at + dur < b.duration) { const t = ctx.currentTime; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .04); g.gain.setValueAtTime(vol, t + Math.max(.05, dur / rate - .12)); g.gain.linearRampToValueAtTime(0, t + dur / rate); s.start(0, at, dur + .02); } else s.start();
  return { duration: b.duration, fade: (v, t = 1) => g.gain.setTargetAtTime(v, ctx.currentTime, t / 3), stop: () => s.stop() };
}
export const setReverb = v => wet && wet.gain.setTargetAtTime(v, ctx.currentTime, .3);
export function listen(p, f) { const l = ctx?.listener; if (!l?.positionX) return; l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z; l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z; }

export const levelOf = stream => { const an = ctx.createAnalyser(), d = new Float32Array(256); an.fftSize = 256; ctx.createMediaStreamSource(stream).connect(an); return () => { an.getFloatTimeDomainData(d); let m = 0; for (const x of d) m = Math.max(m, Math.abs(x)); return Math.min(1, m * 5); }; };
// Friends' voices: from their mouths, thinner through walls. Returns a mover.
export function voiceFrom(stream) {
  const el = new Audio(); el.muted = true; el.srcObject = stream; el.play().catch(() => { }); const src = ctx.createMediaStreamSource(stream), lp = ctx.createBiquadFilter(), p = ctx.createPanner(), g = ctx.createGain(), an = ctx.createAnalyser(); an.fftSize = 256; const d = new Float32Array(256); lp.type = 'lowpass'; lp.frequency.value = 9000; p.panningModel = 'HRTF'; p.refDistance = 2; p.rolloffFactor = 1.5; g.gain.value = 1.6; src.connect(lp).connect(g).connect(p); src.connect(an); p.connect(master); p.connect(wet); let near = true;
  return { at(v, wall) { const t = ctx.currentTime; if (near) { p.positionX.setTargetAtTime(v.x, t, .05); p.positionY.setTargetAtTime(v.y, t, .05); p.positionZ.setTargetAtTime(v.z, t, .05); } lp.frequency.setTargetAtTime(wall ? 900 : 9000, t, .1); }, get level() { an.getFloatTimeDomainData(d); let m = 0; for (const x of d) m = Math.max(m, Math.abs(x)); return Math.min(1, m * 5); }, stream, stop() { this.ear?.stop(); try { src.disconnect(); p.disconnect(); } catch { } el.srcObject = null; } };
}
// Keeps the last few things someone said, so the copy can say them again. Only in this page's memory; `allowed` is asked all the time and a no empties it.
export function catcher(stream, allowed) {
  const src = ctx.createMediaStreamSource(stream), sp = ctx.createScriptProcessor(4096, 1, 1), none = ctx.createGain(), list = []; let take = [], prev = null, quiet = 0, loud = 0; none.gain.value = 0; src.connect(sp).connect(none).connect(ctx.destination);
  const done = () => { if (loud >= 5) { const all = new Float32Array(take.length * 4096); take.forEach((a, i) => all.set(a, i * 4096)); let m = .01; for (const v of all) m = Math.max(m, Math.abs(v)); const k = .8 / m; for (let i = 0; i < all.length; i++) all[i] *= k * Math.min(1, i / 600, (all.length - i) / 1500); const b = ctx.createBuffer(1, all.length, ctx.sampleRate); b.copyToChannel(all, 0); list.push(b); if (list.length > 6) list.shift(); } take = []; };
  sp.onaudioprocess = e => { const ok = allowed(); if (ok !== true) { take = []; prev = null; if (ok === false) list.length = 0; return; } const a = new Float32Array(e.inputBuffer.getChannelData(0)); let m = 0; for (const v of a) m = Math.max(m, Math.abs(v)); if (take.length) { take.push(a); if (m < .045) quiet++; else { quiet = 0; loud++; } if (quiet >= 5 || take.length >= 40) done(); } else if (m > .09) { take = prev ? [prev, a] : [a]; quiet = 0; loud = 1; } prev = a; };
  return { list, stop() { sp.onaudioprocess = null; try { src.disconnect(); sp.disconnect(); none.disconnect(); } catch { } } };
}
export function repeat(b, pos, wall) { const s = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createPanner(); s.buffer = b; s.playbackRate.value = .97; lp.type = 'lowpass'; lp.frequency.value = wall ? 900 : 5200; g.gain.value = 1.25; p.panningModel = 'HRTF'; p.refDistance = 2; p.rolloffFactor = 1.4; p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z; s.connect(lp).connect(g).connect(p); p.connect(master); p.connect(wet); s.start(); }
