/** Bundle the public discovery view using installed MCP Apps + esbuild only. */
import { build } from "esbuild";
import { createRequire } from "node:module";
import {
  mkdir,
  readFile,
  readdir,
  realpath,
  writeFile,
} from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const appDirectory = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const discoveryHtmlOutput = resolve(
  appDirectory,
  "../web/src/adapters/mcp/generated/discovery-card-html.ts",
);

async function packageRoot(inputPath) {
  let directory = dirname(await realpath(inputPath));
  while (directory.includes(`${sep}node_modules${sep}`)) {
    try {
      const metadata = JSON.parse(
        await readFile(join(directory, "package.json"), "utf8"),
      );
      if (metadata.name && metadata.version) return { directory, metadata };
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
    const parent = dirname(directory);
    if (parent === directory) break;
    directory = parent;
  }
  throw new Error(`Could not identify bundled dependency for ${inputPath}`);
}

async function dependencyNotices(metafile) {
  const roots = new Map();
  for (const output of Object.values(metafile.outputs)) {
    for (const [input, contribution] of Object.entries(output.inputs)) {
      if (
        contribution.bytesInOutput === 0 ||
        !input.split(/[\\/]/u).includes("node_modules")
      )
        continue;
      const root = await packageRoot(resolve(appDirectory, input));
      roots.set(root.directory, root);
    }
  }
  const notices = [];
  for (const { directory, metadata } of roots.values()) {
    const files = (await readdir(directory, { withFileTypes: true }))
      .filter(
        (entry) =>
          entry.isFile() &&
          /^(?:licen[cs]e|copying|notice)(?:[._-].*)?$/iu.test(entry.name),
      )
      .map((entry) => entry.name)
      .sort();
    if (
      !files.some((file) => /^(?:licen[cs]e|copying)(?:[._-].*)?$/iu.test(file))
    ) {
      throw new Error(
        `Bundled dependency ${metadata.name}@${metadata.version} has no license file.`,
      );
    }
    const texts = [];
    for (const file of files) {
      const notice = await readFile(join(directory, file), "utf8");
      if (!notice.trim())
        throw new Error(
          `Bundled dependency ${metadata.name}@${metadata.version} has an empty ${file}.`,
        );
      texts.push(`${file}\n${notice}`);
    }
    notices.push({
      name: `${metadata.name}@${metadata.version}`,
      text: texts.join("\n\n"),
    });
  }
  return notices
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(({ name, text }) => `${name}\n${"=".repeat(name.length)}\n${text}`)
    .join("\n\n");
}

export async function buildDiscoveryApp({
  outputPath = discoveryHtmlOutput,
} = {}) {
  const bundle = await build({
    absWorkingDir: appDirectory,
    entryPoints: [join(appDirectory, "src/app/discovery-card.ts")],
    bundle: true,
    write: false,
    format: "iife",
    platform: "browser",
    target: "es2020",
    minify: true,
    metafile: true,
  });
  const notices = await dependencyNotices(bundle.metafile);
  let template = await readFile(
    join(appDirectory, "src/app/discovery-card.html"),
    "utf8",
  );
  // Reuse the canonical Buffalo accent palette; keep the widget self-contained.
  const tokenCss = await readFile(
    resolve(appDirectory, "../web/src/styles/tokens.generated.css"),
    "utf8",
  );
  const tokenNames = ["blue-300", "blue-500", "blue-900", "neutral-0"];
  const tokens = tokenNames
    .map((name) => {
      const declaration = tokenCss.match(new RegExp(`--${name}:\\s*([^;]+);`));
      if (!declaration)
        throw new Error(`Missing canonical brand token ${name}`);
      return `--${name}: ${declaration[1]};`;
    })
    .join("\n");
  for (const [placeholder, replacement] of [["/*__BRAND_TOKENS__*/", tokens]]) {
    if (template.split(placeholder).length !== 2)
      throw new Error(`Missing unique ${placeholder}`);
    template = template.replace(placeholder, () => replacement);
  }
  // Reuse Next's pinned, already-installed image encoder; no new dependency.
  const assetRequire = createRequire(
    new URL("../../web/package.json", import.meta.url),
  );
  const nextRequire = createRequire(assetRequire.resolve("next/package.json"));
  const sharp = nextRequire("sharp");
  const publicDirectory = resolve(appDirectory, "../web/public");
  const eventData = JSON.parse(
    await readFile(
      resolve(appDirectory, "../web/src/data/buffalo-events.json"),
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
  const mediaJson = JSON.stringify(media).replaceAll("<", "\\u003c");
  template = template.replace(
    "<!--__MEDIA__-->",
    () => `<template id="discovery-media">${mediaJson}</template>`,
  );
  const marker = "<!--__APP_SCRIPT__-->";
  if (template.split(marker).length !== 2)
    throw new Error("Discovery template must have exactly one script marker.");
  const js = bundle.outputFiles[0].text.replace(/<\/script/giu, "<\\/script");
  const noticeHtml = notices
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
  const html = template.replace(
    marker,
    () =>
      `<script>\n${js}</script>\n<template data-buffalo-third-party-notices><pre>${noticeHtml}</pre></template>`,
  );
  await mkdir(dirname(outputPath), { recursive: true });
  // Generated web source follows the target workspace formatter without adding a dependency.
  const webRequire = createRequire(
    new URL("../../web/package.json", import.meta.url),
  );
  const prettier = webRequire("prettier");
  const formatting = await prettier.resolveConfig(discoveryHtmlOutput);
  const generatedSource = await prettier.format(
    [
      "// Generated by apps/mcp/scripts/build-discovery-app.mjs — do not edit by hand.",
      "// Self-contained MCP App; bundled dependency notices are retained inside inert template content.",
      `export const discoveryCardHtml = ${JSON.stringify(html)};`,
      "",
    ].join("\n"),
    { ...formatting, filepath: discoveryHtmlOutput },
  );
  await writeFile(outputPath, generatedSource, "utf8");
  return html;
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const html = await buildDiscoveryApp();
  console.log(
    `built discovery MCP App: ${discoveryHtmlOutput} (${(html.length / 1024).toFixed(1)} KiB)`,
  );
}
