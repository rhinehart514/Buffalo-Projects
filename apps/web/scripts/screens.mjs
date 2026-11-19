#!/usr/bin/env node
/* global Blob, Buffer, OffscreenCanvas, atob, btoa, console, createImageBitmap, process */
/**
 * Pixel baselines: full-page screenshots of the route list at each width, and
 * a pixel comparison of two screenshot folders. Map canvases are masked
 * (their tiles load from the network). Images are decoded in headless
 * Chromium, so no PNG library is needed; byte-identical files skip decoding.
 *
 *   node scripts/screens.mjs [--base URL] [--routes a,b] [--widths 390,1440] [--out dir] [--routes-from dir/manifest.json]
 *   node scripts/screens.mjs --compare beforeDir afterDir [--threshold 0] [--out diffDir]
 */
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { basename, join } from "node:path";

import { chromium } from "playwright";

import {
  UNSTABLE_SELECTORS,
  captureOptions,
  forEachPage,
} from "./ui-capture.mjs";
import { parseArgs, pixelDelta } from "./ui-parity.mjs";

const { flags, positionals } = parseArgs(process.argv.slice(2));

if (flags.compare) {
  const [beforeDir, afterDir] = positionals;
  if (!beforeDir || !afterDir) {
    console.error(
      "Usage: screens.mjs --compare beforeDir afterDir [--threshold 0] [--out diffDir]",
    );
    process.exit(2);
  }
  const threshold =
    flags.threshold && flags.threshold !== true ? Number(flags.threshold) : 0;
  const diffDir =
    flags.out && flags.out !== true
      ? flags.out
      : `${afterDir.replace(/\/$/, "")}-diff`;
  process.exit(
    (await compareFolders(beforeDir, afterDir, threshold, diffDir)) ? 0 : 1,
  );
}

const options = captureOptions(flags);
const out =
  flags.out && flags.out !== true
    ? flags.out
    : `tmp/ui/screens-${new Date().toISOString().replace(/[:.]/g, "-")}`;
mkdirSync(out, { recursive: true });
console.log(
  `Screenshotting ${options.routes.length} routes at ${options.widths.join(", ")} on ${options.base}`,
);
const files = {};
const routes = await forEachPage(options, async (page, info) => {
  const file = `${fileStem(info.label)}@${info.width}.png`;
  await page.screenshot({
    path: join(out, file),
    fullPage: true,
    animations: "disabled",
    caret: "hide",
    mask: [page.locator(UNSTABLE_SELECTORS.join(","))],
    maskColor: "#FF00FF",
  });
  files[file] = {
    route: info.label,
    path: info.path,
    width: info.width,
    status: info.status,
  };
});
writeFileSync(
  join(out, "manifest.json"),
  `${JSON.stringify({ version: 1, base: options.base, clock: options.clock, widths: options.widths, routes, files }, null, 1)}\n`,
);
console.log(`Wrote ${Object.keys(files).length} screenshots to ${out}`);

function fileStem(route) {
  const stem = route
    .replace(/^:/, "detail-")
    .replace(/^\/$/, "home")
    .replace(/^\//, "")
    .replace(/[^A-Za-z0-9-]+/g, "_");
  return stem || "home";
}

async function compareFolders(beforeDir, afterDir, threshold, diffDir) {
  const list = (dir) =>
    existsSync(dir)
      ? readdirSync(dir).filter((name) => name.endsWith(".png"))
      : [];
  const names = [...new Set([...list(beforeDir), ...list(afterDir)])].sort();
  const browser = await chromium.launch();
  const page = await browser.newPage();
  let identical = true;
  try {
    for (const name of names) {
      const beforePath = join(beforeDir, name);
      const afterPath = join(afterDir, name);
      if (!existsSync(beforePath) || !existsSync(afterPath)) {
        identical = false;
        console.log(
          `${name}: only in ${existsSync(beforePath) ? basename(beforeDir) : basename(afterDir)}`,
        );
        continue;
      }
      const before = readFileSync(beforePath);
      const after = readFileSync(afterPath);
      if (before.equals(after)) {
        console.log(`${name}: identical`);
        continue;
      }
      const result = await page.evaluate(
        async ({ a, b, limit, source }) => {
          const delta = new Function(`return (${source})`)();
          const decode = async (base64) => {
            const bytes = Uint8Array.from(atob(base64), (character) =>
              character.charCodeAt(0),
            );
            const bitmap = await createImageBitmap(
              new Blob([bytes], { type: "image/png" }),
            );
            const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
            const context = canvas.getContext("2d");
            context.drawImage(bitmap, 0, 0);
            return {
              width: bitmap.width,
              height: bitmap.height,
              data: context.getImageData(0, 0, bitmap.width, bitmap.height)
                .data,
            };
          };
          const first = await decode(a);
          const second = await decode(b);
          const canvas = new OffscreenCanvas(first.width, first.height);
          const context = canvas.getContext("2d");
          const image = context.createImageData(first.width, first.height);
          const counts = delta(
            first.data,
            first.width,
            first.height,
            second.data,
            second.width,
            second.height,
            limit,
            image.data,
          );
          context.putImageData(image, 0, 0);
          const blob = await canvas.convertToBlob({ type: "image/png" });
          const buffer = new Uint8Array(await blob.arrayBuffer());
          let binary = "";
          for (let index = 0; index < buffer.length; index += 0x8000) {
            binary += String.fromCharCode(
              ...buffer.subarray(index, index + 0x8000),
            );
          }
          return {
            ...counts,
            sizes: [
              `${first.width}x${first.height}`,
              `${second.width}x${second.height}`,
            ],
            png: btoa(binary),
          };
        },
        {
          a: before.toString("base64"),
          b: after.toString("base64"),
          limit: threshold,
          source: pixelDelta.toString(),
        },
      );
      const sizes =
        result.sizes[0] === result.sizes[1]
          ? result.sizes[0]
          : `${result.sizes[0]} vs ${result.sizes[1]}`;
      if (result.different === 0) {
        console.log(`${name}: same pixels (${sizes}, encoding differs)`);
        continue;
      }
      identical = false;
      mkdirSync(diffDir, { recursive: true });
      writeFileSync(join(diffDir, name), Buffer.from(result.png, "base64"));
      const share = ((100 * result.different) / result.total).toFixed(3);
      console.log(
        `${name}: ${result.different} of ${result.total} pixels differ (${share}%, ${sizes}) -> ${join(diffDir, name)}`,
      );
    }
  } finally {
    await browser.close();
  }
  console.log(identical ? "No pixel changed." : "Pixels changed.");
  return identical;
}
