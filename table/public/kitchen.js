const $ = s => document.querySelector(s), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
let B = null, menu = [], skew = 0, heard = 0, es, audio, undoT; const seen = new Set();
const api = async (u, d) => { const r = await fetch('/api/' + u, { signal: AbortSignal.timeout(10000), ...(d && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(d) }) }), v = await r.json(); if (!r.ok) throw Object.assign(Error(v.error), { code: r.status }); return v; };

function chime() { if (audio?.state !== 'running') return; [[880, 0], [1175, .16], [880, .42], [1175, .58]].forEach(([f, t]) => { const o = audio.createOscillator(), g = audio.createGain(), n = audio.currentTime + t; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(.0001, n); g.gain.exponentialRampToValueAtTime(.7, n + .02); g.gain.exponentialRampToValueAtTime(.0001, n + .4); o.connect(g).connect(audio.destination); o.start(n); o.stop(n + .45); }); }
const heardOK = () => { const on = audio?.state === 'running'; $('#sound').textContent = on ? 'Test sound' : 'Turn sound on'; $('#sound').classList.toggle('alert', !on); };
async function soundOn() { audio ||= new AudioContext(); await audio.resume(); audio.onstatechange = heardOK; heardOK(); wake(); }
$('#sound').onclick = async () => { await soundOn(); chime(); };
let lock; async function wake() { try { if (!lock || lock.released) lock = await navigator.wakeLock.request('screen'); } catch { /* needs https; keep the tablet awake in its settings */ } }
document.addEventListener('visibilitychange', () => { if (!document.hidden) { wake(); audio?.resume(); } });
setInterval(() => { if (B?.orders.some(o => o.status === 'new')) chime(); }, 7000); // keeps ringing until someone accepts

const name = o => `Table ${o.table}, no. ${o.no}`, did = { cooking: 'accepted', ready: 'ready', served: 'served', declined: 'declined' };
async function move(o, status, undo) {
  const from = o.status; document.querySelectorAll(`[data-id="${o.id}"] button`).forEach(b => b.disabled = true);
  try { await api('kitchen/status', { id: o.id, status }); if (undo) $('#undo').hidden = true; else toast(`${name(o)} ${did[status]}`, () => move({ ...o, status }, from, true)); } catch (e) { toast(e.code ? e.message : 'Not saved. Check the connection and tap again.'); draw(); }
}
function toast(t, fn) { const u = $('#undo'), b = u.querySelector('button'); u.querySelector('span').textContent = t; b.hidden = !fn; b.onclick = fn; u.hidden = false; clearTimeout(undoT); undoT = setTimeout(() => u.hidden = true, 9000); }
const mins = o => Math.max(0, Math.floor((Date.now() + skew - o.at) / 60000)), ago = o => { const m = mins(o); return m < 1 ? 'just now' : m < 60 ? m + ' min' : `${Math.floor(m / 60)} h ${m % 60} min`; };
function ticket(o) {
  const d = el('article', 'tk'), h = el('header'), l = el('ul'), f = el('footer'); d.dataset.id = o.id; h.append(el('h3', '', 'Table ' + o.table), el('time', '', `No. ${o.no}, ${ago(o)}`)); for (const i of o.items) { const li = el('li'); li.append(el('b', '', i.qty + ' ×'), el('span', '', i.name)); l.append(li); } d.append(h, l); if (o.note) d.append(el('p', 'nt', o.note));
  const b = (t, s, c = 'btn') => { const x = el('button', c, t); x.onclick = () => move(o, s); f.append(x); }; if (o.status === 'new') { b('Decline', 'declined', 'btn ghost'); b('Accept', 'cooking'); } if (o.status === 'cooking') b('Ready', 'ready'); if (o.status === 'ready') b('Served', 'served'); d.append(f); return d;
}
function draw() {
  for (const s of document.querySelectorAll('main section')) { const os = B.orders.filter(o => o.status === s.dataset.s), box = s.querySelector('div'), y = box.scrollTop; s.querySelector('b').textContent = os.length || ''; box.replaceChildren(...(os.length ? os.map(ticket) : [el('p', 'none', s.dataset.s === 'new' ? 'No new orders' : 'Nothing here')])); box.scrollTop = y; }
  times(); $('#held').hidden = !B.paused; $('#pause').textContent = B.paused ? 'Resume phone orders' : 'Pause phone orders'; $('#stock').textContent = B.soldOut.length ? `Sold out (${B.soldOut.length})` : 'Sold out'; document.querySelectorAll('#list button').forEach(b => b.setAttribute('aria-pressed', B.soldOut.includes(b.dataset.k)));
}
function times() { if (B) for (const o of B.orders) { const t = document.querySelector(`[data-id="${o.id}"]`); if (t) { t.querySelector('time').textContent = `No. ${o.no}, ${ago(o)}`; t.classList.toggle('late', mins(o) >= (o.status === 'new' ? 3 : 20)); } } }
setInterval(times, 15000);
function take(v) { heard = Date.now(); if (v.beat) return; B = v; skew = v.now - Date.now(); draw(); if (v.orders.some(o => o.status === 'new' && !seen.has(o.id))) chime(); v.orders.forEach(o => seen.add(o.id)); }
function listen() { es?.close(); es = new EventSource('/api/kitchen/stream'); es.onmessage = e => take(JSON.parse(e.data)); }
setInterval(() => { if (!B) return; const lost = Date.now() - heard > 23000 || es.readyState !== 1; $('#lost').hidden = !lost; $('#link').textContent = lost ? 'Not connected' : 'Connected'; if (lost && (es.readyState === 2 || Date.now() - heard > 30000)) { heard = Date.now() - 24000; listen(); } }, 2000);

$('#pause').onclick = () => api('kitchen/pause', { paused: !B.paused }).catch(() => toast('Not saved. Check the connection.')); $('#stock').onclick = () => $('#stockd').showModal(); $('#stockd .x').onclick = () => $('#stockd').close();
async function open() {
  try { const v = await api('kitchen'); menu = v.menu; $('#list').replaceChildren(...menu.flatMap(c => { const g = el('div'); for (const d of c.dishes) for (const s of d.sizes) { const b = el('button', '', d.name + (s.label ? ', ' + s.label.toLowerCase() : '')); b.dataset.k = s.id; b.onclick = () => api('kitchen/soldout', { id: s.id, out: !B.soldOut.includes(s.id) }).catch(() => toast('Not saved. Check the connection.')); g.append(b); } return [el('h3', '', c.name), g]; })); $('#login').hidden = true; $('#app').hidden = false; heardOK(); $('#link').textContent = 'Connected'; take(v); listen(); }
  catch (e) { $('#login').hidden = false; if (e.code !== 401) $('#lerr').textContent = 'Cannot reach the ordering system.'; }
}
$('#login').onsubmit = async e => { e.preventDefault(); $('#lerr').textContent = ''; const p = $('#pin').value; soundOn().catch(() => {}); try { await api('login', { pin: p }); $('#pin').value = ''; const to = new URLSearchParams(location.search).get('next'); if (to === 'qr') location.href = '/qr'; else open(); } catch (x) { $('#lerr').textContent = x.code ? x.message : 'Cannot reach the ordering system.'; } };
open();
