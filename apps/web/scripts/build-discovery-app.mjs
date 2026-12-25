import { createHash, randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import {
  buildDiscoveryApp,
  buildProjectsApp,
} from "../../mcp/scripts/build-discovery-app.mjs";
import snapshotFiles from "../src/data/snapshotFiles.json" with { type: "json" };
import { FOUNDATIONS } from "../src/tokens/foundations.ts";

const webDirectory = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const discoveryHtmlOutput = resolve(
  webDirectory,
  "src/adapters/mcp/generated/discovery-card-html.ts",
);
const projectsHtmlOutput = resolve(
  webDirectory,
  "src/adapters/mcp/generated/projects-card-html.ts",
);

/** "#0A84FF" as the channels hsl() takes: "210.1 100% 52%". */
function hslChannels(hex) {
  const [r, g, b] = [1, 3, 5].map(
    (at) => parseInt(hex.slice(at, at + 2), 16) / 255,
  );
  const high = Math.max(r, g, b);
  const low = Math.min(r, g, b);
  const spread = high - low;
  const lightness = (high + low) / 2;
  const saturation = spread && spread / (1 - Math.abs(2 * lightness - 1));
  const sixth =
    spread === 0
      ? 0
      : high === r
        ? ((g - b) / spread + 6) % 6
        : high === g
          ? (b - r) / spread + 2
          : (r - g) / spread + 4;
  const round = (value) => Number(value.toFixed(1));
  return `${round(sixth * 60)} ${round(saturation * 100)}% ${round(lightness * 100)}%`;
}

const RESIZE = {
  width: 640,
  height: 400,
  fit: "inside",
  withoutEnlargement: true,
};
const WEBP = { quality: 72, effort: 6 };

/**
 * The card's copy of one published image. This build runs before every
 * typecheck, test run and dev server, so an encoded image is kept under a key
 * made from everything that decides its bytes: the source image, the settings
 * and the encoder's versions. Any change to those is a new key.
 */
export async function encodeCardImage({ source, sharp, cacheDirectory }) {
  const key = createHash("sha256")
    .update(JSON.stringify([RESIZE, WEBP, sharp.versions]))
    .update(source)
    .digest("hex");
  const cached = join(cacheDirectory, `${key}.webp`);
  try {
    return await readFile(cached);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  const bytes = await sharp(source).resize(RESIZE).webp(WEBP).toBuffer();
  // Rename into place: nobody may read a half-written image. The name is unique
  // because two events can share a photo, which encodes twice in one build.
  await mkdir(cacheDirectory, { recursive: true });
  const partial = `${cached}.${randomUUID()}.tmp`;
  await writeFile(partial, bytes);
  await rename(partial, cached);
  return bytes;
}

export async function buildWebDiscoveryApp({
  outputPath = discoveryHtmlOutput,
  cacheDirectory = resolve(webDirectory, "node_modules/.cache/discovery-card"),
} = {}) {
  // Reuse Next's pinned, already-installed image encoder; no new dependency.
  const assetRequire = createRequire(
    new URL("../package.json", import.meta.url),
  );
  const nextRequire = createRequire(assetRequire.resolve("next/package.json"));
  const sharp = nextRequire("sharp");
  const publicDirectory = resolve(webDirectory, "public");
  const eventData = JSON.parse(
    await readFile(
      resolve(webDirectory, "src/data", snapshotFiles.events),
      "utf8",
    ),
  );
  const paths = [
    ...new Set(
      eventData.records.map((record) => record.imagePath).filter(Boolean),
    ),
  ].sort();
  paths.push("/landing/buffalo-dusk.png");
  const encoded = await Promise.all(
    paths.map(async (path) => {
      if (!/^\/(?:events|landing)\/[a-z0-9-]+\.(?:png|jpe?g|webp)$/u.test(path))
        throw new Error(`Unsupported published image path: ${path}`);
      const bytes = await encodeCardImage({
        source: await readFile(join(publicDirectory, path)),
        sharp,
        cacheDirectory,
      });
      if (bytes.length > 180_000)
        throw new Error(`Discovery image exceeds budget: ${path}`);
      return [path, `data:image/webp;base64,${bytes.toString("base64")}`];
    }),
  );
  const media = Object.fromEntries(encoded);
  // The widget reads four of the foundations' colors as HSL channels.
  const tokenCss = [
    `--blue-300: ${hslChannels(FOUNDATIONS.live)};`,
    `--blue-500: ${hslChannels(FOUNDATIONS.action)};`,
    `--blue-900: ${hslChannels(FOUNDATIONS.actionPressed)};`,
    `--neutral-0: ${hslChannels(FOUNDATIONS.ink)};`,
  ].join("\n");
  const webRequire = createRequire(new URL("../package.json", import.meta.url));
  const prettier = webRequire("prettier");
  const formatting = await prettier.resolveConfig(discoveryHtmlOutput);
  const formatSource = (source) =>
    prettier.format(source, { ...formatting, filepath: discoveryHtmlOutput });
  // Your projects card ships beside it, built by the same command.
  await buildProjectsApp({
    outputPath: projectsHtmlOutput,
    tokenCss,
    formatSource,
  });
  return buildDiscoveryApp({ outputPath, tokenCss, media, formatSource });
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const html = await buildWebDiscoveryApp();
  console.log(
    `built discovery MCP App: ${discoveryHtmlOutput} (${(html.length / 1024).toFixed(1)} KiB)`,
  );
}
