import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createBuilding } from './model.js';

const container = document.querySelector('#scene');
const loading = document.querySelector('#loading');
const renderer = new THREE.WebGLRenderer({ antialias:true, alpha:true, preserveDrawingBuffer:true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const embedded = new URLSearchParams(location.search).has('embed');
renderer.setClearColor('#f7f7f4', embedded ? 0 : 1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
const canvas = renderer.domElement;
canvas.tabIndex = 0;
canvas.setAttribute('role', 'img');
canvas.setAttribute('aria-label', '3D exterior of 469 Franklin. Drag or use arrow keys to turn; Home resets the view.');
container.append(canvas);
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-11, 11, 9, -9, 0.1, 100);
camera.position.set(-14, 11, 22);
const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 3.1, 0);
controls.enableZoom = false;
controls.enablePan = false;
controls.enableDamping = false;
controls.minPolarAngle = Math.PI / 4;
controls.maxPolarAngle = Math.PI / 2.4;
controls.rotateSpeed = 0.65;
controls.update();
controls.saveState();
const model = createBuilding();
scene.add(model);
scene.add(new THREE.HemisphereLight('#f9f8f1', '#9a9e8c', 1.8));
const sun = new THREE.DirectionalLight('#fff1d7', 2.8);
sun.position.set(-7, 15, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -14;
sun.shadow.camera.right = 14;
sun.shadow.camera.top = 14;
sun.shadow.camera.bottom = -14;
sun.shadow.normalBias = 0.035;
sun.shadow.bias = -0.00015;
sun.shadow.radius = 4;
scene.add(sun);
const fill = new THREE.DirectionalLight('#dbeaf2', 1.1);
fill.position.set(8, 8, -8);
scene.add(fill);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ opacity:0.12 }));
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.24;
ground.receiveShadow = true;
scene.add(ground);
let pendingFrame = 0;
let previousTime = 0;
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const spinButton = document.querySelector('#spin');
controls.autoRotate = !motionPreference.matches;
controls.autoRotateSpeed = 0.65;
function updateSpinLabel() {
  spinButton.textContent = controls.autoRotate ? 'Pause rotation' : 'Resume rotation';
}
function setSpinning(spinning) {
  controls.autoRotate = spinning;
  previousTime = 0;
  updateSpinLabel();
  invalidate();
}
spinButton.addEventListener('click', () => setSpinning(!controls.autoRotate));
controls.addEventListener('start', () => setSpinning(false));
motionPreference.addEventListener('change', () => setSpinning(!motionPreference.matches));
document.addEventListener('visibilitychange', () => { previousTime = 0; invalidate(); });
updateSpinLabel();
function render(time = 0) {
  pendingFrame = 0;
  if (controls.autoRotate && !document.hidden) {
    const delta = previousTime ? Math.min((time - previousTime) / 1000, 0.05) : 0;
    previousTime = time;
    controls.update(delta);
    invalidate();
  }
  renderer.render(scene, camera);
}
function invalidate() { if (!pendingFrame) pendingFrame = requestAnimationFrame(render); }
function resize() {
  const width = container.clientWidth;
  const height = container.clientHeight;
  const halfHeight = Math.max(9.5, 14 * height / width);
  camera.left = -halfHeight * width / height;
  camera.right = halfHeight * width / height;
  camera.top = halfHeight;
  camera.bottom = -halfHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
  invalidate();
}
new ResizeObserver(resize).observe(container);
controls.addEventListener('change', invalidate);
function rotate(amount) {
  const offset = camera.position.clone().sub(controls.target);
  const spherical = new THREE.Spherical().setFromVector3(offset);
  spherical.theta += amount;
  camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(spherical));
  controls.update();
  invalidate();
}
canvas.addEventListener('keydown', event => {
  if (!['ArrowLeft', 'ArrowRight', 'Home'].includes(event.key)) return;
  event.preventDefault();
  setSpinning(false);
  if (event.key === 'Home') controls.reset();
  else rotate(event.key === 'ArrowLeft' ? -0.2 : 0.2);
});
canvas.addEventListener('webglcontextlost', event => {
  event.preventDefault();
  loading.hidden = false;
  loading.textContent = 'The 3D view paused. Reload to restore it.';
});
loading.hidden = true;
resize();

if (embedded) document.addEventListener('keydown', event => {
  if (event.key === 'Escape') parent.postMessage('franklin:escape', location.origin);
});
