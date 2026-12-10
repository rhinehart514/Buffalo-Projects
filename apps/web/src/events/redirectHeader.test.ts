import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

import { describe, expect, it } from "vitest";

// Ended events and series leave through permanentRedirect() in their pages.
// Next 16.4.5 sets that location during a fresh ISR render and then replays
// the render's cached headers with appendHeader, so the response carried two
// Location headers. Google's front end joined them into "/events,/events", a
// 404, and every ended event page lost its ranking from Nov 23 to Dec 10.
// patches/next@16.4.5.patch makes the replay set location instead. If a Next
// upgrade drops the patch, this fails: check the new version still sends one
// Location (build a page with revalidate that calls permanentRedirect, then
// curl it twice) before deleting the patch and this test.
describe("page redirects send one Location header", () => {
  const require = createRequire(import.meta.url);
  const nextRoot = require
    .resolve("next/package.json")
    .replace(/package\.json$/u, "");

  for (const template of [
    "dist/build/templates/app-page-runtime.js",
    "dist/esm/build/templates/app-page-runtime.js",
  ]) {
    it(`${template} sets a replayed location instead of appending it`, () => {
      const source = readFileSync(`${nextRoot}${template}`, "utf8");
      expect(source).toContain("if (key.toLowerCase() === 'location') {");
    });
  }
});
