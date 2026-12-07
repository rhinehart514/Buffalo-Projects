#!/usr/bin/env node
/**
 * Traces the brand rocket (public/brand/buffalo-projects-rocket.svg) into the
 * dot grids BuffaloMark draws. Each dot's value is how much of its cell the
 * rocket covers, so curves keep their shape as dots shrink at the edges.
 *
 *   node scripts/build-brand-dots.mjs          writes src/components/ui/buffaloMarkDots.ts
 *   node scripts/build-brand-dots.mjs --check  fails if that file is stale
 *
 * Change the rocket SVG, run this, and every mark follows.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import prettier from "prettier";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE = join(root, "public/brand/buffalo-projects-rocket.svg");
const TARGET = join(root, "src/components/ui/buffaloMarkDots.ts");

/** Dots across, per BuffaloMark size: sm 20px, md 32px, lg 64px. */
export const GRIDS = [12, 16, 32];
const SAMPLES = 4;
const MIN_COVER = 0.12;

/** Flattens one SVG path (M, L, C, A, Z; absolute or relative) to polygons. */
export function polygons(d) {
  const tokens = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e-?\d+)?/g) ?? [];
  const out = [];
  let current = [];
  let x = 0;
  let y = 0;
  let startX = 0;
  let startY = 0;
  let command = "";
  let i = 0;
  const num = () => Number(tokens[i++]);
  while (i < tokens.length) {
    if (/[a-zA-Z]/.test(tokens[i])) command = tokens[i++];
    const relative = command === command.toLowerCase();
    switch (command.toUpperCase()) {
      case "M": {
        if (current.length) out.push(current);
        const [a, b] = [num(), num()];
        x = relative ? x + a : a;
        y = relative ? y + b : b;
        startX = x;
        startY = y;
        current = [[x, y]];
        command = relative ? "l" : "L";
        break;
      }
      case "L": {
        const [a, b] = [num(), num()];
        x = relative ? x + a : a;
        y = relative ? y + b : b;
        current.push([x, y]);
        break;
      }
      case "C": {
        const v = [num(), num(), num(), num(), num(), num()];
        if (relative)
          for (let k = 0; k < 6; k += 2) ((v[k] += x), (v[k + 1] += y));
        for (let k = 1; k <= 16; k++) {
          const t = k / 16;
          const u = 1 - t;
          current.push([
            u ** 3 * x +
              3 * u * u * t * v[0] +
              3 * u * t * t * v[2] +
              t ** 3 * v[4],
            u ** 3 * y +
              3 * u * u * t * v[1] +
              3 * u * t * t * v[3] +
              t ** 3 * v[5],
          ]);
        }
        x = v[4];
        y = v[5];
        break;
      }
      case "A": {
        const [rx, ry, , large, sweep] = [num(), num(), num(), num(), num()];
        let [ex, ey] = [num(), num()];
        if (relative) ((ex += x), (ey += y));
        current.push(...arc(x, y, rx, ry, large, sweep, ex, ey));
        x = ex;
        y = ey;
        break;
      }
      case "Z": {
        current.push([startX, startY]);
        out.push(current);
        current = [];
        x = startX;
        y = startY;
        break;
      }
      default:
        throw new Error(
          `build-brand-dots: unsupported path command ${command}`,
        );
    }
  }
  if (current.length) out.push(current);
  return out;
}

function arc(x1, y1, rx, ry, large, sweep, x2, y2) {
  const px = (x1 - x2) / 2;
  const py = (y1 - y2) / 2;
  const sign = large === sweep ? -1 : 1;
  const sq = Math.max(
    0,
    (rx * rx * ry * ry - rx * rx * py * py - ry * ry * px * px) /
      (rx * rx * py * py + ry * ry * px * px),
  );
  const co = sign * Math.sqrt(sq);
  const cx = (co * rx * py) / ry + (x1 + x2) / 2;
  const cy = (-co * ry * px) / rx + (y1 + y2) / 2;
  const a1 = Math.atan2(
    (py - (-co * ry * px) / rx) / ry,
    (px - (co * rx * py) / ry) / rx,
  );
  const a2 = Math.atan2(
    (-py - (-co * ry * px) / rx) / ry,
    (-px - (co * rx * py) / ry) / rx,
  );
  let delta = a2 - a1;
  if (!sweep && delta > 0) delta -= 2 * Math.PI;
  if (sweep && delta < 0) delta += 2 * Math.PI;
  const points = [];
  for (let k = 1; k <= 32; k++) {
    const a = a1 + (delta * k) / 32;
    points.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
  }
  return points;
}

/** Even-odd: inside when a ray crosses the outlines an odd number of times. */
function inside(outlines, px, py) {
  let hit = false;
  for (const outline of outlines) {
    for (let a = 0, b = outline.length - 1; a < outline.length; b = a++) {
      const [xi, yi] = outline[a];
      const [xj, yj] = outline[b];
      if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi)
        hit = !hit;
    }
  }
  return hit;
}

export function trace(svg) {
  const paths = [...svg.matchAll(/<path[^>]*\sd="([^"]+)"/g)].map((m) =>
    polygons(m[1]),
  );
  if (paths.length !== 4) {
    throw new Error(
      `build-brand-dots: expected the body and three flames, found ${paths.length} paths`,
    );
  }
  const [body, ...flames] = paths;
  const points = paths.flat(2);
  const minX = Math.min(...points.map((p) => p[0]));
  const maxX = Math.max(...points.map((p) => p[0]));
  const minY = Math.min(...points.map((p) => p[1]));
  const maxY = Math.max(...points.map((p) => p[1]));
  const side = Math.max(maxX - minX, maxY - minY) * 1.04;
  const left = minX - (side - (maxX - minX)) / 2;
  const top = minY - (side - (maxY - minY)) / 2;

  const grids = {};
  for (const n of GRIDS) {
    const cell = side / n;
    const grid = { body: [], flames: [[], [], []] };
    for (let row = 0; row < n; row++) {
      for (let col = 0; col < n; col++) {
        let inBody = 0;
        const inFlame = [0, 0, 0];
        for (let a = 0; a < SAMPLES; a++) {
          for (let b = 0; b < SAMPLES; b++) {
            const px = left + (col + (a + 0.5) / SAMPLES) * cell;
            const py = top + (row + (b + 0.5) / SAMPLES) * cell;
            const flame = flames.findIndex((outline) =>
              inside(outline, px, py),
            );
            if (flame >= 0) inFlame[flame]++;
            else if (inside(body, px, py)) inBody++;
          }
        }
        const total = SAMPLES * SAMPLES;
        const strongest = inFlame.indexOf(Math.max(...inFlame));
        const flameCover = inFlame[strongest] / total;
        if (flameCover >= MIN_COVER && flameCover >= inBody / total) {
          grid.flames[strongest].push([col, row, round(flameCover)]);
        } else if (inBody / total >= MIN_COVER) {
          grid.body.push([col, row, round(inBody / total)]);
        }
      }
    }
    grids[n] = grid;
  }
  return grids;
}

const round = (value) => Math.round(value * 100) / 100;

export function render(grids) {
  const lines = [
    "/**",
    " * Generated by scripts/build-brand-dots.mjs from",
    " * public/brand/buffalo-projects-rocket.svg. Do not edit: change the SVG and",
    " * run `pnpm brand:dots`. Each dot is [column, row, cover], cover being how",
    " * much of its cell the rocket fills (0 to 1).",
    " */",
    "",
    "export type BuffaloMarkDot = readonly [number, number, number];",
    "",
    "export type BuffaloMarkGrid = {",
    "  readonly body: readonly BuffaloMarkDot[];",
    "  readonly flames: readonly [",
    "    readonly BuffaloMarkDot[],",
    "    readonly BuffaloMarkDot[],",
    "    readonly BuffaloMarkDot[],",
    "  ];",
    "};",
    "",
    "export const BUFFALO_MARK_DOTS = {",
  ];
  for (const n of GRIDS) {
    const dots = (list) =>
      `[${list.map((d) => `[${d.join(", ")}]`).join(", ")}]`;
    lines.push(`  ${n}: {`);
    lines.push(`    body: ${dots(grids[n].body)},`);
    lines.push(`    flames: [${grids[n].flames.map(dots).join(", ")}],`);
    lines.push("  },");
  }
  lines.push("} as const satisfies Record<number, BuffaloMarkGrid>;", "");
  return lines.join("\n");
}

/** The generated file, formatted the way the repo formats TypeScript. */
export async function build() {
  const text = render(trace(readFileSync(SOURCE, "utf8")));
  const options = (await prettier.resolveConfig(TARGET)) ?? {};
  return prettier.format(text, { ...options, filepath: TARGET });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const next = await build();
  if (process.argv.includes("--check")) {
    const current = readFileSync(TARGET, "utf8");
    if (current !== next) {
      console.error("buffaloMarkDots.ts is stale: run `pnpm brand:dots`.");
      process.exit(1);
    }
    console.log("buffaloMarkDots.ts matches the rocket SVG.");
  } else {
    writeFileSync(TARGET, next);
    console.log(`Wrote ${TARGET}`);
  }
}
