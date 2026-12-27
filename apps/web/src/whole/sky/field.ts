/** The rocket as dots, and the two small programs that draw every dot. */
export type Rect = { x: number; y: number; w: number; h: number };
type Pt = [number, number, number, number, number, number];
type Rk = { pts: Pt[]; pitch: number; ring: (n: number, rad: number) => Pt[] };

const BODY =
  "M398 276 C377 296 358 320 359 340 C360 369 394 389 442 401 L425 439 C392 447 370 464 355 489 L331 538 L411 517 L408 536 L488 583 L507 569 L535 646 L569 516 L589 483 C620 501 650 518 679 514 C704 510 714 485 710 446 C697 468 687 479 672 477 C654 474 635 452 616 430 C626 391 635 350 636 309 C638 275 632 251 616 251 C580 252 526 282 472 351 L420 339 C384 331 383 305 398 276 Z M555 334 A38 38 0 1 0 555 410 A38 38 0 1 0 555 334 Z";
const TAU = Math.PI * 2;
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Sample the rocket's body at an exact count, with a puffed depth and a normal per dot. */
export function sampleRocket(count: number): Rk {
  const W = 420,
    H = 450,
    ox = 320,
    oy = 230,
    c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.translate(-ox, -oy);
  g.fill(new Path2D(BODY), "evenodd");
  const px = g.getImageData(0, 0, W, H).data,
    inside = (x: number, y: number) =>
      x >= 0 &&
      y >= 0 &&
      x < W &&
      y < H &&
      px[((y | 0) * W + (x | 0)) * 4 + 3]! > 120;
  const d = new Float32Array(W * H).fill(1e4);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!inside(x, y)) {
        d[y * W + x] = 0;
      }
    }
  }
  const R2 = 1.4142; // two-pass distance to the edge
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      d[i] = Math.min(
        d[i]!,
        d[i - 1]! + 1,
        d[i - W]! + 1,
        d[i - W - 1]! + R2,
        d[i - W + 1]! + R2,
      );
    }
  }
  for (let y = H - 2; y > 0; y--) {
    for (let x = W - 2; x > 0; x--) {
      const i = y * W + x;
      d[i] = Math.min(
        d[i]!,
        d[i + 1]! + 1,
        d[i + W]! + 1,
        d[i + W + 1]! + R2,
        d[i + W - 1]! + R2,
      );
    }
  }
  const zAt = (x: number, y: number) => {
    const v =
      Math.min(d[clamp(y | 0, 0, H - 1) * W + clamp(x | 0, 0, W - 1)]!, 58) /
      58;
    return Math.sqrt(1 - (1 - v) * (1 - v)) * 58;
  };
  const cx = 555 - ox,
    cy = 372 - oy,
    pts: Pt[] = [];
  let p = count < 1000 ? 24 : 6.5,
    best: [number, number][] = [];
  for (; p > 2; p *= 0.998) {
    best = [];
    let row = 0;
    for (let y = 2; y < H; y += p * 0.866, row++) {
      for (let x = 2 + ((row % 2) * p) / 2; x < W; x += p) {
        if (inside(x, y) && Math.hypot(x - cx, y - cy) > 60) {
          best.push([x, y]);
        }
      }
    }
    if (best.length >= count) {
      break;
    }
  }
  const r = rng(4);
  while (best.length > count) {
    best.splice((r() * best.length) | 0, 1);
  }
  const make = (x: number, y: number): Pt => {
    const z = zAt(x, y),
      e = 3;
    const nx = zAt(x - e, y) - zAt(x + e, y),
      ny = zAt(x, y - e) - zAt(x, y + e),
      nz = 2 * e;
    const l = Math.hypot(nx, ny, nz) || 1;
    return [x + ox - 530, y + oy - 450, z, nx / l, ny / l, nz / l];
  };
  for (const [x, y] of best) {
    pts.push(make(x, y));
  }
  const ring = (n: number, rad: number) =>
    Array.from({ length: n }, (_, i) => {
      const a = (i / n) * TAU;
      return make(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
    });
  return { pts, pitch: p, ring };
}

// ch.a: 0 solid, 1 outlined, 2 orb with a halo
export const VS = `#version 300 es
in vec2 p; in vec2 sa; in vec4 ch; uniform vec2 r; uniform float d; out vec4 c; out float s; out float m;
void main(){ gl_Position=vec4(p.x/r.x*2.-1.,1.-p.y/r.y*2.,0.,1.); m=ch.a; s=sa.x*(m>1.5?5.2:2.)*d+2.; gl_PointSize=s; c=vec4(ch.rgb,sa.y); }`;
export const FS = `#version 300 es
precision highp float; in vec4 c; in float s; in float m; out vec4 o;
void main(){ float q=length(gl_PointCoord-.5)*s; float R=s*.5-1.; float a;
 if(m>1.5){ float core=(s-2.)/5.2; float h=clamp(1.-(q-core)/(R-core),0.,1.); a=max(1.-smoothstep(core-.7,core+.7,q), h*h*.42); }
 else { a=1.-smoothstep(R-.7,R+.7,q); if(m>.5){ float w=max(1.3,s*.11); a*=mix(.14,1.,smoothstep(R-w-.7,R-w+.7,q)); } }
 o=vec4(c.rgb,1.)*c.a*a; }`;
