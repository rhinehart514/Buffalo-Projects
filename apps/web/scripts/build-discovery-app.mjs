import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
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

// The widget reads four HSL channel triplets. They are the foundations'
// live, action, pressed and ink colors (src/styles/foundations.css).
export const cardTokenCss = [
  "--blue-300: 210.1 100% 52%;",
  "--blue-500: 212.3 100% 47.6%;",
  "--blue-900: 212.3 100% 36.1%;",
  "--neutral-0: 240 10% 3.9%;",
].join("\n");

/** Published event art, shrunk to data URLs the discovery card embeds. */
export async function discoveryMedia() {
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
  const media = {};
  for (const path of paths) {
    if (!/^\/(?:events|landing)\/[a-z0-9-]+\.(?:png|jpe?g|webp)$/u.test(path))
      throw new Error(`Unsupported published image path: ${path}`);
    const bytes = await sharp(await readFile(join(publicDirectory, path)))
      .resize({
        width: 640,
        height: 400,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 72, effort: 6 })
      .toBuffer();
    if (bytes.length > 180_000)
      throw new Error(`Discovery image exceeds budget: ${path}`);
    media[path] = `data:image/webp;base64,${bytes.toString("base64")}`;
  }
  return media;
}

export async function buildWebDiscoveryApp({
  outputPath = discoveryHtmlOutput,
} = {}) {
  const media = await discoveryMedia();
  const tokenCss = cardTokenCss;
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
