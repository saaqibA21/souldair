import './lab.css'; import * as THREE from 'three'; import {MODELS,build,studio,lights} from './food.js';
const Q=new URLSearchParams(location.search);
(async()=>{ if(!Q.get('k')) f.innerHTML=['Gasoek One','Chango','Dela','Bowlby'].map(n=>`<span style="font-family:'${n}'">SOUL Smash ₹549 </span>`).join('<br>');
await document.fonts.load('40px "Gasoek One"');await document.fonts.ready;
const S=+Q.get('s')||270,r=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});r.setSize(S,S);r.shadowMap.enabled=true;r.toneMapping=THREE.ACESFilmicToneMapping;r.toneMappingExposure=1;
const env=studio(r),keys=(Q.get('k')||'').split(',').filter(Boolean),t0=performance.now();
for(const k of keys.length?keys:Object.keys(MODELS)){const s=new THREE.Scene();s.environment=env;s.environmentIntensity=.75;lights(s);const m=build(k);s.add(m);const fl=new THREE.Mesh(new THREE.PlaneGeometry(20,20),new THREE.ShadowMaterial({opacity:.35}));fl.rotation.x=-Math.PI/2;fl.receiveShadow=true;s.add(fl);
const b=new THREE.Box3().setFromObject(m),c=b.getCenter(new THREE.Vector3()),R=b.getBoundingSphere(new THREE.Sphere()).radius,cam=new THREE.PerspectiveCamera(24,1,.1,60);cam.position.set(0,c.y+R*1.5,R*5.4);cam.lookAt(c);r.render(s,cam);const i=new Image;i.src=r.domElement.toDataURL();i.style.width='100%';g.append(i);await new Promise(q=>setTimeout(q))}
if(keys.length)g.style.gridTemplateColumns=`repeat(${Math.min(keys.length,3)},1fr)`;document.title='done '+Math.round(performance.now()-t0)})().catch(e=>{document.body.append(e.stack)})
