"use client";

// Like <BuffaloDuskBackdrop/>, this is a bespoke cinematic art asset: a
// GENERATED, pixel-art Buffalo-at-dusk scene drawn pixel-by-pixel on a canvas.
// Its colors are painterly literals chosen to match the golden-hour palette;
// they intentionally do not map to semantic design tokens. Sanctioned carve-out,
// same spirit as AmbientField / the dusk backdrop.

import { useEffect, useRef } from "react";

/**
 * PixelDuskCover — a generated, deterministic, pixel-art dusk cityscape used as
 * a project's cover (record hero, list thumbnails, evidence fallbacks).
 *
 * Two modes, both "pixelated photos":
 *   1. GENERATED (default): a procedural Buffalo-at-dusk skyline — navy crown,
 *      a coral horizon with a soft sun bloom, a seeded building silhouette with
 *      warm/cool lit windows, ordered (Bayer) dithering for the retro tooth.
 *      Seeded by `seed` (the project id) so each project gets a distinct but
 *      stable scene.
 *   2. PHOTO: if `src` is given, the real image is drawn into the same tiny
 *      canvas with image smoothing OFF, then CSS upscales it — so an uploaded
 *      cover gets the identical chunky pixel-art treatment.
 *
 * Rendered on a low-res canvas (≈resolution px wide) and scaled to fill via CSS
 * `image-rendering: pixelated`, which is what gives the crisp blocky pixels.
 */

// ── Seeded prng (mulberry32) — one fixed seed → one fixed city ──────────────
function hashSeed(seed: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type RGB = [number, number, number];

// Vertical sky ramp (top → bottom), matching the dusk backdrop's palette.
const SKY_STOPS: Array<{ at: number; c: RGB }> = [
  { at: 0.0, c: [9, 13, 30] }, // navy crown
  { at: 0.26, c: [24, 30, 60] }, // indigo
  { at: 0.44, c: [54, 47, 78] }, // mauve
  { at: 0.54, c: [120, 74, 84] }, // coral build-up
  { at: 0.6, c: [214, 122, 74] }, // coral horizon
  { at: 0.63, c: [240, 168, 96] }, // bright sun line
  { at: 0.66, c: [150, 86, 76] }, // dropping into the city
  { at: 0.78, c: [38, 31, 47] },
  { at: 1.0, c: [7, 10, 21] },
];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function skyColor(v: number): RGB {
  let lo = SKY_STOPS[0]!;
  let hi = SKY_STOPS[SKY_STOPS.length - 1]!;
  for (let i = 0; i < SKY_STOPS.length - 1; i++) {
    if (v >= SKY_STOPS[i]!.at && v <= SKY_STOPS[i + 1]!.at) {
      lo = SKY_STOPS[i]!;
      hi = SKY_STOPS[i + 1]!;
      break;
    }
  }
  const span = hi.at - lo.at || 1;
  const t = (v - lo.at) / span;
  return [
    lerp(lo.c[0], hi.c[0], t),
    lerp(lo.c[1], hi.c[1], t),
    lerp(lo.c[2], hi.c[2], t),
  ];
}

// Warm/cool window inks.
const WARM: RGB[] = [
  [255, 206, 130],
  [255, 184, 96],
  [247, 232, 190],
  [255, 158, 84],
];
const COOL: RGB[] = [
  [180, 212, 255],
  [150, 188, 245],
];

// 4×4 Bayer matrix (normalized to −0.5..0.5) — ordered dithering for the
// retro pixel tooth between sky bands.
const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
].map((row) => row.map((n) => n / 16 - 0.5));

function drawScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seed: string,
) {
  const rand = mulberry32(hashSeed(seed));
  const img = ctx.createImageData(w, h);
  const data = img.data;
  const horizon = Math.round(h * 0.6);
  const sunX = 0.32 + rand() * 0.4; // sun position varies per project
  // Per-scene "mood": some records read golden-hour (warm, strong sun), others
  // blue-hour (cooler, dimmer) — so a grid of covers feels varied, not cloned.
  const warm = 0.55 + rand() * 0.85; // 0.55 (blue hour) … 1.4 (golden)
  const cool = warm < 0.85 ? (0.85 - warm) * 1.4 : 0; // extra blue for twilight

  // Per-column skyline: a seeded set of building blocks. Each column gets the
  // height of whichever building covers it; gaps read as distant sky.
  const skyline = new Float32Array(w).fill(horizon + 1);
  let x = -2;
  while (x < w) {
    const bw = 2 + Math.floor(rand() * 5);
    // building roofline: from just below horizon up to ~0.30h
    const topV = 0.32 + rand() * 0.26;
    const top = Math.round(h * topV);
    for (let i = 0; i < bw && x + i < w; i++) {
      if (x + i >= 0) {
        skyline[x + i] = top;
      }
    }
    x += bw + Math.floor(rand() * 2); // small gaps between masses
  }

  const dither = 16; // dithering strength in 0..255 space

  for (let py = 0; py < h; py++) {
    const v = py / (h - 1);
    for (let px = 0; px < w; px++) {
      const u = px / (w - 1);
      let [r, g, b] = skyColor(v);

      // Sun bloom near the horizon — a warm radial that fades upward.
      const dx = (u - sunX) * 1.5;
      const dy = (v - 0.6) * 2.4;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const bloom = Math.max(0, 1 - dist) ** 2;
      r = lerp(r, 255, bloom * 0.66 * warm);
      g = lerp(g, 208, bloom * 0.54 * warm);
      b = lerp(b, 150 + cool * 90, bloom * 0.36);

      // A crisp bright horizon band — the near-white core of the setting sun.
      const horizonGlow = Math.max(0, 1 - Math.abs(v - 0.6) * 26);
      r = lerp(r, 255, horizonGlow * 0.5 * warm);
      g = lerp(g, 226, horizonGlow * 0.42 * warm);
      b = lerp(b, 176 + cool * 60, horizonGlow * 0.26);

      // Blue-hour scenes get a faint cool wash over the upper sky.
      if (cool > 0 && v < 0.55) {
        b = lerp(b, 120, cool * 0.5 * (1 - v / 0.55));
        r = lerp(r, 30, cool * 0.3 * (1 - v / 0.55));
      }

      // A few faint stars in the upper navy.
      if (v < 0.32 && rand() < 0.012) {
        r = g = b = 150;
      }

      // City: below this column's roofline = building mass.
      const roof = skyline[px]!;
      if (py >= roof) {
        // Dark mass, slightly bluer with height (atmosphere), darker at street.
        const depthShade = lerp(0.34, 0.08, (py - roof) / (h - roof || 1));
        r = lerp(8, 14, 0) * depthShade * 3;
        g = 12 * depthShade * 2.4;
        b = 22 * depthShade * 2.2;
        // Window lattice — lit cells on a 2px pitch, seeded.
        const inWindowCol = px % 3 === 1;
        const inWindowRow = (py - roof) % 3 === 1;
        if (inWindowRow && inWindowCol && rand() < 0.46) {
          const cool = rand() < 0.12;
          const pal = cool ? COOL : WARM;
          const c = pal[Math.floor(rand() * pal.length)]!;
          const dim = 0.55 + rand() * 0.45;
          r = c[0] * dim;
          g = c[1] * dim;
          b = c[2] * dim;
        }
      }

      // Ordered dithering tooth.
      const d = BAYER[py % 4]![px % 4]! * dither;
      const o = (py * w + px) * 4;
      data[o] = Math.max(0, Math.min(255, r + d));
      data[o + 1] = Math.max(0, Math.min(255, g + d));
      data[o + 2] = Math.max(0, Math.min(255, b + d));
      data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

interface PixelDuskCoverProps {
  /** Stable seed (use the project id) so the generated scene is deterministic. */
  seed: string;
  /** Optional real cover image — pixelated through the same tiny canvas. */
  src?: string | undefined;
  /** Logical canvas width in px (height derives from the 16:10 ratio). */
  resolution?: number;
  className?: string;
}

export function PixelDuskCover({
  seed,
  src,
  resolution = 84,
  className,
}: PixelDuskCoverProps) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) {
      return;
    }
    const w = resolution;
    const h = Math.round(resolution * 0.62);
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return;
    }
    ctx.imageSmoothingEnabled = false;

    if (src) {
      // Pixelate a real uploaded photo: draw it small (smoothing off) so CSS
      // upscaling renders chunky pixels, then dither toward the dusk tone.
      const image = new window.Image();
      image.crossOrigin = "anonymous";
      image.onload = () => {
        ctx.drawImage(image, 0, 0, w, h);
      };
      image.onerror = () => drawScene(ctx, w, h, seed);
      image.src = src;
      return;
    }
    drawScene(ctx, w, h, seed);
  }, [seed, src, resolution]);

  return (
    <canvas
      ref={ref}
      aria-hidden
      className={className}
      style={{
        width: "100%",
        height: "100%",
        display: "block",
        objectFit: "cover",
        imageRendering: "pixelated",
        // A dusk gradient shows before the canvas paints (no flash of empty).
        background:
          "linear-gradient(180deg,#0a0e20 0%,#1b2240 38%,#7a4a52 58%,#0a0d1a 100%)",
      }}
    />
  );
}
