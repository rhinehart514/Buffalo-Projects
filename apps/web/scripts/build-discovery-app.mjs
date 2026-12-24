import { createHash, randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import {
  buildDiscoveryApp,
  buildProjectsApp,
} from "../../mcp/scripts/build-discovery-app.mjs";

const webDirectory = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const discoveryHtmlOutput = resolve(
  webDirectory,
  "src/adapters/mcp/generated/discovery-card-html.ts",
);
export const projectsHtmlOutput = resolve(
  webDirectory,
  "src/adapters/mcp/generated/projects-card-html.ts",
);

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
      resolve(webDirectory, "src/data/buffalo-events.json"),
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
  // The widget reads four HSL channel triplets. They are the foundations'
  // live, action, pressed and ink colors (src/styles/foundations.css).
  const tokenCss = [
    "--blue-300: 210.1 100% 52%;",
    "--blue-500: 212.3 100% 47.6%;",
    "--blue-900: 212.3 100% 36.1%;",
    "--neutral-0: 240 10% 3.9%;",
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
