// Doorbell panel, the character editor and settings.
import * as THREE from 'three';
import { OPTIONS, COLORS, BLANK, FACES, loadPerson, savePerson, randomPerson, cleanPerson } from './character.js';
import { H } from './human.js';
const $ = s => document.querySelector(s), el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; }, clamp = THREE.MathUtils.clamp;
const KEY = 'fazlayuk.ayar'; export const settings = { vol: .9, mouse: 1, light: 1.05, sway: 1, calm: false }; try { Object.assign(settings, JSON.parse(localStorage.getItem(KEY))); } catch { }
export const ui = { view: 'bells', tab: 'Kişi', sub: {}, person: loadPerson() };
// Each tab is a list of sections: [title, camera view, ...controls]. s = slider from -1 to 1 stored in person.m, r = 0..1 on the person itself.
const s = (k, label, ends) => ['s', k, label, ends], r = (k, label, ends) => ['r', k, label, ends], pics = (k, sheet, label) => ['pics', k, sheet || k, label], col = (k, label, pal = 'cloth') => ['color', k, label, pal];
const TABS = {
  'Kişi': [['Kimlik', 'body', ['name'], ['chips', 'body', 'Beden'], r('age', 'Yaş'), col('skin', 'Ten', 'skin'), r('ea', 'Doğu Asya hatları'), r('ef', 'Afrika hatları'), ['reset']]],
  'Beden': [
    ['Genel', 'body', r('height', 'Boy'), r('weight', 'Kilo'), r('muscle', 'Kas'), s('leglen', 'Bacak boyu'), s('torso', 'Gövde boyu'), s('vshape', 'Omuz bel oranı')],
    ['Gövde', 'torso', s('shoulder', 'Omuz genişliği'), s('cup', 'Göğüs büyüklüğü', 1), s('firm', 'Göğüs diriliği', 1), s('bust', 'Göğüs kafesi'), s('pec', 'Göğüs kası'), s('back', 'Sırt genişliği'), s('waist', 'Bel'), s('belly', 'Göbek'), s('abs', 'Karın kası'), s('depth', 'Gövde derinliği')],
    ['Kollar', 'torso', s('uarm', 'Üst kol kalınlığı'), s('bicep', 'Pazu'), s('deltoid', 'Omuz kası'), s('farm', 'Ön kol'), s('wrist', 'Bilek'), s('hand', 'El büyüklüğü'), s('fingers', 'Parmak kalınlığı'), s('armlen', 'Kol boyu')],
    ['Kalça, bacak', 'legs', s('hips', 'Kalça genişliği'), s('hipd', 'Kalça derinliği'), s('butt', 'Popo'), s('thigh', 'Üst bacak'), s('legmus', 'Bacak kası'), s('calf', 'Baldır'), s('ankle', 'Ayak bileği'), s('foot', 'Ayak büyüklüğü')],
    ['Boyun', 'face', s('neckw', 'Boyun kalınlığı'), s('necklen', 'Boyun uzunluğu')]],
  'Yüz': [
    ['Hazır', 'face', ['faces']],
    ['Biçim', 'face', s('headw', 'Baş genişliği'), s('headh', 'Baş yüksekliği'), s('fat', 'Yüz dolgunluğu'), s('h.oval', 'Oval', 2), s('h.round', 'Yuvarlak', 2), s('h.squar', 'Köşeli', 2), s('h.inver', 'Üçgen', 2), s('h.diamo', 'Elmas', 2), s('fore', 'Alın'), s('temple', 'Şakak')],
    ['Gözler', 'face', col('eyeC', 'Göz rengi', 'eyeC'), s('eyes', 'Büyüklük'), s('eyeh', 'Açıklık'), s('eyex', 'Göz aralığı'), s('eyey', 'Yükseklik'), s('eyein', 'İç köşe'), s('eyeout', 'Dış köşe'), s('fold', 'Kapak kıvrımı'), s('epi', 'İç kapak'), s('bag', 'Göz altı')],
    ['Kaş', 'face', pics('brow'), s('browy', 'Yükseklik'), s('browa', 'Eğim'), s('browz', 'Kaş kemeri')],
    ['Burun', 'face', s('nosew', 'Genişlik'), s('noseh', 'Uzunluk'), s('nosed', 'Çıkıntı'), s('noseb', 'Kemer genişliği'), s('hump', 'Kemer'), s('curve', 'Kavis'), s('tip', 'Uç yönü'), s('tipw', 'Uç genişliği'), s('nostril', 'Delikler'), s('nosey', 'Yükseklik')],
    ['Ağız', 'face', s('mouthw', 'Genişlik'), s('mouthy', 'Yükseklik'), s('ulip', 'Üst dudak'), s('llip', 'Alt dudak'), s('smile', 'Ağız köşeleri'), s('philtrum', 'Dudak oluğu')],
    ['Çene, yanak', 'face', s('jaw', 'Çene kemiği'), s('jowl', 'Gıdı'), s('chinw', 'Çene genişliği'), s('chinh', 'Çene boyu'), s('chinp', 'Çene çıkıntısı'), s('cleft', 'Çene çukuru'), s('double', 'Çift çene'), s('cheekb', 'Elmacık kemiği'), s('cheekv', 'Yanak dolgunluğu'), s('hollow', 'Yanak çukuru')],
    ['Kulak', 'face', s('ears', 'Büyüklük'), s('earw', 'Açıklık'), s('lobe', 'Kulak memesi'), s('eart', 'Uç biçimi')],
    ['Cilt, makyaj', 'face', r('freck', 'Çil'), pics('lash', 'lash', 'Kirpik'), col('shade', 'Far', 'shade'), col('lips', 'Ruj', 'lips'), r('blush', 'Allık')]],
  'Saç': [['Saç', 'face', col('hairC', 'Renk', 'hairC'), pics('hair')], ['Sakal', 'face', pics('beard')]],
  'Kıyafet': [['Üst', 'torso', pics('top', 'top*'), col('topC', 'Renk'), pics('topF', 'topF', 'Kumaş')], ['Alt', 'legs', pics('low', 'low*'), col('lowC', 'Renk'), ['chips', 'lowF', 'Kumaş']], ['Ayakkabı', 'feet', pics('shoe'), col('shoeC', 'Renk')]],
  'Aksesuar': [['Baş', 'face', pics('hat'), col('hatC', 'Renk')], ['Gözlük', 'face', pics('glasses')], ['Taşıdığı', 'body', pics('extra'), col('extraC', 'Renk')]]
};
const section = () => { const l = TABS[ui.tab]; return l[ui.sub[ui.tab] || 0] || l[0]; };
export const shot = () => section()[1];
const src = n => window.__A?.[`char/th.${n}.webp`] || `./char/th.${n}.webp`;
export function initMenu({ onPerson, onSettings, onView }) {
  const p = () => ui.person, body = $('#person .body'), tabs = $('#person .tabs'), subs = $('#person .subs'), who = () => { $('#who').textContent = p().name || 'Karakter'; };
  // Undo keeps whole snapshots; a slider drag counts as one step.
  const past = []; let mark = 0; const keep = () => { const n = performance.now(); if (n - mark > 700) { past.push(JSON.stringify(p())); if (past.length > 60) past.shift(); $('#undo').disabled = false; } mark = n; };
  let due = 0, saveT; const push = () => { clearTimeout(saveT); saveT = setTimeout(() => savePerson(p()), 250); if (!due) due = requestAnimationFrame(() => { due = 0; onPerson(p()); }); };
  const change = o => { mark = 0; keep(); mark = 0; Object.assign(p(), o); who(); push(); draw(); };
  const row = (label, node) => { const d = el('div', { className: 'row' }); if (label) d.append(el('p', { textContent: label })); d.append(node); return d; };
  const slider = (get, set, label, lo, reset) => {
    const i = el('input', { type: 'range', min: lo, max: 1, step: .02, value: get() }), z = el('button', { className: 'zero', title: 'Sıfırla', textContent: '↺' }), id = 'r' + label.replace(/\W/g, '') + lo; i.id = id; z.setAttribute('aria-label', label + ' ayarını sıfırla');
    const paint = () => { const v = +i.value, a = (v - lo) / (1 - lo) * 100, m = (reset - lo) / (1 - lo) * 100; i.style.setProperty('--a', Math.min(a, m) + '%'); i.style.setProperty('--b', Math.max(a, m) + '%'); z.style.visibility = Math.abs(v - reset) > .011 ? 'visible' : 'hidden'; };
    i.oninput = () => { keep(); set(+i.value); paint(); push(); }; z.onclick = () => { mark = 0; keep(); i.value = reset; set(reset); paint(); push(); }; paint(); const d = el('div', { className: 'slide' }, el('label', { htmlFor: id, textContent: label }), i, z); d.sync = () => { i.value = get(); paint(); }; return d;
  };
  const make = c => {
    const [type, key, a, b] = c;
    if (type === 'name') { const i = el('input', { type: 'text', id: 'nm', maxLength: 14, value: p().name, placeholder: 'Adın' }); i.oninput = () => { p().name = i.value.trim(); savePerson(p()); who(); }; return el('div', { className: 'row' }, el('label', { htmlFor: 'nm', textContent: 'Zilde yazacak ad' }), i); }
    if (type === 'reset') return row('', el('button', { className: 'btn', textContent: 'Sıfırdan başla', onclick: () => { ui.face = null; change({ ...structuredClone(BLANK), name: p().name, body: p().body, hair: p().body ? 'long1' : 'short1', lash: p().body ? 1 : 0 }); } }));
    if (type === 's') { if (b === 1 && !p().body) return ''; return slider(() => p().m[key] || 0, v => { if (Math.abs(v) < .011) delete p().m[key]; else p().m[key] = v; }, a, b === 2 ? 0 : -1, 0); }
    if (type === 'r') return slider(() => p()[key], v => { p()[key] = v; }, a, 0, BLANK[key]);
    if (type === 'chips') return row(a, el('div', { className: 'chips' }, ...Object.entries(OPTIONS[key]).map(([k, t]) => { const q = el('button', { textContent: t, onclick: () => { const v = typeof BLANK[key] === 'number' ? +k : k; change({ [key]: v, ...(key === 'body' && v !== p().body ? { hair: v ? 'long1' : 'short1', lash: v ? 1 : 0, beard: 'none' } : {}) }); } }); q.setAttribute('aria-pressed', String(p()[key]) === k); return q; })));
    if (type === 'pics' || type === 'faces') {
      const fc = type === 'faces', sheet = fc ? 'face' + p().body : a.replace('*', p().body), list = fc ? FACES.map((_, i) => [i, 'Yüz ' + (i + 1)]) : Object.entries(OPTIONS[key]), cur = fc ? ui.face : String(p()[key]);
      const g = el('div', { className: 'pics' }, ...list.map(([k, t], i) => { const q = el('button', { title: t, onclick: () => fc ? (ui.face = k, change({ m: { ...Object.fromEntries(Object.entries(p().m).filter(([n]) => !FACEKEYS.has(n))), ...FACES[k] } })) : change({ [key]: typeof BLANK[key] === 'number' ? +k : k }) }, el('i'), el('span', { textContent: fc || key === 'brow' ? '' : t })); q.firstChild.style.cssText = `background-image:url(${src(sheet)});background-position:${list.length > 1 ? i / (list.length - 1) * 100 : 0}% 0;background-size:${list.length * 100}% 100%`; q.setAttribute('aria-label', t); q.setAttribute('aria-pressed', cur === k); return q; })); return b ? row(b, g) : g;
    }
    const sw = el('div', { className: 'sw' }, ...COLORS[b].map((v, n) => { const q = el('button', { onclick: () => change({ [key]: v }) }); if (v) q.style.background = v; else q.className = 'nil'; q.setAttribute('aria-label', v ? 'Renk ' + (n + 1) : 'Yok'); q.setAttribute('aria-pressed', p()[key] === v); return q; })), own = el('input', { type: 'color', value: p()[key] || '#888888', title: 'Kendi rengin' }); own.setAttribute('aria-label', 'Kendi rengin'); own.oninput = () => { keep(); p()[key] = own.value; for (const q of sw.querySelectorAll('button')) q.setAttribute('aria-pressed', false); push(); }; sw.append(own); return row(a, sw);
  };
  const FACEKEYS = new Set(TABS['Yüz'].flatMap(t => t.slice(2)).filter(c => c[0] === 's').map(c => c[1]).concat(FACES.flatMap(Object.keys)));
  const button = (t, on, f, role) => { const b = el('button', { textContent: t, onclick: f }); b.setAttribute('role', role); b.setAttribute('aria-selected', on); return b; };
  const draw = () => { const y = body.scrollTop, l = TABS[ui.tab]; tabs.replaceChildren(...Object.keys(TABS).map(t => button(t, ui.tab === t, () => { ui.tab = t; draw(); body.scrollTop = 0; }, 'tab'))); subs.hidden = l.length < 2; subs.replaceChildren(...l.map((q, i) => button(q[0], (ui.sub[ui.tab] || 0) === i, () => { ui.sub[ui.tab] = i; draw(); body.scrollTop = 0; }, 'tab'))); body.replaceChildren(...section().slice(2).map(make)); body.scrollTop = y; };
  const go = v => { ui.view = v; for (const id of ['bells', 'person', 'settings', 'help', 'room']) $('#' + id).hidden = id !== v; $('#note').hidden = v !== 'bells'; $('#hint').hidden = v !== 'person'; onView?.(v); };
  document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => go(b.dataset.go)));
  $('#dice').onclick = () => { mark = 0; keep(); ui.face = null; ui.person = randomPerson(p().name); mark = 0; who(); push(); draw(); };
  $('#undo').onclick = () => { const o = past.pop(); if (!o) return; ui.face = null; ui.person = cleanPerson({ ...JSON.parse(o), name: p().name }); mark = 0; who(); push(); draw(); $('#undo').disabled = !past.length; };
  for (const k in settings) { const i = $('#' + k), c = i.type === 'checkbox'; if (c) i.checked = settings[k]; else i.value = settings[k]; i.oninput = () => { settings[k] = c ? i.checked : +i.value; try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { } onSettings(); }; }
  who(); draw(); addEventListener('keydown', e => { if (e.code === 'Escape' && ui.view !== 'bells' && !$('#menu').hidden) go('bells'); });
  // Pull on a part to reshape it, as in clay: left-right changes the first shape, up-down the second. In front view, outward is always bigger.
  const pull = { grab(part, side) { mark = 0; keep(); this.part = part; this.side = side; this.v = part.keys.map(k => p().m[k] || 0); const [t, i] = part.at; ui.tab = t; ui.sub[t] = i; draw(); }, move(dx, dy) { const [a, b] = this.part.keys, set = (k, v) => { v = clamp(v, -1, 1); if (Math.abs(v) < .011) delete p().m[k]; else p().m[k] = v; }; mark = performance.now(); if (a) set(a, this.v[0] + dx * this.side / 130); if (b) set(b, this.v[1] - dy / 130 * (this.part.flip || 1)); push(); for (const d of body.children) d.sync?.(); } };
  return { go, pull };
}
// Which part of the unmorphed body a point belongs to.
const PARTS = [
  ['Kaş', (x, y, z) => y > 7.42 && y < 7.75 && z > .9, ['browa', 'browy'], ['Yüz', 3]], ['Göz', (x, y, z) => y > 7.08 && y <= 7.42 && x > .12 && x < .62 && z > 1, ['eyex', 'eyeh'], ['Yüz', 2]], ['Burun', (x, y, z) => y > 6.78 && y < 7.35 && x < .27 && z > 1.3, ['nosew', 'nosey'], ['Yüz', 4]], ['Ağız', (x, y, z) => y > 6.42 && y <= 6.78 && x < .38 && z > 1.1, ['mouthw', 'mouthy'], ['Yüz', 5]], ['Çene', (x, y, z) => y > 5.95 && y <= 6.42 && x < .4 && z > .9, ['chinw', 'chinh'], ['Yüz', 6], -1], ['Kulak', (x, y, z) => x > .76 && y > 6.7 && y < 7.5 && z < .75, ['earw', 'ears'], ['Yüz', 7]], ['Çene kemiği', (x, y, z) => y > 6.05 && y <= 6.7 && x >= .38 && z > .2, ['jaw', 'jowl'], ['Yüz', 6], -1], ['Yanak', (x, y, z) => y > 6.6 && y < 7.2 && x >= .25 && z > .6, ['cheekb', 'cheekv'], ['Yüz', 6]], ['Baş', (x, y) => y > 7.2, ['headw', 'headh'], ['Yüz', 1]], ['Boyun', (x, y) => y > 5.6 && x < 1, ['neckw', 'necklen'], ['Beden', 4]],
  ['El', (x, y) => x > 3.9, ['hand', 'fingers'], ['Beden', 2]], ['Ön kol', x => x > 3.05, ['farm', 'armlen'], ['Beden', 2], -1], ['Üst kol', (x, y) => x > 1.95 && y > 2.4, ['uarm', 'bicep'], ['Beden', 2]], ['Omuz', (x, y) => y > 4.7 && x > 1.1, ['shoulder', 'deltoid'], ['Beden', 1]], ['Göğüs', (x, y, z) => y > 3.1 && z > .1, ['bust', 'pec'], ['Beden', 1]], ['Sırt', (x, y) => y > 2.9, ['back', 'vshape'], ['Beden', 1]], ['Göbek', (x, y, z) => y > .6 && z > .5 && x < .8, ['waist', 'belly'], ['Beden', 1]], ['Bel', (x, y) => y > 1.2, ['waist', 'belly'], ['Beden', 1]], ['Popo', (x, y, z) => y > -1 && z < -.35, ['hips', 'butt'], ['Beden', 3]], ['Kalça', (x, y) => y > -.6, ['hips', 'hipd'], ['Beden', 3]], ['Üst bacak', (x, y) => y > -4, ['thigh', 'legmus'], ['Beden', 3]], ['Baldır', (x, y) => y > -7.3, ['calf', 'ankle'], ['Beden', 3]], ['Ayak', () => true, ['foot'], ['Beden', 3]]
].map(([name, test, keys, at, flip]) => ({ name, test, keys, at, flip }));
export function pickPart(me, ray, woman) {
  let best = null; for (const n of ['body', 'top', 'low', 'under', 'shoe', 'hair']) { const m = me.parts[n]; if (!m) continue; m.computeBoundingSphere?.(); const h = ray.intersectObject(m, false)[0]; if (h && (!best || h.distance < best.h.distance)) best = { h, n }; } if (!best) return null; const { h, n } = best;
  const f = n === 'body' ? null : me.fitOf(n), v = f ? f.ref[f.pos[h.face.a] * 3] : H.body.pos[h.face.a], x = H.base[v * 3], y = H.base[v * 3 + 1], z = H.base[v * 3 + 2]; let q = n === 'hair' ? PARTS.find(o => o.name === 'Baş') : PARTS.find(o => o.test(Math.abs(x), y, z)); if (q.name === 'Göğüs' && woman) q = { ...q, keys: ['bust', 'cup'] }; return { part: q, side: x < 0 ? -1 : 1, point: h.point };
}
