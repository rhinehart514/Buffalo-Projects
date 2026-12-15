import { readdirSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const APP = path.resolve(__dirname, "..");

/** Route groups whose pages are read by crawlers and agents that run no JS. */
const PUBLIC_GROUPS = ["(public)", "(utilities)", "(map)/(home)"];

function loadingFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return loadingFiles(full);
    }
    return /^loading\.(tsx|ts|jsx|js)$/u.test(entry.name)
      ? [path.relative(APP, full)]
      : [];
  });
}

describe("public pages render in place", () => {
  // A loading.tsx is a Suspense boundary around the page. React moves a
  // finished boundary larger than ~12 KB out of line even in a prerender: the
  // skeleton stays where the content goes and the content waits in a hidden
  // block for JavaScript to swap it in. Agents and crawlers that run no JS
  // read "Loading Buffalo Projects" on every page (found 2026-12-15).
  it("has no loading.tsx above a public page", () => {
    const found = PUBLIC_GROUPS.flatMap((group) =>
      loadingFiles(path.join(APP, group)),
    );
    expect(
      found,
      `Remove ${found.join(", ")}: a public page must arrive as finished HTML. Put a Suspense with a small fallback around only the slow part instead.`,
    ).toEqual([]);
  });
});
