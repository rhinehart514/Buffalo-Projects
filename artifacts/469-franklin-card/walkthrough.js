import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { createInterior } from './interior-model.js';
const $=s=>document.querySelector(s),stage=$('#stage'),play=$('#play'),scrub=$('#scrub');
const exportMode=new URLSearchParams(location.search).has('export');if(exportMode)document.body.classList.add('export');
let renderer;
try{renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});}catch{$('#loading').textContent='This browser could not start 3D. Try a browser with WebGL enabled.';throw new Error('WebGL unavailable');}
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;stage.append(renderer.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color('#b8c7c3');const camera=new THREE.PerspectiveCamera(66,1,.035,100);
const pmrem=new THREE.PMREMGenerator(renderer);const env=new RoomEnvironment();scene.environment=pmrem.fromScene(env,.04).texture;scene.environmentIntensity=.4;env.dispose();pmrem.dispose();
const model=createInterior();scene.add(model);scene.add(new THREE.HemisphereLight('#ecf4ec','#6b5842',1.5));
for(const [x,y,z,power] of [[-1,2.9,0,28],[-1.9,2.8,6.5,38],[-1.9,2.5,11,40],[-.55,2.3,16,15],[2.1,4,23,80],[8,2.7,5,40],[8,2.7,12,40]]){const l=new THREE.PointLight('#ffe7bf',power,10,2);l.position.set(x,y,z);scene.add(l);}
const sun=new THREE.DirectionalLight('#fff0cd',2.3);sun.position.set(-8,13,18);sun.target.position.set(-.5,0,15);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-15,right:15,top:18,bottom:-18,near:1,far:55});sun.shadow.bias=-.0003;scene.add(sun,sun.target);
// Each five-second shot follows a clear route inside its room. Cuts do not imply unseen doorways.
const shots=[
 {name:'The entrance',from:[-.48,1.64,-5.2],to:[-.5,1.64,.3],lookFrom:[-.45,1.55,2.8],lookTo:[.15,1.95,3.1]},
 {name:'The sitting room',from:[-.5,1.62,4.2],to:[-.35,1.62,7.8],lookFrom:[-1.2,1.3,7.1],lookTo:[-.7,1.4,9.1]},
 {name:'The kitchen',from:[8.5,1.62,3.4],to:[8.7,1.62,5.2],lookFrom:[7.7,1.2,6.7],lookTo:[7.25,1.3,6.7]},
 {name:'The library',from:[8.8,1.62,11],to:[7.2,1.62,12.2],lookFrom:[7,1.25,13.4],lookTo:[7.7,1.4,10]},
 {name:'The reading room',from:[-.45,1.62,9.65],to:[-.35,1.62,12.8],lookFrom:[-1.2,1.25,12],lookTo:[.25,1.6,13.9]},
 {name:'The passage',from:[-.55,1.62,14.2],to:[-.55,1.62,17.8],lookFrom:[-.55,1.5,18.5],lookTo:[-.55,1.7,21]},
 {name:'The studio',from:[-.55,1.62,18.4],to:[-.35,1.75,22.1],lookFrom:[-.5,2.45,25.8],lookTo:[.1,3.45,25.7]},
 {name:'Light & the loft',from:[-.35,1.75,22.1],to:[-1.5,1.8,22.5],lookFrom:[.1,3.45,25.7],lookTo:[2.6,3.3,23.6]},
];
let time=0,playing=false,last=0,yaw=0,pitch=0,drag=null;
const target=new THREE.Vector3();
function render(t){time=THREE.MathUtils.clamp(t,0,40);const index=Math.min(7,Math.floor(time/5)),s=shots[index],u=Math.min(1,(time-index*5)/5),e=u*u*(3-2*u);camera.position.fromArray(s.from).lerp(new THREE.Vector3(...s.to),e);target.fromArray(s.lookFrom).lerp(new THREE.Vector3(...s.lookTo),e);camera.lookAt(target);camera.rotateY(yaw);camera.rotateX(pitch);
 const edge=Math.min(u,1-u);$('#fade').style.opacity=index===7&&u===1?'0':String(Math.max(0,1-edge/.09)*.92);if(index===0&&u===0)$('#fade').style.opacity='0';
 $('#room').textContent=s.name;$('#number').textContent=`${String(Math.min(index+1,7)).padStart(2,'0')} / 07`;scrub.value=String(time);$('#time').textContent=`0:${String(Math.floor(time)).padStart(2,'0')} / 0:40`;document.querySelectorAll('[data-time]').forEach(b=>b.setAttribute('aria-current',String(Math.min(index,6)===Number(b.dataset.time)/5)));renderer.render(scene,camera);}
function setPlaying(value){playing=value;play.textContent=value?'Pause walkthrough':time>=40?'Play again':'Play walkthrough';play.setAttribute('aria-pressed',String(value));}
function resize(){renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.fov=innerWidth<600?78:66;camera.updateProjectionMatrix();render(time);}addEventListener('resize',resize);
play.addEventListener('click',()=>{if(time>=40)time=0;setPlaying(!playing);});$('#replay').addEventListener('click',()=>{time=0;yaw=pitch=0;setPlaying(true);render(0);});scrub.addEventListener('input',()=>{setPlaying(false);yaw=pitch=0;render(Number(scrub.value));});
document.querySelectorAll('[data-time]').forEach(b=>b.addEventListener('click',()=>{setPlaying(false);yaw=pitch=0;render(Number(b.dataset.time)+.6);}));
stage.addEventListener('pointerdown',e=>{setPlaying(false);drag={x:e.clientX,y:e.clientY,yaw,pitch};stage.setPointerCapture(e.pointerId);});stage.addEventListener('pointermove',e=>{if(!drag)return;yaw=drag.yaw+(e.clientX-drag.x)*.003;pitch=THREE.MathUtils.clamp(drag.pitch+(e.clientY-drag.y)*.003,-.65,.65);render(time);});for(const event of ['pointerup','pointercancel'])stage.addEventListener(event,()=>{drag=null;});
stage.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' '].includes(e.key))return;e.preventDefault();setPlaying(false);if(e.key==='ArrowLeft')yaw+=.1;if(e.key==='ArrowRight')yaw-=.1;if(e.key==='ArrowUp')pitch=Math.min(.65,pitch+.1);if(e.key==='ArrowDown')pitch=Math.max(-.65,pitch-.1);if(e.key===' ')setPlaying(true);render(time);});
document.addEventListener('visibilitychange',()=>{if(document.hidden)setPlaying(false);});renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();setPlaying(false);$('#loading').hidden=false;$('#loading').textContent='3D rendering paused. Reload to restore the walkthrough.';});
window.renderWalkthrough=t=>{setPlaying(false);yaw=pitch=0;render(t);};window.exportInterior=()=>new Promise((resolve,reject)=>new GLTFExporter().parse(model,data=>resolve(Array.from(new Uint8Array(data))),reject,{binary:true}));
$('#loading').hidden=true;for(const b of [play,$('#replay'),scrub])b.disabled=false;resize();
renderer.setAnimationLoop(now=>{const dt=last?Math.min((now-last)/1000,.1):0;last=now;if(playing){time=Math.min(40,time+dt);render(time);if(time>=40)setPlaying(false);}});
if(!exportMode&&!matchMedia('(prefers-reduced-motion: reduce)').matches)setPlaying(true);
