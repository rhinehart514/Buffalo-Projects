import * as THREE from 'three';
import { createBuilding } from './model.js';

const stage = document.querySelector('#stage');
const play = document.querySelector('#play');
const replay = document.querySelector('#replay');
const scrub = document.querySelector('#scrub');
const clock = document.querySelector('#time');
const opening = document.querySelector('#opening');
const closing = document.querySelector('#closing');
const exportMode = new URLSearchParams(location.search).has('export');
if (exportMode) document.body.classList.add('export');
const renderer = new THREE.WebGLRenderer({ antialias:true, preserveDrawingBuffer:true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
stage.append(renderer.domElement);
renderer.domElement.setAttribute('aria-label', 'Animated architectural reveal of 469 Franklin');
renderer.domElement.setAttribute('role', 'img');
const scene = new THREE.Scene();
const background = new THREE.Color('#101719');
scene.background = background;
scene.fog = new THREE.Fog('#101719', 55, 130);
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 180);
const model = createBuilding({ articulated:true });
scene.add(model);
const hemisphere = new THREE.HemisphereLight('#d6e9ef', '#514033', 2);
scene.add(hemisphere);
const key = new THREE.DirectionalLight('#ffe3b6', 4.5);
key.position.set(-14, 22, 20);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left:-26, right:26, top:26, bottom:-26, far:90 });
key.shadow.normalBias = 0.045;
scene.add(key);
const rim = new THREE.DirectionalLight('#94cce3', 3.5);
rim.position.set(15, 14, -18);
scene.add(rim);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(240,240), new THREE.MeshStandardMaterial({color:'#192123',roughness:0.78}));
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.22;
ground.receiveShadow = true;
scene.add(ground);
const travel = {
  site:[0,0,0], garden:[0,1,5], 'north-column':[-5,2,6], 'south-column':[5,2,6],
  roof:[0,8,0], house:[-4,2,0], wing:[6,3,0], courtyard:[2,3,-5], studio:[0,5,-10],
};
const snowMaterial = new THREE.MeshStandardMaterial({color:'#f1f8fc',roughness:1,transparent:true,opacity:0,polygonOffset:true,polygonOffsetFactor:-2});
const snowCaps = [];
model.traverse(object => {
  if (!object.isMesh || object.material.color.getHexString() !== '454744') return;
  snowCaps.push({ parent:object.parent, geometry:object.geometry });
});
for (const cap of snowCaps) {
  const snow = new THREE.Mesh(cap.geometry, snowMaterial);
  snow.position.y = 0.025;
  cap.parent.add(snow);
}
const flakeCount = 1800;
const seeds = new Float32Array(flakeCount * 3);
const flakes = new Float32Array(flakeCount * 3);
for (let i=0;i<seeds.length;i++) seeds[i] = ((Math.sin(i * 127.1 + 311.7) * 43758.5453) % 1 + 1) % 1;
const snowGeometry = new THREE.BufferGeometry();
snowGeometry.setAttribute('position', new THREE.BufferAttribute(flakes,3));
const flakeCanvas = document.createElement('canvas');
flakeCanvas.width=32;flakeCanvas.height=32;
const flakePaint = flakeCanvas.getContext('2d');
const flakeGradient = flakePaint.createRadialGradient(16,16,2,16,16,15);
flakeGradient.addColorStop(0,'#ffffff');flakeGradient.addColorStop(1,'#ffffff00');
flakePaint.fillStyle=flakeGradient;flakePaint.fillRect(0,0,32,32);
const snowParticles = new THREE.Points(snowGeometry,new THREE.PointsMaterial({color:'#e8f5ff',map:new THREE.CanvasTexture(flakeCanvas),size:0.13,transparent:true,opacity:0,depthWrite:false}));
scene.add(snowParticles);
const shots = [
  {time:0, position:[-5.4,3.4,14.8], target:[-3.25,1.55,8.8]},
  {time:2.6, position:[-9,5.8,19], target:[-2,2,5.5]},
  {time:5.8, position:[-22,16,31], target:[0,3,0]},
  {time:9.4, position:[25,21,34], target:[0,5,-1]},
  {time:12, position:[28,16,23], target:[0,3,-1]},
  {time:15.5, position:[25,15,-23], target:[0,3,-2]},
  {time:18.2, position:[-23,15,31], target:[-3,2,0]},
  {time:20, position:[-22,14,30], target:[-4,2,0]},
];
const smooth = value => { const t = THREE.MathUtils.clamp(value,0,1); return t*t*(3-2*t); };
const winterColor = new THREE.Color('#526879');
const nightColor = new THREE.Color('#101719');
const warmLight = new THREE.Color('#ffe3b6');
const coldLight = new THREE.Color('#d6eaff');
let current = 0;
let running = false;
let start = 0;
let frame = 0;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
function renderFilm(seconds) {
  current = THREE.MathUtils.clamp(seconds,0,20);
  const time = current;
  const explosion = smooth((time-5.8)/2.6) * (1-smooth((time-9.4)/2.5));
  for (const section of model.children) {
    const offset = travel[section.name];
    if (!offset) continue;
    section.position.set(offset[0]*explosion,offset[1]*explosion,offset[2]*explosion);
    section.rotation.y = section.name === 'roof' ? explosion*0.075 : 0;
  }
  const winter = smooth((time-11.7)/1.3) * (1-smooth((time-16.1)/1.5));
  snowMaterial.opacity = winter * 0.96;
  snowParticles.visible = winter > 0;
  snowParticles.material.opacity = winter * 0.85;
  for(let i=0;i<flakeCount;i++) {
    flakes[i*3] = (seeds[i*3]-0.5)*48 + Math.sin(time*0.6+i)*0.65;
    flakes[i*3+1] = ((seeds[i*3+1]*32-time*(1.2+seeds[i*3]*1.3))%32+32)%32;
    flakes[i*3+2] = (seeds[i*3+2]-0.5)*46;
  }
  snowGeometry.attributes.position.needsUpdate = true;
  background.copy(nightColor).lerp(winterColor,winter*0.8);
  scene.fog.color.copy(background);
  key.color.copy(warmLight).lerp(coldLight,winter);
  hemisphere.intensity = 2 + winter*0.7;
  let index = shots.findIndex(shot=>shot.time>time)-1;
  if (index < 0) index = shots.length-2;
  const a = shots[index];
  const b = shots[index+1];
  const t = smooth((time-a.time)/(b.time-a.time));
  const target = new THREE.Vector3(...a.target).lerp(new THREE.Vector3(...b.target),t);
  if (camera.aspect < 1) target.x += 4*smooth((time-16)/2);
  camera.position.set(...a.position).lerp(new THREE.Vector3(...b.position),t);
  if (camera.aspect < 1) camera.position.sub(target).multiplyScalar(1.65).add(target);
  camera.lookAt(target);
  opening.style.opacity = String(smooth(time/0.7)*(1-smooth((time-1.6)/0.7)));
  closing.style.opacity = String(smooth((time-18)/1.1));
  renderer.toneMappingExposure = (0.35+smooth(time/0.65)*0.85);
  scrub.value = String(time);
  clock.textContent = `00:${String(Math.floor(time)).padStart(2,'0')} / 00:20`;
  renderer.render(scene,camera);
  stage.dataset.time = String(time);
  stage.dataset.explosion = String(explosion);
  stage.dataset.winter = String(winter);
}
function pause() {
  running = false;
  cancelAnimationFrame(frame);
  play.textContent = current>=20 ? 'Replay' : 'Play';
  play.setAttribute('aria-label', current>=20 ? 'Replay reveal' : 'Play reveal');
}
function tick(now) {
  if (!running) return;
  renderFilm((now-start)/1000);
  if (current>=20) { pause(); return; }
  frame = requestAnimationFrame(tick);
}
function begin() {
  if (current>=20) current=0;
  if (reduced.matches) { renderFilm(20); pause(); return; }
  running=true;
  start=performance.now()-current*1000;
  play.textContent='Pause';
  play.setAttribute('aria-label','Pause reveal');
  frame=requestAnimationFrame(tick);
}
play.addEventListener('click',()=>running ? pause() : begin());
replay.addEventListener('click',()=>{pause();current=0;begin();});
scrub.addEventListener('input',()=>{pause();renderFilm(Number(scrub.value));});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
reduced.addEventListener('change',()=>{if(reduced.matches){pause();renderFilm(20);}});
renderer.domElement.addEventListener('webglcontextlost',event=>{event.preventDefault();pause();document.querySelector('#loading').textContent='Reload to restore the reveal.';document.querySelector('#loading').hidden=false;play.disabled=true;replay.disabled=true;scrub.disabled=true;});
function resize() {
  renderer.setSize(stage.clientWidth,stage.clientHeight);
  camera.aspect=stage.clientWidth/stage.clientHeight;
  camera.updateProjectionMatrix();
  renderFilm(current);
}
new ResizeObserver(resize).observe(stage);
window.renderFilm = seconds => {renderFilm(seconds);pause();};
document.querySelector('#loading').hidden=true;
play.disabled=false;replay.disabled=false;scrub.disabled=false;
resize();
renderFilm(reduced.matches ? 20 : 0);
if (!exportMode && !reduced.matches) begin();
