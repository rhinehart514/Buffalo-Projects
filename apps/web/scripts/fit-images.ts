#!/usr/bin/env tsx
/**
 * Fits our own pictures to the size they are shown at. Run by hand after
 * adding or replacing one; `fit-images.test.ts` fails until it has been.
 *
 *   pnpm --filter @buffalo/web images:fit
 *
 * - A logo in public/jobs/sources/ is shown at 64 px or less, so a larger one
 *   is written over at three times that, under the same name and in the same
 *   format. The file as captured stays in git history and at its originalUrl.
 * - A photo in public/places/ keeps its JPEG (link previews read it) and gets
 *   a WebP at each of PLACE_PHOTO_WIDTHS, which is what pages load.
 *
 * Files that already fit are left alone, so a second run changes nothing.
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import sharp from "sharp";

import {
  LANDMARK_PHOTOS,
  PLACE_PHOTOS,
  PLACE_PHOTO_WIDTHS,
  placePhotoFile,
} from "../src/places/photos";

export const PUBLIC_DIR = resolve(
  fileURLToPath(import.meta.url),
  "../../public",
);
export const LOGO_DIR = join(PUBLIC_DIR, "jobs", "sources");

/** The largest Mark is 64 px, on a screen with three pixels to one. */
const LOGO_LONG_EDGE = 64 * 3;
/** Google shows an employer's logo only from 112 px a side, so a wide
 * wordmark keeps that much height. */
const LOGO_SHORT_EDGE = 112;

/** A file this small costs a page nothing at any size. */
const LOGO_SMALL_BYTES = 10 * 1024;

/** How far to shrink a logo; 1 when it already fits. */
export function logoScale({
  width,
  height,
  bytes,
}: {
  width: number;
  height: number;
  bytes: number;
}): number {
  if (bytes <= LOGO_SMALL_BYTES) {
    return 1;
  }
  return Math.min(
    1,
    Math.max(
      LOGO_LONG_EDGE / Math.max(width, height),
      LOGO_SHORT_EDGE / Math.min(width, height),
    ),
  );
}

/** Every raster logo; an .ico already holds only small sizes. */
export function logoFiles(): string[] {
  return readdirSync(LOGO_DIR)
    .filter((file) => /\.(?:png|jpe?g|webp)$/u.test(file))
    .map((file) => join(LOGO_DIR, file));
}

/** Our JPEG of each place, and the WebP files its pages load. */
export function placePhotoFiles() {
  return Object.values({ ...PLACE_PHOTOS, ...LANDMARK_PHOTOS }).flatMap(
    (photo) =>
      PLACE_PHOTO_WIDTHS.map((width) => ({
        width,
        original: join(PUBLIC_DIR, photo.src),
        file: join(PUBLIC_DIR, placePhotoFile(photo, width)),
      })),
  );
}

async function fitLogo(path: string): Promise<boolean> {
  const original = readFileSync(path);
  const { width, height, format } = await sharp(original).metadata();
  const scale = logoScale({ width, height, bytes: original.length });
  if (scale === 1) {
    return false;
  }
  const small = sharp(original).resize({
    width: Math.round(width * scale),
    height: Math.round(height * scale),
    fit: "fill",
  });
  const encoded =
    format === "png"
      ? small.png({ compressionLevel: 9, effort: 10, palette: true })
      : format === "webp"
        ? small.webp({ quality: 90, effort: 6 })
        : small.jpeg({
            quality: 88,
            mozjpeg: true,
            chromaSubsampling: "4:4:4",
          });
  writeFileSync(path, await encoded.toBuffer());
  return true;
}

async function main(): Promise<void> {
  let written = 0;
  for (const path of logoFiles()) {
    written += Number(await fitLogo(path));
  }
  for (const { original, file, width } of placePhotoFiles()) {
    if (!existsSync(file)) {
      await sharp(original)
        .resize({ width })
        .webp({ quality: 70, effort: 6 })
        .toFile(file);
      written += 1;
    }
  }
  process.stdout.write(`${written} pictures written\n`);
}

const invoked = process.argv[1]
  ? pathToFileURL(resolve(process.argv[1])).href
  : null;
if (invoked === import.meta.url) {
  await main();
}
