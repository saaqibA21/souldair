import './style.css';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as CANNON from 'cannon-es';
import { build, studio, lights, lantern } from './food.js';
import { MENU, ITEM } from './menu.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const rs = n => '₹' + n.toLocaleString('en-IN');
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const small = () => innerWidth <= 900;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
const back = t => { const c = 1.4, u = t - 1; return 1 + (c + 1) * u ** 3 + c * u * u; };

/* ================= order ================= */
let order = {};
try { order = JSON.parse(localStorage.getItem('soul-order')) || {}; } catch { /* private mode */ }
for (const k in order) if (!ITEM[k] || !(order[k] > 0)) delete order[k];
const thumbs = {};
const count = () => Object.values(order).reduce((a, b) => a + b, 0);
const total = () => Object.entries(order).reduce((a, [k, n]) => a + ITEM[k].price * n, 0);
let sayT;
function say(t) { const s = $('#say'); s.textContent = t; s.classList.add('on'); clearTimeout(sayT); sayT = setTimeout(() => s.classList.remove('on'), 1900); }
function sync() {
  try { localStorage.setItem('soul-order', JSON.stringify(order)); } catch { /* private mode */ }
  const n = count(); $('#bagn').textContent = n === 1 ? '1 item' : n + ' items'; $('#bagt').textContent = rs(total()); $('#ototal').textContent = rs(total());
  const ul = $('#lines'); ul.replaceChildren();
  if (!n) ul.innerHTML = '<li class="none">Nothing here yet. Tap any dish on the menu to add it.</li>';
  for (const [k, q] of Object.entries(order)) {
    const li = document.createElement('li');
    li.innerHTML = `<img alt="" src="${thumbs[k] || ''}"><span>${ITEM[k].name}<br><small>${rs(ITEM[k].price * q)}</small></span><span class="q"><button data-d="-1" aria-label="One less ${ITEM[k].name}">−</button>${q}<button data-d="1" aria-label="One more ${ITEM[k].name}">+</button></span>`;
    li.querySelectorAll('button').forEach(b => b.onclick = () => { order[k] += +b.dataset.d; if (order[k] < 1) delete order[k]; sync(); });
    ul.append(li);
  }
  $$('.list button').forEach(b => { const e = b.querySelector('em'), q = order[b.dataset.k]; e.hidden = !q; e.textContent = q ? q + ' added' : ''; });
}
function add(k, n = 1, quiet) {
  order[k] = (order[k] || 0) + n; sync(); thud(.5);
  const b = $('#bag'); b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 260);
  if (!quiet) say(ITEM[k].name + ' added');
}
$('#bag').onclick = () => $('#order').showModal();
$('#order').onclick = e => { if (e.target === e.currentTarget) e.currentTarget.close(); };
$$('[data-add]').forEach(b => b.onclick = () => add(b.dataset.add));
$('#copy').onclick = async () => {
  if (!count()) return say('Nothing to copy yet');
  const t = 'SOUL by Dair order\n' + Object.entries(order).map(([k, q]) => `${q} x ${ITEM[k].name} ${rs(ITEM[k].price * q)}`).join('\n') + `\nTotal ${rs(total())}`;
  try { await navigator.clipboard.writeText(t); $('#copy').textContent = 'Copied'; setTimeout(() => $('#copy').textContent = 'Copy order', 1600); } catch { say('Copy is blocked in this browser'); }
};

/* ================= sound, off until asked for ================= */
let ac, loud = false;
$('#sound').onclick = e => { loud = !loud; e.currentTarget.setAttribute('aria-pressed', loud); if (loud) { ac ||= new AudioContext(); ac.resume(); thud(.8); } };
function thud(v = 1) {
  if (!loud || !ac) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
  o.frequency.setValueAtTime(170 + Math.random() * 40, t); o.frequency.exponentialRampToValueAtTime(48, t + .14);
  g.gain.setValueAtTime(.35 * Math.min(1, v), t); g.gain.exponentialRampToValueAtTime(.001, t + .2); o.connect(g).connect(ac.destination); o.start(); o.stop(t + .22);
}

/* ================= wall light: leaf shadows, drawn once ================= */
{
  const c = document.createElement('canvas'); c.width = 900; c.height = 520; const x = c.getContext('2d');
  x.filter = 'blur(9px)'; x.fillStyle = 'rgba(28,14,18,.12)';
  const frond = (px, py, a, L) => { x.save(); x.translate(px, py); x.rotate(a); for (let i = 0; i < 15; i++) { const t = i / 15; for (const s of [-1, 1]) { x.save(); x.translate(t * L, 0); x.rotate(s * (1.15 - t * .7)); x.beginPath(); x.ellipse(L * .17 * (1.15 - t), 0, L * .19 * (1.15 - t), 7, 0, 0, 7); x.fill(); x.restore(); } } x.restore(); };
  frond(-20, 90, .35, 430); frond(120, -40, 1, 340); frond(900, 60, 2.75, 420); frond(760, -50, 2, 300); frond(930, 330, 3.3, 330);
  document.documentElement.style.setProperty('--shade', `url(${c.toDataURL()})`);
}

/* ================= words sized to the room ================= */
function fit(el, text) {
  if (text && el.textContent !== text) { el.textContent = text; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
  el.style.fontSize = '100px';
  el.style.fontSize = Math.min(100 * innerWidth * .95 / el.offsetWidth, innerHeight * .56) + 'px';
}
const refit = () => $$('.word').forEach(w => fit(w));

/* ================= the book ================= */
let ch = 0, turning = false;
const cover = c => `<div class="cover" style="--bg:${c.bg};--fg:${c.fg}"><h3>${c.name}</h3><div class="sun"><img data-thumb="${c.star}" alt="" ${thumbs[c.star] ? `src="${thumbs[c.star]}"` : ''}></div><p>${c.note}</p></div>`;
const list = c => `<div class="list">${c.items.map(([k, n, p, d, t]) => `<button data-k="${k}"><span class="im"><img data-thumb="${k}" alt="" ${thumbs[k] ? `src="${thumbs[k]}"` : ''}></span><span><b>${d ? `<i class="diet ${d}" role="img" aria-label="${d === 'v' ? 'Veg' : 'Non-veg'}"></i>` : ''}${n}<em hidden></em></b><small>${t}</small></span><span class="p">${rs(p)}</span></button>`).join('')}</div>`;
const page = (s, h) => `<div class="page ${s}">${h}</div>`;
function turn(to) {
  to = (to + MENU.length) % MENU.length; if (to === ch && $('#book').children.length) return; if (turning) return;
  const a = MENU[ch], b = MENU[to], book = $('#book'), first = !book.children.length, fwd = to > ch; ch = to;
  $$('#chapters button').forEach((x, i) => x.setAttribute('aria-pressed', i === to));
  if (first || small() || calm) { book.innerHTML = page('l', cover(b)) + page('r', list(b)); return sync(); }
  turning = true;
  book.innerHTML = fwd ? page('l', cover(a)) + page('r', list(b)) + `<div class="leaf f">${page('r', list(a))}${page('l', cover(b))}</div>`
    : page('l', cover(b)) + page('r', list(a)) + `<div class="leaf b">${page('l', cover(a))}${page('r', list(b))}</div>`;
  book.querySelector('.leaf').inert = true; sync();
  setTimeout(() => { book.innerHTML = page('l', cover(b)) + page('r', list(b)); turning = false; sync(); }, 860);
}
$('#chapters').innerHTML = MENU.map(c => `<button>${c.short}</button>`).join('');
$$('#chapters button').forEach((b, i) => b.onclick = () => turn(i));
$('#book').onclick = e => { const b = e.target.closest('[data-k]'); if (b && !turning) add(b.dataset.k); };

/* ================= stages: one renderer, painted into each section ================= */
let renderer, env, DPR = Math.min(devicePixelRatio || 1, 1.75);
const stages = [];
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.setPixelRatio(1);
  env = studio(renderer);
} catch { renderer = null; }

function stage(sel, { shadow = .34, size = 5, fov = 24 } = {}) {
  const el = $(sel), cv = el.querySelector('canvas'), s = { el, cv, x: cv.getContext('2d'), scene: new THREE.Scene(), cam: new THREE.PerspectiveCamera(fov, 1, .1, 80), on: false, w: 0, h: 0, layout() {}, tick() {} };
  s.scene.environment = env; s.scene.environmentIntensity = .75; s.sun = lights(s.scene, { size, map: small() ? 1024 : 2048 });
  const f = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: shadow, color: '#2a0d10' })); f.rotation.x = -Math.PI / 2; f.receiveShadow = true; s.scene.add(f); s.floor = f;
  new IntersectionObserver(([e]) => s.on = e.isIntersecting).observe(cv);
  // frame a box W x H (world units), putting its centre at (sx, sy) of the canvas
  s.frame = (W, H, look, pitch, sx = .5, sy = .5) => {
    const a = s.w / s.h, need = Math.max(H, W / a), d = need / (2 * Math.tan(fov * Math.PI / 360));
    s.cam.aspect = a; s.cam.position.set(look.x, look.y + Math.sin(pitch) * d, look.z + Math.cos(pitch) * d); s.cam.lookAt(look);
    s.cam.setViewOffset(s.w, s.h, (.5 - sx) * s.w, (.5 - sy) * s.h, s.w, s.h);
  };
  stages.push(s); return s;
}
function measure() {
  DPR = Math.min(devicePixelRatio || 1, small() ? 2 : 1.6); let W = 512, H = 512;
  for (const s of stages) { const r = s.cv.getBoundingClientRect(); s.w = Math.max(1, r.width); s.h = Math.max(1, r.height); s.cv.width = Math.round(s.w * DPR); s.cv.height = Math.round(s.h * DPR); W = Math.max(W, s.cv.width); H = Math.max(H, s.cv.height); s.layout(); }
  if (renderer) renderer.setSize(W, H, false); refit();
}
function paint(s) {
  const w = s.cv.width, h = s.cv.height, H = renderer.domElement.height;
  renderer.setViewport(0, 0, w, h); renderer.setScissor(0, 0, w, h); renderer.setScissorTest(true); renderer.clear(); renderer.render(s.scene, s.cam);
  s.x.clearRect(0, 0, w, h); s.x.drawImage(renderer.domElement, 0, H - h, w, h, 0, 0, w, h);
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* ---------- 1. smash: the burger comes apart as you scroll ---------- */
const LAY = [
  ['House-made bun', 'SOUL', "Soul's Onion Smash, layer by layer. Scroll to take it apart."], ['Signature sauce', 'SAUCE', 'The signature blend, spread under the top bun.'],
  ['Cheese', 'CHEESE', 'One slice, melted into the crust.'], ['Smashed beef', 'BEEF', 'A ball of ground beef, pressed flat and flipped.'], ['More cheese', 'CHEESE', 'Double cheesed. This is the second one.'],
  ['Onions', 'ONION', 'Smashed into the patty while it cooks.'], ['More beef', 'BEEF', 'The second ball. Two in every Onion Smash.'], ['House-made bun', 'BUN', 'Where it all starts. Keep going to rebuild it.']];
$('#layers').innerHTML = LAY.map(l => `<li><button>${l[0]}</button></li>`).join('');
const heroAt = () => { const r = $('#smash').getBoundingClientRect(); return clamp(-r.top / (r.height - innerHeight)); };
const A = .06, Z = .82, STEP = (Z - A) / 7;
$$('#layers button').forEach((b, i) => b.onclick = () => { const s = $('#smash'); scrollTo({ top: s.offsetTop + (i ? A + STEP * i + .005 : 0) * (s.offsetHeight - innerHeight), behavior: calm ? 'auto' : 'smooth' }); });
let layNow = -1;
function setLayer(i) {
  if (i === layNow) return; layNow = i; const li = $$('#layers li'); li.forEach((e, k) => { e.className = k === i ? 'now' : k < i ? 'off' : ''; });
  $('#layer-note').textContent = LAY[i][2]; fit($('#sw'), LAY[i][1]);
}
function heroStage() {
  const s = stage('#smash', { size: 4 }), g = build('onion'), L = g.userData.layers.slice().reverse(); s.scene.add(g); let p = 0, spin = -.4;
  s.layout = () => small() ? s.frame(3.3, 5.2, V(0, 1, 0), .16, .5, .47) : s.frame(5.9, 3.35, V(0, .98, 0), .15, .5, .55);
  s.tick = (dt, t) => {
    p = lerp(p, heroAt(), calm ? 1 : 1 - Math.exp(-dt * 9)); const re = clamp((p - Z - .02) / (.96 - Z - .02));
    setLayer(p > Z + .05 ? 0 : clamp(Math.floor((p - A) / STEP), 0, 7));
    L.forEach((l, i) => {
      let k = i < 7 ? ease(clamp(((p - A - STEP * i) / STEP - .3) / .68)) : 0;
      if (re > 0) { const o = (6 - i) * .1; k = i < 7 ? 1 - back(clamp((re - o) / .38)) : 0; }
      l.position.y = l.userData.y + k * 4.6; l.rotation.set(k * .25, k * 1.1, k * (i % 2 ? .3 : -.3)); l.visible = k < .985;
    });
    if (!calm) spin += dt * .12; g.rotation.y = spin + p * 3; g.position.y = 0;
  };
}

/* ---------- 3. sauce ---------- */
const WAYS = [['grill', 'Grill', 'GRILLED', '#e7b26b', '#1c0e12', '#fff3d6'], ['classic', 'Classic', 'CLASSIC', '#f7d470', '#1c0e12', '#c23a16'], ['cheesy', 'Cheesy', 'CHEESY', '#f08a1a', '#1c0e12', '#ffe08a'], ['korean', 'Korean', 'KOREAN', '#d5301c', '#fff6df', '#ffc7a8'], ['nash', 'Nashville', 'HOT HOT', '#7d170f', '#fff6df', '#f2541f']];
let way = 4, dbl = '';
WAYS.forEach((w, i) => { const l = document.createElement('label'), a = (-78 + i * 39) * Math.PI / 180; l.innerHTML = `<input type="radio" name="way" value="${i}">${w[1]}`; l.dataset.a = a; l.querySelector('input').onchange = () => setWay(i); $('#stove').append(l); });
function placeLabels() { const R = small() ? 60 : 88; $$('.stove label').forEach(l => { const a = +l.dataset.a, x = Math.sin(a) * R, y = -Math.cos(a) * R; l.style.transform = `translate(${x < -20 ? -100 : x > 20 ? 0 : -50}%,-50%) translate(${x}px,${y - (Math.abs(x) < 20 ? 6 : 0)}px)`; }); }
let swap = () => {};
function setWay(i, size = dbl) {
  way = i; dbl = size; const w = WAYS[i], it = ITEM[w[0] + dbl], s = $('#sauce');
  s.style.backgroundColor = w[3]; s.style.setProperty('--t', w[4]); s.style.setProperty('--w', w[5]);
  $$('.stove input')[i].checked = true; $('#knob').style.transform = `rotate(${-78 + i * 39}deg)`; fit($('#cw'), w[2]);
  $('#cname').textContent = it.name; $('#cnote').textContent = it.note + '.'; $('#cprice').textContent = rs(it.price); swap(w[0] + dbl); chrome();
}
$$('[name=dbl]').forEach(r => r.onchange = () => setWay(way, r.value));
$('#cadd').onclick = () => add(WAYS[way][0] + dbl);
{
  const k = $('#knob'); let held = false;
  const read = e => { const r = k.getBoundingClientRect(), a = Math.atan2(e.clientX - r.left - r.width / 2, -(e.clientY - r.top - r.height / 2)) * 180 / Math.PI, i = Math.round(clamp((a + 78) / 39, 0, 4)); if (i !== way) { setWay(i); thud(.25); } };
  k.onpointerdown = e => { held = true; k.setPointerCapture(e.pointerId); read(e); }; k.onpointermove = e => held && read(e); k.onpointerup = k.onpointercancel = () => held = false;
}
function sauceStage() {
  const s = stage('#sauce', { size: 4 }), made = {}; let cur, old, t0 = 9;
  s.layout = () => small() ? s.frame(3.5, 3.9, V(0, 1.1, 0), .16, .5, .62) : s.frame(6.5, 4.1, V(0, 1.2, 0), .15, .5, .56);
  swap = k => { const n = made[k] ||= build(k); if (n === cur) return; if (old) s.scene.remove(old); old = cur; cur = n; s.scene.add(n); t0 = 0; };
  s.tick = dt => {
    t0 += calm ? 9 : dt; const a = clamp(t0 / .32), b = clamp((t0 - .12) / .55);
    if (old) { old.position.x = -a * a * 7; old.rotation.z = a * .9; if (a >= 1) { s.scene.remove(old); old.rotation.z = 0; old = null; } }
    if (cur) {
      cur.position.set(0, 0, 0); if (!calm) cur.rotation.y += dt * .3;
      // each layer lands in turn, then squashes
      cur.userData.layers.forEach((l, i) => { const q = clamp(b * 2.1 - i * .11); l.position.y = l.userData.y + (1 - q * q) * 4.5; });
      const sq = t0 > .5 ? Math.exp(-(t0 - .5) * 7) * Math.sin((t0 - .5) * 22) * .09 : 0; cur.scale.set(1 + sq * .6, 1 - sq, 1 + sq * .6);
    }
  };
}

/* ---------- 4. tray ---------- */
const PICKS = [['onion', 'Onion Smash'], ['nash', 'Nashville Hot'], ['paneer', 'Paneer Tikka'], ['lkorean', 'Korean Fries'], ['fries', 'Classic Fries'], ['pclassic', 'Classic Pops'], ['rasp', 'Raspberry'], ['nutella', 'Nutella Shake'], ['cookie', 'Cookie']];
$('#picks').innerHTML = PICKS.map(([k, n]) => `<button data-p="${k}"><img data-thumb="${k}" alt=""><span>${n}<br>${rs(ITEM[k].price)}</span></button>`).join('');
let tray = [], dropDish = k => tray.push({ k }), clearDish = () => {};
function slip() {
  const m = {}; tray.forEach(o => m[o.k] = (m[o.k] || 0) + 1); const s = $('#slip'), sum = tray.reduce((a, o) => a + ITEM[o.k].price, 0);
  s.innerHTML = (Object.entries(m).map(([k, q]) => `<div><span>${q > 1 ? q + ' × ' : ''}${ITEM[k].name}</span><span>${rs(ITEM[k].price * q)}</span></div>`).join('') || '<div>Nothing on the board yet.</div>') + `<div class="sum"><span>Total</span><b>${rs(sum)}</b></div>`;
  s.classList.remove('feed'); void s.offsetWidth; s.classList.add('feed');
}
$$('[data-p]').forEach(b => b.onclick = () => { if (tray.length >= 12) return say('The board is full. Add it or clear it.'); dropDish(b.dataset.p); slip(); });
$('#trayclear').onclick = () => { clearDish(); tray = []; slip(); };
$('#trayadd').onclick = () => { if (!tray.length) return say('Drop something on the board first'); const n = tray.length; tray.forEach(o => { order[o.k] = (order[o.k] || 0) + 1; }); clearDish(); tray = []; slip(); sync(); say(n === 1 ? '1 dish added' : n + ' dishes added'); thud(1); };
function wood() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#7b4424'; x.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 260; i++) { const y = Math.random() * 512, a = 2 + Math.random() * 9; x.strokeStyle = `rgba(${Math.random() < .5 ? '45,18,8' : '176,108,62'},${.08 + Math.random() * .2})`; x.lineWidth = .6 + Math.random() * 3; x.beginPath(); for (let u = 0; u <= 1024; u += 32) x.lineTo(u, y + Math.sin(u / 210 + i * .06) * a); x.stroke(); }
  for (const y of [170, 341]) { x.fillStyle = 'rgba(25,8,4,.6)'; x.fillRect(0, y, 1024, 3); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function trayStage() {
  const s = stage('#tray', { size: 5.5 }), W = 5.6, D = 3.5, S = .62, world = new CANNON.World({ gravity: new CANNON.Vec3(0, -22, 0) });
  world.allowSleep = true; world.solver.iterations = 14; world.defaultContactMaterial.friction = .55; world.defaultContactMaterial.restitution = .12;
  const wm = new THREE.MeshPhysicalMaterial({ map: wood(), roughness: .55, clearcoat: .25, clearcoatRoughness: .5 }), board = new THREE.Mesh(new RoundedBoxGeometry(W, .28, D, 5, .12), wm); board.position.y = .14; board.castShadow = board.receiveShadow = true;
  const rig = new THREE.Group(); rig.add(board); s.scene.add(rig);
  const fix = (shape, x, y, z, ry = 0) => { const b = new CANNON.Body({ mass: 0, shape }); b.position.set(x, y, z); b.quaternion.setFromEuler(0, ry, 0); world.addBody(b); };
  fix(new CANNON.Box(new CANNON.Vec3(W, 1, D)), 0, -.72, 0); // top of board at .28
  const wall = (x, z, a, b) => fix(new CANNON.Box(new CANNON.Vec3(a, 9, b)), x, 9, z);
  wall(W / 2 + .4, 0, .5, 6); wall(-W / 2 - .4, 0, .5, 6); wall(0, D / 2 + .4, 6, .5); wall(0, -D / 2 - .4, 6, .5);
  let dip = 0, vel = 0, acc = 0; const up = new CANNON.Vec3();
  const BODY = { fries: [1.42, .62, .95], lkorean: [1.42, 1.05, .95], pclassic: [.9, 1.75], rasp: [.74, 2.3], nutella: [.74, 2.6], cookie: [1.28, .4] };
  dropDish = (k, spot) => {
    const m = build(k), d = BODY[k] || [1.2, m.userData.height || 1.9], h = d[1] * S, box = d.length === 3;
    const b = new CANNON.Body({ mass: box ? 1.4 : 1, shape: box ? new CANNON.Box(new CANNON.Vec3(d[0] * S, h / 2, d[2] * S)) : new CANNON.Cylinder(d[0] * S, d[0] * S * .94, h, 14), angularDamping: d[1] > 2.2 ? .85 : .5, linearDamping: .05 });
    b.allowSleep = true; b.sleepSpeedLimit = .25;
    // aim for the emptiest patch of board
    let best = [0, 0], bd = -1; for (let i = 0; i < 26; i++) { const x = (Math.random() - .5) * (W - 2.2), z = (Math.random() - .5) * (D - 1.7), q = Math.min(9, ...tray.filter(o => o.b).map(o => Math.hypot(o.b.position.x - x, o.b.position.z - z))); if (q > bd) { bd = q; best = [x, z]; } }
    if (spot) best = spot; else if (!tray.length) best = [0, 0];
    b.position.set(best[0], 5 + tray.length * .12, best[1]); b.quaternion.setFromEuler((Math.random() - .5) * .04, spot ? .12 : Math.random() * (box ? .5 : 6), (Math.random() - .5) * .04); b.velocity.y = -5;
    let hit = false; b.addEventListener('collide', e => { const v = Math.abs(e.contact.getImpactVelocityAlongNormal()); if (v > 2) { thud(v / 9); if (!hit) vel -= Math.min(1.3, v * .13); hit = true; } });
    const g = new THREE.Group(); m.scale.setScalar(S); m.position.y = -h / 2; g.add(m); rig.add(g); world.addBody(b); tray.push({ k, b, g });
  };
  clearDish = () => tray.forEach(o => { rig.remove(o.g); world.removeBody(o.b); });
  s.cv.onclick = () => { tray.forEach(o => { o.b.wakeUp(); o.b.velocity.set((Math.random() - .5) * 1.6, 5 + Math.random() * 2.5, (Math.random() - .5) * 1.2); o.b.angularVelocity.set((Math.random() - .5) * 3, (Math.random() - .5) * 5, (Math.random() - .5) * 3); }); vel -= .8; };
  s.layout = () => small() ? s.frame(6.3, 4.4, V(0, .9, 0), .5, .5, .54) : s.frame(13.4, 6.3, V(0, 1, 0), .4, innerWidth < 1250 ? .555 : .53, .56);
  s.tick = dt => {
    acc = Math.min(acc + dt, .06); while (acc >= 1 / 90) {
      // plates find their feet: a gentle torque turns each dish the right way up
      tray.forEach(({ b }) => { if (b.sleepState === 2) return; b.quaternion.vmult(new CANNON.Vec3(0, 1, 0), up); const flip = up.y < -.95 ? .4 : 0; b.torque.x += -up.z * 26 * b.mass + flip; b.torque.z += up.x * 26 * b.mass; });
      world.step(1 / 90); acc -= 1 / 90; }
    vel += (-dip * 190 - vel * 13) * dt; dip += vel * dt; rig.position.y = Math.max(-.1, dip); rig.rotation.z = dip * .12;
    tray.forEach(o => { o.g.position.copy(o.b.position); o.g.quaternion.copy(o.b.quaternion); });
  };
  s.seed = () => { [['onion', [.35, -.1]], ['fries', [-1.6, .1]], ['rasp', [1.95, .1]]].forEach(([k, at], i) => setTimeout(() => { if (tray.length < 12) { dropDish(k, at); slip(); } }, i * 330)); };
}

/* ---------- 5. drinks ---------- */
const CUPS = [['blue', 'LAGOON', '#12285e', '#fff6df', '#2f9be6', '#1f9fe8'], ['lime', 'LIME', '#8cbf2f', '#1c0e12', '#f3ffb8', '#b7dc4a'], ['passion', 'PASSION', '#3a36b8', '#fff6df', '#ffb23c', '#5b55e0'], ['rasp', 'RASP', '#b0103f', '#fff6df', '#ff9db5', '#e2386a'], ['melon', 'MELON', '#f2606a', '#1c0e12', '#fff1dc', '#ff7a78'], ['coffee', 'COFFEE', '#b98457', '#1c0e12', '#fff0d9', '#8a5a37'], ['biscoff', 'BISCOFF', '#d98a3d', '#1c0e12', '#fff0d0', '#e6b57c'], ['nutella', 'NUTELLA', '#4b2413', '#fff6df', '#e0a878', '#7a4527']];
let cup = 0;
$('#dots').innerHTML = CUPS.map(c => `<button aria-label="${ITEM[c[0]].name}"><i style="--c:${c[5]}"></i></button>`).join('');
function setCup(i) {
  cup = (i + CUPS.length) % CUPS.length; const c = CUPS[cup], it = ITEM[c[0]], s = $('#drinks');
  s.style.backgroundColor = c[2]; s.style.setProperty('--t', c[3]); s.style.setProperty('--w', c[4]); fit($('#dw'), c[1]);
  $('#dname').textContent = it.name; $('#dnote').textContent = it.note + '.'; $('#dprice').textContent = rs(it.price); $$('#dots button').forEach((b, k) => b.setAttribute('aria-pressed', k === cup)); chrome();
}
$$('#dots button').forEach((b, i) => b.onclick = () => setCup(i)); $('#dprev').onclick = () => setCup(cup - 1); $('#dnext').onclick = () => setCup(cup + 1); $('#dadd').onclick = () => add(CUPS[cup][0]);
{ const c = $('#drinks canvas'); let x0 = null; c.onpointerdown = e => { x0 = e.clientX; }; c.onpointerup = e => { if (x0 === null) return; const d = e.clientX - x0; x0 = null; if (Math.abs(d) > 40) setCup(cup + (d < 0 ? 1 : -1)); else { const r = (e.clientX - c.getBoundingClientRect().left) / c.clientWidth - .5; if (Math.abs(r) > .1) setCup(cup + Math.sign(r)); } }; c.onpointercancel = () => x0 = null; }
function drinkStage() {
  const s = stage('#drinks', { size: 7, shadow: .3 }), G = CUPS.map(c => { const g = build(c[0]); s.scene.add(g); g.userData.o = 0; return g; }), N = CUPS.length; let pos = 0;
  s.layout = () => small() ? s.frame(3.4, 5.4, V(0, 1.45, 0), .1, .5, .46) : s.frame(5, 4.75, V(0, 1.5, 0), .1, .5, .5);
  s.tick = (dt, t) => {
    let d = cup - pos; d -= Math.round(d / N) * N; pos += d * (calm ? 1 : 1 - Math.exp(-dt * 6));
    G.forEach((g, i) => { let o = i - pos; o -= Math.round(o / N) * N; const a = Math.abs(o), f = clamp(1 - a); g.position.set(Math.sign(o) * (1.75 * Math.min(a, 1) + 1.45 * Math.max(0, a - 1)), f * .12 * (calm ? 0 : 1 + Math.sin(t * 1.6) * .5), -Math.min(a, 1) * 1.7 - Math.max(0, a - 1) * .8); g.rotation.set(0, o * .7 + (calm ? 0 : Math.sin(t * .5 + i) * .25), -clamp(d, -1, 1) * .13); g.visible = a < 3.4; });
  };
}

/* ---------- 6. late ---------- */
function lateStage() {
  const s = stage('#late', { size: 4, shadow: .5 }); s.sun.intensity = 1.5; s.sun.color.set('#ffc27a'); s.scene.environmentIntensity = .42; const c = build('cookie'); c.scale.setScalar(.95); const tilt = new THREE.Group(); tilt.add(c); s.scene.add(tilt); s.floor.position.y = -.9;
  const L = [[-3.6, 3.2, -1.6, .8], [-1.9, 4, -2.6, .62], [1.5, 3.9, -2.2, .7], [3.4, 3, -1.2, .92], [5.4, 4.1, -2.4, .55]].map(([x, y, z, k], i) => { const l = lantern(), h = new THREE.Group(); l.position.y = -4; h.add(l); h.position.set(x, y + 4 * k, z); h.scale.setScalar(k); h.userData.i = i; s.scene.add(h); return h; });
  [[-2.5, 2.6, 1], [2.6, 2.6, 1]].forEach(p => { const q = new THREE.PointLight('#ffa63d', 26, 9); q.position.set(...p); s.scene.add(q); });
  s.layout = () => small() ? s.frame(4, 5, V(0, 1.5, 0), .1, .5, .53) : s.frame(6.4, 5.2, V(0, 1.55, 0), .1, .5, .47);
  s.tick = (dt, t) => { if (calm) { tilt.rotation.x = 1; return; } c.rotation.y += dt * .35; tilt.rotation.x = 1.02 + Math.sin(t * .7) * .08; tilt.position.y = .35 + Math.sin(t * 1.1) * .06; L.forEach(h => { h.rotation.z = Math.sin(t * .8 + h.userData.i * 1.7) * .03; }); };
}

/* ================= open or shut, by Chennai time ================= */
function hours() {
  const [h, m] = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date()).split(':').map(Number), n = h * 60 + m, shut = 225, open = 720;
  const say = x => [x >= 60 ? Math.floor(x / 60) + ' h' : '', x % 60 ? x % 60 + ' min' : ''].filter(Boolean).join(' ');
  $('#status').textContent = n >= open ? `The grill is on now, for another ${say(1440 - n + shut)}.` : n < shut ? `The grill is on now. ${say(shut - n)} left.` : `The grill is off. Back on at noon, in ${say(open - n)}.`;
}

/* ================= header follows the page ================= */
const secs = $$('main>section'), links = $$('nav a');
function chrome() {
  const y = innerHeight * .4, i = Math.max(0, secs.findIndex(s => { const r = s.getBoundingClientRect(); return r.top <= y && r.bottom > y; }));
  links.forEach((a, k) => k === i ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  const top = secs.find(s => s.getBoundingClientRect().bottom > 40) || secs[0], t = top.id === 'late' ? '#fff' : top.style.getPropertyValue('--t');
  document.body.classList.toggle('lite', !!t && t !== '#1c0e12');
  return i;
}
let cur = -1; addEventListener('scroll', () => { const i = chrome(); if (i !== cur) { cur = i; if (small()) { const n = $('nav'); n.scrollTo({ left: links[i].offsetLeft - 60, behavior: 'smooth' }); } } }, { passive: true });

/* ================= thumbnails, rendered from the same models ================= */
async function shots() {
  const S = 420, sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(22, 1, .1, 60); sc.environment = env; sc.environmentIntensity = .85; lights(sc, { size: 3, map: 1024 });
  const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d', { willReadFrequently: true }), out = document.createElement('canvas');
  const seen = ['lkorean', 'nutella', 'cookie', 'nash2', ...MENU[0].items.map(i => i[0]), ...PICKS.map(p => p[0]), ...Object.keys(ITEM)];
  for (const k of new Set(seen)) {
    const m = build(k), H = renderer.domElement.height, h = m.userData.height || (/^(blue|lime|passion|rasp|melon|coffee|biscoff|nutella|water)$/.test(k) ? 2.9 : k === 'cookie' ? .4 : 1.6);
    m.rotation.y = -.35; sc.add(m); const tall = Math.max(h, 2.9), el = k === 'cookie' ? .75 : .3, D = tall / .3; cam.position.set(0, h / 2 + Math.sin(el) * D, Math.cos(el) * D); cam.lookAt(0, h / 2, 0);
    renderer.setViewport(0, 0, S, S); renderer.setScissor(0, 0, S, S); renderer.setScissorTest(true); renderer.clear(); renderer.render(sc, cam); x.clearRect(0, 0, S, S); x.drawImage(renderer.domElement, 0, H - S, S, S, 0, 0, S, S); sc.remove(m);
    const d = x.getImageData(0, 0, S, S).data; let a = S, b = S, e = 0, f = 0; for (let j = 0; j < S; j += 2) for (let i = 0; i < S; i += 2) if (d[(j * S + i) * 4 + 3] > 20) { a = Math.min(a, i); e = Math.max(e, i); b = Math.min(b, j); f = Math.max(f, j); }
    out.width = Math.max(1, e - a + 6); out.height = Math.max(1, f - b + 6); out.getContext('2d').drawImage(c, -a + 2, -b + 2); thumbs[k] = out.toDataURL('image/webp', .9);
    $$(`[data-thumb="${k}"]`).forEach(i => i.src = thumbs[k]); await new Promise(r => setTimeout(r, 12));
  }
  sync();
}

/* ================= go ================= */
turn(0); slip(); setWay(4); setCup(0); setLayer(0); placeLabels(); hours(); setInterval(hours, 30000); sync(); chrome();
document.fonts.ready.then(async () => {
  await document.fonts.load('40px "Gasoek One"'); refit();
  if (!renderer) return;
  heroStage(); measure(); let last = performance.now(), slow = 0;
  const loop = now => {
    const dt = Math.min(.05, (now - last) / 1000), t = now / 1000; last = now;
    for (const s of stages) if (s.on && !document.hidden) { s.tick(dt, t); paint(s); }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  const rest = async () => { for (const f of [sauceStage, trayStage, drinkStage, lateStage]) { f(); await new Promise(r => setTimeout(r, 16)); } swap(WAYS[way][0] + dbl); measure(); const tr = stages.find(s => s.el.id === 'tray'); new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); if (!tray.length) tr.seed(); } }, { threshold: .4 }).observe(tr.cv); await shots(); window.ready = true; };
  setTimeout(rest, 60);
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { measure(); placeLabels(); chrome(); }, 90); });
});
