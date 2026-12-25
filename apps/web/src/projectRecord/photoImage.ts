import "server-only";

import sharp from "sharp";

import { RecordRuleBroken } from "./core";

/** The formats taken, by what the bytes are rather than what the file is called. */
const TAKEN: ReadonlySet<string> = new Set(["jpeg", "png", "webp"]);
/** A 50-megapixel phone photo fits; a small file that unpacks to more doesn't. */
const MOST_PIXELS = 60_000_000;
/** The longest side kept: sharp on a wide screen, a few hundred KB. */
const LONGEST_SIDE = 1_600;

/** The one type stored and served. */
export const PHOTO_TYPE = "image/webp";

/**
 * The picture to keep: turned the right way up, at most 1600 pixels a side,
 * and drawn again from its pixels, so where it was taken, the camera and
 * everything else written into the file is left behind.
 */
export async function photoToKeep(file: Uint8Array): Promise<Buffer> {
  if (!file.length) {
    throw new RecordRuleBroken("invalid", "Use a JPEG, PNG or WebP picture");
  }
  const picture = sharp(file, {
    limitInputPixels: MOST_PIXELS,
    failOn: "error",
  });
  const format = await picture.metadata().then(
    (read) => read.format,
    (error: Error) => {
      if (error.message.includes("pixel limit")) {
        throw new RecordRuleBroken(
          "invalid",
          "That picture is too large. Use a smaller one",
        );
      }
      return null;
    },
  );
  if (!format || !TAKEN.has(format)) {
    throw new RecordRuleBroken("invalid", "Use a JPEG, PNG or WebP picture");
  }
  try {
    return await picture
      .autoOrient()
      .resize({
        width: LONGEST_SIDE,
        height: LONGEST_SIDE,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 82 })
      .toBuffer();
  } catch {
    throw new RecordRuleBroken("invalid", "That picture couldn’t be read");
  }
}
