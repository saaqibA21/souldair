// The dining hall on Wallace Garden 3rd Street, rebuilt from photographs of the room.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

let sd = 5; const rnd = () => ((sd = (sd * 16807) % 2147483647) - 1) / 2147483646, rr = (a, b) => a + rnd() * (b - a);
const paint = (w, h, f, rep) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); } return t; };

export function grain(base, dark, light, w = 1024, h = 512, n = 420) {
  return paint(w, h, x => {
    x.fillStyle = base; x.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i++) { const y = rnd() * h, a = rr(2, 12), ph = rr(0, 6); x.strokeStyle = rnd() < .58 ? dark : light; x.globalAlpha = rr(.05, .3); x.lineWidth = rr(.5, 3.4); x.beginPath(); for (let u = 0; u <= w; u += 24) x.lineTo(u, y + Math.sin(u / 190 + ph * .3) * a + Math.sin(u / 47 + ph) * a * .14); x.stroke(); }
    x.globalAlpha = 1;
  });
}
export function glow(inner = 'rgba(255,190,96,.85)', mid = 'rgba(255,150,50,.2)') {
  return paint(256, 256, x => { const g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, inner); g.addColorStop(.28, mid); g.addColorStop(1, 'rgba(255,130,30,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); });
}

/* rattan lantern: wide drum, a step in, a lower collar, an open glowing mouth */
export function lanterns(places) {
  const weave = paint(512, 256, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ffdc8a'); g.addColorStop(.35, '#ffb545'); g.addColorStop(.72, '#e08a20'); g.addColorStop(1, '#8a4a10'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.strokeStyle = 'rgba(74,34,6,.78)'; x.lineWidth = 3.4; for (let i = -h; i < w + h; i += 14) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + h * .55, h); x.stroke(); x.beginPath(); x.moveTo(i + h * .55, 0); x.lineTo(i, h); x.stroke(); }
    x.fillStyle = 'rgba(74,34,6,.8)'; for (const y of [0, 74, 84, h - 6]) x.fillRect(0, y, w, 5);
  }, [3, 1]);
  const pr = [[.2, -.5], [.31, -.5], [.32, -.47], [.33, -.3], [.36, -.24], [.46, -.2], [.5, -.08], [.51, .12], [.47, .3], [.38, .4], [.32, .43], [.31, .52], [.3, .54]];
  const body = new THREE.LatheGeometry(pr.map(p => new THREE.Vector2(...p)), 56), cord = new THREE.CylinderGeometry(.01, .01, 4, 6), halo = glow(), mouth = new THREE.CircleGeometry(.3, 32), group = new THREE.Group();
  const cm = new THREE.MeshBasicMaterial({ color: '#0c0a07' });
  group.userData.list = places.map(([x, y, z, s = 1]) => {
    const m = new THREE.MeshBasicMaterial({ map: weave, side: THREE.DoubleSide, toneMapped: true }), g = new THREE.Group(), hm = new THREE.SpriteMaterial({ map: halo, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }), h = new THREE.Sprite(hm), mm = new THREE.MeshBasicMaterial({ color: '#ffe0a0', side: THREE.DoubleSide });
    const mo = new THREE.Mesh(mouth, mm); mo.rotation.x = Math.PI / 2; mo.position.y = -.46; h.scale.setScalar(3.1);
    const c = new THREE.Mesh(cord, cm); c.position.y = 2.5; g.add(new THREE.Mesh(body, m), mo, c, h); g.position.set(x, y, z); g.scale.setScalar(s); group.add(g);
    // k = how lit, 0..1
    const set = k => { m.color.setScalar(.05 + 1.25 * k); mm.color.setRGB(.06 + 1.9 * k, .05 + 1.4 * k, .03 + .75 * k); hm.opacity = .62 * k; }; set(0); return { g, set };
  });
  return group;
}

function frond(n, L, spread, droop) {
  const parts = [];
  for (let i = 0; i < n; i++) {
    const p = new THREE.PlaneGeometry(.055, 1, 2, 9), l = L * rr(.6, 1.1), a = i * 2.4 + rr(-.3, .3), up = rr(.25, 1), pos = p.attributes.position;
    for (let k = 0; k < pos.count; k++) { const t = pos.getY(k) + .5, w = pos.getX(k) * Math.sin(Math.min(1, t * 1.05) * 2.9 + .18) * 1.3, out = Math.sin(t * 1.4) * spread * l * (1.2 - up * .6), y = t * l * up - t * t * droop * l * (1.1 - up * .5); pos.setXYZ(k, Math.cos(a) * out - Math.sin(a) * w, y + Math.abs(w) * .4, Math.sin(a) * out + Math.cos(a) * w); }
    p.computeVertexNormals(); parts.push(p);
  }
  return mergeGeometries(parts);
}

export function hall(env) {
  const S = new THREE.Scene(); S.background = new THREE.Color('#0b0906'); S.fog = new THREE.Fog('#0b0906', 12, 34); S.environment = env; S.environmentIntensity = .16;
  const box = (w, h, d, m, x, y, z, r = 0) => { const o = new THREE.Mesh(r ? new RoundedBoxGeometry(w, h, d, 3, r) : new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); S.add(o); return o; };
  const std = o => new THREE.MeshStandardMaterial(o), matte = o => new THREE.MeshLambertMaterial(o);
  const teak = std({ map: grain('#6f4c28', '#33200e', '#a67c46'), roughness: .5 }), dark = std({ map: grain('#38240f', '#140b04', '#66452a'), roughness: .5 }), iron = std({ color: '#15130f', roughness: .45, metalness: .5 }), hide = std({ color: '#6f6558', roughness: .5 }), cream = matte({ color: '#c6b083' }), plaster = matte({ color: '#cfc4ae' });

  // floor: polished concrete, slightly see-through over a mirrored set of lanterns
  const fl = std({ map: paint(1024, 1024, (x, w, h) => { x.fillStyle = '#8d8572'; x.fillRect(0, 0, w, h); for (let i = 0; i < 1500; i++) { x.fillStyle = `rgba(${rnd() < .5 ? '60,54,42' : '176,168,146'},${rr(.01, .06)})`; x.beginPath(); x.ellipse(rnd() * w, rnd() * h, rr(6, 90), rr(4, 60), rnd() * 3, 0, 7); x.fill(); } x.strokeStyle = 'rgba(40,34,24,.3)'; x.lineWidth = 2; for (let i = 0; i < 4; i++) { x.strokeRect(0, i * 256, w, 256); x.strokeRect((i % 2 ? 340 : 600), i * 256, 2, 256); } }, [3, 7]), roughness: .5, transparent: true, opacity: .86 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(13, 34), fl); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -11); S.add(floor);

  // ceiling: slats laid in a basket weave
  const slat = new THREE.InstancedMesh(new THREE.BoxGeometry(2, .24, .07), matte({ color: '#a3957a' }), 6 * 15 * 7), o = new THREE.Object3D(); let k = 0;
  for (let i = 0; i < 6; i++) for (let j = 0; j < 15; j++) for (let n = 0; n < 7; n++) { const t = (n + .5) / 7 * 2 - 1, f = (i + j) % 2; o.position.set(-5 + i * 2 + (f ? t : 0), 4.75 + (f ? .16 : 0), 3 - j * 2 + (f ? 0 : t)); o.rotation.y = f ? Math.PI / 2 : 0; o.updateMatrix(); slat.setMatrixAt(k++, o.matrix); }
  S.add(slat); box(13, .1, 34, std({ color: '#0a0907', roughness: 1 }), 0, 5.5, -11);

  // walls: painted brick below, ribbed timber above, cream posts
  const bk = paint(512, 512, (x, w, h) => { x.fillStyle = '#d8cfbb'; x.fillRect(0, 0, w, h); for (let j = 0; j < 16; j++) for (let i = -1; i < 5; i++) { const s = 206 + rr(-9, 9); x.fillStyle = `rgb(${s},${s - 9},${s - 30})`; x.fillRect(i * 128 + (j % 2) * 64 + 1.5, j * 32 + 1.5, 125, 29); } }, [7, 2]);
  const brick = matte({ map: bk }), ribs = matte({ map: paint(512, 64, (x, w, h) => { for (let i = 0; i < 64; i++) { const g = x.createLinearGradient(i * 8, 0, i * 8 + 8, 0); g.addColorStop(0, '#1a0c04'); g.addColorStop(.5, '#5e4222'); g.addColorStop(1, '#1a0c04'); x.fillStyle = g; x.fillRect(i * 8, 0, 8, h); } }, [6, 1]) });
  const wall = (m, w, h, x, y, z, ry) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); q.position.set(x, y, z); q.rotation.y = ry; S.add(q); };
  wall(brick, 34, 3, 6.2, 1.5, -11, -Math.PI / 2); wall(ribs, 34, 1.9, 6.15, 3.95, -11, -Math.PI / 2); wall(brick, 13, 3, 0, 1.5, -26, 0); wall(ribs, 13, 1.9, 0, 3.95, -25.95, 0); for (const [w, h, y, z] of [[34, 1.1, .55, -11], [34, 2.65, 3.675, -11], [7.6, 1.25, 1.725, 2.2], [16.1, 1.25, 1.725, -19.95]]) wall(plaster, w, h, -6.2, y, z, Math.PI / 2);
  for (let z = 1; z > -26; z -= 4) box(.18, 4.9, .18, cream, 6.05, 2.45, z); for (const x of [-4, -1.3, 1.3, 4]) box(.18, 4.9, .18, cream, x, 2.45, -25.85);

  // the counter, and a working kitchen behind it
  box(.9, 1.1, 10.4, teak, -5.4, .55, -6.8); box(1.02, .06, 10.5, iron, -5.38, 1.13, -6.8);
  const tile = matte({ map: paint(512, 128, (x, w, h) => { x.fillStyle = '#b9ac90'; x.fillRect(0, 0, w, h); for (let j = 0; j < 4; j++) for (let i = -1; i < 9; i++) { const v = 226 + rr(-8, 8); x.fillStyle = `rgb(${v},${v - 8},${v - 26})`; x.fillRect(i * 64 + (j % 2) * 32 + 1, j * 32 + 1, 62, 30); } }, [5, 3]) }), steel = std({ color: '#a7a296', roughness: .32, metalness: .85, envMapIntensity: 5 });
  wall(tile, 10.4, 1.6, -7.9, 1.75, -6.75, Math.PI / 2); wall(plaster, 1.8, 1.6, -7.05, 1.75, -11.8, 0); wall(plaster, 1.8, 1.6, -7.05, 1.75, -1.7, Math.PI);
  box(1.8, .06, 10.3, plaster, -7.05, 2.42, -6.75); box(.62, .06, 10, steel, -7.55, 1.2, -6.75); box(.5, .3, 3, steel, -7.6, 2.2, -8.2);
  box(.3, .035, 3.2, teak, -7.72, 1.86, -11); box(.3, .035, 3.4, teak, -7.72, 1.86, -4.4);
  const card = matte({ color: '#1c1811' }), gold = matte({ color: '#b89c5e' }), paper = matte({ color: '#efe6d2' }), pot = (r, h, m, x, y, z) => { const q = new THREE.Mesh(new THREE.CylinderGeometry(r, r * .82, h, 20), m); q.position.set(x, y + h / 2, z); S.add(q); };
  for (let i = 0; i < 9; i++) pot(.065, rr(.16, .3), i % 3 ? card : paper, -7.72, 1.88, -12.2 + i * .28 + 0.7); for (let i = 0; i < 7; i++) box(.2, .1, .3, i % 2 ? card : gold, -7.72, 1.93 + (i % 3) * .1, -3.2 - Math.floor(i / 3) * .5);
  for (const z of [-9, -8.3, -7.5]) pot(.17, .2, steel, -7.5, 1.23, z);
  for (const z of [-10.6, -11.1]) box(.36, .16, .42, steel, -7.5, 1.31, z);
  // ticket rail along the pass, with heat lamps
  box(.03, .04, 10, steel, -6.16, 2.31, -6.75); for (let i = 0; i < 13; i++) { const q = box(.004, .19, .11, paper, -6.14, 2.2, -11.4 + i * .28 + rr(-.05, .05)); q.rotation.x = rr(-.06, .06); }
  const heat = new THREE.MeshBasicMaterial({ color: '#ffd99a' }); for (const z of [-10.9, -9.9, -8.9]) { const q = new THREE.Mesh(new THREE.ConeGeometry(.13, .15, 24, 1, true), std({ color: '#b08d4c', metalness: .8, roughness: .35, side: THREE.DoubleSide, envMapIntensity: 5 })); q.position.set(-6.55, 2.16, z); S.add(q); const e = new THREE.Mesh(new THREE.CircleGeometry(.11, 20), heat); e.rotation.x = Math.PI / 2; e.position.set(-6.55, 2.095, z); S.add(e); box(.012, .2, .012, iron, -6.55, 2.32, z); }
  const cook = new THREE.PointLight('#ffe2b4', 0, 7, 1.6); cook.position.set(-6.7, 2, -9.7); S.add(cook);
  // where the order lands: a long rosewood board, and the till beside it
  const counter = new THREE.Group(); counter.position.set(-5.28, 1.16, -9.9); S.add(counter);
  const slab = new THREE.Mesh(new RoundedBoxGeometry(.6, .035, 1.9, 3, .015), std({ map: grain('#43210f', '#1d0a03', '#7a4522'), roughness: .85 })); slab.position.y = .018; counter.add(slab);
  const scr = document.createElement('canvas'); scr.width = 512; scr.height = 320; const scx = scr.getContext('2d'), sct = new THREE.CanvasTexture(scr); sct.colorSpace = THREE.SRGBColorSpace; sct.anisotropy = 8;
  const till = new THREE.Group(), face = new THREE.Mesh(new RoundedBoxGeometry(.52, .34, .025, 3, .012), iron), lit = new THREE.Mesh(new THREE.PlaneGeometry(.48, .3), new THREE.MeshBasicMaterial({ map: sct, toneMapped: false })), stem = new THREE.Mesh(new THREE.CylinderGeometry(.02, .03, .16, 12), iron), foot = new THREE.Mesh(new THREE.CylinderGeometry(.11, .12, .02, 28), iron);
  lit.position.z = .0135; const head = new THREE.Group(); head.add(face, lit); head.position.y = .3; head.rotation.x = -.22; stem.position.y = .1; foot.position.y = .01; till.add(head, stem, foot); till.position.set(.02, 0, -1.32); till.rotation.y = Math.PI / 2 + .28; counter.add(till);
  const screen = (n, sum) => { const x = scx; x.fillStyle = '#14120c'; x.fillRect(0, 0, 512, 320); x.textAlign = 'center'; x.fillStyle = '#b89c5e'; x.font = '84px Anton,Impact'; x.fillText('SOUL', 256, 112); x.fillStyle = '#efe6d2'; x.font = '600 40px "Barlow Condensed"'; x.fillText(n ? (n === 1 ? '1 item' : n + ' items') : 'Ready to order', 256, 180); x.fillStyle = '#e3c884'; x.font = '600 84px "Barlow Condensed"'; if (n) x.fillText(sum, 256, 272); sct.needsUpdate = true; }; screen(0);
  const mb = t => new THREE.MeshBasicMaterial({ map: paint(512, 300, x => { x.fillStyle = '#12100b'; x.fillRect(0, 0, 512, 300); x.textAlign = 'center'; x.fillStyle = '#b89c5e'; x.font = '58px Anton,Impact'; x.fillText('SOUL', 256, 70); x.strokeStyle = '#d9cba6'; x.lineWidth = 1; x.font = 'italic 800 34px "Barlow Condensed"'; x.strokeText(t, 256, 124); for (let i = 0; i < 5; i++) { x.fillStyle = '#b89c5e'; x.fillRect(70, 150 + i * 27, 120 + (i * 37) % 60, 7); x.fillStyle = '#efe6d2'; x.fillRect(410, 150 + i * 27, 34, 7); x.fillStyle = '#6d6452'; x.fillRect(70, 162 + i * 27, 210 - (i * 23) % 50, 4); } }) });
  ['CHICKEN', 'BEEF', 'FRIES'].forEach((t, i) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 1.15), mb(t)); q.position.set(-5.6, 2.98, -5.7 - i * 2.1); q.rotation.set(0, Math.PI / 2, 0); q.rotateX(.2); S.add(q); });
  box(.5, 1.25, 8.6, dark, -6, 4.25, -6.8);

  // long bench round a planter, lit from under the seat
  const led = new THREE.MeshBasicMaterial({ color: '#ffb938', toneMapped: false }), bx = -2.3, bz = -5.4;
  box(2.1, .42, 5, teak, bx, .33, bz); box(2.24, .16, 5.14, hide, bx, .65, bz, .06); box(2.06, .03, 4.96, led, bx, .555, bz); box(.95, .55, 3.6, hide, bx, .98, bz, .07);
  const pg = glow('rgba(255,180,60,.6)', 'rgba(255,150,40,.16)'), pool = (x, z, w, d, op = .5) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: pg, blending: THREE.AdditiveBlending, transparent: true, opacity: op, depthWrite: false })); q.rotation.x = -Math.PI / 2; q.position.set(x, .012, z); S.add(q); return q; };
  const ledPool = pool(bx, bz, 5.2, 8.4, .8);
  const leaf = std({ color: '#4f7a2c', roughness: .55, side: THREE.DoubleSide }), fr = [frond(46, .95, .75, .35), frond(40, 1.1, .7, .4)];
  const plant = (x, y, z, s = 1, i = 0) => { const q = new THREE.Mesh(fr[i % 2], leaf); q.position.set(x, y, z); q.scale.setScalar(s); q.rotation.y = i * 1.7; S.add(q); return q; };
  for (let i = 0; i < 6; i++) plant(bx + (i % 2 ? .12 : -.12), 1.2, bz - 1.5 + i * .6, .8, i);
  for (const [x, z] of [[-3.4, -14.2], [-1.5, -14.8], [-4.6, -17.6]]) { box(.8, 1.35, 1.1, teak, x, .75, z); plant(x, 1.4, z, 1.05, 1); plant(x + .1, 1.4, z - .25, .9, 0); }
  const near = plant(-2.05, .1, 2.2, 2.6, 0); near.material = std({ color: '#2f4a1c', roughness: .6, side: THREE.DoubleSide });

  // tables, down the right side and the far end
  const T = [], blob = paint(128, 128, x => { const g = x.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,0,.6)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }), bm = new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false });
  const parts = { iron: [], hide: [] }, bit = (l, w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); parts[l].push(g); };
  for (let i = 0; i < 6; i++) T.push([4.4, -.8 - i * 2.7, 1.02]); for (const [x, z] of [[2.7, -20.5], [-2.7, -20.5], [2.7, -23.5], [-2.7, -23.5], [0, -23.5], [0, -17.6]]) T.push([x, z, .76]);
  for (const [x, z, h] of T) {
    bit('iron', 2, .05, .85, x, h, z); bit('iron', .1, h, .1, x, h / 2, z); bit('iron', .7, .04, .55, x, .02, z);
    for (const sx of [-.5, .5]) for (const sz of [-.85, .85]) { const y = h - .3; bit('hide', .62, .09, .42, x + sx, y, z + sz); for (const a of [-.27, .27]) for (const b of [-.17, .17]) bit('iron', .025, y, .025, x + sx + a, y / 2, z + sz + b); if (h > .9) { bit('iron', .56, .02, .02, x + sx, .25, z + sz + .17 * Math.sign(sz)); } }
    const q = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), bm); q.rotation.x = -Math.PI / 2; q.position.set(x, .008, z); S.add(q);
  }
  S.add(new THREE.Mesh(mergeGeometries(parts.iron), iron), new THREE.Mesh(mergeGeometries(parts.hide), hide));

  // lanterns, and their reflections in the floor
  const P = [[.2, 3.45, -2.4, 1.05], [2.7, 3.2, -4.6], [-1.2, 3.5, -6.2], [-3.6, 3.1, -3.4, .9], [1.7, 3.55, -8.6], [-3, 3.3, -9.6], [3.6, 3.25, -11.6], [-.5, 3.4, -12.4], [0, 3.05, -16.6, 1.1], [3, 3.35, -18.6], [-3.1, 3.35, -18], [.9, 3.5, -21.6], [-2, 3.3, -23.4], [3.8, 3.3, -23]];
  const L = lanterns(P), R = lanterns(P); R.scale.y = -1; S.add(L, R);
  const pools = P.map(([x, , z]) => pool(x, z, 4.2, 4.2, 0));
  const pts = [[.2, 2.9, -2.6], [2.4, 2.9, -7], [-2.4, 2.7, -9.6], [.6, 2.7, -15.6], [0, 2.9, -21.5]].map(p => { const l = new THREE.PointLight('#ffb566', 0, 14, 1.7); l.position.set(...p); S.add(l); return l; });
  const up = new THREE.PointLight('#ffae40', 0, 5, 1.8); up.position.set(bx + 1.6, .4, bz + 1.5); S.add(up);
  const hemi = new THREE.HemisphereLight('#6d6250', '#3a2a18', 0); S.add(hemi);
  // lit: 0..1 for the whole room; each lantern takes its turn
  const light = q => {
    L.userData.list.forEach((l, i) => { const v = Math.min(1, Math.max(0, q * (P.length + 3) - i) / 2), f = v < 1 && v > 0 ? v * (.75 + .25 * Math.sin(v * 40)) : v; l.set(f); R.userData.list[i].set(f * .55); pools[i].material.opacity = f * .3; });
    pts.forEach((l, i) => { l.intensity = 26 * Math.min(1, Math.max(0, q * 6 - i)); }); hemi.intensity = .25 + .85 * q; const e = Math.min(1, q * 2.4); led.color.setRGB(.95 * e + .05, .46 * e + .03, .05 * e + .01); up.intensity = 9 * e; cook.intensity = 7 * e; heat.color.setRGB(1.5 * e, 1.15 * e, .7 * e); ledPool.material.opacity = .8 * e;
  };
  return { scene: S, light, lamps: L, counter, screen };
}
