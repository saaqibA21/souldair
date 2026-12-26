import './style.css';
import * as THREE from 'three';
import { build, studio, theme, MODELS } from '../food.js';
import { MENU, ITEM } from '../menu.js';
import { dress } from './dress.js';
import thumbs from './thumbs.json';
import { hall, grain, lanterns } from './hall.js';

dress(theme, MODELS);
Object.assign(ITEM.steak, { note: 'Premium steak ground in house, melted cheese, caramelised onions' }); Object.assign(ITEM.steak2, { note: 'Two house-ground steak patties, each with cheese and caramelised onions' });

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], rs = n => '₹' + n.toLocaleString('en-IN');
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, small = () => innerWidth <= 900;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, sm = t => t * t * (3 - 2 * t);

// the ceiling's basket weave, as a hairline ground for the card
{ let d = ''; for (const [x, y, v] of [[0, 0, 0], [70, 0, 1], [0, 70, 1], [70, 70, 0]]) for (let i = 0; i < 7; i++) { const t = 5 + i * 10; d += v ? `M${x + t} ${y + 3}v64` : `M${x + 3} ${y + t}h64`; }
  document.documentElement.style.setProperty('--weave', `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='140' height='140'><path d='${d}' stroke='#b89c5e' stroke-opacity='.055' fill='none'/></svg>`)}")`); }

/* ===== order ===== */
let plates = () => {}, order = {}; try { order = JSON.parse(localStorage.getItem('soul-royal')) || {}; } catch { /* private mode */ }
for (const k in order) if (!ITEM[k] || !(order[k] > 0)) delete order[k];
const nm = k => ITEM[k].name; let st;
const total = () => Object.entries(order).reduce((a, [k, q]) => a + ITEM[k].price * q, 0);
function say(t) { const s = $('#say'); s.textContent = t; s.classList.add('on'); clearTimeout(st); st = setTimeout(() => s.classList.remove('on'), 2000); }
function sync() {
  try { localStorage.setItem('soul-royal', JSON.stringify(order)); } catch { /* private mode */ }
  const n = Object.values(order).reduce((a, b) => a + b, 0); $('#bagn').textContent = n; $('#bag').setAttribute('aria-label', `Your order, ${n} ${n === 1 ? 'item' : 'items'}`); $('#ototal').textContent = rs(total());
  const ul = $('#lines'); ul.replaceChildren(); if (!n) ul.innerHTML = '<li class="none">Nothing yet. Choose a price on the menu to add a dish.</li>';
  for (const [k, q] of Object.entries(order)) { const li = document.createElement('li'); li.innerHTML = `<img alt="" src="${thumbs[k] || ''}"><span>${nm(k)}<br><small>${rs(ITEM[k].price * q)}</small></span><span class="q"><button data-d="-1" aria-label="One less ${nm(k)}">−</button>${q}<button data-d="1" aria-label="One more ${nm(k)}">+</button></span>`; li.querySelectorAll('button').forEach(b => b.onclick = () => { order[k] += +b.dataset.d; if (order[k] < 1) delete order[k]; sync(); }); ul.append(li); }
  $$('.pr button, #picks button').forEach(b => b.classList.toggle('has', !!order[b.dataset.k])); $$('#picks button').forEach(b => b.querySelector('i').textContent = order[b.dataset.k] || '');
  $('#tsum').textContent = n ? `Review order, ${rs(total())}` : 'Review order'; $('#tsum').disabled = !n; plates();
}
function add(k) { order[k] = (order[k] || 0) + 1; sync(); say(nm(k) + ' added'); const b = $('#bag'); b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 500); }
$('#bag').onclick = () => $('#order').showModal(); $('#order').onclick = e => { if (e.target === e.currentTarget) e.currentTarget.close(); };
$('#copy').onclick = async () => { if (!total()) return; const b = $('#copy'); try { await navigator.clipboard.writeText('SOUL by Dair order\n' + Object.entries(order).map(([k, q]) => `${q} x ${nm(k)} ${rs(ITEM[k].price * q)}`).join('\n') + `\nTotal ${rs(total())}`); b.textContent = 'Copied'; } catch { b.textContent = 'Copy is blocked here'; } setTimeout(() => b.textContent = 'Copy order', 1600); };

/* ===== ordering at the counter ===== */
$('#picks').innerHTML = ['dd', 'nash', 'korean', 'paneer', 'cfries', 'lime'].map(k => `<button data-k="${k}" aria-label="Add ${ITEM[k].name}, ${rs(ITEM[k].price)}"><img alt="" src="${thumbs[k]}"><span>${ITEM[k].name}</span><b>${rs(ITEM[k].price)}</b><i aria-hidden="true"></i></button>`).join('');
$$('#picks button').forEach(b => b.onclick = () => add(b.dataset.k)); $('#tsum').onclick = () => $('#order').showModal();

/* ===== the menu, set like the printed one ===== */
const M = Object.fromEntries(MENU.map(c => [c.id, c.items.map(i => i[0])]));
const G = [['c1', 'Chicken burgers', M.chicken.filter(k => !k.endsWith('2'))], ['c1', 'Veg burgers', ['potato', 'paneer']], ['c1', 'Pops', M.pops], ['c1', 'Shakes', ['coffee', 'biscoff', 'nutella']], ['c1', 'Cookies', ['cookie']], ['c2', 'Beef burgers', M.beef], ['c2', 'Fries', M.fries], ['c2', 'Mojitos', ['blue', 'lime', 'passion', 'rasp', 'melon']], ['c2', 'Water', ['water']]];
for (const [c, t, ks] of G) {
  const d = document.createElement('div'); d.className = 'grp';
  d.innerHTML = `<h3>${t}</h3>` + ks.map(k => { const i = ITEM[k], two = c === 'c1' && ITEM[k + '2'] ? [k, k + '2'] : [k]; return `<div class="row" data-r="${k}"><img data-thumb="${k}" alt=""><span><strong>${i.diet ? `<i class="diet ${i.diet}" role="img" aria-label="${i.diet === 'v' ? 'Veg' : 'Non-veg'}"></i>` : ''}${i.name}</strong>${i.note === 'Mojito' ? '' : `<em>${i.note}</em>`}</span><span class="pr">${two.map(q => `<button data-k="${q}" aria-label="Add ${ITEM[q].name}, ${rs(ITEM[q].price)}">${rs(ITEM[q].price)}</button>`).join('')}</span></div>`; }).join('');
  $('#' + c).append(d);
}
let shown;
function show(k) { if (k === shown) return; shown = k; const d = $('.dish'); d.classList.add('sw'); setTimeout(() => { if (shown !== k) return; $('#pimg').src = thumbs[k] || ''; $('#pname').textContent = nm(k); $$('.row').forEach(r => r.classList.toggle('on', r.dataset.r === k.replace(/2$/, '') || r.dataset.r === k)); d.classList.remove('sw'); }, 180); }
$$('[data-thumb]').forEach(i => i.src = thumbs[i.dataset.thumb]); show('dd');
$$('.pr button').forEach(b => { b.onclick = () => { add(b.dataset.k); show(b.dataset.k); }; b.onpointerenter = b.onfocus = () => show(b.dataset.k); }); $$('.row').forEach(r => r.onpointerenter = () => show(r.dataset.r));

/* ===== the wave from the foot of their menu ===== */
$('#wt').innerHTML = Array.from({ length: 34 }, (_, i) => `<tspan${i % 6 === 2 ? ' class="f"' : ''}>BURGERS.</tspan>`).join('');

/* ===== stages ===== */
let R, env; const stages = [];
try { R = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); R.shadowMap.enabled = true; R.shadowMap.autoUpdate = false; R.shadowMap.needsUpdate = true; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.1; env = studio(R); } catch { R = null; }
function stage(cv, scene, fov, tick) { const s = { cv, res: 1.25, slow: 0, seen: 0, x: cv.getContext('2d'), scene, cam: new THREE.PerspectiveCamera(fov, 1, .05, 60), tick, on: false }; new IntersectionObserver(([e]) => s.on = e.isIntersecting, { rootMargin: '-4px' }).observe(cv); stages.push(s); return s; }
function measure() { let W = 1, H = 1; for (const s of stages) { const r = s.cv.getBoundingClientRect(); s.w = r.width || 1; s.h = r.height || 1; const D = Math.min(devicePixelRatio || 1, small() ? s.res * 1.4 : s.res); s.cv.width = s.w * D; s.cv.height = s.h * D; W = Math.max(W, s.cv.width); H = Math.max(H, s.cv.height); s.cam.aspect = s.w / s.h; s.cam.updateProjectionMatrix(); } R?.setSize(W, H, false); }
function paint(s) { const w = s.cv.width, h = s.cv.height, H = R.domElement.height; R.setViewport(0, 0, w, h); R.setScissor(0, 0, w, h); R.setScissorTest(true); R.render(s.scene, s.cam); s.tris = R.info.render.triangles; s.calls = R.info.render.calls; s.x.drawImage(R.domElement, 0, H - h, w, h, 0, 0, w, h); }

/* rosewood board with a pale sapwood edge, as in their photographs */
function board() {
  const w = 4.7, d = 3, r = .22, s = new THREE.Shape(), rect = (p, x, y, W, H, q) => { p.moveTo(x + q, y); p.lineTo(x + W - q, y); p.quadraticCurveTo(x + W, y, x + W, y + q); p.lineTo(x + W, y + H - q); p.quadraticCurveTo(x + W, y + H, x + W - q, y + H); p.lineTo(x + q, y + H); p.quadraticCurveTo(x, y + H, x, y + H - q); p.lineTo(x, y + q); p.quadraticCurveTo(x, y, x + q, y); };
  rect(s, -w / 2, -d / 2, w, d, r); const h = new THREE.Path(); rect(h, w / 2 - .5, -.5, .2, 1, .1); s.holes.push(h);
  const t = grain('#4a1a0d', '#1d0703', '#8a3d1e', 1024, 640, 520), x = t.image.getContext('2d'); x.globalAlpha = .85; const g = x.createLinearGradient(0, 560, 0, 640); g.addColorStop(0, '#b0702f00'); g.addColorStop(.25, '#a9682b'); g.addColorStop(1, '#c08444'); x.fillStyle = g; x.fillRect(0, 560, 1024, 80); x.globalAlpha = .25; x.strokeStyle = '#5a2a0c'; for (let i = 0; i < 16; i++) { x.beginPath(); x.moveTo(0, 578 + i * 4); x.lineTo(1024, 575 + i * 4.2); x.stroke(); }
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / w, 1 / d); t.offset.set(.5, .5);
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: .16, bevelSize: .03, bevelThickness: .03, bevelSegments: 4, curveSegments: 10 }), new THREE.MeshPhysicalMaterial({ map: t, roughness: .62, clearcoat: .15, clearcoatRoughness: .5 })); m.rotation.x = -Math.PI / 2; m.position.y = .03; m.castShadow = m.receiveShadow = true; const o = new THREE.Group(); o.add(m); o.userData.top = .22; return o;
}
function napkin() {
  const c = document.createElement('canvas'); c.width = 768; c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#f1ece1'; x.fillRect(0, 0, 768, 512); x.fillStyle = 'rgba(120,105,80,.05)'; for (let i = 0; i < 768; i += 4) x.fillRect(i, 0, 1, 512); x.fillStyle = '#15120d'; x.textAlign = 'center'; x.font = '150px Anton,Impact'; x.fillText('SOUL', 384, 300); x.font = '300 44px "Josefin Sans"'; x.fillText('by D  IR', 384, 362); x.strokeStyle = '#15120d'; x.lineWidth = 2.4; const q = x.measureText('by D  IR').width / 2, l = 384 - q + x.measureText('by D').width + 2; x.beginPath(); x.moveTo(l, 361); x.lineTo(l + 14, 331); x.lineTo(l + 28, 361); x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const o = new THREE.Group();
  for (let k = 0; k < 2; k++) { const g = new THREE.PlaneGeometry(2.5, 1.66, 50, 34), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i); p.setZ(i, .03 + k * .035 + .018 * Math.sin(a * 2.3 + b * 1.4 + k) + (Math.abs(a) < .03 ? .012 : 0) + .02 * Math.max(0, Math.abs(b) - .6)); } g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: k ? t : null, color: k ? '#fff' : '#ded7c8', roughness: .95, side: THREE.DoubleSide })); m.rotation.set(-Math.PI / 2, 0, k ? 0 : .07); m.castShadow = m.receiveShadow = true; o.add(m); } return o;
}
function mill() { const p = [[0, 0], [.3, 0], [.33, .05], [.32, .2], [.2, .42], [.15, .75], [.2, 1.05], [.27, 1.2], [.17, 1.28], [.25, 1.4], [.29, 1.6], [.22, 1.8], [.08, 1.87], [0, 1.88]], c = new THREE.SplineCurve(p.map(q => new THREE.Vector2(...q))); const m = new THREE.Mesh(new THREE.LatheGeometry(c.getPoints(70).map(v => new THREE.Vector2(Math.max(0, v.x), v.y)), 48), new THREE.MeshPhysicalMaterial({ color: '#43100a', roughness: .3, clearcoat: 1, clearcoatRoughness: .12 })); m.castShadow = true; return m; }

/* ---- the walk in ---- */
const hallP = () => { const r = $('#hall').getBoundingClientRect(); return clamp(-r.top / (r.height - innerHeight)); };
let H, here = null, lit = calm ? 1 : 0;
const path = new THREE.CatmullRomCurve3([[.7, 1.55, 4.2], [.85, 1.68, .4], [.9, 1.74, -3.8], [.5, 1.76, -7.4], [-.9, 1.78, -9.6], [-2.55, 1.76, -9.9]].map(p => new THREE.Vector3(...p))), look = new THREE.CatmullRomCurve3([[-.35, 2.55, -4], [-.3, 2.6, -7.5], [-1.2, 2.3, -11.5], [-3.6, 1.9, -11.6], [-5.4, 1.55, -10.4], [-5.5, 1.3, -9.9]].map(p => new THREE.Vector3(...p)));
// whatever is in the order stands on the counter, newest last
function served() {
  const g = new THREE.Group(), made = {}; g.position.y = .036; H.counter.add(g); let now = [];
  plates = () => {
    const ks = Object.keys(order).slice(small() ? -3 : -4), old = now; now = ks.map(k => old.find(o => o.k === k) || { k, m: made[k] ||= build(k), y: calm ? 0 : .55, v: 0 }); g.clear();
    now.forEach((o, i) => { o.m.scale.setScalar(k3(o.k)); o.m.rotation.y = Math.PI / 2 - .35; o.z = -(i - (ks.length - 1) / 2) * .46; if (!old.includes(o)) o.m.position.z = o.z; g.add(o.m); });
    const n = Object.values(order).reduce((a, b) => a + b, 0); H.screen(n, rs(total()));
  }; plates();
  // get the counter's dishes ready while the visitor is still walking in
  const ready = $$('#picks button').map(b => b.dataset.k), cam = new THREE.PerspectiveCamera(); (function prep() { const k = ready.shift(); if (!k) return; made[k] ||= build(k); R.compileAsync(made[k], cam, H.scene).finally(() => setTimeout(prep, 350)); })();
  return dt => { for (const o of now) { o.m.position.z += (o.z - o.m.position.z) * Math.min(1, dt * 7); if (o.y > 0 || o.v) { o.v -= 5.5 * dt; o.y += o.v * dt; if (o.y <= 0) { o.y = 0; o.v = o.v < -.5 ? -o.v * .22 : 0; } } o.m.position.y = o.y; } };
}
const k3 = k => /^(blue|lime|passion|rasp|melon|coffee|biscoff|nutella|water)$/.test(k) ? .135 : k === 'cookie' ? .16 : .145;
function hallStage() {
  H = hall(env); const drops = served();
  const sp = new THREE.SpotLight('#ffd9a0', 4, 6, .55, .7, 1.6); sp.position.set(-3.7, 3.3, -9.3); sp.target = H.counter; H.scene.add(sp);
  const eye = new THREE.Vector3(); let p = hallP(); const caps = $$('#hall [data-at]').map(e => [e, +e.dataset.at]);
  stage($('#hall canvas'), H.scene, 52, function (dt, t) {
    p = lerp(p, hallP(), calm ? 1 : 1 - Math.exp(-dt * 5)); if (lit < 1) lit = Math.min(1, lit + dt / 3.6); H.light(lit); sway(t);
    const q = sm(clamp(p / .8)) * .35 + clamp(p / .8) * .65; drops(dt); path.getPoint(q, this.cam.position); if (!calm) { this.cam.position.x += Math.sin(t * .3) * .05; this.cam.position.y += Math.sin(t * .43) * .025; } this.cam.fov = this.w < this.h ? lerp(66, 60, q) : lerp(52, 47, q); this.cam.updateProjectionMatrix(); look.getPoint(q, eye); eye.y -= Math.max(0, $('#till').offsetHeight / this.h - .43) * 2.6 * clamp((q - .75) * 4); this.cam.lookAt(eye);
    for (const [e, a] of caps) { const o = a ? clamp(1.9 - Math.abs(p - a) / .055) : clamp(1.5 - p / .1); e.style.opacity = o; e.style.visibility = o ? 'visible' : 'hidden'; }
    const at = p > .74; if (at !== here) { here = at; $('#till').classList.toggle('on', at); $('#till').inert = !at; $('#say').classList.toggle('up', at); }
  });
}
const sway = t => { if (!calm) H.lamps.userData.list.forEach((l, i) => { l.g.rotation.z = Math.sin(t * .7 + i * 1.9) * .025; }); };
function visitStage() { stage($('#visit canvas'), H.scene, 50, function (dt, t) { H.light(lit = 1); sway(t); const n = this.w < this.h; this.cam.fov = n ? 62 : 50; this.cam.updateProjectionMatrix(); this.cam.position.set(1.5 + (calm ? 0 : Math.sin(t * .12) * .25), 1.65, 1.7); this.cam.lookAt(n ? -1.7 : -2.6, n ? 1.35 : 1.9, -7); }); }

/* ---- the table ---- */
const SIG = [['dd', 'The Double Double'], ['steak2', 'Ultimate Steakhouse Supreme'], ['nash', 'Nashville Hot Fried'], ['korean', 'Korean Chicken'], ['paneer', 'Paneer Tikka Triumph'], ['lnash', 'Nashville Loaded Fries'], ['lime', 'Lime Mint'], ['cookie', 'Chocochunk Cookie']];
$('#sig').innerHTML = SIG.map(([, n]) => `<button>${n}</button>`).join(''); let sig = 0, serve = () => {};
function pick(i) { sig = i; $$('#sig button').forEach((b, k) => b.setAttribute('aria-pressed', k === i)); const k = SIG[i][0], r = $('.t-r'); r.classList.add('out'); setTimeout(() => { $('#sname').textContent = SIG[i][1]; $('#snote').textContent = (ITEM[k].note === 'Mojito' ? 'A lime and mint mojito over ice' : ITEM[k].note) + '.'; $('#sprice').textContent = rs(ITEM[k].price); r.classList.remove('out'); }, calm ? 0 : 340); serve(k); }
$$('#sig button').forEach((b, i) => b.onclick = () => { pick(i); if (small()) b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); }); $('#sadd').onclick = () => add(SIG[sig][0]);
function tableStage() {
  const S = new THREE.Scene(); S.background = new THREE.Color('#0b0906'); S.fog = new THREE.Fog('#0b0906', 11, 20); S.environment = env; S.environmentIntensity = .34;
  const st = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: '#0d0b08', roughness: .95 })); st.rotation.x = -Math.PI / 2; st.receiveShadow = true; S.add(st);
  const b = board(); b.rotation.y = .2; S.add(b); const n = napkin(); n.position.set(2.5, 0, -2.35); n.rotation.y = -.3; S.add(n); const m = mill(); m.scale.setScalar(.85); m.rotation.set(Math.PI / 2, 0, -.9); m.position.set(-3, .28, -2.7); S.add(m);
  const key = new THREE.SpotLight('#ffdcae', 0, 24, .5, .85, 1.5); key.position.set(3.6, 7.6, -3.4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -.0005; key.shadow.normalBias = .03; key.shadow.radius = 5; S.add(key, key.target); key.target.position.set(0, .5, 0);
  const fill = new THREE.SpotLight('#ffc98a', 0, 22, .6, 1, 1.5); fill.position.set(-5, 4.6, 5.4); fill.target = key.target; S.add(fill);
  const L = lanterns([[-3.5, 5.5, -6.5, 1.1], [4.2, 5, -7.5, .95], [.6, 6.3, -9, .8]]); S.add(L); L.userData.list.forEach(l => l.set(.75));
  const made = {}, spot = new THREE.Group(); spot.position.y = b.userData.top; S.add(spot); let cur, next, tick = 0, br = 0, turn = -.35, vel = 0, drag = null;
  serve = k => next = k; next = SIG[sig][0];
  const cv = $('#table canvas'); cv.onpointerdown = e => { drag = e.clientX; cv.setPointerCapture(e.pointerId); }; cv.onpointermove = e => { if (drag !== null) { vel = (e.clientX - drag) * .012; turn += vel; drag = e.clientX; } }; cv.onpointerup = cv.onpointercancel = () => drag = null;
  stage(cv, S, 26, function (dt, t) {
    // the light goes down, the plate changes, the light comes back
    br = next !== cur ? Math.max(0, br - dt * (cur ? 3.6 : 99)) : Math.min(1, br + dt * 1.7); if (calm && next !== cur) br = 0;
    if (br === 0 && next !== cur) { cur = next; spot.clear(); const g = made[cur] ||= build(cur), s = /^(lime)$/.test(cur) ? .86 : cur === 'lnash' ? 1.06 : cur === 'cookie' ? 1.12 : .9; g.scale.setScalar(s); spot.add(g); turn = -.35; if (calm) br = 1; }
    const e = sm(br); if (++tick % 3 === 0 || br < 1 || drag !== null) R.shadowMap.needsUpdate = true; key.intensity = 360 * e; fill.intensity = 105 * e; S.environmentIntensity = .07 + .3 * e; if (drag === null) { vel *= .94; turn += vel + (calm ? 0 : dt * .13); } spot.rotation.y = turn;
    const nr = this.w < this.h * 1.25, d = nr ? 11.4 * Math.max(1, .95 / (this.w / this.h)) : 13.6; this.cam.position.set(calm ? 0 : Math.sin(t * .16) * .3, 1 + d * .4, d * .92); this.cam.lookAt(nr ? 0 : .05, nr ? 1 : .85, 0);
  });
}

/* ===== lights on by Chennai time ===== */
function hours() { const [h, m] = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date()).split(':').map(Number), n = h * 60 + m, f = x => [x >= 60 ? Math.floor(x / 60) + ' h' : '', x % 60 ? x % 60 + ' min' : ''].filter(Boolean).join(' '); $('#status').textContent = n >= 720 ? `We are open now, for another ${f(1665 - n)}.` : n < 225 ? `We are open now, for another ${f(225 - n)}.` : `We are closed now. Doors open at noon, in ${f(720 - n)}.`; }

const secs = ['hall', 'table', 'menu', 'visit'].map(i => $('#' + i));
function chrome() { document.body.classList.toggle('top', scrollY < innerHeight * .5); document.body.classList.toggle('deep', $('#hall').getBoundingClientRect().bottom < 90); const y = innerHeight * .5; $$('nav a').forEach((a, i) => { const r = secs[i].getBoundingClientRect(); r.top <= y && r.bottom > y && (i || hallP() > .7) ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); }); }
addEventListener('scroll', chrome, { passive: true });

pick(0); hours(); setInterval(hours, 30000); sync(); chrome();
// slower machines get fewer pixels rather than fewer frames
function pace(s, ms) { if (ms > 200) return; s.slow += ms; if (++s.seen < 45) return; const a = s.slow / s.seen; s.slow = s.seen = 0; if (a > 21 && s.res > .75) { s.res = Math.max(.75, s.res * (a > 32 ? .8 : .9)); measure(); } }
(async () => {
  await Promise.all(['40px Anton', '300 20px "Josefin Sans"', 'italic 800 20px "Barlow Condensed"'].map(f => document.fonts.load(f))); if (!R) return;
  hallStage(); tableStage(); visitStage(); measure(); let last = performance.now(), off = 0, sl = 0, wave = false; const L = $('#wt').parentNode;
  new IntersectionObserver(([e]) => wave = e.isIntersecting).observe($('.wave'));
  requestAnimationFrame(function loop(now) {
    const ms = now - last, dt = Math.min(.1, ms / 1000); last = now, live = stages.filter(s => s.on);
    if (!document.hidden) {
      for (const s of live) { s.tick(dt, now / 1000); paint(s); }
      if (live.length === 1) pace(live[0], ms);
      if (wave && !calm) { sl ||= L.getComputedTextLength() / 34 * 6; off = (off + dt * 38) % sl; $('#wt').setAttribute('startOffset', -off); }
    }
    requestAnimationFrame(loop);
  });
  window.soul = stages; let q; addEventListener('resize', () => { clearTimeout(q); q = setTimeout(() => { measure(); chrome(); }, 90); });
})();
