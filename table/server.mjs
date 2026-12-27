// SOUL by Dair, table ordering. One small process: table pages, kitchen screen, QR cards, orders on disk.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = fs.existsSync(path.join(here, 'menu.json')) ? here : process.cwd();
const pub = path.join(root, 'public'), E = process.env, onVercel = !!E.VERCEL;
const wifi = process.argv.includes('--wifi'), port = +E.PORT || 4180, host = E.HOST || (wifi ? '0.0.0.0' : '127.0.0.1');
const lan = Object.values(os.networkInterfaces()).flat().find(a => a.family === 'IPv4' && !a.internal)?.address;
const vercelUrl = E.VERCEL_PROJECT_PRODUCTION_URL || E.VERCEL_URL;
const site = (E.PUBLIC_URL || (vercelUrl ? `https://${vercelUrl}` : `http://${wifi && lan ? lan : 'localhost'}:${port}`)).replace(/\/+$/, '');
const tables = Math.min(200, Math.max(1, +E.TABLES || 20));
const dir = E.DATA_DIR || (onVercel ? path.join(os.tmpdir(), 'soul-table-data') : path.join(root, 'data')); fs.mkdirSync(dir, { recursive: true });

/* ---------- things that must survive a restart ---------- */
const save = (f, v) => { const p = path.join(dir, f); fs.writeFileSync(p + '.tmp', JSON.stringify(v)); fs.renameSync(p + '.tmp', p); };
const load = (f, d) => { const p = path.join(dir, f); if (!fs.existsSync(p)) return d; return JSON.parse(fs.readFileSync(p, 'utf8')); }; // a damaged file stops the start rather than wiping orders
const needFile = !(E.QR_SECRET && E.KITCHEN_PIN);
const keys = needFile ? (load('settings.json', null) || { secret: crypto.randomBytes(24).toString('hex'), pin: String(crypto.randomInt(100000, 1000000)) }) : {};
if (needFile && !fs.existsSync(path.join(dir, 'settings.json'))) save('settings.json', keys);
if (onVercel && needFile) console.warn('SOUL table ordering: set QR_SECRET and KITCHEN_PIN in Vercel environment variables so QR codes and PIN persist across cold starts.');
const secret = E.QR_SECRET || keys.secret, pin = String(E.KITCHEN_PIN || keys.pin);
const state = load('orders.json', { orders: [], soldOut: [], paused: false });
const keep = () => { if (state.orders.length > 1500) state.orders = state.orders.filter((o, i, a) => live(o) || i > a.length - 1000); save('orders.json', state); };
const live = o => ['new', 'cooking', 'ready'].includes(o.status);

const hmac = s => crypto.createHmac('sha256', secret).update(s).digest('hex');
const same = (a, b) => { a = Buffer.from(String(a)); b = Buffer.from(String(b)); return a.length === b.length && crypto.timingSafeEqual(a, b); };
const tableKey = n => hmac('table:' + n).slice(0, 12), pass = hmac('staff:' + pin);
const isTable = (n, k) => Number.isInteger(n) && n >= 1 && n <= tables && same(k, tableKey(n));
const isStaff = q => same((q.headers.cookie || '').match(/(?:^|;\s*)soul_staff=([a-f0-9]+)/)?.[1] || '', pass);

/* ---------- menu: names and prices come from menu.json, never from the phone ---------- */
const menu = JSON.parse(fs.readFileSync(path.join(root, 'menu.json'), 'utf8')), price = new Map();
for (const c of menu) for (const d of c.dishes) for (const s of d.sizes) { if (!(Number.isInteger(s.price) && s.price > 0) || price.has(s.id)) throw Error(`menu.json: check the price or id of "${d.name}" (${s.id})`); price.set(s.id, { name: d.name + (s.label ? `, ${s.label.toLowerCase()}` : ''), price: s.price }); }

/* ---------- kitchen live feed ---------- */
const screens = new Set();
const board = () => { const done = state.orders.filter(o => !live(o)).slice(-20).reverse(); return { now: Date.now(), paused: state.paused, soldOut: state.soldOut, orders: state.orders.filter(live), done }; };
const push = () => { const m = `data: ${JSON.stringify(board())}\n\n`; for (const r of screens) r.write(m); };
setInterval(() => { for (const r of screens) r.write('data: {"beat":1}\n\n'); }, 10000).unref();

const ist = () => new Date(Date.now() + 5.5 * 36e5 - 6 * 36e5).toISOString().slice(0, 10); // a night's service counts as one day until 6am in Chennai
const forTable = o => ({ id: o.id, no: o.no, status: o.status, at: o.at, items: o.items, total: o.total });

class Stop extends Error { constructor(code, msg, more) { super(msg); this.code = code; this.more = more; } }
const body = q => new Promise((ok, no) => { if (!/^application\/json/.test(q.headers['content-type'] || '')) return no(new Stop(415, 'JSON only')); let n = 0; const b = []; q.on('data', d => { n += d.length; if (n > 12000) { no(new Stop(413, 'Too large')); q.resume(); } else b.push(d); }).on('end', () => { try { const v = JSON.parse(Buffer.concat(b)); if (!v || typeof v !== 'object') throw 0; ok(v); } catch { no(new Stop(400, 'Unreadable request')); } }).on('error', no); });

function place(b) {
  const t = Number(b.table);
  if (!isTable(t, b.key || '')) throw new Stop(403, 'This table link is not valid. Please scan the code on your table again.');
  if (!/^[a-f0-9]{32}$/.test(b.id || '')) throw new Stop(400, 'Unreadable order');
  const old = state.orders.find(o => o.id === b.id); if (old) { if (old.table !== t) throw new Stop(400, 'Unreadable order'); return old; } // a resend after bad signal is the same order
  if (state.paused) throw new Stop(409, 'The kitchen has paused phone orders. Please order at the counter.');
  if (!Array.isArray(b.items) || !b.items.length || b.items.length > price.size) throw new Stop(400, 'Your order is empty.');
  const seen = new Set(), items = b.items.map(i => { const p = price.get(i?.id); if (!p || seen.has(i.id) || !Number.isInteger(i.qty) || i.qty < 1 || i.qty > 20) throw new Stop(400, 'Something in this order is not on the menu. Please refresh the page.'); seen.add(i.id); return { id: i.id, name: p.name, qty: i.qty, price: p.price }; });
  const out = items.filter(i => state.soldOut.includes(i.id)); if (out.length) throw new Stop(409, `Just sold out: ${out.map(i => i.name).join('; ')}.`, { soldOut: state.soldOut });
  if (items.reduce((a, i) => a + i.qty, 0) > 40) throw new Stop(400, 'That is a big order. Please place it at the counter.');
  const total = items.reduce((a, i) => a + i.qty * i.price, 0);
  if (Number.isInteger(b.total) && b.total !== total) throw new Stop(409, 'Prices have changed. Please refresh the page and check your order.');
  if (state.orders.filter(o => o.table === t && o.status === 'new').length >= 3) throw new Stop(429, 'Your table already has orders waiting. Please wait for the kitchen to accept them.');
  const day = ist(), o = { id: b.id, no: 1 + state.orders.reduce((m, x) => x.day === day ? Math.max(m, x.no) : m, 0), day, table: t, items, total, note: String(b.note || '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, 200), status: 'new', at: Date.now() };
  state.orders.push(o); try { keep(); } catch (e) { state.orders.pop(); throw e; } push(); return o;
}

let wrong = [];
const files = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.webp': 'image/webp', '.woff2': 'font/woff2' };

async function route(q, r) {
  const u = new URL(q.url, 'http://x'), p = u.pathname, get = q.method === 'GET', post = q.method === 'POST'; let m;
  const json = (v, code = 200, h = {}) => { r.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...h }); r.end(JSON.stringify(v)); };
  const file = f => { const a = path.join(pub, f); if (!a.startsWith(pub + path.sep) || !files[path.extname(a)] || !fs.existsSync(a)) throw new Stop(404, 'Not found'); r.writeHead(200, { 'content-type': files[path.extname(a)], 'cache-control': /\.(webp|woff2)$/.test(a) ? 'public, max-age=604800' : 'no-cache' }); fs.createReadStream(a).pipe(r); };
  const staff = () => { if (!isStaff(q)) throw new Stop(401, 'Enter the staff PIN'); };

  if (get && /^\/t\/\d+\/[a-f0-9]+$/.test(p)) return file('table.html');
  if (get && (p === '/' || p === '/index' || p === '/index.html')) return file('index.html');
  if (get && (p === '/royal' || p === '/royal.html')) return file('royal.html');
  if (get && (p === '/scan' || p === '/scan.html')) return file('scan.html');
  if (get && p === '/kitchen') return file('kitchen.html');
  if (get && p === '/qr') return file('qr.html');
  if (get && p === '/health') return json({ ok: true });

  if (get && (m = p.match(/^\/api\/menu\/(\d+)\/([a-f0-9]+)$/))) { if (!isTable(+m[1], m[2])) throw new Stop(403, 'This table link is not valid. Please scan the code on your table again.'); return json({ menu, soldOut: state.soldOut, paused: state.paused }); }
  if (post && p === '/api/orders') return json(forTable(place(await body(q))), 201);
  if (get && (m = p.match(/^\/api\/orders\/([a-f0-9]{32})$/))) { const o = state.orders.find(o => o.id === m[1]); if (!o) throw new Stop(404, 'Order not found'); return json(forTable(o)); }

  if (post && p === '/api/login') {
    const now = Date.now(); wrong = wrong.filter(t => now - t < 6e5); if (wrong.length >= 12) throw new Stop(429, 'Too many wrong PINs. Wait ten minutes.');
    if (!same((await body(q)).pin || '', pin)) { wrong.push(now); throw new Stop(401, 'Wrong PIN'); }
    return json({ ok: true }, 200, { 'set-cookie': `soul_staff=${pass}; HttpOnly; SameSite=Strict; Path=/; Max-Age=2592000${site.startsWith('https:') ? '; Secure' : ''}` });
  }
  if (p.startsWith('/api/kitchen')) {
    staff();
    if (get && p === '/api/kitchen') return json({ ...board(), menu });
    if (get && p === '/api/kitchen/stream') { r.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache, no-transform', 'x-accel-buffering': 'no' }); r.write(`retry: 2000\ndata: ${JSON.stringify(board())}\n\n`); screens.add(r); r.on('close', () => screens.delete(r)); return; }
    if (get && p === '/api/kitchen/qr') return json({ site, local: /\/\/(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(site), cards: await Promise.all(Array.from({ length: tables }, async (_, i) => { const url = `${site}/t/${i + 1}/${tableKey(i + 1)}`; return { n: i + 1, url, svg: await QRCode.toString(url, { type: 'svg', margin: 0, errorCorrectionLevel: 'M' }) }; })) });
    if (post) {
      const b = await body(q);
      if (p === '/api/kitchen/status') { const o = state.orders.find(o => o.id === b.id); if (!o) throw new Stop(404, 'Order not found'); if (!['new', 'cooking', 'ready', 'served', 'declined'].includes(b.status)) throw new Stop(400, 'Unknown status'); o.status = b.status; }
      else if (p === '/api/kitchen/soldout') { if (!price.has(b.id)) throw new Stop(400, 'Unknown dish'); state.soldOut = state.soldOut.filter(k => k !== b.id); if (b.out) state.soldOut.push(b.id); }
      else if (p === '/api/kitchen/pause') state.paused = !!b.paused;
      else throw new Stop(404, 'Not found');
      keep(); push(); return json({ ok: true });
    }
  }
  if (get) { let f; try { f = decodeURIComponent(p).slice(1); } catch { throw new Stop(400, 'Bad address'); } return file(f); }
  throw new Stop(404, 'Not found');
}

const handler = (q, r) => {
  r.setHeader('x-content-type-options', 'nosniff'); r.setHeader('referrer-policy', 'no-referrer'); r.setHeader('x-frame-options', 'DENY');
  route(q, r).catch(e => { const known = e instanceof Stop; if (!known) console.error(e); if (r.headersSent) return r.end(); r.writeHead(known ? e.code : 500, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); r.end(JSON.stringify({ error: known ? e.message : 'Something went wrong here. Please order at the counter.', ...(known && e.more) })); });
};

if (!onVercel) {
  http.createServer(handler).listen(port, host, () => console.log(`SOUL table ordering\n  Kitchen screen  ${site}/kitchen\n  QR cards        ${site}/qr\n  Staff PIN       ${E.KITCHEN_PIN ? 'set by KITCHEN_PIN' : 'in ' + path.join(dir, 'settings.json')}`));
}

export default handler;
