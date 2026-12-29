// One place, two layers. The city is every record we hold, one dot each. In front of it, your own thing, drawn in dots.
import { paint } from "../paint";

import { FS, sampleRocket, VS, type Rect } from "./field";

/** How many dots draw the one thing in front. */
const DOTS = 4726;
type V3 = [number, number, number];
export type Rec = "job" | "event" | "program" | "place";
export type Tower = {
  key: string;
  ids: number[];
  x: number;
  w: number;
  top: number;
  n: number;
};
export type City = {
  kind: Rec;
  groups: { key: string; ids: number[] }[];
  id: string;
  /** keep the order given, one column a step, empty ones too */ flat?: boolean;
};
export type Body = {
  id: string;
  path?: string;
  parts: { id: string; on: boolean }[];
};
export type View = {
  body: Body;
  rect: Rect;
  slow?: boolean;
  hide?: boolean;
  hot?: string | null;
  city: City;
  lift: number;
  ground: number;
  dim: number;
  lit?: Set<string> | null;
  spot?: string | null;
  pan?: boolean;
  cx?: number;
  pickT?: string | null;
};
const TAU = Math.PI * 2,
  clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v),
  ease = (u: number) => {
    const v = clamp(u);
    return v * v * (3 - 2 * v);
  },
  out3 = (u: number) => 1 - Math.pow(1 - clamp(u), 3);
/** One blue: what lights up is a brighter sky, never a second colour. */
const SUN: V3 = [0.66, 0.9, 1];
/** the fire: its colour where it dies out, and what the hot end adds */
const FIRE: [V3, V3] = [
  [0.25, 0.55, 1],
  [0.65, 0.43, 0],
];
/** On a white page every dot is the one action blue. */
const DAY: V3 = [0, 0.44, 0.95];
const RC: Record<Rec, V3> = {
  job: [0.62, 0.78, 1],
  event: [0.72, 0.87, 1],
  program: [0.66, 0.8, 1],
  place: [0.55, 0.94, 0.77],
};
/** Where the logo's three flames meet the tail, from the rocket's middle. */
export const JETS: readonly (readonly [number, number])[] = [
  [-118, 84],
  [-88, 103],
  [-55, 122],
];
/** Straight back from the nose, one unit long. */
export const AFT: readonly [number, number] = [-0.478, 0.878];
const FLAME_DOTS = 900;
const rng = (s: number) => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
type Shape = { pts: number[][]; cen: V3 }; // x, y (up), z, normal, height 0..1, across 0..1

/** Any filled icon, made solid: a front, a back and the edge between them. */
export function solid(path: string, n: number): Shape {
  const S = 256,
    c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.fill(new Path2D(path));
  const im = g.getImageData(0, 0, S, S).data,
    on = (x: number, y: number) =>
      x >= 0 && y >= 0 && x < S && y < S && im[(y * S + x) * 4 + 3]! > 120,
    r = rng(41);
  let area = 0;
  const rim: [number, number, number, number][] = [];
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      if (on(x, y)) {
        area++;
        if (!(on(x - 1, y) && on(x + 1, y) && on(x, y - 1) && on(x, y + 1))) {
          let nx = 0,
            ny = 0;
          for (let j = -3; j <= 3; j++) {
            for (let i = -3; i <= 3; i++) {
              if (!on(x + i, y + j)) {
                nx += i;
                ny += j;
              }
            }
          }
          const l = Math.hypot(nx, ny) || 1;
          rim.push([x, y, nx / l, ny / l]);
        }
      }
    }
  }
  const D = 17,
    pts: number[][] = [],
    face = n * 0.39,
    step = Math.sqrt(area / face),
    K = 1.72;
  for (const side of [1, -1]) {
    let row = 0;
    for (let y = side > 0 ? 0 : step / 2; y < S; y += step * 0.866, row++) {
      for (let x = (row % 2) * step * 0.5; x < S; x += step) {
        const X = x + (r() - 0.5) * step * 0.25,
          Y = y + (r() - 0.5) * step * 0.25;
        if (on(Math.round(X), Math.round(Y))) {
          pts.push([
            (X - 128) * K,
            (128 - Y) * K,
            side * D,
            0,
            0,
            side,
            1 - Y / S,
            X / S,
          ]);
        }
      }
    }
  }
  for (let i = pts.length; i < n; i++) {
    const q = rim[Math.floor(r() * rim.length)] || [128, 128, 0, 0];
    pts.push([
      (q[0] - 128) * K,
      (128 - q[1]) * K,
      (r() * 2 - 1) * D,
      q[2],
      -q[3],
      0,
      1 - q[1] / S,
      q[0] / S,
    ]);
  }
  const p = pts.slice(0, n);
  for (let i = p.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [p[i], p[j]] = [p[j]!, p[i]!];
  }
  return { pts: p, cen: [0, 0, 0] };
}

export class World {
  W = 1;
  H = 1;
  dpr = 1;
  yaw = 0;
  pan = 0;
  towers: Tower[] = [];
  sp = 6;
  width = 0;
  private vy = 0;
  private drag = false;
  private px = 0;
  private vp = 0;
  private moved = 0;
  private g: WebGL2RenderingContext | null = null;
  private vb: WebGLBuffer | null = null;
  private ur: WebGLUniformLocation | null = null;
  private ud: WebGLUniformLocation | null = null;
  private n: number;
  private nc: number;
  private N: number;
  private buf: Float32Array;
  private r: Float32Array;
  private rocket: number[][];
  private cen: Record<string, V3> = {};
  private drawings = new Map<string, Shape>();
  private snap: Float32Array;
  private cur: Float32Array;
  private began = -99;
  private dur = 1.4;
  private R: Rect = { x: 0, y: 0, w: 1, h: 1 };
  private v: View | null = null;
  private seg: Uint8Array;
  private segs: string[] = [];
  private done: Record<string, number> = {};
  private flew: Record<string, number> = {};
  private glow: Record<string, number> = {};
  private c: Float32Array;
  private ct: Float32Array;
  private off: Record<Rec, number>;
  private kinds: Rec[] = ["job", "event", "program", "place"];
  private cityId = "";
  private lift = 0;
  private ground = 0;
  private dim = 1;
  private litU = 0;
  private mid = 0;
  private litSet: Set<string> | null = null;
  private fresh: Uint8Array;
  private t = 0;
  private pickSet: Set<number> | null = null;
  private pickId = -1;
  private pickKey: string | null = null;
  private last = 0;
  private raf = 0;
  private resting = false;
  private loop: (t: number) => void = () => undefined;
  private still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  tap: ((tower: Tower | null) => void) | null = null;
  onPan: ((x: number) => void) | null = null;

  constructor(
    private cv: HTMLCanvasElement,
    private counts: Record<Rec, number>,
    isNew: (i: number) => boolean,
    /** The ground it is drawn on: home's night, or a white page. */
    private on: "night" | "white" = "night",
  ) {
    this.n = DOTS;
    this.nc = counts.job + counts.event + counts.program + counts.place;
    this.N = this.n + this.nc + 1300;
    this.buf = new Float32Array(this.N * 8);
    const r = rng(716);
    this.r = Float32Array.from({ length: this.N * 3 }, r);
    this.seg = new Uint8Array(this.n);
    this.off = {
      job: 0,
      event: counts.job,
      program: counts.job + counts.event,
      place: counts.job + counts.event + counts.program,
    };
    this.c = new Float32Array(this.nc * 4);
    this.ct = new Float32Array(this.nc * 4);
    this.fresh = Uint8Array.from({ length: counts.job }, (_, i) =>
      isNew(i) ? 1 : 0,
    );
    const pts = sampleRocket(this.n).pts,
      ix = pts.map((_, i) => i);
    for (let i = ix.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [ix[i], ix[j]] = [ix[j]!, ix[i]!];
    }
    this.rocket = ix.map((i) => [...pts[i]!]);
    this.snap = new Float32Array(this.n * 7);
    this.cur = new Float32Array(this.n * 7);
    cv.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      this.g = null;
    });
    cv.addEventListener("webglcontextrestored", () => this.gl());
    this.gl();
    cv.addEventListener("pointerdown", (e) => {
      this.drag = true;
      this.px = e.clientX;
      this.moved = 0;
      cv.setPointerCapture(e.pointerId);
    });
    const up = (e: PointerEvent) => {
      if (
        this.drag &&
        this.moved < 6 &&
        e.type === "pointerup" &&
        this.v?.pan
      ) {
        const q = cv.getBoundingClientRect();
        this.tap?.(this.at(e.clientX - q.left, e.clientY - q.top));
      }
      this.drag = false;
    };
    cv.addEventListener("pointerup", up);
    cv.addEventListener("pointercancel", up);
    cv.addEventListener("pointermove", (e) => {
      if (!this.drag) {
        return;
      }
      const d = e.clientX - this.px;
      this.px = e.clientX;
      this.moved += Math.abs(d);
      if (this.v?.pan) {
        this.vp = -d;
        this.slide(-d);
      } else {
        this.vy = d * 0.008;
        this.yaw += this.vy;
      }
    });
    cv.addEventListener(
      "wheel",
      (e) => {
        if (this.v?.pan) {
          e.preventDefault();
          this.slide(
            Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY,
          );
        }
      },
      { passive: false },
    );
    const loop = (t: number) => {
      this.raf = this.resting ? 0 : window.requestAnimationFrame(loop);
      const dt = Math.min(0.05, (t - this.last) / 1000 || 0.016);
      this.last = t;
      if (this.v) {
        this.frame(dt);
      }
    };
    this.loop = loop;
    this.raf = window.requestAnimationFrame(loop);
  }
  /** Nobody can see it: draw nothing until somebody can. */
  rest(on: boolean) {
    this.resting = on;
    if (!on && !this.raf) {
      this.raf = window.requestAnimationFrame(this.loop);
    }
  }
  stop() {
    window.cancelAnimationFrame(this.raf);
  }
  private gl() {
    const g = (this.g = this.cv.getContext("webgl2", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
    }));
    if (!g) {
      return;
    }
    const p = g.createProgram();
    for (const [t, s] of [
      [g.VERTEX_SHADER, VS],
      [g.FRAGMENT_SHADER, FS],
    ] as const) {
      const o = g.createShader(t)!;
      g.shaderSource(o, s);
      g.compileShader(o);
      g.attachShader(p, o);
    }
    g.linkProgram(p);
    g.useProgram(p);
    this.vb = g.createBuffer();
    g.bindBuffer(g.ARRAY_BUFFER, this.vb);
    g.bufferData(g.ARRAY_BUFFER, this.buf.byteLength, g.DYNAMIC_DRAW);
    for (const [name, size, at] of [
      ["p", 2, 0],
      ["sa", 2, 8],
      ["ch", 4, 16],
    ] as const) {
      const l = g.getAttribLocation(p, name);
      g.enableVertexAttribArray(l);
      g.vertexAttribPointer(l, size, g.FLOAT, false, 32, at);
    }
    this.ur = g.getUniformLocation(p, "r");
    this.ud = g.getUniformLocation(p, "d");
    g.enable(g.BLEND);
    g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
    g.viewport(0, 0, this.cv.width, this.cv.height);
  }
  size(w: number, h: number) {
    if (w === this.W && h === this.H) {
      return;
    }
    this.W = w;
    this.H = h;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.cv.width = Math.round(w * this.dpr);
    this.cv.height = Math.round(h * this.dpr);
    this.g?.viewport(0, 0, this.cv.width, this.cv.height);
    this.cityId = "";
  }
  private slide(d: number) {
    const max = Math.max(0, (this.width - this.W) / 2 + 40);
    this.pan = clamp(this.pan + d, -max, max);
    this.onPan?.(this.pan);
  }

  set(v: View) {
    const old = this.v;
    this.v = v;
    if (!old) {
      this.R = { ...v.rect };
      this.lift = v.lift;
      this.ground = v.ground;
      this.dim = v.dim;
      for (const p of v.body.parts) {
        this.done[v.body.id + p.id] = p.on ? 1 : 0;
      }
      this.began = -99;
    } else if (old.body.id !== v.body.id) {
      this.snap.set(this.cur);
      this.began = this.t;
      this.dur = v.slow ? 4.6 : 1.5;
      if (v.slow) {
        this.yaw = 0;
      }
      if (old.hide || old.rect.x > this.W || old.rect.y < -this.H * 0.3) {
        this.R = { ...v.rect };
      }
      for (const p of v.body.parts) {
        this.done[v.body.id + p.id] = p.on ? 1 : 0;
      }
    }
    // which yellow piece each dot belongs to
    if (
      v.body.id !== old?.body.id ||
      v.body.parts.length !== this.segs.length
    ) {
      if (v.body.path) {
        if (!this.drawings.has(v.body.path)) {
          this.drawings.set(v.body.path, solid(v.body.path, this.n));
        }
        const k = v.body.parts.length,
          P = this.drawings.get(v.body.path)!.pts;
        this.segs = v.body.parts.map((p) => p.id);
        const sum: number[][] = v.body.parts.map(() => [0, 0, 0, 0]);
        for (let i = 0; i < this.n; i++) {
          const q = P[i]!,
            a = ((Math.atan2(q[1]!, q[0]!) + TAU * 1.25) % TAU) / TAU,
            s =
              k && Math.hypot(q[0]!, q[1]!) > 62
                ? Math.min(k - 1, Math.floor(a * k * 1.7))
                : 255,
            on = k && s < k && a * k * 1.7 < k ? s : 255;
          this.seg[i] = on;
          if (on < 255) {
            const m = sum[on]!;
            m[0]! += q[0]!;
            m[1]! += q[1]!;
            m[2]! += q[2]!;
            m[3]!++;
          }
        }
        sum.forEach((m, i) => {
          this.cen[v.body.id + this.segs[i]] = m[3]
            ? [m[0]! / m[3], m[1]! / m[3], m[2]! / m[3]]
            : [0, 0, 0];
        });
      } else {
        this.segs = v.body.parts.map((p) => p.id);
      }
    }
    if (v.city.id !== this.cityId) {
      this.cityId = v.city.id;
      this.build(v.city, !old);
    }
  }
  /** Biggest in the middle, so it reads as a skyline. Each dot is one record. */
  private build(c: City, now: boolean) {
    const gs = [...c.groups]
        .filter((g) => g.ids.length)
        .sort((a, b) => b.ids.length - a.ids.length),
      byDay = c.kind === "event",
      cols = (n: number) =>
        byDay
          ? 3
          : n >= 8
            ? clamp(Math.round(Math.sqrt(n * 0.42)), 3, 14)
            : n <= 2
              ? n
              : 3,
      most = Math.max(
        1,
        ...gs.map((g) => Math.ceil(g.ids.length / cols(g.ids.length))),
      ),
      few = gs.reduce((n, g) => n + cols(g.ids.length) + 1.6, 0);
    const sp = (this.sp = clamp(
        Math.min(
          (this.H * 0.44) / most,
          few < 160 ? (this.W * (this.W < 900 ? 0.9 : 0.56)) / few : 99,
        ),
        4.6,
        few < 30 ? 30 : few < 60 ? 15 : 9,
      )),
      order: typeof gs = [];
    if (byDay) {
      order.push(...gs.sort((a, b) => a.key.localeCompare(b.key)));
    } else {
      gs.forEach((g, i) => (i % 2 ? order.unshift(g) : order.push(g)));
    }
    this.width = order.reduce((n, g) => n + (cols(g.ids.length) + 1.6) * sp, 0);
    let x = byDay && this.width > this.W ? -this.W / 2 + 40 : -this.width / 2;
    this.pan = 0;
    this.onPan?.(0);
    this.towers = [];
    const T = this.ct,
      base = this.off[c.kind];
    for (const k of this.kinds) {
      for (let i = 0; i < this.counts[k]; i++) {
        const o = (this.off[k] + i) * 4,
          a = this.r[(this.n + this.off[k] + i) * 3]!,
          b = this.r[(this.n + this.off[k] + i) * 3 + 1]!;
        if (k === c.kind) {
          T[o] = (a - 0.5) * this.W * 1.6;
          T[o + 1] = 30 + b * 40;
          T[o + 2] = 0;
          T[o + 3] = 0;
        } else if (k === "event") {
          T[o] = (a - 0.5) * this.W * 1.1;
          T[o + 1] = -this.H * (0.34 + Math.pow(b, 0.8) * 0.62);
          T[o + 2] = 0.9;
          T[o + 3] = 0.5;
        } else if (k === "job") {
          T[o] = (a - 0.5) * this.W * 1.6;
          T[o + 1] = 6 + b * b * this.H * 0.2;
          T[o + 2] = 0.8;
          T[o + 3] = 0.16;
        } else {
          T[o] = (a - 0.5) * this.W * 0.94;
          T[o + 1] = 16 + b * Math.max(24, this.H * 0.07);
          T[o + 2] = k === "program" ? 2.6 : 2.1;
          T[o + 3] = 0.95;
        }
      }
    }
    if (c.flat) {
      const w = this.W < 700 ? 2 : 4,
        z =
          (this.W * (this.W < 700 ? 0.92 : 0.94)) /
          (c.groups.length * (w + 0.7)),
        y = Math.min(
          z,
          (this.H * (this.W < 700 ? 0.36 : 0.48)) /
            Math.max(1, ...c.groups.map((g) => Math.ceil(g.ids.length / w))),
        );
      this.width = 0;
      this.towers = c.groups.map((g, k) => {
        const x0 = (k - c.groups.length / 2) * (w + 0.7) * z;
        g.ids.forEach((id, i) => {
          const o = (base + id) * 4;
          T[o] = x0 + ((i % w) + 0.85) * z;
          T[o + 1] = -(Math.floor(i / w) + 0.5) * y;
          T[o + 2] = Math.max(0.85, Math.min(2.6, Math.min(z, y * 1.5) * 0.33));
          T[o + 3] = 0.92;
        });
        return {
          key: g.key,
          ids: g.ids,
          x: x0 + ((w + 0.7) * z) / 2,
          w: (w + 0.7) * z,
          top: Math.ceil(g.ids.length / w) * y,
          n: g.ids.length,
        };
      });
    } else {
      for (const g of order) {
        const n = g.ids.length,
          w = cols(n),
          rows = Math.ceil(n / w);
        g.ids.forEach((id, i) => {
          const o = (base + id) * 4,
            row = Math.floor(i / w),
            last = row === rows - 1,
            short = last ? (w - (n - row * w)) / 2 : 0;
          T[o] = x + ((i % w) + short + 0.5) * sp;
          T[o + 1] = -(row + 0.5) * sp;
          T[o + 2] = sp * 0.31;
          T[o + 3] = 0.9;
        });
        this.towers.push({
          key: g.key,
          ids: g.ids,
          x: x + (w * sp) / 2,
          w: w * sp,
          top: rows * sp,
          n,
        });
        x += (w + 1.6) * sp;
      }
    }
    if (now || this.still) {
      this.c.set(T);
    }
  }
  private at(px: number, py: number): Tower | null {
    const x = px - this.mid + this.pan,
      y = (this.ground - py) / (this.lift || 1);
    let best: Tower | null = null,
      d = 14;
    for (const t of this.towers) {
      const e = Math.max(0, Math.abs(x - t.x) - t.w / 2);
      if (y > -30 && y < t.top + 40 && e < d) {
        d = e;
        best = t;
      }
    }
    return best;
  }
  /** This part flies in and locks. */
  ship(part: string) {
    if (this.v) {
      this.flew[this.v.body.id + part] = this.t;
    }
  }
  progress() {
    return this.still ? 1 : clamp((this.t - this.began) / this.dur);
  }

  private cam(
    x: number,
    y: number,
    z: number,
    yaw: number,
    pitch: number,
    k: number,
    cx: number,
    cy: number,
  ): V3 {
    const a = x * Math.cos(yaw) + z * Math.sin(yaw),
      b = -x * Math.sin(yaw) + z * Math.cos(yaw),
      v = y * Math.cos(pitch) - b * Math.sin(pitch),
      d = y * Math.sin(pitch) + b * Math.cos(pitch),
      f = 1100 / (1100 - d);
    return [cx + a * k * f, cy - v * k * f, d];
  }
  private view() {
    const R = this.R,
      still = this.still;
    return {
      k: Math.min(R.w / 430, R.h / 430),
      cx: R.x + R.w / 2,
      cy: R.y + R.h / 2,
      yaw: this.yaw - 0.42 + (still ? 0 : Math.sin(this.t * 0.22) * 0.3),
      pitch: 0.12,
    };
  }
  private frame(dt: number) {
    this.t += dt;
    const v = this.v!,
      { t, still } = this,
      B = this.buf,
      id = v.body.id,
      kind = id === "rocket" ? 0 : 1;
    if (!this.drag) {
      this.yaw += this.vy;
      this.vy *= 0.94;
      if (Math.abs(this.vy) < 0.0005) {
        this.yaw += (Math.round(this.yaw / TAU) * TAU - this.yaw) * dt * 0.5;
      }
      if (Math.abs(this.vp) > 0.2) {
        this.slide(this.vp);
        this.vp *= 0.94;
      }
    }
    const e = still ? 1 : 1 - Math.exp(-dt * 5);
    for (const k of ["x", "y", "w", "h"] as const) {
      this.R[k] += (v.rect[k] - this.R[k]) * e;
    }
    this.lift += (v.lift - this.lift) * e;
    this.ground += (v.ground - this.ground) * e;
    this.dim += (v.dim - this.dim) * e;
    for (const p of v.body.parts) {
      const q = id + p.id,
        on = p.on ? 1 : 0,
        was = this.done[q] ?? on;
      this.done[q] = still ? on : was + (on - was) * (1 - Math.exp(-dt * 2.2));
      const h = v.hot === p.id ? 1 : 0;
      this.glow[q] =
        (this.glow[q] || 0) +
        (h - (this.glow[q] || 0)) * (1 - Math.exp(-dt * 7));
    }
    const cam = this.view(),
      k = cam.k,
      any = Math.max(0, ...v.body.parts.map((p) => this.glow[id + p.id] || 0)),
      R = this.R,
      rk = Math.min(R.w / 420, R.h / 470),
      rx = R.x + R.w / 2,
      ry = R.y + R.h * 0.47,
      ra = Math.sin(t * 0.3) * 0.28 + this.yaw,
      rc = Math.cos(ra),
      rs = Math.sin(ra),
      M = still ? 1 : clamp((t - this.began) / this.dur),
      C = this.cur,
      S0 = this.snap,
      shape = kind === 1 ? this.drawings.get(v.body.path!)!.pts : null,
      dsz = clamp(k * 1.5, 1.05, 2.7);
    const put = (
      o: number,
      x: number,
      y: number,
      s: number,
      a: number,
      r: number,
      g: number,
      b: number,
      look = 0,
    ) => {
      o *= 8;
      B[o] = x;
      B[o + 1] = y;
      B[o + 2] = s;
      B[o + 3] = a;
      B[o + 4] = r;
      B[o + 5] = g;
      B[o + 6] = b;
      B[o + 7] = look;
    };
    if ((v.pickT ?? null) !== this.pickKey) {
      this.pickKey = v.pickT ?? null;
      const w = this.towers.find((q) => q.key === this.pickKey);
      this.pickSet = w ? new Set(w.ids) : null;
      this.pickId = w ? 1 : -1;
    }
    // the city, behind
    const lit = v.lit || null;
    if (lit) {
      this.litSet = lit;
    }
    this.litU += ((lit ? 1 : 0) - this.litU) * (1 - Math.exp(-dt * 4));
    this.mid += ((v.cx ?? this.W / 2) - this.mid) * (this.mid ? e : 1);
    const mid = this.mid,
      ck = v.city.kind;
    for (const kd of this.kinds) {
      const f = this.off[kd],
        col = RC[kd];
      for (let i = 0; i < this.counts[kd]; i++) {
        const j = f + i,
          o = j * 4,
          ri = (this.n + j) * 3,
          r0 = this.r[ri]!,
          r1 = this.r[ri + 1]!,
          r2 = this.r[ri + 2]!,
          sp = still ? 1 : 1 - Math.exp(-dt * (2.2 + r0 * 4));
        for (let q = 0; q < 4; q++) {
          this.c[o + q]! += (this.ct[o + q]! - this.c[o + q]!) * sp;
        }
        const up = this.c[o + 1]!,
          tw = still
            ? 0.8
            : 0.62 + 0.38 * Math.sin(t * (0.4 + r2 * 1.1) + r1 * 40),
          own = kd === ck,
          x =
            mid +
            this.c[o]! -
            (own
              ? this.pan
              : kd === "event"
                ? this.pan * 0.12
                : this.pan * 0.4),
          isLit = this.litU > 0.01 && this.litSet?.has(kd.charAt(0) + i),
          hot = v.spot === kd.charAt(0) + i;
        let a = this.c[o + 3]! * tw * this.dim,
          s = this.c[o + 2]!,
          r = col[0],
          g = col[1],
          b = col[2];
        const y =
          this.ground +
          (up < 0 ? up * (kd === "event" && !own ? 1 : this.lift) : up);
        if (own && kd === "job") {
          const w = 0.3 + r2 * 0.7;
          a *= 0.35 + w * 0.65;
          r += (1 - r) * w * 0.6;
          g += (1 - g) * w * 0.55;
          b = 1;
          if (this.fresh[i]) {
            r = SUN[0];
            g = SUN[1] + 0.02;
            b = SUN[2] + 0.06;
            a = Math.max(a, 0.9 * this.dim);
          }
        }
        if (own && kd === "event") {
          a = Math.max(a, 0.8 * this.dim);
        }
        if (this.litU > 0.01) {
          if (isLit) {
            a += (0.98 * tw - a) * this.litU;
            s = Math.max(s, 1.7) * (1 + 0.35 * this.litU);
            r += (SUN[0] - r) * this.litU;
            g += (SUN[1] - g) * this.litU;
            b += (SUN[2] - b) * this.litU;
          } else {
            a *= 1 - 0.45 * this.litU;
          }
        }
        if (isLit) {
          a *= Math.min(1, this.dim * 2);
        }
        if (this.on === "white") {
          [r, g, b] = DAY;
          a = own ? Math.min(1, a * 1.15) : 0;
        }
        if (own && up < 0 && this.pickId >= 0 && !this.pickSet!.has(i)) {
          a *= 0.34;
        }
        put(
          j,
          x,
          y,
          hot ? 3.4 : s,
          hot ? 1 : x < -20 || x > this.W + 20 ? 0 : a,
          r,
          g,
          b,
          hot || (own ? 0 : kd === "program" || kd === "place") ? 2 : 0,
        );
      }
    }
    // your thing, in front
    const z0 = this.nc;
    for (let i = 0; i < this.n; i++) {
      const r0 = this.r[i * 3]!,
        r1 = this.r[i * 3 + 1]!,
        r2 = this.r[i * 3 + 2]!;
      let X = 0,
        Y = 0,
        S = 1,
        A = 0,
        c0 = 1,
        c1 = 1,
        c2 = 1,
        pk = "";
      if (kind === 0) {
        const p = this.rocket[i]!,
          nz = -p[3]! * rs + p[5]! * rc;
        X = rx + (p[0]! * rc + p[2]! * rs) * rk;
        Y = ry + p[1]! * rk + (still ? 0 : Math.sin(t * 0.8) * 5);
        A = 0.25 + clamp(nz * 0.8 + 0.2) * 0.75;
        S = clamp(rk * 2.1, 1.2, 2.6);
      } else {
        const w = shape![i]!,
          sg = this.seg[i]!,
          q = w[6]!,
          base: V3 = [0.66 + q * 0.34, 0.8 + q * 0.2, 1];
        pk = sg < 255 ? this.segs[sg] || "" : "";
        const on = pk ? (this.done[id + pk] ?? 1) : 1,
          F = this.flew[id + pk],
          f = F === undefined || still ? 1 : out3((t - F - r0 * 0.55) / 1.1),
          far = (1 - f) * 420,
          P = this.cam(
            w[0]! + (r1 - 0.5) * far * 2,
            w[1]! + (0.4 + r2) * far,
            w[2]! + (r0 - 0.5) * far * 2,
            cam.yaw,
            cam.pitch,
            k,
            cam.cx,
            cam.cy,
          ),
          nz =
            (-w[3]! * Math.sin(cam.yaw) + w[5]! * Math.cos(cam.yaw)) *
              Math.cos(cam.pitch) +
            w[4]! * Math.sin(cam.pitch),
          flat = !w[3] && !w[4] && !w[5],
          l = flat ? 0.9 : nz > 0 ? 0.4 + nz * 0.6 : 0.1;
        const h = this.glow[id + pk] || 0,
          flash =
            F === undefined ? 0 : Math.exp(-Math.max(0, t - F - 1.1) * 1.6) * f,
          tw = still ? 1 : 0.8 + 0.2 * Math.sin(t * 2 + r1 * TAU),
          y = clamp(1 - on + flash * 0.6);
        X = P[0];
        Y = P[1] + (still ? 0 : Math.sin(t * 0.8) * 5);
        S = dsz * (1 + h * 0.22 + flash * 0.7);
        A = clamp(
          l *
            (on + (1 - on) * (0.62 + h * 0.38) * tw) *
            (1 - any * (1 - h) * 0.35) +
            flash * 0.5,
        );
        c0 = base[0] + (SUN[0] - base[0]) * y;
        c1 = base[1] + (SUN[1] - base[1]) * y;
        c2 = base[2] + (SUN[2] - base[2]) * y;
      }
      if (M < 1) {
        const q =
            this.dur > 3
              ? ease((M * this.dur - r0 * 0.6) / 1.1)
              : ease(M * 1.6 - r0 * 0.6),
          o = i * 7,
          u = 1 - q,
          arc = Math.sin(q * Math.PI);
        X = S0[o]! * u + X * q + (r1 - 0.5) * arc * 260;
        Y = S0[o + 1]! * u + Y * q + (r2 - 0.5) * arc * 220;
        S = S0[o + 2]! * u + S * q;
        A = S0[o + 3]! * u + A * q;
        c0 = S0[o + 4]! * u + c0 * q;
        c1 = S0[o + 5]! * u + c1 * q;
        c2 = S0[o + 6]! * u + c2 * q;
      }
      const o = i * 7;
      C[o] = X;
      C[o + 1] = Y;
      C[o + 2] = S;
      C[o + 3] = A;
      C[o + 4] = c0;
      C[o + 5] = c1;
      C[o + 6] = c2;
      put(z0 + i, X, Y, S, v.hide ? 0 : A, c0, c1, c2);
    }
    // spare dots: fire under the rocket
    let at = z0 + this.n;
    const fire = kind === 0 && !v.hide ? ease(M * 1.4 - 0.3) : 0,
      f0 = at;
    for (; at < this.N; at++) {
      const i = at * 3,
        r0 = this.r[i]!,
        r1 = this.r[i + 1]!,
        r2 = this.r[i + 2]!,
        u = (r0 + (still ? 0 : t * (0.45 + r2 * 0.5))) % 1;
      if (fire > 0.01 && at - f0 < FLAME_DOTS) {
        // Each jet starts on the tail and leaves along the rocket's own line,
        // turning and bobbing with it.
        const [jx, jy] = JETS[(at - f0) % JETS.length]!,
          along = u * 215,
          wide = (r1 - 0.5) * (13 + u * 34) * (1 - u * 0.45),
          x = jx + AFT[0] * along - AFT[1] * wide,
          y = jy + AFT[1] * along + AFT[0] * wide,
          z = (r2 - 0.5) * (18 + u * 20);
        put(
          at,
          rx + (x * rc + z * rs) * rk,
          ry + y * rk + (still ? 0 : Math.sin(t * 0.8) * 5),
          (3.4 - u * 2.1) * clamp(rk, 0.6, 1.3),
          (1 - u) * 0.95 * fire,
          FIRE[0][0] + (1 - u) * FIRE[1][0],
          FIRE[0][1] + (1 - u) * FIRE[1][1],
          FIRE[0][2] + (1 - u) * FIRE[1][2],
        );
      } else {
        put(at, 0, 0, 0, 0, 0, 0, 0);
      }
    }
    const g = this.g;
    if (!g) {
      return;
    }
    g.clearColor(0, 0, 0, 0);
    g.clear(g.COLOR_BUFFER_BIT);
    g.uniform2f(this.ur, this.W, this.H);
    g.uniform1f(this.ud, this.dpr);
    g.bufferSubData(g.ARRAY_BUFFER, 0, B);
    g.drawArrays(g.POINTS, 0, this.N);
  }
  /** The same thing in ink, for a page you hand to somebody. */
  draw(
    c: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    body: Body,
  ) {
    const k = Math.min(w, h) / 420,
      pts = (this.drawings.get(body.path!) || solid(body.path!, this.n)).pts,
      a: [number, number, number, number][] = [];
    for (const q of pts) {
      const P = this.cam(
          q[0]!,
          q[1]!,
          q[2]!,
          -0.42,
          0.2,
          k,
          x + w / 2,
          y + h / 2,
        ),
        nz =
          (q[3]! * Math.sin(0.42) + q[5]! * Math.cos(0.42)) * Math.cos(0.2) +
          q[4]! * Math.sin(0.2);
      a.push([P[0], P[1], P[2], nz > 0 ? 0.42 + nz * 0.58 : 0.08]);
    }
    a.sort((p, q) => p[2] - q[2]);
    c.fillStyle = paint("--sky-blue-37");
    for (const [px, py, , al] of a) {
      c.globalAlpha = al;
      c.beginPath();
      c.arc(px, py, k * 1.75, 0, TAU);
      c.fill();
    }
    c.globalAlpha = 1;
  }
}
