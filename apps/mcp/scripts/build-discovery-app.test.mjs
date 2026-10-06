import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import {
  buildDiscoveryApp,
  discoveryHtmlOutput,
} from "./build-discovery-app.mjs";

test("discovery bundle is reproducible, self-contained, and retains dependency licenses", async () => {
  const temporary = await mkdtemp(join(tmpdir(), "buffalo-discovery-"));
  try {
    const outputPath = join(temporary, "discovery-html.ts");
    const html = await buildDiscoveryApp({ outputPath });
    const generated = await readFile(outputPath, "utf8");
    assert.equal(
      generated,
      await readFile(discoveryHtmlOutput, "utf8"),
      "Run build-discovery-app.mjs to refresh checked-in output.",
    );
    assert.ok(html.includes("data-buffalo-third-party-notices"));
    assert.ok(html.includes("@modelcontextprotocol/ext-apps@"));
    assert.ok(html.includes("MIT License"));
    assert.doesNotMatch(
      html,
      /<script[^>]+src=|<link[^>]+href=|<img\b|<iframe\b/iu,
    );
    assert.doesNotMatch(html, /<!--__APP_SCRIPT__-->/u);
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
