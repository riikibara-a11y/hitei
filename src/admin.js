// The maker's own shortcuts: any floor, either film, nobody gets caught. Nothing in the interface mentions it; typing the word in the menu opens it. Only when playing alone, so it can't touch anyone else's game.
const WORD = 'kapici', KEY = 'hitei.yonetici';
export const admin = { on: false, god: true, fast: true };
try { Object.assign(admin, JSON.parse(localStorage.getItem(KEY))); } catch { }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(admin)); } catch { } };
export function createAdmin(c) {
  const el = Object.assign(document.createElement('section'), { id: 'admin', hidden: true }); document.body.append(el); let typed = '';
  const btn = (text, onclick, on) => { const b = Object.assign(document.createElement('button'), { className: 'btn', textContent: text, onclick: () => { b.blur(); onclick(); } }); if (on !== undefined) b.setAttribute('aria-pressed', on); return b; }, p = text => Object.assign(document.createElement('p'), { textContent: text });
  const show = v => { el.hidden = !v; if (!v) return; document.exitPointerLock?.(); draw(); }, go = f => () => { show(false); f(); }, flip = k => () => { admin[k] = !admin[k]; save(); draw(); };
  const draw = () => { const a = c.answers(); el.replaceChildren(p('Yönetici'), btn('7. kat', go(() => c.floor(7))), btn('4. kat', go(() => c.floor(4))), btn('Zemin kat', go(() => c.floor(0))), btn('Bu katı bitir', go(c.skip)), btn('Giriş filmi', go(() => c.film('story'))), btn('Kapanış filmi', go(() => c.film('ending'))), btn('Yakalanma kapalı', flip('god'), admin.god), btn('Hızlı yürüme', flip('fast'), admin.fast), p(`4. katın kodu: ${a.code}`), p(`Zemin katın sayısı: ${a.total}`), p('P açar, kapatır. Kapatmak için menüde aynı kelimeyi yaz.')); };
  addEventListener('keydown', e => {
    if (e.repeat || e.target.matches?.('input') || !c.alone()) return; if (admin.on && e.code === 'KeyP') return show(el.hidden);
    if (!c.menu() || e.key.length !== 1) return; typed = (typed + e.key.toLocaleLowerCase('tr').replace('ı', 'i')).slice(-WORD.length); if (typed === WORD) { typed = ''; admin.on = !admin.on; save(); show(admin.on); }
  });
  const q = new URLSearchParams(location.search).get('yonetici'); if (q && admin.on) { if (/^[740]$/.test(q)) c.floor(+q); else if (q === 'story' || q === 'ending') c.film(q); }
}
