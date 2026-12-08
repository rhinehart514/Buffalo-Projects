// @vitest-environment jsdom
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

/**
 * jsdom (through html-encoding-sniffer → @exodus/bytes, an ES module) cannot
 * be required in the Vercel server runtime: on 2026-11-18 a facts import made
 * /api/jobs and every job page answer 500. Description HTML is converted by
 * the refresh (`descriptionMarkdown`), never on a request.
 */
const WEB = path.resolve(__dirname, "../..");

/** Routes that already reached jsdom before the guard; shrink, never grow. */
const KNOWN = new Set([
  "app/api/admin/inbox/[messageId]/route.ts",
  "app/api/admin/inbox/route.ts",
  "app/api/inbox/email/route.ts",
]);

const IMPORT =
  /(?:^|\n)\s*(import|export)\s(?!type\s)[^;]*?from\s+["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/g;
const EXTENSIONS = [".ts", ".tsx", "/index.ts", "/index.tsx"];

function resolve(from: string, specifier: string): string | null {
  if (specifier === "jsdom") {
    return "jsdom";
  }
  const base = specifier.startsWith("@/")
    ? path.join(WEB, "src", specifier.slice(2))
    : specifier.startsWith(".")
      ? path.resolve(path.dirname(from), specifier)
      : null;
  if (!base) {
    return null;
  }
  if (existsSync(base) && statSync(base).isFile()) {
    return base;
  }
  const found = EXTENSIONS.map((ext) => base + ext).find((file) =>
    existsSync(file),
  );
  return found ?? null;
}

function reachesJsdom(entry: string): boolean {
  const seen = new Set([entry]);
  const queue = [entry];
  for (let file = queue.shift(); file; file = queue.shift()) {
    for (const match of readFileSync(file, "utf8").matchAll(IMPORT)) {
      const next = resolve(file, match[2] ?? match[3] ?? "");
      if (next === "jsdom") {
        return true;
      }
      if (next && !seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return false;
}

function entries(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((item) => {
    const full = path.join(dir, item.name);
    if (item.isDirectory()) {
      return item.name === "__tests__" ? [] : entries(full);
    }
    return /^(route|page|layout)\.tsx?$/u.test(item.name) ? [full] : [];
  });
}

describe("server routes and jsdom", () => {
  it("no request path loads jsdom beyond the known inbox routes", () => {
    const reaching = entries(path.join(WEB, "app"))
      .filter(reachesJsdom)
      .map((file) => path.relative(WEB, file))
      .filter((file) => !KNOWN.has(file));
    expect(reaching).toEqual([]);
  });
});
