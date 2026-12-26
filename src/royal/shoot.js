// Renders every dish once and hands the pictures to bake.mjs, so visitors never wait for them.
import './style.css';
import * as THREE from 'three';
import { build, studio, theme, MODELS } from '../food.js';
import { ITEM } from '../menu.js';
import { dress } from './dress.js';
dress(theme, MODELS); theme.bg = '#40372a'; // lifted a little so black trays read on the black card
async function shots() {
  const thumbs = {}, S = 380, sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(22, 1, .1, 60); sc.environmentIntensity = .75; const k1 = new THREE.DirectionalLight('#ffe2b8', 2.6), k2 = new THREE.DirectionalLight('#ffcf90', 2); k1.position.set(-3, 5, 5); k2.position.set(5, 4, -4); sc.add(k1, k2);
  const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), out = document.createElement('canvas');
  const r2 = new THREE.WebGLRenderer({ antialias: true, alpha: true }); r2.setSize(S, S); r2.toneMapping = THREE.ACESFilmicToneMapping; r2.toneMappingExposure = 1.05; sc.environment = studio(r2);
  for (const k of Object.keys(ITEM)) {
    const m = build(k), h = m.userData.height || (/^(blue|lime|passion|rasp|melon|coffee|biscoff|nutella|water)$/.test(k) ? 2.9 : k === 'cookie' ? .4 : 1.6), el = k === 'cookie' ? .75 : .3, D = Math.max(h, 2.9) / .3; m.rotation.y = -.35; sc.add(m); cam.position.set(0, h / 2 + Math.sin(el) * D, Math.cos(el) * D); cam.lookAt(0, h / 2, 0); r2.render(sc, cam); x.clearRect(0, 0, S, S); x.drawImage(r2.domElement, 0, 0); sc.remove(m);
    const d = x.getImageData(0, 0, S, S).data; let a = S, b = S, e = 0, f = 0; for (let j = 0; j < S; j += 2) for (let i = 0; i < S; i += 2) if (d[(j * S + i) * 4 + 3] > 20) { a = Math.min(a, i); e = Math.max(e, i); b = Math.min(b, j); f = Math.max(f, j); }
    out.width = e - a + 6; out.height = f - b + 6; out.getContext('2d').drawImage(c, -a + 2, -b + 2); thumbs[k] = out.toDataURL('image/webp', .82); 
  }
  r2.dispose(); r2.forceContextLoss(); return thumbs;
}
(async () => {
  await Promise.all(['40px Anton', '300 20px "Josefin Sans"'].map(f => document.fonts.load(f)));
  const t = await shots(); await fetch('/save', { method: 'POST', body: JSON.stringify(t) }); document.title = 'done';
})();
