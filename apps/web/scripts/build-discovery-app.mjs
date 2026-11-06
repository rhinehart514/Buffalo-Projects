import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { buildDiscoveryApp } from "../../mcp/scripts/build-discovery-app.mjs";

const webDirectory = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const discoveryHtmlOutput = resolve(
  webDirectory,
  "src/adapters/mcp/generated/discovery-card-html.ts",
);

export async function buildWebDiscoveryApp({
  outputPath = discoveryHtmlOutput,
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
  const tokenCss = await readFile(
    join(webDirectory, "src/styles/tokens.generated.css"),
    "utf8",
  );
  const webRequire = createRequire(new URL("../package.json", import.meta.url));
  const prettier = webRequire("prettier");
  const formatting = await prettier.resolveConfig(discoveryHtmlOutput);
  return buildDiscoveryApp({
    outputPath,
    tokenCss,
    media,
    formatSource: (source) =>
      prettier.format(source, { ...formatting, filepath: discoveryHtmlOutput }),
  });
}
