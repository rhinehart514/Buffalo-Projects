/**
 * Bakes each Build Season folder's generated art to static images, so the
 * page shows pictures instead of painting six noise fields in the browser.
 * The seeds are fixed, so the output is the same every run.
 *
 *   pnpm build-season:art
 *
 * Writes apps/web/public/build-season/folders/<piece>-{folder,sheet}.webp
 * and <piece>-og.jpg (the share image's background).
 */
import { mkdir } from "node:fs/promises";
import path from "node:path";

import sharp from "sharp";

import {
  ART_PRESETS,
  createArtJob,
} from "../app/(public)/build-season/folderArt";

import {
  BUILD_SEASON_PIECE_ART,
  BUILD_SEASON_PIECE_IDS,
} from "@/buildSeason/pieces";

const OUT = path.join(import.meta.dirname, "../public/build-season/folders");

/** Twice the CSS size each is shown at: the folder's back panel, the sheet's band, the share image. */
const SIZES = {
  folder: { width: 728, height: 592 },
  sheet: { width: 1120, height: 440 },
  og: { width: 1200, height: 630 },
} as const;

function paint(
  art: keyof typeof ART_PRESETS,
  seed: number,
  width: number,
  height: number,
) {
  const job = createArtJob(width, height, ART_PRESETS[art], seed);
  while (!job.step(64)) {
    // each step paints more rows; the job reports when it is done
  }
  return sharp(Buffer.from(job.pixels.buffer), {
    raw: { width, height, channels: 4 },
  });
}

async function main() {
  await mkdir(OUT, { recursive: true });
  for (const piece of BUILD_SEASON_PIECE_IDS) {
    const { art, seed } = BUILD_SEASON_PIECE_ART[piece];
    for (const [use, { width, height }] of Object.entries(SIZES)) {
      const image = paint(art, seed, width, height);
      const file = path.join(
        OUT,
        `${piece}-${use}.${use === "og" ? "jpg" : "webp"}`,
      );
      await (
        use === "og"
          ? image.jpeg({ quality: 82, mozjpeg: true })
          : image.webp({ quality: 78 })
      ).toFile(file);
      process.stdout.write(`wrote ${path.relative(process.cwd(), file)}\n`);
    }
  }
}

await main();
