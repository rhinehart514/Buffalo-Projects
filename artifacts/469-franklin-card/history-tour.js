import * as THREE from 'three';

// Building chronology: https://469franklin.com/history.html
// Sisti's studio/apartments: Burchfield Penney's Anthony J. Sisti biography.
const chapters = [
  { title:'The brick house', date:'c. 1852', text:'The original brick house still fronts Franklin Street.', angle:-0.25, target:[0,3,1], zoom:1.05 },
  { title:'The bank columns', date:'1959', text:'Sisti rescued these column drums from the demolished M&T bank.', angle:0.25, target:[0.5,1.8,5], zoom:1.23 },
  { title:'Studio & apartments', date:'1948', text:'Tony Sisti bought and remodeled 469 as his studio and apartments.', angle:1.3, target:[1,2.7,-1], zoom:1.12 },
  { title:'The courtyard capital', date:'1959', text:'An Ionic capital from the same bank became Sisti’s sculpture pedestal.', angle:1.9, target:[2.8,2.1,-5.5], zoom:1.3 },
];
const duration = 20000;
// Motion skill's ease-in-out curve for explanatory movement.
const easingCurve = new THREE.CubicBezierCurve(new THREE.Vector2(0, 0), new THREE.Vector2(0.77, 0), new THREE.Vector2(0.175, 1), new THREE.Vector2(1, 1));
function easeInOut(progress) {
  if (progress === 0 || progress === 1) return progress;
  let low = 0;
  let high = 1;
  for (let i = 0; i < 12; i++) {
    const middle = (low + high) / 2;
    if (easingCurve.getPoint(middle).x < progress) low = middle;
    else high = middle;
  }
  return easingCurve.getPoint((low + high) / 2).y;
}

export function createHistoryTour({ camera, controls, canvas, invalidate }) {
  const toggle = document.querySelector('#tour-toggle');
  const heading = document.querySelector('#tour-title');
  const description = document.querySelector('#tour-description');
  const date = document.querySelector('#tour-date');
  const counter = document.querySelector('#tour-counter');
  const progress = document.querySelector('#tour-progress');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;
  let elapsed = 0;
  let previousTime = 0;
  let currentChapter = -1;
  let running = false;
  let interrupted = false;
  let initialView;

  function view() {
    return { position:camera.position.clone(), target:controls.target.clone(), zoom:camera.zoom };
  }
  function chapterView(chapter) {
    const target = new THREE.Vector3(...chapter.target);
    const position = new THREE.Vector3().setFromSpherical(new THREE.Spherical(28, Math.PI / 3, chapter.angle)).add(target);
    return { position, target, zoom:chapter.zoom };
  }
  function updateChapter(index) {
    if (index === currentChapter) return;
    currentChapter = index;
    const chapter = chapters[index];
    heading.textContent = chapter.title;
    description.textContent = chapter.text;
    date.textContent = chapter.date;
    counter.textContent = `${index + 1} / ${chapters.length}`;
  }
  function showTime() {
    progress.style.transform = `scaleX(${elapsed / duration})`;
  }
  function pause() {
    if (!running) return;
    running = false;
    cancelAnimationFrame(frame);
    toggle.textContent = 'Resume tour';
    toggle.setAttribute('aria-label', 'Resume historical tour');
  }
  function interrupt() {
    if (!running && elapsed === 0) return;
    pause();
    interrupted = true;
    toggle.textContent = 'Replay tour';
    toggle.setAttribute('aria-label', 'Replay 20-second historical tour');
  }
  function tick(time) {
    if (!running) return;
    elapsed = Math.min(duration, elapsed + time - previousTime);
    previousTime = time;
    const index = Math.min(3, Math.floor(elapsed / 5000));
    updateChapter(index);
    const from = index === 0 ? initialView : chapterView(chapters[index - 1]);
    const to = chapterView(chapters[index]);
    const fraction = Math.min(1, (elapsed - index * 5000) / 4000);
    const blend = reducedMotion.matches ? 1 : easeInOut(fraction);
    camera.position.lerpVectors(from.position, to.position, blend);
    controls.target.lerpVectors(from.target, to.target, blend);
    camera.zoom = THREE.MathUtils.lerp(from.zoom, to.zoom, blend);
    camera.updateProjectionMatrix();
    controls.update();
    invalidate();
    showTime();
    if (elapsed === duration) {
      running = false;
      toggle.textContent = 'Replay tour';
      toggle.setAttribute('aria-label', 'Replay 20-second historical tour');
      return;
    }
    frame = requestAnimationFrame(tick);
  }
  toggle.addEventListener('click', () => {
    if (running) { pause(); return; }
    if (elapsed === duration || interrupted) { elapsed = 0; currentChapter = -1; interrupted = false; }
    if (elapsed === 0) initialView = view();
    running = true;
    previousTime = performance.now();
    toggle.textContent = 'Pause tour';
    toggle.setAttribute('aria-label', 'Pause historical tour');
    updateChapter(Math.min(3, Math.floor(elapsed / 5000)));
    frame = requestAnimationFrame(tick);
  });
  controls.addEventListener('start', interrupt);
  canvas.addEventListener('keydown', event => {
    if (['ArrowLeft', 'ArrowRight', 'Home'].includes(event.key)) interrupt();
  }, true);
  for (const id of ['left', 'right', 'reset']) document.querySelector(`#${id}`).addEventListener('click', interrupt, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  canvas.addEventListener('webglcontextlost', () => { pause(); toggle.disabled = true; });
  return { pause };
}
