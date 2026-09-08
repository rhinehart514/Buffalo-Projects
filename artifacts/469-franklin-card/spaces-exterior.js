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
const background = new THREE.Color('#faf9f6');
scene.background = background;
scene.fog = new THREE.Fog('#faf9f6', 80, 160);
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 180);
const model = createBuilding({ articulated:true });
scene.add(model);
const hemisphere = new THREE.HemisphereLight('#d6e9ef', '#514033', 2);
scene.add(hemisphere);
const key = new THREE.DirectionalLight('#fff4de', 3.2);
key.position.set(-14, 22, 20);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left:-26, right:26, top:26, bottom:-26, far:90 });
key.shadow.normalBias = 0.045;
scene.add(key);
const rim = new THREE.DirectionalLight('#ffffff', 1.8);
rim.position.set(15, 14, -18);
scene.add(rim);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(240,240), new THREE.ShadowMaterial({color:'#746f62',opacity:.14}));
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
 {time:0,position:[-32,24,39],target:[-7,3,0]},
 {time:4.2,position:[-32,24,39],target:[-7,3,0]},
 {time:8.8,position:[-24,15,32],target:[-7,3,0]},
 {time:10,position:[-12,8,19],target:[-3,3.5,2]},
 {time:13.5,position:[-10,7,18],target:[-3,3.5,2]},
 {time:14.5,position:[-8,4.2,15],target:[-5,1.6,9]},
 {time:18,position:[-6.5,3.7,14],target:[-5,1.6,9]},
 {time:19.2,position:[20,16,-23],target:[-1,2,-4]},
 {time:23,position:[16,15,-24],target:[-1,2,-4]},
 {time:24.3,position:[-28,20,36],target:[-7,2,0]},
 {time:30,position:[-25,17,34],target:[-7,2,0]},
];
const smooth = value => { const t = THREE.MathUtils.clamp(value,0,1); return t*t*(3-2*t); };
const winterColor = new THREE.Color('#526879');
const nightColor = new THREE.Color('#faf9f6');
const warmLight = new THREE.Color('#ffe3b6');
const coldLight = new THREE.Color('#d6eaff');
let current = 0;
let running = false;
let start = 0;
let frame = 0;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
function renderFilm(seconds) {
  current = THREE.MathUtils.clamp(seconds,0,30);
  const time = current;
  const explosion = 1-smooth((time-4.2)/3.1);
  for (const section of model.children) {
    const offset = travel[section.name];
    if (!offset) continue;
    const delay = Math.max(0, model.children.indexOf(section)) * .04;
    const arrival = 1-smooth((time-4.2-delay)/2.6);
    section.position.set(offset[0]*arrival,offset[1]*arrival,offset[2]*arrival);
    section.scale.setScalar(1 + arrival*.18);
    section.rotation.y = section.name === 'roof' ? explosion*0.075 : 0;
  }
  const winter = 0;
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
  if (camera.aspect < 1) target.x += 5;
  camera.position.set(...a.position).lerp(new THREE.Vector3(...b.position),t);
  if (camera.aspect < 1) camera.position.sub(target).multiplyScalar(1.65).add(target);
  camera.lookAt(target);
  const history = document.querySelector('#history');
  const beats = [
    {from:4.8,to:8.8,title:'Our first\nlocation.',detail:'469 Franklin · Buffalo'},
    {from:9.6,to:13.5,title:'Tony Sisti’s\nstudio.',detail:'The artist made 469 Franklin his studio and apartments.'},
    {from:14.2,to:18,title:'The M&T\ncolumns.',detail:'Remnants of the former bank, preserved at 469 Franklin.'},
    {from:19,to:23,title:'Room to\nbuild.',detail:'469 Franklin · Allentown'},
  ];
  const beat = beats.find(item=>time>=item.from&&time<item.to);
  history.style.opacity = String(beat ? smooth((time-beat.from)/.45)*(1-smooth((time-beat.to+.4)/.4)) : 0);
  history.style.transform = `translateY(${beat ? (1-smooth((time-beat.from)/.6))*12 : 0}px)`;
  document.querySelector('#history-title').textContent = beat?.title ?? '';
  document.querySelector('#history-detail').textContent = beat?.detail ?? '';
  stage.style.opacity = String(smooth((time-4.1)/.7));
  opening.style.opacity = String(1-smooth((time-3.8)/.6));
  document.querySelector('#presenter').style.opacity = String(smooth(time/.65));
  document.querySelector('#introducing').style.opacity = String(smooth((time-.9)/.5));
  document.querySelector('#product-name').style.opacity = String(smooth((time-1.7)/.65));
  document.querySelector('#product-name').style.transform = `translateY(${(1-smooth((time-1.7)/.65))*18}px)`;
  closing.style.opacity = String(smooth((time-24)/.8));
  renderer.toneMappingExposure = 1.05;
  scrub.value = String(time);
  clock.textContent = `00:${String(Math.floor(time)).padStart(2,'0')} / 00:30`;
  renderer.render(scene,camera);
  stage.dataset.time = String(time);
  stage.dataset.explosion = String(explosion);
  stage.dataset.winter = String(winter);
}
function pause() {
  running = false;
  cancelAnimationFrame(frame);
  play.textContent = current>=30 ? 'Replay' : 'Play';
  play.setAttribute('aria-label', current>=30 ? 'Replay reveal' : 'Play reveal');
}
function tick(now) {
  if (!running) return;
  renderFilm((now-start)/1000);
  if (current>=30) { pause(); return; }
  frame = requestAnimationFrame(tick);
}
function begin() {
  if (current>=30) current=0;
  if (reduced.matches) { renderFilm(30); pause(); return; }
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
reduced.addEventListener('change',()=>{if(reduced.matches){pause();renderFilm(30);}});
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
renderFilm(reduced.matches ? 30 : 0);
if (!exportMode && !reduced.matches) begin();
