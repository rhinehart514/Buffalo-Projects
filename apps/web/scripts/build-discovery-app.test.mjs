import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import {
  buildWebDiscoveryApp,
  discoveryHtmlOutput,
  encodeCardImage,
} from "./build-discovery-app.mjs";

test("discovery bundle is reproducible, self-contained, and retains dependency licenses", async () => {
  const temporary = await mkdtemp(join(tmpdir(), "buffalo-discovery-"));
  try {
    const outputPath = join(temporary, "discovery-html.ts");
    const html = await buildWebDiscoveryApp({ outputPath });
    const generated = await readFile(outputPath, "utf8");
    // sharp's WebP encoder is not byte-identical across platforms (macOS
    // arm64 vs Linux x64 differ by a few bytes), so image bytes are compared
    // by presence and order, and everything else exactly.
    const withoutImageBytes = (source) =>
      source.replaceAll(
        /data:image\/webp;base64,[A-Za-z0-9+/=]+/gu,
        "data:image/webp;base64,…",
      );
    assert.equal(
      withoutImageBytes(generated),
      withoutImageBytes(await readFile(discoveryHtmlOutput, "utf8")),
      "Run pnpm mcp:build:discovery to refresh checked-in output.",
    );
    assert.ok(html.includes("data-buffalo-third-party-notices"));
    assert.ok(html.includes("@modelcontextprotocol/ext-apps@"));
    assert.ok(html.includes("MIT License"));
    assert.doesNotMatch(
      html,
      /<script[^>]+src=|<link[^>]+href=|<img\b|<iframe\b/iu,
    );
    assert.doesNotMatch(html, /<!--__APP_SCRIPT__-->/u);
    const mediaTemplate =
      /<template id="discovery-media">([^<]+)<\/template>/u.exec(html);
    assert.ok(
      mediaTemplate,
      "All visual bytes must be embedded, never fetched.",
    );
    const media = JSON.parse(mediaTemplate[1]);
    assert.ok(media["/landing/buffalo-dusk.png"]);
    for (const [path, uri] of Object.entries(media)) {
      assert.match(
        path,
        /^\/(?:events|landing)\/[a-z0-9-]+\.(?:png|jpe?g|webp)$/u,
      );
      assert.match(uri, /^data:image\/webp;base64,[A-Za-z0-9+/=]+$/u);
      const bytes = Buffer.from(uri.split(",")[1], "base64");
      assert.equal(bytes.toString("ascii", 0, 4), "RIFF");
      assert.equal(bytes.toString("ascii", 8, 12), "WEBP");
      assert.ok(bytes.length <= 180_000);
    }
    assert.ok(
      html.length < 2_000_000,
      "Entire self-contained app has a bounded byte budget.",
    );
    assert.ok(html.includes('id="search-form"'));
    assert.ok(html.includes("ui/initialize"));
    assert.ok(html.includes("ui/notifications/tool-result"));
    assert.ok(html.includes("tools/call"));
    assert.ok(html.includes("ui/open-link"));
    assert.doesNotMatch(
      html,
      /localStorage|sessionStorage|navigator\.sendBeacon/u,
    );
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
});

test("a card image is encoded once, and again when the image or the encoder changes", async () => {
  const cacheDirectory = await mkdtemp(join(tmpdir(), "buffalo-card-images-"));
  let encodes = 0;
  const encoder = (version) =>
    Object.assign(
      (source) => ({
        resize: () => ({
          webp: () => ({
            toBuffer: async () => {
              encodes += 1;
              return Buffer.from(`${version}:${source}`);
            },
          }),
        }),
      }),
      { versions: { vips: version } },
    );
  const encode = (source, version = "1") =>
    encodeCardImage({
      source: Buffer.from(source),
      sharp: encoder(version),
      cacheDirectory,
    });
  try {
    assert.equal(String(await encode("a")), "1:a");
    assert.equal(String(await encode("a")), "1:a");
    assert.equal(encodes, 1);
    assert.equal(String(await encode("b")), "1:b");
    assert.equal(String(await encode("a", "2")), "2:a");
    assert.equal(encodes, 3);
    const shared = await Promise.all(
      ["c", "c", "c", "c"].map((source) => encode(source)),
    );
    assert.deepEqual(shared.map(String), ["1:c", "1:c", "1:c", "1:c"]);
    assert.ok(
      (await readdir(cacheDirectory)).every((name) => name.endsWith(".webp")),
    );
  } finally {
    await rm(cacheDirectory, { recursive: true, force: true });
  }
});
