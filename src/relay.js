// When two networks refuse to talk to each other directly, the game's messages go through a public message broker instead.
// Both sides know a random key that only travelled through the room server, so the broker sees nothing but noise. Voice does not go this way.
const BROKERS = ['wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'], enc = new TextEncoder(), dec = new TextDecoder();
const hex = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), v => v.toString(16).padStart(2, '0')).join('');
export const newPass = () => ({ t: hex(16), k: hex(16) });
// Just enough MQTT 3.1.1: connect, listen to one topic, publish to another, stay alive.
function broker(url, hear, tell, { ready, data, gone }) {
  const w = new WebSocket(url, 'mqtt'), str = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; }; let rest = new Uint8Array(0), beat = 0, over = false; w.binaryType = 'arraybuffer';
  const pack = (head, ...parts) => { let n = parts.reduce((a, p) => a + p.length, 0); const out = new Uint8Array(n + 5), size = []; do { let b = n & 127; n >>= 7; size.push(n ? b | 128 : b); } while (n); out[0] = head; out.set(size, 1); let i = 1 + size.length; for (const p of parts) { out.set(p, i); i += p.length; } return out.subarray(0, i); };
  const end = () => { if (over) return; over = true; clearInterval(beat); gone(); };
  w.onopen = () => w.send(pack(0x10, str('MQTT'), [4, 2, 0, 60], str('ht' + hex(9)))); w.onclose = w.onerror = end;
  w.onmessage = e => {
    const add = new Uint8Array(e.data), all = new Uint8Array(rest.length + add.length); all.set(rest); all.set(add, rest.length); let i = 0;
    while (i + 1 < all.length) { let n = 0, sh = 0, j = i + 1, b = 128; while (b & 128 && j < all.length) { b = all[j++]; n |= (b & 127) << sh; sh += 7; } if (b & 128 || j + n > all.length) break; const type = all[i] >> 4, body = all.subarray(j, j + n); i = j + n; if (type === 2) w.send(pack(0x82, [0, 1], str(hear), [0])); else if (type === 9) { beat = setInterval(() => w.readyState === 1 && w.send(new Uint8Array([0xc0, 0])), 25000); ready(); } else if (type === 3) data(body.slice(2 + (body[0] << 8 | body[1]))); }
    rest = all.slice(i);
  };
  return { send: b => { if (w.readyState === 1) w.send(pack(0x30, str(tell), b)); }, close: () => { over = true; clearInterval(beat); w.close(); } };
}
// Looks like a PeerJS data line: on('open' | 'data' | 'close'), send, close, open. The joiner calls first; both use whichever broker answers first.
export function createRelay({ t, k }, host, peer) {
  const on = { open: [], data: [], close: [], error: [] }, fire = (e, x) => on[e].forEach(f => f(x)), key = crypto.subtle.importKey('raw', Uint8Array.from(k.match(/../g), h => parseInt(h, 16)), 'AES-GCM', false, ['encrypt', 'decrypt']);
  let use = null, out = Promise.resolve(), back = Promise.resolve(), last = Date.now(), timer = 0, over = false, left = BROKERS.length;
  const write = (b, m) => { out = out.then(async () => { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key, enc.encode(JSON.stringify(m)))), all = new Uint8Array(12 + c.length); all.set(iv); all.set(c, 12); b.send(all); }).catch(() => { }); return out; };
  const shut = () => { if (over) return; over = true; line.open = false; clearInterval(timer); links.forEach(b => b.close()); fire('close'); };
  const pick = b => { if (use) return; use = b; line.open = true; last = Date.now(); links.forEach(x => x !== b && x.close()); timer = setInterval(() => { write(use, { s: 'beat' }); if (Date.now() - last > 40000) shut(); }, 5000); };
  const take = (b, m) => {
    last = Date.now(); if (m.s === 'hi' && host) { if (!use) { pick(b); write(b, { s: 'yes' }).then(() => fire('open')); } else if (b === use) write(b, { s: 'yes' }); } else if (m.s === 'yes' && !host) { if (!use) { pick(b); fire('open'); } } else if (m.s === 'bye') shut(); else if ('d' in m && b === use) fire('data', m.d);
  };
  const line = { peer, open: false, relay: true, on: (e, f) => on[e]?.push(f), send: m => use && write(use, { d: m }), close: () => { if (over) return; if (use) write(use, { s: 'bye' }).then(shut); else shut(); } };
  const a = `hitei/${t}/a`, z = `hitei/${t}/z`, links = BROKERS.map(u => { let hi = 0; const b = broker(u, host ? z : a, host ? a : z, { ready: () => { if (host) return; const call = () => { if (use || over) clearInterval(hi); else write(b, { s: 'hi' }); }; hi = setInterval(call, 1200); call(); }, data: d => { back = back.then(async () => { const m = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: d.slice(0, 12) }, await key, d.slice(12)))); if (!over) take(b, m); }).catch(() => { }); }, gone: () => { clearInterval(hi); left--; if (b === use || (!use && !left)) shut(); } }); return b; });
  return line;
}
