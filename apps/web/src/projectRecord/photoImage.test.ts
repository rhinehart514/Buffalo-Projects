// @vitest-environment node
import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { photoToKeep } from "./photoImage";

const blank = (width: number, height: number) =>
  sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 136, g: 68, b: 34 },
    },
  });

describe("the picture kept of a photo", () => {
  it("leaves the place, the camera and everything else written into it behind", async () => {
    const taken = await blank(40, 30)
      .withExif({
        IFD0: { Make: "Fixture Camera", Copyright: "Fixture Person" },
        IFD3: { GPSLatitudeRef: "N", GPSLatitude: "42/1 53/1 0/1" },
      })
      .jpeg()
      .toBuffer();
    expect(taken.toString("latin1")).toContain("Fixture Camera");
    expect((await sharp(taken).metadata()).exif).toBeDefined();

    const kept = await photoToKeep(taken);
    const read = await sharp(kept).metadata();
    expect(read.format).toBe("webp");
    for (const held of [read.exif, read.xmp, read.iptc, read.icc]) {
      expect(held).toBeUndefined();
    }
    expect(kept.toString("latin1")).not.toMatch(/Fixture|EXIF/u);
  });

  it("stands a phone's sideways photo up before its turn is dropped", async () => {
    const sideways = await blank(40, 20)
      .withMetadata({ orientation: 6 })
      .jpeg()
      .toBuffer();
    const read = await sharp(await photoToKeep(sideways)).metadata();
    expect([read.width, read.height]).toEqual([20, 40]);
    expect(read.orientation).toBeUndefined();
  });

  it("shrinks a big one and never enlarges a small one", async () => {
    const size = async (width: number, height: number) => {
      const read = await sharp(
        await photoToKeep(await blank(width, height).png().toBuffer()),
      ).metadata();
      return [read.width, read.height];
    };
    expect(await size(3200, 1600)).toEqual([1600, 800]);
    expect(await size(30, 20)).toEqual([30, 20]);
  });

  it("goes by the bytes: other formats, broken files and words are refused", async () => {
    const gif = await blank(4, 4).gif().toBuffer();
    const svg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"/>',
    );
    const page = Buffer.from("<html><script>alert(1)</script></html>");
    for (const file of [gif, svg, page, Buffer.alloc(0)]) {
      await expect(photoToKeep(file)).rejects.toThrow("Use a JPEG");
    }
    const whole = await blank(400, 400).jpeg().toBuffer();
    await expect(
      photoToKeep(whole.subarray(0, whole.length / 2)),
    ).rejects.toThrow("couldn’t be read");
  });

  it("refuses a small file that unpacks to a huge picture", async () => {
    const bomb = await blank(9000, 7000).png().toBuffer();
    await expect(photoToKeep(bomb)).rejects.toThrow("too large");
  });
});
