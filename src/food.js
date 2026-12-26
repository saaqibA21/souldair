// Every dish on the site is modelled here, in code. No photos, no downloads.
import * as THREE from 'three';
import { SimplexNoise } from 'three/addons/math/SimplexNoise.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/* ---------- maths ---------- */
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const rr = (a, b) => a + rnd() * (b - a);
const simplex = new SimplexNoise({ random: rnd });
const n3 = (x, y, z) => simplex.noise3d(x, y, z);
const fbm = (x, y, z, o = 4) => {
  let a = 0.5, s = 0;
  for (let i = 0; i < o; i++) { s += a * n3(x, y, z); x *= 2.03; y *= 2.03; z *= 2.03; a *= 0.5; }
  return s;
};
const ridged = (x, y, z, o = 4) => {
  let a = 0.5, s = 0;
  for (let i = 0; i < o; i++) { s += a * (1 - Math.abs(n3(x, y, z))); x *= 2.1; y *= 2.1; z *= 2.1; a *= 0.5; }
  return s;
};
// rounded lumps with sharp creases between them: what a dredged, fried crust does
const billow = (x, y, z, o = 4) => {
  let a = 0.5, s = 0;
  for (let i = 0; i < o; i++) { s += a * Math.abs(n3(x, y, z)); x *= 2.05; y *= 2.05; z *= 2.05; a *= 0.52; }
  return s;
};
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const C = h => new THREE.Color(h);
const ramp = stops => {
  const s = stops.map(([t, h]) => [t, C(h)]);
  const out = new THREE.Color();
  return t => {
    t = clamp(t);
    for (let i = 1; i < s.length; i++) if (t <= s[i][0]) return out.lerpColors(s[i - 1][1], s[i][1], (t - s[i - 1][0]) / (s[i][0] - s[i - 1][0]));
    return out.copy(s[s.length - 1][1]);
  };
};

const cache = new Map();
const once = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };

// average normals across seams so lathes and spheres never show a join
function weld(g) {
  g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal, m = new Map();
  const key = i => `${Math.round(p.getX(i) * 2e3)},${Math.round(p.getY(i) * 2e3)},${Math.round(p.getZ(i) * 2e3)}`;
  for (let i = 0; i < p.count; i++) {
    const k = key(i), a = m.get(k) || [0, 0, 0];
    a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i); m.set(k, a);
  }
  for (let i = 0; i < p.count; i++) {
    const a = m.get(key(i)), l = Math.hypot(...a) || 1;
    n.setXYZ(i, a[0] / l, a[1] / l, a[2] / l);
  }
  return g;
}
function sculpt(g, move, paint) {
  const p = g.attributes.position, v = new THREE.Vector3(), col = new Float32Array(p.count * 3);
  g.computeVertexNormals();
  const n = g.attributes.normal, nn = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); nn.fromBufferAttribute(n, i);
    const o = v.clone(), info = move ? move(v, nn, o) : 0;
    p.setXYZ(i, v.x, v.y, v.z);
    const c = paint(v, info, o, nn);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return weld(g);
}

/* ---------- surface textures ---------- */
function bump(kind) {
  return once('bump-' + kind, () => {
    const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
    const x = c.getContext('2d'), d = x.createImageData(S, S);
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const u = i / S * 6.283, w = j / S * 6.283, R = kind === 'crust' ? 2.6 : kind === 'beef' ? 2.2 : 1.4;
      const a = Math.cos(u) * R, b = Math.sin(u) * R, e = Math.cos(w) * R, f = Math.sin(w) * R;
      let v = kind === 'bun' ? 0.5 + 0.35 * fbm(a * 2 + e, b * 2, f + e, 4) : ridged(a + e * .7, b + f * .7, e - f, 4) * .9;
      const k = (j * S + i) * 4, g = clamp(v) * 255;
      d.data[k] = d.data[k + 1] = d.data[k + 2] = g; d.data[k + 3] = 255;
    }
    x.putImageData(d, 0, 0);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
    return t;
  });
}
const mat = (key, o) => once('m-' + key, () => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .55, ...o }));
const M = {
  bun: () => mat('bun', { roughness: .42, clearcoat: .45, clearcoatRoughness: .38, sheen: .5, sheenRoughness: .5, sheenColor: C('#ffb45e'), bumpMap: tex('bun', 5, 3), bumpScale: .6 }),
  crust: () => mat('crust', { roughness: .62, clearcoat: .22, clearcoatRoughness: .5, bumpMap: tex('crust', 5, 3), bumpScale: 2.2 }),
  glaze: () => mat('glaze', { roughness: .22, clearcoat: 1, clearcoatRoughness: .12, bumpMap: tex('crust', 4, 2), bumpScale: .8 }),
  beef: () => mat('beef', { roughness: .5, clearcoat: .5, clearcoatRoughness: .35, bumpMap: tex('beef', 7, 3), bumpScale: 3 }),
  cheese: () => mat('cheese', { roughness: .32, clearcoat: .5, clearcoatRoughness: .3, emissive: C('#ff8a00'), emissiveIntensity: .1 }),
  sauce: () => mat('sauce', { roughness: .2, clearcoat: .9, clearcoatRoughness: .15 }),
  fry: () => mat('fry', { roughness: .55, clearcoat: .2, clearcoatRoughness: .5, bumpMap: tex('bun', 2, 2), bumpScale: 1.4 }),
  onion: () => mat('onion', { roughness: .25, clearcoat: .8, transparent: true, opacity: .9 }),
  choc: () => mat('choc', { roughness: .3, clearcoat: .6, clearcoatRoughness: .25 }),
  paper: () => once('m-paper', () => new THREE.MeshStandardMaterial({ color: '#fffdf7', roughness: .85, side: THREE.DoubleSide })),
  leaf: () => mat('leaf', { roughness: .45, clearcoat: .3, side: THREE.DoubleSide }),
};
function tex(kind, a, b) { return once(`t-${kind}-${a}-${b}`, () => { const t = bump(kind).clone(); t.repeat.set(a, b); t.needsUpdate = true; return t; }); }
const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };
const G = (...c) => { const g = new THREE.Group(); c.flat().forEach(x => x && g.add(x)); return g; };
const at = (o, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.setScalar(s); return o; };

/* ---------- buns ---------- */
const crown = () => once('crown', () => {
  const pts = [[0, 0], [.6, 0], [1, .0], [1.13, .05], [1.2, .15], [1.21, .28], [1.16, .43], [1.05, .58], [.88, .71], [.66, .81], [.4, .87], [.18, .895], [0, .9]];
  const curve = new THREE.SplineCurve(pts.map(p => new THREE.Vector2(...p)));
  const g = new THREE.LatheGeometry(curve.getPoints(70).map(p => new THREE.Vector2(Math.max(0, p.x), p.y)), 120);
  const r = ramp([[0, '#f3cf93'], [.12, '#eeb768'], [.32, '#d98a36'], [.62, '#bf6720'], [1, '#a65316']]);
  return sculpt(g, v => {
    const w = 1 + .035 * n3(v.x * .9, 3, v.z * .9) + .012 * n3(v.x * 3, v.y * 3, v.z * 3);
    v.x *= w; v.z *= w; v.y *= 1 + .04 * n3(v.x * .8, 9, v.z * .8);
  }, (v) => r(v.y / .9 + .1 * fbm(v.x * 2, v.y * 2, v.z * 2) - (v.y < .06 ? .2 : 0)));
});
const heel = () => once('heel', () => {
  const pts = [[0, 0], [.9, 0], [1.08, .03], [1.17, .13], [1.18, .24], [1.12, .33], [.9, .36], [0, .36]];
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], 0)), false, 'catmullrom', .3);
  const g = new THREE.LatheGeometry(curve.getPoints(50).map(p => new THREE.Vector2(Math.max(0, p.x), p.y)), 110);
  const r = ramp([[0, '#b46322'], [.35, '#d58c3c'], [.7, '#eebb70'], [1, '#f6dba6']]);
  return sculpt(g, v => { const w = 1 + .03 * n3(v.x, 5, v.z); v.x *= w; v.z *= w; }, v => r(v.y / .36 + .12 * fbm(v.x * 3, v.y * 3, v.z * 3)));
});
function seeds() {
  const g = once('seed', () => { const s = new THREE.SphereGeometry(.034, 12, 10); s.scale(.72, .5, 1.25); return s; });
  const m = once('m-seed', () => new THREE.MeshPhysicalMaterial({ color: '#fbe6b8', roughness: .4, clearcoat: .3 }));
  const N = 92, im = new THREE.InstancedMesh(g, m, N), o = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0);
  const pos = crown().attributes.position, nor = crown().attributes.normal, v = new THREE.Vector3(), n = new THREE.Vector3(), used = [];
  seed = 41; let k = 0, tries = 0;
  while (k < N && tries++ < 9000) {
    const i = Math.floor(rnd() * pos.count); v.fromBufferAttribute(pos, i);
    if (v.y < .5 || rnd() > Math.hypot(v.x, v.z) + .12 || used.some(u => u.distanceTo(v) < .1)) continue;
    n.fromBufferAttribute(nor, i); used.push(v.clone());
    o.position.copy(v).addScaledVector(n, .006); o.quaternion.setFromUnitVectors(up, n); o.rotateY(rnd() * 6.28);
    o.updateMatrix(); im.setMatrixAt(k++, o.matrix);
  }
  im.count = k; im.castShadow = true; return im;
}
const bunTop = () => G(mesh(crown(), M.bun()), seeds());
const bunBase = () => mesh(heel(), M.bun());

/* ---------- pucks: beef, tikki, mince ---------- */
function puck(key, R, H, { rough = .06, edge = .08, freq = 2.4, colors, lace = 0, seedOff = 0 }) {
  return once('puck-' + key, () => {
    const e = Math.min(H / 2, .16), P = [[0, 0]];
    for (let i = 1; i <= 16; i++) P.push([(R - e) * i / 16, 0]);
    for (let i = 1; i <= 12; i++) { const a = -Math.PI / 2 + Math.PI * i / 12; P.push([R - e + Math.cos(a) * e, H / 2 + Math.sin(a) * H / 2]); }
    for (let i = 15; i >= 0; i--) P.push([(R - e) * i / 16, H]);
    const g = new THREE.LatheGeometry(P.map(p => new THREE.Vector2(...p)), 150), r = ramp(colors);
    return sculpt(g, (v, n) => {
      const a = Math.atan2(v.z, v.x), q = Math.hypot(v.x, v.z) / R;
      const w = 1 + edge * n3(Math.cos(a) * 1.6 + seedOff, Math.sin(a) * 1.6, 2) * q + lace * q * q * n3(Math.cos(a) * 6 + seedOff, Math.sin(a) * 6, 5);
      v.x *= w; v.z *= w;
      const d = ridged(v.x * freq + seedOff, v.y * freq, v.z * freq, 4) - .62;
      v.addScaledVector(n, d * rough * 2.2);
      if (lace) v.y -= q ** 6 * .05;
      return d;
    }, (v, d) => r(.5 + d * 1.5 + .25 * fbm(v.x * 1.6 + seedOff, v.y, v.z * 1.6)));
  });
}
const beefColors = [[0, '#1d0a05'], [.3, '#3d180b'], [.6, '#6b2f16'], [.85, '#8d4522'], [1, '#a65a30']];
const smash = i => mesh(puck('smash' + i, 1.24, .22, { rough: .075, edge: .07, lace: .07, freq: 3, colors: beefColors, seedOff: i * 7 }), M.beef());
const steak = () => mesh(puck('steak', 1.17, .44, { rough: .085, edge: .05, freq: 2.6, colors: beefColors, seedOff: 40 }), M.beef());
const mince = i => mesh(puck('mince' + i, 1.18, .34, { rough: .07, edge: .06, freq: 2.7, colors: [[0, '#5a260d'], [.4, '#a35a26'], [.75, '#cf8a48'], [1, '#e4ad6c']], seedOff: 60 + i }), M.beef());
const tikki = () => mesh(puck('tikki', 1.15, .4, { rough: .07, edge: .04, freq: 5, colors: [[0, '#8a4311'], [.4, '#c9772a'], [.8, '#eba64a'], [1, '#f7c874']], seedOff: 90 }), M.crust());

/* ---------- fried chicken ---------- */
const COATS = {
  classic: { m: 'crust', c: [[0, '#5e2507'], [.35, '#a4530f'], [.65, '#d5882a'], [1, '#f0b457']] },
  korean: { m: 'glaze', c: [[0, '#3d0503'], [.4, '#8c1206'], [.75, '#c4260d'], [1, '#e4502a']] },
  nashville: { m: 'crust', c: [[0, '#2c0703'], [.35, '#6d1a07'], [.7, '#a83a10'], [1, '#d0651f']] },
  sweet: { m: 'glaze', c: [[0, '#5d1503'], [.4, '#b23a08'], [.75, '#e06a14'], [1, '#f59a3a']] },
  tikka: { m: 'glaze', c: [[0, '#7d2606'], [.4, '#c9520f'], [.75, '#ea7d28'], [1, '#f8a95c']] },
};
function chickenGeo(coat, i, sx, sy, sz, amp, freq, det) {
  return once(`ck-${coat}-${i}-${sx}-${sy}`, () => {
    const g = new THREE.SphereGeometry(1, det, Math.round(det * .62)), r = ramp(COATS[coat].c), o = i * 11.3;
    return sculpt(g, (v, n) => {
      // superellipsoid: flatter, more like a fillet
      const lift = Math.sign(v.y) * Math.pow(Math.abs(v.y), .62);
      v.set(v.x * sx, lift * sy, v.z * sz);
      const w = 1 + .13 * n3(v.x * 1.1 + o, v.y, v.z * 1.1); v.x *= w; v.z *= w;
      const d = billow(v.x * freq + o, v.y * freq + o, v.z * freq, 5);
      const lump = fbm(v.x * freq * .55 - o, v.y * freq * .55, v.z * freq * .55, 2);
      n.set(v.x / sx, v.y / sy * .8, v.z / sz).normalize();
      v.addScaledVector(n, (d - .3) * amp + lump * amp * .5);
      return d;
    }, (v, d) => r(.12 + d * 1.75 + .1 * n3(v.x * 7, v.y * 7, v.z * 7)));
  });
}
// a thigh is a lumpy fillet with loose nuggets of dredge fried onto it
const thigh = (coat, i = 0) => mesh(once(`thigh-${coat}-${i}`, () => {
  seed = 300 + i * 17; const parts = [chickenGeo(coat, i, 1.14, .3, 1.08, .3, 2.3, 200)], o = new THREE.Object3D();
  for (let k = 0; k < 105; k++) {
    const a = k * 2.39996 + rr(-.2, .2), rim = k < 78, q = rim ? rr(1, 1.17) : rr(.3, .95), g = chickenGeo(coat, 40 + k % 5, .2, .15, .17, .13, 7, 30).clone();
    o.position.set(Math.cos(a) * q * 1.04, rim ? rr(-.24, .22) : .26 * (rnd() < .5 ? -1 : 1), Math.sin(a) * q); o.rotation.set(rr(-1, 1), rr(0, 6), rr(-1, 1)); o.scale.setScalar(rr(.6, 1.35)); o.updateMatrix();
    parts.push(g.applyMatrix4(o.matrix));
  }
  return mergeGeometries(parts);
}), M[COATS[coat].m]());
const pop = (coat, i) => mesh(chickenGeo(coat, 20 + i % 4, .29, .23, .25, .2, 4.6, 52), M[COATS[coat].m]());

/* ---------- things that melt ---------- */
function slice(key, colors) {
  return mesh(once('slice-' + key, () => {
    const g = new THREE.BoxGeometry(2.2, .05, 2.2, 56, 2, 56), r = ramp(colors), o = key.length * 3 + key.charCodeAt(0);
    return sculpt(g, v => {
      const q = Math.hypot(v.x, v.z), R = 1.09;
      if (q > R) { const over = q - R, k = (R + .16 * Math.tanh(over * 2.2)) / q; v.x *= k; v.z *= k; v.y -= over * 1.02 + .03; }
      else v.y -= .03 * smooth(.8, R, q);
      v.y += .018 * n3(v.x * 2.2 + o, 0, v.z * 2.2);
      return q;
    }, (v, q) => r(.55 + .3 * n3(v.x * 1.5, v.y * 1.5, v.z * 1.5) - smooth(1.1, 1.5, q) * .2));
  }), M.cheese());
}
const cheese = i => at(slice('cheddar' + i, [[0, '#ef8f06'], [.5, '#fdad1c'], [1, '#ffc64a']]), 0, 0, 0, 0, .35 + i * .72);

// poured sauce: a disc with a wandering edge that runs down whatever it sits on
function pour(key, colors, { R = 1.0, over = .35, thick = .07, drips = 7, o = 0 } = {}) {
  return mesh(once('pour-' + key, () => {
    const g = new THREE.SphereGeometry(1, 140, 60), r = ramp(colors);
    return sculpt(g, v => {
      const a = Math.atan2(v.z, v.x), q = Math.hypot(v.x, v.z), top = v.y;
      const wave = Math.pow(clamp(.5 + .5 * Math.sin(a * drips + 2.2 * n3(Math.cos(a) * 1.4 + o, Math.sin(a) * 1.4, o))), 2.4);
      const reach = R + over * wave * (0.55 + .45 * n3(Math.cos(a) * 3 + o, Math.sin(a) * 3, 8)) + .05;
      let rad = q * reach, y = top * thick;
      if (rad > R) { const d = rad - R; rad = R + .11 * Math.tanh(d * 5) + (top > 0 ? .03 : -.015); y -= d * 1.25 - .01; }
      y += .012 * n3(v.x * 3, 1, v.z * 3 + o);
      v.set(Math.cos(a) * rad, y, Math.sin(a) * rad);
    }, v => r(.5 + .5 * n3(v.x * 2, v.y * 2, v.z * 2)));
  }), M.sauce());
}
const SAUCE = {
  soul: [[0, '#e2894a'], [1, '#f2a765']], cheese: [[0, '#f39a0c'], [1, '#ffbf3b']], korean: [[0, '#a01607'], [1, '#d9371a']],
  hot: [[0, '#7c1504'], [1, '#c23c0c']], sweet: [[0, '#c94708'], [1, '#f07f22']], tikka: [[0, '#d5601a'], [1, '#f29a4e']],
  mayo: [[0, '#f6e3b8'], [1, '#fff4d8']],
};
const sauce = (k, o = {}) => pour(k + JSON.stringify(o), SAUCE[k], o);

function onions() {
  const g = once('onions', () => {
    seed = 99; const parts = [], r = ramp([[0, '#b56a1c'], [.5, '#e0a24a'], [1, '#f8e1a8']]);
    for (let i = 0; i < 74; i++) {
      const R = rr(.18, .62), a0 = rr(0, 6.28), len = rr(1.2, 3.4), cx = rr(-.62, .62), cz = rr(-.62, .62), y = rr(0, .1), pts = [];
      for (let k = 0; k <= 9; k++) { const a = a0 + len * k / 9; pts.push(new THREE.Vector3(cx + Math.cos(a) * R, y + .035 * Math.sin(k * 1.4 + i), cz + Math.sin(a) * R)); }
      const t = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, rr(.022, .04), 6), tone = rnd();
      t.scale(1, .8, 1);
      sculpt(t, v => { const q = Math.hypot(v.x, v.z); if (q > 1.18) { v.y -= (q - 1.18) * .8; v.x *= 1.22 / q; v.z *= 1.22 / q; } }, v => r(clamp(tone + .3 * n3(v.x * 4, v.y, v.z * 4))));
      parts.push(t);
    }
    return mergeGeometries(parts);
  });
  return mesh(g, M.onion());
}
function paneer() {
  seed = 12; const g = G();
  for (let i = 0; i < 15; i++) {
    const a = i / 10 * 6.28, q = i < 10 ? .88 : .36, b = once('pan' + i % 5, () => sculpt(new RoundedBoxGeometry(.5, .3, .42, 5, .07), v => { const w = 1 + .1 * n3(v.x * 3 + i, v.y * 3, v.z * 3); v.multiplyScalar(w); },
      v => ramp([[0, '#d9661a'], [.45, '#f0a052'], [.7, '#fff0d2'], [1, '#fffaf0']])(.45 + .55 * n3(v.x * 3 + i * 4, v.y * 3, v.z * 3))));
    g.add(at(mesh(b, M.sauce()), Math.cos(a) * q, .17 + rr(-.02, .05), Math.sin(a) * q, rr(-.15, .15), -a + rr(-.4, .4), rr(-.15, .15)));
  }
  return g;
}

/* ---------- burgers ---------- */
const B = {
  smash: i => ({ o: smash(i), h: .22 }), steak: () => ({ o: steak(), h: .43 }), mince: i => ({ o: mince(i), h: .33 }), tikki: () => ({ o: tikki(), h: .4 }),
  cheese: i => ({ o: cheese(i), h: .045 }), onions: () => ({ o: onions(), h: .13 }), paneer: () => ({ o: paneer(), h: .36 }),
  chick: (i, c) => { const m = thigh(c, i); m.position.y = .34; return { o: G(m), h: .64 }; },
  sauce: (i, k, o) => { const m = sauce(k, o); m.position.y = .02; return { o: G(m), h: .04 }; },
};
// spec reads bottom to top
export function burger(spec) {
  const g = new THREE.Group(), layers = []; let y = 0;
  const put = (o, h, name) => { const w = new THREE.Group(); w.add(o); w.position.y = y; w.userData = { y, h, name }; g.add(w); layers.push(w); y += h; };
  put(bunBase(), .35, 'heel');
  spec.forEach((s, i) => { const [k, ...a] = Array.isArray(s) ? s : [s]; const { o, h } = B[k](i, ...a); o.rotation.y += i * 1.3; put(o, h, k); });
  put(bunTop(), .9, 'crown');
  g.userData = { layers, height: y }; return g;
}
const fried = (coat, sc, n = 1) => {
  const s = [['sauce', 'mayo', { R: 1.14, over: .2, o: 1 }]];
  for (let i = 0; i < n; i++) { s.push(['chick', coat]); if (sc) s.push(['sauce', sc, { over: .55, R: 1.05, drips: 6, o: i * 5 + 2 }]); }
  return burger(s);
};

/* ---------- paper goods ---------- */
// each version of the site can print its own packaging
export const theme = { bg: '#fffdf7', ink: '#1c0e12', stripe: '#e2371f', font: '110px "Gasoek One",Impact,sans-serif', sub: '600 34px "Familjen Grotesk",sans-serif', by: 'by Dair', lined: false };
function label(bg, ink, stripe) {
  return once(`lab-${bg}-${ink}-${stripe}`, () => {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const x = c.getContext('2d');
    x.fillStyle = bg; x.fillRect(0, 0, 1024, 256);
    if (stripe) { x.fillStyle = stripe; for (let i = 0; i < 16; i++) x.fillRect(i * 64, 0, 32, 256); }
    for (const cx of [256, 768]) {
      if (stripe) { x.fillStyle = bg; x.beginPath(); x.ellipse(cx, 128, 158, 92, 0, 0, 7); x.fill(); }
      x.fillStyle = ink; x.textAlign = 'center'; x.font = theme.font; x.fillText('SOUL', cx, 150);
      x.font = theme.sub; x.fillText(theme.by, cx, 192);
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  });
}
function cup(rt, rb, h, bg, ink, stripe) {
  const m = new THREE.MeshPhysicalMaterial({ map: label(bg, ink, stripe), roughness: .6, clearcoat: .15 });
  const o = mesh(new THREE.CylinderGeometry(rt, rb, h, 64, 1, true), m); o.position.y = h / 2; o.rotation.y = Math.PI / 2;
  const inn = mesh(new THREE.CylinderGeometry(rt - .02, rb - .02, h, 48, 1, true), new THREE.MeshStandardMaterial({ color: '#efe6d3', side: THREE.BackSide, roughness: .9 })); inn.position.y = h / 2;
  const rim = mesh(new THREE.TorusGeometry(rt, .022, 10, 64), M.paper()); rim.rotation.x = Math.PI / 2; rim.position.y = h;
  const bot = mesh(new THREE.CircleGeometry(rb, 40), M.paper()); bot.rotation.x = -Math.PI / 2; bot.position.y = .02;
  return G(o, inn, rim, bot);
}
function boat(bg = theme.bg, ink = theme.ink) {
  // folded paper tray, wide at the top
  const w = 1.25, d = .82, h = .55, f = 1.22, s = new THREE.Shape(), m = new THREE.MeshPhysicalMaterial({ color: bg, roughness: .7, side: THREE.DoubleSide });
  const quad = (a, b, c, e, mt, uv) => { const g = new THREE.BufferGeometry().setFromPoints([a, b, c, a, c, e].map(p => new THREE.Vector3(...p))); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv || [0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2)); g.computeVertexNormals(); return mesh(g, mt); };
  const T = [[-w * f, h, d * f], [w * f, h, d * f], [w * f, h, -d * f], [-w * f, h, -d * f]], L = [[-w, 0, d], [w, 0, d], [w, 0, -d], [-w, 0, -d]];
  const lm = new THREE.MeshPhysicalMaterial({ map: label(bg, ink), roughness: .7, side: THREE.DoubleSide });
  const half = [.02, .1, .48, .1, .48, .95, .02, .1, .48, .95, .02, .95];
  const g = G(quad(L[0], L[1], T[1], T[0], lm, half), quad(L[2], L[3], T[3], T[2], lm, half), quad(L[1], L[2], T[2], T[1], m), quad(L[3], L[0], T[0], T[3], m), quad(L[3], L[2], L[1], L[0], m));
  if (theme.lined) { const inn = new THREE.MeshPhysicalMaterial({ color: '#efe4cc', roughness: .8, side: THREE.DoubleSide }), k = g.clone(); k.traverse(o => { if (o.isMesh) o.material = inn; }); k.scale.set(.975, 1.012, .965); k.position.y = .012; g.add(k); }
  return g;
}

/* ---------- fries, pops, shrimp ---------- */
function fryGeo(i, spiced) {
  return once('fry' + i + spiced, () => {
    const L = 1 + (i % 4) * .16, r = ramp(spiced ? [[0, '#6b2806'], [.35, '#c26516'], [.7, '#e39a34'], [1, '#f3bf62']] : [[0, '#7d3d0d'], [.3, '#d99028'], [.65, '#f4bb4c'], [1, '#ffd987']]);
    return sculpt(new RoundedBoxGeometry(.2, L, .19, 4, .045), v => {
      const t = v.y / L; v.x += .09 * (i % 2 ? 1 : -1) * (t * t * 4 - 1) * .7 + .02 * n3(v.x * 5, v.y * 5 + i, 1); v.z += .02 * n3(4, v.y * 4 + i, v.z * 5);
      return t;
    }, (v, t) => r(.72 + .3 * fbm(v.x * 4 + i, v.y * 4, v.z * 4) - (v.z < -.07 ? .5 : 0) - smooth(.4, .5, Math.abs(t)) * .32));
  });
}
const fry = (i, sp) => mesh(fryGeo(i % 6, !!sp), M.fry());
function fries(top = [], sp) {
  seed = 23; const g = G(boat());
  for (let i = 0; i < 64; i++) {
    const lay = Math.floor(i / 16), k = 1 - lay * .17;
    g.add(at(fry(i, sp), rr(-.72, .72) * k, .25 + lay * .16 + rr(0, .06), rr(-.66, .66) * k, 0, rr(-.22, .22) * (1 + lay), Math.PI / 2 + rr(-.13, .13) * (1 + lay)));
  }
  top.forEach(t => g.add(t)); return g;
}
const heap = (make, n, R, y0, dy, s = 1) => { const a = []; for (let i = 0; i < n; i++) { const q = Math.sqrt(rnd()) * R, t = i * 2.4; a.push(at(make(i), Math.cos(t) * q * 1.25, y0 + (1 - q / R) * dy + rr(0, .05), Math.sin(t) * q * .8, rr(-.6, .6), rr(0, 6), rr(-.6, .6), s * rr(.85, 1.15))); } return a; };
function drizzle(key, y, w = 1, d = .62, dome = .28) {
  const g = once('dz' + key + y, () => {
    const pts = []; for (let i = 0; i <= 90; i++) { const t = i / 90, x = (t * 2 - 1) * w, z = Math.sin(t * 36) * d * (1 - .4 * Math.abs(t * 2 - 1)); pts.push(new THREE.Vector3(x, y + dome * (1 - (x / w) ** 2 * .8 - (z / d) ** 2 * .7) + .03 * Math.sin(i * 1.7), z)); }
    const t = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 420, .042, 9), r = ramp(SAUCE[key]); return sculpt(t, null, v => r(.5 + .5 * n3(v.x * 3, v.y, v.z * 3)));
  });
  return mesh(g, M.sauce());
}
function shrimp(i = 0) {
  const g = once('shr' + i % 3, () => {
    const pts = []; for (let k = 0; k <= 16; k++) { const a = k / 16 * 4.0; pts.push(new THREE.Vector3(Math.cos(a) * .24, 0, Math.sin(a) * .24)); }
    const c = new THREE.CatmullRomCurve3(pts), t = new THREE.TubeGeometry(c, 50, .13, 20), r = ramp([[0, '#a8480e'], [.4, '#dd8a2f'], [.75, '#f6bb5c'], [1, '#ffd58b']]);
    return sculpt(t, (v, n) => { const a = (Math.atan2(v.z, v.x) + 6.283) % 6.283, k = clamp(a / 4), cx = Math.cos(a) * .24, cz = Math.sin(a) * .24, w = .35 + .75 * Math.sin(clamp(1 - k, .04, 1) * 1.9); v.x = cx + (v.x - cx) * w; v.z = cz + (v.z - cz) * w; v.y *= w; const d = ridged(v.x * 6 + i, v.y * 6, v.z * 6) - .62; v.addScaledVector(n, d * .12); return d; }, (v, d) => r(.55 + d * 1.6));
  });
  const tail = once('tail', () => { const s = new THREE.SphereGeometry(.1, 14, 10); s.scale(.5, .25, 1.2); return sculpt(s, null, () => C('#e8542a')); });
  return G(mesh(g, M.crust()), at(mesh(tail, M.sauce()), -.15, 0, -.26, 0, .4), at(mesh(tail, M.sauce()), -.08, 0, -.3, 0, -.3));
}
function popsCup(coat, dz, make) {
  seed = 57; const g = G(cup(.92, .68, 1.15, theme.bg, theme.ink, theme.stripe));
  const k = make || (i => pop(coat, i));
  for (let i = 0; i < 34; i++) { const l = i < 14 ? 0 : i < 26 ? 1 : 2, q = [.72, .52, .24][l] * Math.sqrt(rr(.35, 1)), a = i * 2.4; g.add(at(k(i), Math.cos(a) * q, 1.06 + l * .24 + rr(0, .06), Math.sin(a) * q, rr(-.8, .8), rr(0, 6), rr(-.8, .8), rr(1, 1.25))); }
  if (dz) { const d = drizzle(dz, 1.42, .72, .6, .36); g.add(d); }
  return g;
}

/* ---------- glass ---------- */
const glassMat = () => once('m-glass', () => new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: .2, roughness: .03, clearcoat: 1, clearcoatRoughness: .02, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 2.2 }));
const iceMat = () => once('m-ice', () => new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: .42, roughness: .08, clearcoat: 1, depthWrite: false, envMapIntensity: 1.8 }));
function glass(h = 2.3) {
  const p = [[0, 0], [.5, 0], [.56, .04], [.6, .3], [.7, h * .6], [.76, h], [.735, h], [.67, h * .6], [.57, .3], [.52, .14], [0, .14]];
  const o = new THREE.Mesh(new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)), 72), glassMat()); o.renderOrder = 4; o.castShadow = true; return o;
}
const mint = () => {
  const g = once('mint', () => { const p = new THREE.PlaneGeometry(.34, .5, 10, 14), r = ramp([[0, '#1d6b23'], [1, '#6cc04a']]); return sculpt(p, v => { const t = v.y / .5 + .5; v.x *= Math.sin(Math.pow(t, .8) * Math.PI) * (1 + .1 * Math.sin(t * 40)); v.z = Math.abs(v.x) * .35 + Math.sin(t * 3) * .1; }, v => r(.5 + .5 * n3(v.x * 8, v.y * 8, 1) - (Math.abs(v.x) < .012 ? -.4 : 0))); });
  return mesh(g, M.leaf());
};
function citrus(rind, flesh) {
  return once('cit' + rind, () => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.translate(128, 128);
    x.fillStyle = rind; x.beginPath(); x.arc(0, 0, 128, 0, 7); x.fill(); x.fillStyle = '#fffbe6'; x.beginPath(); x.arc(0, 0, 114, 0, 7); x.fill();
    for (let i = 0; i < 9; i++) { x.save(); x.rotate(i * 6.283 / 9); x.fillStyle = flesh; x.beginPath(); x.moveTo(0, 8); x.lineTo(-33, 88); x.quadraticCurveTo(0, 116, 33, 88); x.closePath(); x.fill(); x.restore(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const face = new THREE.MeshPhysicalMaterial({ map: t, roughness: .3, clearcoat: .6 }), side = new THREE.MeshPhysicalMaterial({ color: rind, roughness: .4 });
    return [side, face, face];
  });
}
const wheel = (r, f) => mesh(new THREE.CylinderGeometry(.36, .36, .07, 40), citrus(r, f));
function straw(c) { const o = mesh(new THREE.CylinderGeometry(.05, .05, 2.9, 16), new THREE.MeshPhysicalMaterial({ color: c, roughness: .35, clearcoat: .5 })); return at(o, .22, 1.75, -.12, .06, 0, -.17); }
const DRINK = {
  'Blue Lagoon': { a: '#003fc4', b: '#12a9f2', s: '#fff', g: ['#f3cf2b', '#ffe873'] },
  'Lime Mint': { a: '#5f9e12', b: '#c3e34a', s: '#1d6b23', g: ['#5da520', '#c4e66f'] },
  'Passionate In Blu': { a: '#2f3fd0', b: '#f7a92b', s: '#ffcf3e', g: ['#f08a1d', '#ffb84d'] },
  'Raspberry': { a: '#a80b3c', b: '#f0527f', s: '#fff', g: ['#5da520', '#c4e66f'], berries: '#c3123f' },
  'Watermelon': { a: '#e8293f', b: '#ff8c84', s: '#2f8f3a', melon: true },
};
export const DRINKS = DRINK;
function mojito(name) {
  seed = 31; const d = DRINK[name], g = G(), H = 1.95;
  const liq = new THREE.CylinderGeometry(.7, .55, H, 64, 24), A = C(d.a), Bc = C(d.b);
  sculpt(liq, null, v => A.clone().lerp(Bc, smooth(-.6, 1, v.y / (H / 2) + .15 * n3(v.x * 2, v.y * 2, v.z * 2))));
  const lm = once('m-liq', () => new THREE.MeshPhysicalMaterial({ vertexColors: true, transparent: true, opacity: .9, roughness: .12, clearcoat: .7, envMapIntensity: .55 }));
  const l = mesh(liq, lm); l.position.y = .13 + H / 2; l.name = 'liquid'; l.renderOrder = 1; g.add(l);
  for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(once('ice', () => new RoundedBoxGeometry(.4, .4, .4, 4, .07)), iceMat()); c.renderOrder = 3; g.add(at(c, Math.cos(i * 2.1) * .33, 1.98 + (i % 3) * .11, Math.sin(i * 2.1) * .33, rr(0, 3), rr(0, 3), rr(0, 3))); }
  if (d.g) g.add(at(wheel(...d.g), -.6, 2.38, .28, Math.PI / 2 - .15, 0, .35));
  if (d.melon) {
    const s = new THREE.Shape(); s.moveTo(0, -.42); s.lineTo(.4, .25); s.quadraticCurveTo(0, .45, -.4, .25); s.closePath();
    const w = new THREE.ExtrudeGeometry(s, { depth: .1, bevelSize: .015, bevelThickness: .015, bevelSegments: 2, curveSegments: 16 });
    sculpt(w, null, v => v.y > .29 - v.x * v.x * .4 ? C('#2f8f3a') : v.y > .235 - v.x * v.x * .4 ? C('#e9f5c4') : C('#f2364a'));
    g.add(at(mesh(w, M.sauce()), -.55, 2.42, .3, 0, .2, .4));
  }
  if (d.berries) for (let i = 0; i < 3; i++) { const b = G(), bm = once('m-berry', () => new THREE.MeshPhysicalMaterial({ color: d.berries, roughness: .3, clearcoat: .6 })), bg = once('drupe', () => new THREE.SphereGeometry(.052, 10, 8)); for (let k = 0; k < 42; k++) { const y = 1 - k / 41 * 1.8, r = Math.sqrt(1 - Math.min(1, y * y)); b.add(at(mesh(bg, bm), Math.cos(k * 2.4) * r * .13, y * .15, Math.sin(k * 2.4) * r * .13)); } g.add(at(b, [.1, .36, -.08][i], 2.3 + (i % 2) * .08, [.4, .22, .16][i], .4, i, .6)); }
  for (let i = 0; i < 5; i++) g.add(at(mint(), .08 + Math.cos(i * 1.3) * .14, 2.42 + (i % 2) * .08, -.05 + Math.sin(i * 1.3) * .14, -.5 + i * .12, i * 1.3, rr(-.5, .5), 1.05));
  g.add(straw(d.s)); g.add(glass()); return g;
}
function swirl(c1, c2) {
  const g = once('swirl' + c1, () => {
    const pts = []; for (let i = 0; i <= 120; i++) { const t = i / 120, a = t * 6.283 * 3.3, R = .5 * (1 - t) ** .8; pts.push(new THREE.Vector3(Math.cos(a) * R, t * .78, Math.sin(a) * R)); }
    const t = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 260, .19, 22), r = ramp([[0, c1], [1, c2]]);
    return sculpt(t, (v, n) => { const k = clamp(v.y / .9); v.addScaledVector(n, -.13 * k + .02 * Math.sin(Math.atan2(v.z, v.x) * 9)); }, v => r(.5 + .4 * n3(v.x * 2, v.y * 2, v.z * 2)));
  }); return mesh(g, M.sauce());
}
function shake(kind) {
  const K = { coffee: ['#6b3a1c', '#c79a6b', '#3c1a0a'], biscoff: ['#c07a3a', '#e6b57c', '#8a4413'], nutella: ['#6a3a20', '#b98360', '#33150a'] }[kind];
  seed = 77; const g = G(), H = 2.02, liq = new THREE.CylinderGeometry(.715, .55, H, 90, 40), r = ramp([[0, K[2]], [.32, K[0]], [.62, K[1]], [1, K[1]]]);
  sculpt(liq, null, v => { const a = Math.atan2(v.z, v.x), run = .5 * Math.max(0, Math.sin(a * 5 + 1.5 * n3(Math.cos(a), Math.sin(a), 3))) ** 3; return r(kind === 'coffee' ? .4 + v.y * .28 + .3 * fbm(v.x, v.y * 1.4, v.z) : clamp(.85 - smooth(.72 - run * 2.6, .82 - run * 2.6, v.y) * .85 + .1 * fbm(v.x * 2, v.y * 2, v.z * 2))); });
  const l = mesh(liq, M.sauce()); l.position.y = .13 + H / 2; l.name = 'liquid'; g.add(l);
  if (kind === 'coffee') for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(once('ice', () => new RoundedBoxGeometry(.4, .4, .4, 4, .07)), iceMat()); c.renderOrder = 3; g.add(at(c, Math.cos(i * 2.1) * .33, 2.08 + (i % 3) * .08, Math.sin(i * 2.1) * .33, rr(0, 3), rr(0, 3), rr(0, 3))); }
  else {
    g.add(at(swirl('#f6e6cb', '#fffaf0'), 0, 2.2, 0));
    if (kind === 'biscoff') for (let i = 0; i < 2; i++) { const b = once('bisc', () => sculpt(new RoundedBoxGeometry(.42, .95, .1, 6, .045), v => { v.x *= 1 + .05 * Math.sin(v.y * 30); }, v => ramp([[0, '#7d3b10'], [1, '#c4762e']])(.6 + .5 * fbm(v.x * 5, v.y * 5, v.z * 5) - (Math.abs(v.x) > .17 ? .3 : 0)))); g.add(at(mesh(b, M.fry()), .28 + i * .16, 2.75, .1 - i * .22, .1, .3 + i * .4, -.32 - i * .14)); }
    else for (let i = 0; i < 9; i++) g.add(at(chunk(i), Math.cos(i * 2.4) * .36, 2.45 + (i % 3) * .16, Math.sin(i * 2.4) * .36, rr(0, 3), rr(0, 3), rr(0, 3), .75));
  }
  g.add(straw(kind === 'coffee' ? '#1c0e12' : '#e2371f')); g.add(glass()); return g;
}

/* ---------- sweet, water ---------- */
function chunk(i) { return mesh(once('chunk' + i % 3, () => sculpt(new RoundedBoxGeometry(.24, .13, .2, 4, .035), v => { v.multiplyScalar(1 + .16 * n3(v.x * 5 + i, v.y * 5, v.z * 5)); }, v => ramp([[0, '#2a0f06'], [1, '#5b2a14']])(.5 + .5 * n3(v.x * 4, v.y * 4, v.z * 4)))), M.choc()); }
function cookie() {
  const g = G(mesh(puck('cookie', 1.3, .36, { rough: .09, edge: .07, freq: 1.7, colors: [[0, '#8a4a18'], [.35, '#bd7a35'], [.7, '#dba258'], [1, '#efc684']], seedOff: 120 }), mat('cook', { roughness: .72, clearcoat: .12 })));
  seed = 65; for (let i = 0; i < 26; i++) { const q = Math.sqrt((i + .6) / 26) * 1.06, a = i * 2.4; g.add(at(chunk(i), Math.cos(a) * q, .345 + rr(-.03, .02), Math.sin(a) * q, rr(-.3, .3), rr(0, 6), rr(-.3, .3), rr(.7, 1.35))); }
  return g;
}
function water() {
  const p = [[0, 0], [.4, 0], [.46, .05], [.46, .5], [.43, .55], [.46, .6], [.46, 1.7], [.4, 1.95], [.2, 2.2], [.17, 2.4], [0, 2.4]].map(q => new THREE.Vector2(...q));
  const b = new THREE.Mesh(new THREE.LatheGeometry(p, 64), new THREE.MeshPhysicalMaterial({ color: '#bfe6f5', transparent: true, opacity: .5, roughness: .05, clearcoat: 1, envMapIntensity: 1.8 })); b.castShadow = true;
  const l = mesh(new THREE.CylinderGeometry(.468, .468, .72, 64, 1, true), new THREE.MeshPhysicalMaterial({ map: label(theme.bg, theme.ink), roughness: .5 })); at(l, 0, 1.15, 0, 0, Math.PI / 2);
  const c = mesh(new THREE.CylinderGeometry(.2, .2, .2, 40), new THREE.MeshPhysicalMaterial({ color: '#1c0e12', roughness: .4 })); c.position.y = 2.46;
  return G(b, l, c);
}

/* ---------- lantern, for the last call ---------- */
export function lantern() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#ffb84a'; x.fillRect(0, 0, 256, 256); x.strokeStyle = '#7a3c10'; x.lineWidth = 5;
  for (let i = -16; i < 32; i++) { x.beginPath(); x.moveTo(i * 16, 0); x.lineTo(i * 16 + 128, 256); x.stroke(); x.beginPath(); x.moveTo(i * 16 + 128, 0); x.lineTo(i * 16, 256); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 2); t.colorSpace = THREE.SRGBColorSpace;
  const pts = []; for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI; pts.push(new THREE.Vector2(.18 + .5 * Math.sin(a) ** .8, -Math.cos(a) * .62)); }
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 48), new THREE.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 1.1, side: THREE.DoubleSide }));
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, 6), new THREE.MeshBasicMaterial({ color: '#1a0911' })); cord.position.y = 3.6;
  return G(body, cord);
}

/* ---------- the menu, as models ---------- */
const loaded = (coat, dz) => () => { const f = fries(); seed = 88; heap(i => pop(coat, i), 17, .8, .72, .3, 1.02).forEach(o => f.add(o)); f.add(drizzle(dz, .98, 1.05, .6, .34)); return f; };
export const MODELS = {
  grill: () => burger([['sauce', 'mayo', { R: 1.14, over: .2, o: 1 }], 'mince', 'cheese']),
  grill2: () => burger([['sauce', 'mayo', { R: 1.14, over: .2, o: 1 }], 'mince', 'cheese', 'mince', 'cheese']),
  classic: () => fried('classic'), classic2: () => fried('classic', 'mayo', 2),
  cheesy: () => fried('classic', 'cheese'), cheesy2: () => fried('classic', 'cheese', 2),
  korean: () => fried('korean', 'korean'), korean2: () => fried('korean', 'korean', 2),
  nash: () => fried('nashville'), nash2: () => fried('nashville', 'hot', 2),
  onion: () => burger(['smash', 'onions', 'cheese', 'smash', 'cheese', ['sauce', 'soul', { over: .4, o: 3 }]]),
  smash: () => burger(['smash', 'cheese', 'smash', 'cheese', ['sauce', 'soul', { over: .4, o: 3 }]]),
  dd: () => burger(['smash', 'cheese', 'smash', 'cheese', 'smash', 'cheese', 'smash', 'cheese']),
  trinity: () => burger(['smash', 'cheese', 'smash', 'cheese', 'smash', 'cheese', ['sauce', 'soul', { over: .4, o: 3 }]]),
  steak: () => burger(['steak', 'cheese', ['sauce', 'soul', { over: .3, o: 6 }]]),
  steak2: () => burger(['steak', 'cheese', 'steak', 'cheese', ['sauce', 'soul', { over: .3, o: 6 }]]),
  potato: () => burger([['sauce', 'mayo', { R: 1.14, over: .2, o: 1 }], 'tikki', ['sauce', 'cheese', { over: .4, o: 4 }]]),
  paneer: () => burger([['sauce', 'tikka', { R: 1.14, over: .22, o: 1 }], 'paneer', ['sauce', 'tikka', { over: .45, o: 7 }]]),
  fries: () => fries(), spiced: () => fries([], true), cfries: () => fries([drizzle('cheese', .82, 1.1, .64, .16), drizzle('cheese', .8, .9, .5, .2)]),
  lsweet: loaded('sweet', 'sweet'), lchick: loaded('classic', 'mayo'), lkorean: loaded('korean', 'mayo'), lnash: loaded('nashville', 'cheese'),
  lsmash: () => { const f = fries(); seed = 15; heap(i => { const m = smash(i % 3); m.scale.set(.3, .75, .3); return G(m); }, 11, .78, .72, .28).forEach(o => f.add(o)); f.add(drizzle('cheese', .98, 1.05, .6, .34)); return f; },
  lshrimp: () => { const f = fries(); seed = 16; heap(shrimp, 12, .8, .76, .26, 1.05).forEach(o => f.add(o)); f.add(drizzle('soul', .98, 1.05, .6, .34)); return f; },
  water, pcheesy: () => popsCup('classic', 'cheese'), pclassic: () => popsCup('classic'), pmessy: () => popsCup('classic', 'soul'), pangry: () => popsCup('nashville'),
  pkorean: () => popsCup('korean', 'korean'), psweet: () => popsCup('sweet', 'sweet'), pshrimp: () => popsCup('classic', 'soul', i => shrimp(i)),
  coffee: () => shake('coffee'), biscoff: () => shake('biscoff'), nutella: () => shake('nutella'),
  blue: () => mojito('Blue Lagoon'), lime: () => mojito('Lime Mint'), passion: () => mojito('Passionate In Blu'), rasp: () => mojito('Raspberry'), melon: () => mojito('Watermelon'),
  cookie,
};
// Loose fries and pops become one mesh per material, so a full tray stays smooth.
function compact(g) {
  g.updateMatrixWorld(true); const by = new Map(), out = new THREE.Group();
  g.traverse(o => {
    if (!o.isMesh) return;
    if (Array.isArray(o.material)) { const c = o.clone(); c.matrix.copy(o.matrixWorld); c.matrix.decompose(c.position, c.quaternion, c.scale); out.add(c); return; }
    const k = o.material.uuid + o.renderOrder; if (!by.has(k)) by.set(k, { m: o.material, r: o.renderOrder, l: [] });
    let q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); q.applyMatrix4(o.matrixWorld);
    for (const n of Object.keys(q.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(n)) q.deleteAttribute(n);
    by.get(k).l.push(q);
  });
  for (const { m, r, l } of by.values()) {
    const all = ['uv', 'color'].filter(n => l.every(q => q.attributes[n])); l.forEach(q => ['uv', 'color'].forEach(n => all.includes(n) || q.deleteAttribute(n)));
    const o = mesh(l.length > 1 ? mergeGeometries(l) : l[0], m); o.renderOrder = r; out.add(o);
  }
  return out;
}
export function build(key) {
  if (MODELS[key].length === 0 && !/^(grill|classic|cheesy|korean|nash|onion|smash|dd|trinity|steak|potato|paneer)2?$/.test(key)) return once('flat-' + key, () => compact(MODELS[key]())).clone();
  const g = MODELS[key](); g.name = key; return g;
}

/* ---------- light ---------- */
export function studio(renderer) {
  const s = new THREE.Scene(); s.background = C('#6d625a');
  const panel = (w, h, x, y, z, i, c = '#fff') => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: C(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  panel(7, 5, -5, 6, 4, 7, '#fff1da'); panel(3, 7, 7, 2, 1, 4, '#ffffff'); panel(8, 2, 0, 3, -7, 5, '#ffd9a8'); panel(12, 12, 0, -5, 0, .5, '#b07a4a');
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, .03).texture; p.dispose(); return t;
}
export function lights(scene, { size = 4, key = 2.6, map = 1024 } = {}) {
  const d = new THREE.DirectionalLight('#fff0d8', key); d.position.set(-4, 7.5, 4.5); d.castShadow = true;
  d.shadow.mapSize.set(map, map); d.shadow.radius = 5; d.shadow.bias = -.0006; d.shadow.normalBias = .03;
  Object.assign(d.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: .5, far: 24 });
  const r = new THREE.DirectionalLight('#ffd2a0', .9); r.position.set(5, 3, -5);
  scene.add(d, d.target, r); return d;
}
