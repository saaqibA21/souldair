const $ = s => document.querySelector(s), rs = n => '₹' + n.toLocaleString('en-IN');
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const [, , T, KEY] = location.pathname.split('/'), slot = `soul-table-${T}`, HOURS = 6 * 36e5;
let cart = {}, sent = [], pending = null, menu = [], out = [], paused = false; const info = {};
try { const s = JSON.parse(localStorage.getItem(slot)); if (s && Date.now() - s.at < HOURS) ({ cart = {}, sent = [], pending = null } = s); } catch { /* storage blocked */ }
const store = () => { try { localStorage.setItem(slot, JSON.stringify({ at: Date.now(), cart, sent, pending })); } catch { /* storage blocked */ } };
const newId = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
const count = () => Object.values(cart).reduce((a, b) => a + b, 0), sum = () => Object.entries(cart).reduce((a, [k, q]) => a + info[k].price * q, 0);
$('#tno').textContent = 'Table ' + T;

async function api(url, data) {
  let r; try { r = await fetch(url, { signal: AbortSignal.timeout(12000), ...(data && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) }) }); } catch { throw Object.assign(Error('No connection. Check your signal and try again.'), { offline: true }); }
  let v; try { v = await r.json(); } catch { throw Object.assign(Error('The ordering system is not answering. Please try again.'), { offline: true }); }
  if (!r.ok) throw Object.assign(Error(v.error), { code: r.status, ...v }); return v;
}

function control(k) {
  if (out.includes(k)) return el('em', '', 'Sold out');
  if (!cart[k]) { const b = el('button', 'add', 'Add'); b.setAttribute('aria-label', `Add ${info[k].name}`); b.disabled = paused; b.onclick = () => change(k, 1); return b; }
  const s = el('div', 'step'), a = el('button', '', '−'), n = el('b', '', cart[k]), p = el('button', '', '+'); a.setAttribute('aria-label', `One less ${info[k].name}`); p.setAttribute('aria-label', `One more ${info[k].name}`); a.onclick = () => change(k, -1); p.onclick = () => change(k, 1); p.disabled = cart[k] >= 20; s.append(a, n, p); return s;
}
function change(k, d) { cart[k] = Math.min(20, (cart[k] || 0) + d); if (cart[k] < 1) delete cart[k]; store(); draw(); const f = document.activeElement === document.body && $(`#menu [data-k="${k}"] button:last-child`); if (f && !$('#cart').open) f.focus({ preventScroll: true }); }
function draw() {
  document.querySelectorAll('#menu [data-k]').forEach(e => e.replaceChildren(control(e.dataset.k)));
  document.querySelectorAll('.dish').forEach(d => d.classList.toggle('out', d.dataset.ids.split(' ').every(k => out.includes(k))));
  const n = count(); $('#bar').hidden = !n; $('#bn').textContent = `View order, ${n} ${n === 1 ? 'item' : 'items'}`; $('#bt').textContent = $('#total').textContent = rs(sum());
  $('#lines').replaceChildren(...Object.keys(cart).map(k => { const li = el('li'), t = el('span', '', info[k].name); t.append(el('small', '', rs(info[k].price * cart[k]))); li.append(t, control(k)); return li; }));
  if (!n && $('#cart').open) $('#cart').close();
  $('#notice').hidden = !paused; $('#notice').textContent = 'The kitchen has paused phone orders. Please order at the counter.';
}
function apply(v) { if (v.menu) menu = v.menu; if (v.soldOut) out = v.soldOut; if ('paused' in v) paused = v.paused; for (const c of menu) for (const d of c.dishes) for (const s of d.sizes) info[s.id] = { name: d.name + (s.label ? `, ${s.label.toLowerCase()}` : ''), price: s.price }; for (const k in cart) if (!info[k] || out.includes(k)) delete cart[k]; store(); }

function build() {
  const cats = $('#cats'), m = $('#menu'); m.replaceChildren(); cats.replaceChildren();
  menu.forEach((c, i) => {
    const a = el('a', '', c.name); a.href = '#s' + i; cats.append(a); const s = el('section'); s.id = 's' + i; s.append(el('h2', '', c.name));
    for (const d of c.dishes) {
      const r = el('article', 'dish'), im = el('img'), t = el('div'), h = el('h3'), z = el('div', 'sizes'); r.dataset.ids = d.sizes.map(x => x.id).join(' '); im.src = `/img/${d.id}.webp`; im.alt = ''; im.width = 84; im.height = 78; im.loading = 'lazy';
      if (d.diet) { const q = el('i', 'diet ' + d.diet); q.setAttribute('role', 'img'); q.setAttribute('aria-label', d.diet === 'v' ? 'Veg' : 'Non-veg'); h.append(q); } h.append(d.name); t.append(h); if (d.note) t.append(el('p', '', d.note));
      for (const x of d.sizes) { const l = el('div', 'size'), w = el('span'); if (x.label) w.append(el('i', '', x.label)); w.append(rs(x.price)); const c = el('div'); c.dataset.k = x.id; l.append(w, c); z.append(l); } r.append(im, t, z); s.append(r);
    } m.append(s);
  });
  const links = [...cats.children], secs = [...m.children]; let on = -1;
  const mark = () => { let i = secs.findLastIndex(s => s.getBoundingClientRect().top < 140); if (i < 0) i = 0; if (scrollY + innerHeight >= document.documentElement.scrollHeight - 4) i = secs.length - 1; if (i === on) return; on = i; links.forEach((a, j) => j === i ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); cats.scrollTo({ left: links[i].offsetLeft - 18, behavior: 'smooth' }); };
  addEventListener('scroll', mark, { passive: true }); mark();
}

const words = { new: ['Sent to the kitchen', 'Waiting for the kitchen to accept'], cooking: ['Being cooked', 'The kitchen has your order'], ready: ['Your food is ready', ''], declined: ['The kitchen could not take this order', 'Please speak to a member of staff'] };
let was = '';
function drawOrders() { const now = JSON.stringify(sent); if (now === was) return; was = now; $('#orders').replaceChildren(...sent.filter(o => words[o.status]).map(o => { const d = el('div', 'ord'), h = el('div'), g = ['new', 'cooking', 'ready'].indexOf(o.status); d.className = 'ord'; h.append(el('strong', '', words[o.status][0]), el('span', '', 'No. ' + o.no)); d.append(h); if (words[o.status][1]) d.append(el('p', '', words[o.status][1])); d.append(el('p', '', o.items.map(i => `${i.qty} × ${i.name}`).join('; ') + `. ${rs(o.total)}`)); if (g >= 0) { const p = el('div', 'prog'); for (let i = 0; i < 3; i++) p.append(el('i', i <= g ? 'on' + (i === g && g < 2 ? ' now' : '') : '')); d.append(p); } return d; })); }
async function follow() {
  if (!document.hidden) for (const o of sent) if (['new', 'cooking', 'ready'].includes(o.status)) { try { const v = await api('/api/orders/' + o.id); if (v.status !== o.status) { if (v.status === 'ready') navigator.vibrate?.([200, 100, 200]); o.status = v.status; store(); } } catch (e) { if (e.code === 404) { o.status = 'gone'; store(); } } }
  drawOrders(); setTimeout(follow, 4000);
}
let fresh = Date.now(); document.addEventListener('visibilitychange', async () => { if (document.hidden || Date.now() - fresh < 30000 || !menu.length) return; fresh = Date.now(); try { apply(await api(`/api/menu/${T}/${KEY}`)); draw(); } catch { /* keep the menu we have */ } });

const fail = t => { $('#err').hidden = !t; $('#err').textContent = t || ''; if (t) $('#err').scrollIntoView({ block: 'nearest' }); };
$('#open').onclick = () => { fail(); $('#cart').showModal(); }; $('#close').onclick = () => $('#cart').close(); $('#cart').onclick = e => { if (e.target === e.currentTarget) e.currentTarget.close(); };
$('#send').onclick = async () => {
  const b = $('#send'); if (b.disabled) return; b.disabled = true; b.textContent = 'Sending'; fail(); pending ||= newId(); store();
  try {
    const o = await api('/api/orders', { id: pending, table: +T, key: KEY, items: Object.entries(cart).map(([id, qty]) => ({ id, qty })), note: $('#note').value, total: sum() });
    pending = null; sent.unshift(o); for (const i of o.items) { cart[i.id] = (cart[i.id] || 0) - i.qty; if (!(cart[i.id] > 0)) delete cart[i.id]; }
    store(); draw(); drawOrders();
    if (count()) fail('Your earlier order did reach the kitchen. What is left here has not been sent yet.'); else { $('#note').value = ''; $('#cart').close(); scrollTo({ top: 0, behavior: 'smooth' }); }
  } catch (e) { if (!e.offline && e.code < 500) pending = null; if (e.soldOut) { apply(e); draw(); } if (/paused/.test(e.message)) { paused = true; draw(); } store(); fail((e.message || 'Not sent.') + (e.offline ? ' Your order is saved here.' : '')); if (!count()) { $('#notice').hidden = false; $('#notice').textContent = e.message; } }
  b.disabled = false; b.textContent = 'Send to kitchen';
};

(async function start() { try { apply(await api(`/api/menu/${T}/${KEY}`)); build(); draw(); drawOrders(); follow(); } catch (e) { const p = el('p', 'load', e.message), b = el('button', 'btn ghost', 'Try again'); b.onclick = start; $('#menu').replaceChildren(p, ...(e.code === 403 ? [] : [b])); if (e.code === 403) $('#tno').textContent = ''; } })();
