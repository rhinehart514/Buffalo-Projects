import { existsSync, readFileSync } from "node:fs";
import { basename } from "node:path";

import sharp from "sharp";
import { describe, expect, it } from "vitest";

import {
  logoFiles,
  logoScale,
  placePhotoFiles,
} from "../../scripts/fit-images";

const FIX =
  "run `pnpm --filter @buffalo/web images:fit` and commit the files it writes";

/** A picture at 16 × 6 in grey: enough to tell one photo from another. */
async function thumbnail(path: string): Promise<Buffer> {
  return sharp(path)
    .resize(16, 6, { fit: "fill", fastShrinkOnLoad: false })
    .greyscale()
    .raw()
    .toBuffer();
}

describe("pictures we serve", () => {
  it("keeps every source logo near the size it is shown at", async () => {
    const tooLarge: string[] = [];
    for (const path of logoFiles()) {
      const file = readFileSync(path);
      const { width, height } = await sharp(file).metadata();
      if (logoScale({ width, height, bytes: file.length }) < 1) {
        tooLarge.push(`${basename(path)} is ${width}x${height}: ${FIX}`);
      }
    }
    expect(tooLarge).toEqual([]);
  });

  it("holds every width of each place photo, made from its current JPEG", async () => {
    const wrong: string[] = [];
    for (const { file, original, width } of placePhotoFiles()) {
      const name = basename(file);
      if (!existsSync(file)) {
        wrong.push(`${name} is missing: ${FIX}`);
        continue;
      }
      const [actual, made, source] = await Promise.all([
        sharp(file).metadata(),
        thumbnail(file),
        thumbnail(original),
      ]);
      const drift =
        source.reduce((sum, grey, at) => sum + Math.abs(grey - made[at]!), 0) /
        source.length;
      if (actual.width !== width || drift > 8) {
        wrong.push(`${name} is not ${basename(original)}: delete it, ${FIX}`);
      }
    }
    expect(wrong).toEqual([]);
  });

  it("shrinks a large logo but leaves a wordmark the height Google asks for", () => {
    const bytes = 100_000;
    expect(logoScale({ width: 1920, height: 1920, bytes })).toBeCloseTo(0.1);
    expect(logoScale({ width: 1120, height: 224, bytes })).toBe(0.5);
    expect(logoScale({ width: 192, height: 192, bytes })).toBe(1);
    expect(logoScale({ width: 1920, height: 1920, bytes: 5_000 })).toBe(1);
  });
});
