import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// These are deliberately miniature proportions, not surveyed building dimensions.
export function createBuilding({ articulated = false } = {}) {
  const building = new THREE.Group();
  building.name = '469 Franklin — exterior miniature';
  building.userData = { description: 'Exterior study from September 7 reference photographs; dimensions and concealed structure approximate.' };
  const material = (color, roughness = 0.85) => new THREE.MeshStandardMaterial({ color, roughness });
  const clay = material('#a45b43');
  const clayLight = material('#b4674b');
  const clayDark = material('#9c533e');
  const roof = material('#454744');
  const clapboard = material('#c8cbc3');
  const metal = material('#8e9692');
  const redwood = material('#854a40');
  const turquoise = material('#7baaaa');
  const roofEdge = material('#29342f');
  const stone = material('#ded9c6');
  const sill = material('#f1e9d7');
  const glass = material('#40504f', 0.38);
  const glassLight = material('#89918a', 0.4);
  const dark = material('#35463e');
  const paving = material('#d1cfbd');
  const soil = material('#77755b');
  const greens = [material('#63774e'), material('#7a8d5d'), material('#526c45')];

  function mesh(geometry, surface, x, y, z, name = '') {
    const object = new THREE.Mesh(geometry, surface);
    object.position.set(x, y, z);
    object.castShadow = true;
    object.receiveShadow = true;
    object.name = name;
    building.add(object);
    return object;
  }
  function box(w, h, d, x, y, z, surface, radius = 0.025) {
    return mesh(new RoundedBoxGeometry(w, h, d, 1, Math.min(radius, w / 4, h / 4, d / 4)), surface, x, y, z);
  }
  function cylinder(r, h, x, y, z, surface) {
    return mesh(new THREE.CylinderGeometry(r, r, h, 24), surface, x, y, z);
  }
  function beam(start, end, width, depth, surface) {
    const a = new THREE.Vector3(...start);
    const b = new THREE.Vector3(...end);
    const c = a.clone().add(b).multiplyScalar(0.5);
    const object = box(width, a.distanceTo(b), depth, c.x, c.y, c.z, surface);
    object.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
    return object;
  }
  function gable(w, rise, depth, x, y, z, surface) {
    const triangle = new THREE.Shape();
    triangle.moveTo(-w / 2, 0);
    triangle.lineTo(w / 2, 0);
    triangle.lineTo(0, rise);
    triangle.closePath();
    return mesh(new THREE.ExtrudeGeometry(triangle, { depth, bevelEnabled:false }), surface, x, y, z - depth / 2);
  }
  function pitchedRoof(w, rise, depth, x, y, z) {
    const slope = Math.hypot(w / 2, rise);
    for (const sign of [-1, 1]) {
      const plane = box(slope, 0.17, depth, x + sign * w / 4, y + rise / 2, z, roof, 0.035);
      plane.rotation.z = -sign * Math.atan2(rise, w / 2);
      for (const end of [-1, 1]) {
        beam([x, y + rise + 0.03, z + end * depth / 2], [x + sign * w / 2, y + 0.03, z + end * depth / 2], 0.16, 0.19, roofEdge);
      }
      // Broad, shallow courses read as a crafted roof without individual shingle noise.
      for (let row = 1; row < 7; row++) {
        const t = row / 7;
        box(0.035, 0.035, depth - 0.12, x + sign * w / 2 * t, y + rise * (1 - t) + 0.10, z, roofEdge, 0.006);
      }
    }
    box(0.18, 0.16, depth + 0.05, x, y + rise + 0.04, z, roofEdge, 0.06);
  }
  function windowAt(x, y, z, width = 0.86, height = 1.6, side = false, rotation = 0) {
    const group = new THREE.Group();
    const start = building.children.length;
    box(width + 0.18, height + 0.18, 0.14, 0, 0, 0, sill);
    box(width, height, 0.08, 0, 0, 0.095, glass);
    box(width - 0.1, height * 0.42, 0.025, 0, height * 0.25, 0.145, glassLight, 0.006);
    box(width, 0.055, 0.05, 0, 0, 0.16, sill, 0.008);
    box(0.045, height, 0.05, 0, 0, 0.16, sill, 0.008);
    box(width + 0.32, 0.13, 0.28, 0, -height / 2 - 0.1, 0.06, stone);
    box(width + 0.28, 0.16, 0.18, 0, height / 2 + 0.13, 0, stone);
    for (const part of building.children.slice(start)) group.add(part);
    group.rotation.y = side ? -Math.PI / 2 : rotation;
    group.position.set(x, y, z);
    group.name = 'Window';
    building.add(group);
  }

  // A small slice of the actual lot; front faces +Z.
  box(13.3, 0.3, 23, 1.05, 0, -0.85, stone, 0.2);
  box(13.05, 0.1, 22.75, 1.05, 0.19, -0.85, paving, 0.12);
  box(12.3, 0.14, 1.35, 0.65, 0.31, 9.8, sill, 0.05);
  for (let x = -4.6; x < 6; x += 1.4) box(0.025, 0.01, 1.3, x, 0.386, 9.8, paving, 0.003);
  box(1.25, 0.06, 6.5, 1.65, 0.32, 6.4, clayDark);

  // Two-and-a-half-storey front house, right wing, lower rear extension.
  box(6.2, 5.7, 6.9, -0.35, 3.18, -0.3, clay, 0.06);
  box(6.3, 0.25, 7, -0.35, 0.58, -0.3, stone);
  gable(6.2, 2.25, 6.9, -0.35, 6.03, -0.3, clay);
  pitchedRoof(6.85, 2.5, 7.4, -0.35, 5.98, -0.3);
  box(3.1, 5.45, 5.4, 4.29, 3.03, -0.2, clayDark, 0.05);
  // The right wing's ridge runs across the main ridge, not toward the street.
  const crossRoof = new THREE.Group();
  const crossStart = building.children.length;
  gable(5.4, 1.8, 5.85, 0, 5.76, 0, clay);
  pitchedRoof(5.8, 1.98, 6.15, 0, 5.68, 0);
  for (const part of building.children.slice(crossStart)) crossRoof.add(part);
  crossRoof.rotation.y = Math.PI / 2;
  crossRoof.position.set(2.9, 0, -0.2);
  building.add(crossRoof);
  box(5.1, 3.45, 4.6, -0.75, 2.08, -6.02, clayLight, 0.04);
  gable(5.1, 1.15, 4.6, -0.75, 3.8, -6.02, clay);
  pitchedRoof(5.65, 1.36, 5, -0.75, 3.73, -6.02);
  // The far studio is taller and light-rendered, as shown on the operator's side view.
  const render = material('#d3ccb5');
  box(5.1, 4.9, 2.5, -0.75, 2.78, -9.65, render, 0.025);
  box(5.34, 0.16, 2.72, -0.75, 5.27, -9.65, clayLight);
  box(4.95, 0.12, 2.35, -0.75, 5.31, -9.65, roof);
  windowAt(-3.34, 2.8, -9.64, 1.42, 2.5, true);
  for (let bar = 0; bar < 6; bar++) box(0.045, 2.55, 0.032, -3.54, 2.8, -10.3 + bar * 0.26, dark, 0.004);
  box(0.18, 3.6, 0.2, -3.34, 2.9, -10.78, stone);
  box(0.18, 3.6, 0.2, -3.34, 2.9, -8.52, stone);

  for (const x of [-2.35, -0.35, 1.65]) windowAt(x, 4.68, 3.19, 0.76, 1.8);
  // Paired arched attic lights, not a single rectangular dormer window.
  for (const x of [-0.59, -0.11]) {
    const arch = new THREE.Shape();
    arch.moveTo(-0.19, -0.45); arch.lineTo(0.19, -0.45); arch.lineTo(0.19, 0.26);
    arch.absarc(0, 0.26, 0.19, 0, Math.PI, false); arch.lineTo(-0.19, -0.45);
    const surround = mesh(new THREE.ExtrudeGeometry(arch, {depth:0.06, bevelEnabled:false}), sill, x, 7.08, 3.2);
    const pane = surround.clone(); pane.geometry = surround.geometry.clone(); pane.material = glassLight;
    pane.scale.set(0.73, 0.84, 1); pane.position.z = 3.27; building.add(pane);
    for (let i = 0; i < 8; i++) box(0.29, 0.035, 0.04, x, 6.75 + i * 0.08, 3.35, sill, 0.004);
  }
  box(1.05, 0.1, 0.18, -0.35, 6.58, 3.21, stone);
  box(2.72, 2.24, 0.15, -1.53, 1.76, 3.21, sill);
  box(2.48, 2.03, 0.1, -1.53, 1.76, 3.31, glass);
  for (const x of [-2.32, -0.74]) box(0.07, 2.03, 0.05, x, 1.76, 3.39, sill);
  box(2.9, 0.14, 0.25, -1.53, 2.94, 3.21, stone);
  for (const x of [3.48, 5.08]) {
    windowAt(x, 4.5, 2.56, 0.73, 1.67);
    windowAt(x, 1.69, 2.56, 0.73, 1.78);
  }
  // North elevation documented by the new side photographs.
  windowAt(-3.5, 4.6, -2.2, 0.78, 1.5, true);
  box(0.36, 0.42, 0.64, -3.72, 4.05, -2.2, metal);
  box(0.1, 1.5, 0.52, -3.51, 4.6, -0.65, clapboard);
  box(0.44, 2.05, 2.1, -3.64, 1.66, -2.02, clapboard);
  for (const z of [-2.69, -2.02, -1.35]) windowAt(-3.89, 1.66, z, 0.52, 1.72, true);
  box(0.65, 0.13, 2.28, -3.65, 2.77, -2.02, dark);
  for (const z of [-5.25, -7.05]) windowAt(-3.33, 3.12, z, 0.68, 0.73, true);
  box(0.45, 1.65, 1.75, -3.53, 1.49, -4.82, clapboard);
  for (const z of [-5.25, -4.4]) windowAt(-3.8, 1.48, z, 0.68, 1.38, true);
  // Glass-block panels in the narrow south passage.
  for (const z of [-0.3]) {
    box(0.12, 0.75, 0.8, 5.87, 1.75, z, glassLight);
    for (let i = -1; i <= 1; i++) {
      box(0.14, 0.025, 0.8, 5.89, 1.75 + i * 0.24, z, sill, 0.002);
      box(0.14, 0.75, 0.025, 5.89, 1.75, z + i * 0.25, sill, 0.002);
    }
  }
  // Red-framed courtyard glazing, and upper rear room over an open passage.
  box(0.14, 2.75, 3.4, 1.92, 1.79, -6.1, glass);
  for (const z of [-7.8, -6.95, -6.1, -5.25, -4.4]) box(0.22, 2.88, 0.09, 1.98, 1.82, z, redwood);
  for (const y of [0.4, 1.65, 3.25]) box(0.24, 0.12, 3.6, 1.98, y, -6.1, redwood);
  box(3.75, 2.3, 2.5, 3.68, 4.08, -9.65, render);
  box(0.5, 2.62, 0.55, 5.29, 1.63, -8.65, stone);
  box(3.8, 0.17, 2.65, 3.7, 5.28, -9.65, clayLight);
  box(3.58, 0.08, 2.34, 3.7, 5.4, -9.65, roof);
  windowAt(4.12, 4.14, -8.34, 1.05, 1.23);
  for (let i = 0; i < 6; i++) box(0.035, 1.3, 0.04, 3.57 + i * 0.22, 4.13, -8.12, dark, 0.004);
  for (const x of [4.62, 5.09]) box(0.045, 2.35, 0.07, x, 1.53, -8.25, turquoise);
  for (const y of [0.45, 1.2, 2, 2.67]) box(0.55, 0.045, 0.07, 4.855, y, -8.25, turquoise);
  for (const y of [0.85, 1.65, 2.3]) mesh(new THREE.TorusGeometry(0.19, 0.022, 6, 16), turquoise, 4.855, y, -8.24);
  // Green terrace behind the front right wing, visible in Google Earth's
  // June 12, 2024 overhead image. Footprint and elevation are photo estimates.
  const terraceGreen = material('#456e51');
  box(2.32, 0.18, 3.62, 3, 3.37, -4.83, stone);
  box(2.2, 0.045, 3.5, 3, 3.48, -4.83, terraceGreen, 0.008);
  // Slender edge rail keeps the open terrace legible at card size.
  for (const z of [-3.02, -6.64]) {
    box(2.32, 0.045, 0.045, 3, 4.22, z, dark, 0.005);
    for (let i = 0; i <= 8; i++) cylinder(0.016, 0.74, 1.84 + i * 0.29, 3.85, z, dark);
  }
  box(0.045, 0.045, 3.62, 4.16, 4.22, -4.83, dark, 0.005);
  for (let i = 0; i <= 13; i++) cylinder(0.016, 0.74, 4.16, 3.85, -3.02 - i * 3.62 / 13, dark);
  for (const z of [-3.15, -6.51]) box(0.1, 2.94, 0.1, 4.08, 1.82, z, redwood);

  // Side-door landing and the rear paths, from the September courtyard photos.
  const pathStone = material('#a9a590');
  const pathRose = material('#b49b88');
  const doorRed = material('#8d3935');
  box(2.3, 3.02, 1.45, 3, 1.84, -4.6, clay);
  function sideDoor(x, z, threshold, surface) {
    box(0.15, 2.26, 1.05, x, threshold + 1.13, z, stone);
    box(0.08, 2.06, 0.83, x + 0.1, threshold + 1.05, z, surface);
    box(0.07, 0.06, 0.07, x + 0.18, threshold + 0.98, z + 0.29, metal);
    box(0.29, 0.12, 1.15, x + 0.09, threshold, z, stone);
  }
  // Two independent apartment entrances on the left when walking into the alley.
  function apartmentStair(wallX, doorZ, surface) {
    const centerX = wallX + 0.58;
    const railX = wallX + 1.12;
    sideDoor(wallX, doorZ, 0.98, surface);
    box(1.06, 0.62, 1.2, centerX, 0.64, doorZ, pathStone);
    for (let step = 0; step < 3; step++) {
      const height = 0.2 * (step + 1);
      const z = doorZ + 1.42 - step * 0.35;
      box(1.08, height, 0.35, centerX, 0.33 + height / 2, z, pathStone);
      box(1.12, 0.065, 0.38, centerX, 0.33 + height, z, pathRose);
    }
    for (let i = 0; i < 6; i++) {
      const z = doorZ + 1.59 - i * 0.37;
      const base = i < 3 ? 0.53 + i * 0.2 : 0.98;
      cylinder(0.02, 0.76, railX, base + 0.38, z, dark);
    }
    beam([railX, 1.29, doorZ + 1.59], [railX, 1.74, doorZ + 0.47], 0.045, 0.045, dark);
    box(0.045, 0.045, 1.03, railX, 1.74, doorZ - 0.03, dark);
  }
  apartmentStair(5.88, 1.65, doorRed);
  apartmentStair(5.88, -1.95, sill);
  // Individual slabs leave narrow moss-colored joints through the side passage.
  box(0.5, 0.055, 8, 7.32, 0.3, 0.28, soil);
  for (let row = 0; row < 13; row++) box(0.46, 0.08, 0.57, 7.32, 0.35, 3.98 - row * 0.61, row % 3 === 0 ? pathRose : pathStone);
  // The rear path bends around the capital monument and turns into the court.
  const rearWalk = new THREE.CatmullRomCurve3([
    new THREE.Vector3(7.32, 0.35, -3.35),
    new THREE.Vector3(6.9, 0.35, -5),
    new THREE.Vector3(6.85, 0.35, -6.85),
    new THREE.Vector3(6.25, 0.35, -8),
    new THREE.Vector3(4.35, 0.35, -8.12),
    new THREE.Vector3(3.4, 0.35, -9.2),
    new THREE.Vector3(3.4, 0.35, -10.65),
  ]);
  const slabCount = Math.ceil(rearWalk.getLength() / 0.48);
  for (let i = 0; i <= slabCount; i++) {
    const t = i / slabCount;
    const point = rearWalk.getPointAt(t);
    const tangent = rearWalk.getTangentAt(t);
    const slab = box(0.88, 0.08, 0.45, point.x, point.y, point.z, i % 3 === 0 ? pathRose : pathStone);
    slab.rotation.y = Math.atan2(tangent.x, tangent.z);
  }
  // Small raised threshold on the studio wall within the covered rear passage.
  sideDoor(1.84, -9.57, 0.73, sill);
  box(0.64, 0.4, 1.1, 2.18, 0.53, -9.57, pathStone);
  box(0.38, 0.2, 1.1, 2.69, 0.43, -9.57, pathRose);

  // IMG_2157–2158 place the capital in the open court, clear of the terrace.
  const monumentX = 5.45;
  const monumentZ = -6.85;
  box(1.1, 0.2, 1.1, monumentX, 0.44, monumentZ, stone);
  cylinder(0.37, 0.85, monumentX, 0.96, monumentZ, stone);
  box(1.25, 0.3, 1.1, monumentX, 1.48, monumentZ, stone);
  for (const x of [monumentX - 0.46, monumentX + 0.46]) mesh(new THREE.TorusGeometry(0.22, 0.09, 8, 16), stone, x, 1.4, monumentZ + 0.56);
  cylinder(0.69, 0.22, monumentX, 1.71, monumentZ, stone);

  // Entrance on the right bay with a light pediment and miniature steps.
  box(1.26, 2.55, 0.2, 1.65, 1.83, 3.25, sill);
  box(0.94, 2.2, 0.12, 1.65, 1.73, 3.39, dark);
  box(0.73, 0.45, 0.04, 1.65, 2.38, 3.47, glassLight);
  box(0.73, 1.1, 0.04, 1.65, 1.5, 3.47, glass);
  box(0.045, 1.5, 0.05, 1.65, 1.69, 3.51, sill);
  cylinder(0.046, 0.14, 1.89, 1.44, 3.57, stone).rotation.x = Math.PI / 2;
  gable(1.56, 0.32, 0.27, 1.65, 3.2, 3.3, dark);
  box(1.7, 0.13, 0.38, 1.65, 3.15, 3.32, stone);
  for (let step = 0; step < 3; step++) box(1.64, 0.14 * (step + 1), 0.42, 1.65, 0.35 + 0.07 * (step + 1), 4.34 - step * 0.39, stone);

  // Dormer on the visible left roof pitch.
  const dormer = new THREE.Group();
  const dormerStart = building.children.length;
  box(1.6, 1.48, 1.4, 0, 0.74, 0, clapboard);
  gable(1.6, 0.58, 1.4, 0, 1.48, 0, clapboard);
  pitchedRoof(1.92, 0.69, 1.72, 0, 1.43, 0);
  windowAt(-0.38, 0.83, 0.73, 0.44, 1.08);
  windowAt(0.38, 0.83, 0.73, 0.44, 1.08);
  for (const part of building.children.slice(dormerStart)) dormer.add(part);
  dormer.position.set(-2.35, 6.55, -0.8);
  dormer.rotation.y = -Math.PI / 2;
  building.add(dormer);
  box(0.65, 2.24, 0.95, -2.4, 7.66, 0.58, clay);
  box(0.74, 0.13, 1.04, -2.4, 8.82, 0.58, metal);
  box(0.78, 0.4, 1.08, -2.4, 6.66, 0.58, clapboard);
  box(0.48, 1.7, 0.6, 2.45, 8.03, -1.15, clayLight);
  box(0.55, 0.12, 0.68, 2.45, 8.85, -1.15, clayLight);
  box(0.34, 0.04, 0.44, 2.45, 8.93, -1.15, roofEdge);

  // Eave brackets under the front gable, visible in the exterior photograph.
  for (const side of [-1, 1]) {
    for (let i = 1; i < 6; i++) {
      const t = i / 6;
      box(0.09, 0.24, 0.21, -0.35 + side * 3.22 * t, 8.34 - 2.38 * t - 0.15, 3.28, roofEdge, 0.008);
    }
  }

  // Column drums sit at the sidewalk edge, well forward of the house.
  for (const x of [-3.25, 4.45]) {
    cylinder(0.77, 0.1, x, 0.42, 8.8, stone);
    cylinder(0.68, 2.18, x, 1.53, 8.8, stone);
    for (let flute = 0; flute < 22; flute++) {
      const a = flute / 22 * Math.PI * 2;
      cylinder(0.062, 2.1, x + Math.sin(a) * 0.66, 1.53, 8.8 + Math.cos(a) * 0.66, sill);
    }
    cylinder(0.74, 0.08, x, 2.66, 8.8, stone);
  }
  // Deep planted forecourt, brick walk, masonry gate piers, and black iron fence.
  for (const [x, w] of [[-1.9, 5.8], [4.6, 3.65]]) {
    box(w, 0.11, 4.6, x, 0.3, 6.43, soil);
    box(w, 0.09, 4.4, x, 0.38, 6.43, greens[1]);
    box(w, 0.18, 0.18, x, 0.42, 8.8, stone);
    box(w, 0.045, 0.045, x, 1.22, 7.25, dark, 0.005);
    for (let i = 0; i <= w / 0.25; i++) cylinder(0.014, 0.7, x - w / 2 + i * 0.25, 0.91, 7.25, dark);
  }
  for (const x of [0.85, 2.45]) {
    box(0.5, 1.85, 0.55, x, 1.25, 6.8, metal);
    box(0.57, 0.13, 0.62, x, 2.22, 6.8, metal);
  }
  box(0.25, 0.65, 3.7, -4.8, 0.65, 6.7, clayDark);
  box(0.34, 0.12, 3.8, -4.8, 1.01, 6.7, stone);
  box(0.11, 0.22, 14.8, -4.5, 0.77, -3.1, metal);
  for (let z = -10; z < 4; z += 1.8) box(0.1, 0.65, 0.1, -4.5, 0.57, z, metal);
  for (const x of [-4.25, 6]) cylinder(0.028, 7.1, x, 3.9, 6.15, metal);
  box(0.8, 0.08, 9.7, -4, 0.34, -1.75, soil);
  function leaves(x, y, z, scale, seed) {
    for (let i = 0; i < 5; i++) {
      const angle = (i + seed) * 2.4;
      const leaf = mesh(new THREE.IcosahedronGeometry(scale * (0.75 + i * 0.06), 1), greens[(i + seed) % 3], x + Math.cos(angle) * scale * 0.52, y + Math.sin(i * 1.7) * scale * 0.6, z + Math.sin(angle) * scale * 0.38);
      leaf.scale.set(1, 0.9, 0.75);
    }
  }
  for (let i = 0; i < 6; i++) leaves(-3.77, 0.61, -7.1 + i * 1.52, 0.23, i);
  for (let i = 0; i < 13; i++) leaves(2.63 + Math.sin(i * 0.8) * 0.13, 0.8 + i * 0.4, 3.32, 0.26, i);
  for (let i = 0; i < 7; i++) leaves(-3.52, 1 + i * 0.4, 1.15 + Math.sin(i) * 0.18, 0.28, i);
  for (let i = 0; i < 8; i++) leaves(-3.4 + i * 0.55, 0.55, 6.02, 0.25, i);
  for (let i = 0; i < 7; i++) leaves(2.8, 0.6 + i * 0.3, 5.4, 0.36, i);
  for (let i = 0; i < 7; i++) leaves(3.45 + i * 0.38, 0.57, 7.73, 0.28, i);
  leaves(4.93, 0.65, 3.2, 0.45, 1);
  leaves(monumentX, 1.99, monumentZ, 0.43, 1);
  // Flatten ivy against the masonry rather than making free-standing shrubs.
  for (let i = 0; i < 65; i++) {
    const y = 0.65 + (i % 10) * 0.48;
    const z = -0.6 + Math.sin(i * 2.4) * (1.65 - y * 0.15);
    const ivy = mesh(new THREE.IcosahedronGeometry(0.31, 1), greens[i % 3], -3.53, y, z);
    ivy.scale.set(0.28, 1, 1.2);
  }
  for (let i = 0; i < 7; i++) box(0.18, 0.23, 0.16, -3.65, 0.68, 0.2 + i * 0.3, metal);
  // The low ironwork is finer than the masonry, with no invented entrance lamps.
  for (const x of [0.72, 2.57]) {
    for (let i = 0; i < 4; i++) cylinder(0.025, 0.6, x, 0.93 + i * 0.06, 4.45 - i * 0.28, dark);
    beam([x, 1.25, 4.45], [x, 1.43, 3.6], 0.045, 0.045, dark);
  }
  // Repeating mortar uses one small texture, rather than oversized brick blocks.
  const brickCanvas = document.createElement('canvas');
  brickCanvas.width = 256;
  brickCanvas.height = 128;
  const paint = brickCanvas.getContext('2d');
  paint.fillStyle = '#c7b19a';
  paint.fillRect(0, 0, 256, 128);
  for (let row = 0; row < 2; row++) {
    for (let col = -1; col < 3; col++) {
      paint.fillStyle = row === 0 ? '#f2e3d6' : '#e8d7c5';
      paint.fillRect(col * 128 + row * 64 + 2, row * 64 + 2, 124, 60);
    }
  }
  const brickTexture = new THREE.CanvasTexture(brickCanvas);
  brickTexture.wrapS = THREE.RepeatWrapping;
  brickTexture.wrapT = THREE.RepeatWrapping;
  brickTexture.colorSpace = THREE.SRGBColorSpace;
  brickTexture.anisotropy = 4;
  for (const brick of [clay, clayLight, clayDark]) brick.map = brickTexture;

  // Bake transforms and merge each surface to keep a card-sized model inexpensive.
  building.updateMatrixWorld(true);
  const batches = new Map();
  const sections = new Map();
  function sectionFor(geometry) {
    if (!articulated) return 'building';
    geometry.computeBoundingBox();
    const center = geometry.boundingBox.getCenter(new THREE.Vector3());
    if (center.y < 0.5) return 'site';
    if (center.z > 7.8 && center.y > 0.65) return center.x < 0 ? 'north-column' : 'south-column';
    if (center.z > 3.6) return 'garden';
    if (center.y > 5.95) return 'roof';
    if (center.z < -8.25) return 'studio';
    if (center.z < -3.0) return 'courtyard';
    if (center.x > 2.8) return 'wing';
    return 'house';
  }
  building.traverse(object => {
    if (!object.isMesh) return;
    const geometry = object.geometry.clone().applyMatrix4(object.matrixWorld);
    if ([clay, clayLight, clayDark].includes(object.material)) {
      const positions = geometry.attributes.position;
      const normals = geometry.attributes.normal;
      const uv = geometry.attributes.uv;
      for (let i = 0; i < positions.count; i++) {
        const horizontal = Math.abs(normals.getX(i)) > 0.5 ? positions.getZ(i) : positions.getX(i);
        uv.setXY(i, horizontal * 1.4, positions.getY(i) * 2.6);
      }
    }
    const section = sectionFor(geometry);
    const key = `${section}:${object.material.uuid}`;
    const group = batches.get(key);
    if (group) group.geometries.push(geometry);
    else batches.set(key, { surface:object.material, section, geometries:[geometry] });
  });
  const result = new THREE.Group();
  result.name = building.name;
  result.userData = building.userData;
  for (const { surface, section, geometries } of batches.values()) {
    const merged = mergeGeometries(geometries.map(geometry => geometry.index ? geometry.toNonIndexed() : geometry));
    const part = new THREE.Mesh(mergeVertices(merged), surface);
    merged.dispose();
    part.castShadow = true;
    part.receiveShadow = true;
    if (articulated) {
      let assembly = sections.get(section);
      if (!assembly) {
        assembly = new THREE.Group();
        assembly.name = section;
        sections.set(section, assembly);
        result.add(assembly);
      }
      assembly.add(part);
    } else result.add(part);
    for (const geometry of geometries) geometry.dispose();
  }
  building.traverse(object => { if (object.isMesh) object.geometry.dispose(); });
  return result;
}
