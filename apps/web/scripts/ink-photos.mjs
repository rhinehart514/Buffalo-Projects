#!/usr/bin/env node
/**
 * Prints every place photo in one ink: a hex grid of dots whose size follows
 * how dark the photo is there, ink on the canvas colour. The result is a
 * plain PNG in `public/ink/`, so the same picture works on a page, in an
 * email and on a share card, and no browser runs a shader for it.
 *
 *   pnpm photos:ink            # every photo in public/places
 *   pnpm photos:ink buffalo    # one, by file name
 *
 * Run it after adding or replacing a photo in `public/places/` and commit the
 * PNG beside it. `src/places/photos.ts` points each photo at its ink copy.
 */
import { readFileSync } from "node:fs";
import { mkdir, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import sharp from "sharp";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SOURCE = path.join(ROOT, "public/places");
const OUT = path.join(ROOT, "public/ink");

/** The two colours come from the tokens, never from this file. */
function token(name) {
  const tokens = readFileSync(
    path.join(ROOT, "src/tokens/foundations.ts"),
    "utf8",
  );
  const match = new RegExp(`\\b${name}: "#([0-9A-Fa-f]{6})"`).exec(tokens);
  if (!match) {
    throw new Error(`No ${name} colour in src/tokens/foundations.ts`);
  }
  const value = Number.parseInt(match[1], 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

const PAPER = token("canvas");
const INK = token("ink");

/** Cell pitch in output pixels; the photos are 1600 wide. */
const PITCH = 9;
/** A full-black cell's dot radius, as a share of the pitch. */
const MAX_RADIUS = 0.62;
/** Light below this prints as bare paper, so a sky stays empty. */
const FLOOR = 0.3;

async function ink(file) {
  const input = path.join(SOURCE, file);
  const { width, height } = await sharp(input).metadata();
  const rowStep = PITCH * Math.sqrt(3) * 0.5;
  const columns = Math.ceil(width / PITCH) + 2;
  const rows = Math.ceil(height / rowStep) + 2;
  // One luminance sample per cell: the photo shrunk to the grid.
  const { data: cells } = await sharp(input)
    .greyscale()
    .normalise()
    .resize(columns, rows, { fit: "fill" })
    .raw()
    .toBuffer({ resolveWithObject: true });

  const radius = (column, row) => {
    const light = cells[row * columns + column] / 255;
    const dark = Math.min(1, Math.max(0, (1 - light - FLOOR) / (1 - FLOOR)));
    return Math.sqrt(dark ** 1.3) * MAX_RADIUS * PITCH;
  };

  const pixels = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y += 1) {
    const nearRow = Math.round(y / rowStep);
    for (let x = 0; x < width; x += 1) {
      let coverage = 0;
      for (let row = nearRow - 1; row <= nearRow + 1; row += 1) {
        if (row < 0 || row >= rows) continue;
        const shift = row % 2 === 0 ? 0 : PITCH / 2;
        const column = Math.round((x - shift) / PITCH);
        for (let c = column - 1; c <= column + 1; c += 1) {
          if (c < 0 || c >= columns) continue;
          const r = radius(c, row);
          if (r < 0.35) continue;
          const distance = Math.hypot(
            x - (c * PITCH + shift),
            y - row * rowStep,
          );
          // One pixel of soft edge keeps the dots round at any size.
          coverage = Math.max(
            coverage,
            Math.min(1, Math.max(0, r - distance + 0.5)),
          );
        }
      }
      const at = (y * width + x) * 3;
      for (let channel = 0; channel < 3; channel += 1) {
        pixels[at + channel] = Math.round(
          PAPER[channel] + (INK[channel] - PAPER[channel]) * coverage,
        );
      }
    }
  }

  const name = `${path.basename(file, path.extname(file))}.png`;
  await sharp(pixels, { raw: { width, height, channels: 3 } })
    .png({ palette: true, colors: 16, compressionLevel: 9 })
    .toFile(path.join(OUT, name));
  return name;
}

await mkdir(OUT, { recursive: true });
const only = process.argv.slice(2);
const files = (await readdir(SOURCE)).filter(
  (file) =>
    /\.(jpe?g|png)$/iu.test(file) &&
    (only.length === 0 ||
      only.includes(path.basename(file, path.extname(file)))),
);
for (const file of files) {
  console.log(`ink ${await ink(file)}`);
}
