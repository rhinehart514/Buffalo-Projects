import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import test from "node:test";

import {
  ciTier,
  needsCoverage,
  parseNameStatus,
  RISKY,
  SMALL_LIMIT,
} from "./ci-tier.mjs";

const m = (path) => ({ status: "M", path });

test("prose alone needs nothing built", () => {
  assert.equal(ciTier([m("docs/product.md"), m("AGENTS.md")]), "docs");
  assert.equal(ciTier([]), "docs");
});

test("a few app files get the fast lane", () => {
  assert.equal(
    ciTier([
      m("apps/web/src/profile/public/record/BuilderView.tsx"),
      m("apps/web/app/(public)/builders/page.tsx"),
      m("docs/mcp.md"),
    ]),
    "small",
  );
});

test("dependencies, config, contracts and data get everything", () => {
  for (const path of [
    "pnpm-lock.yaml",
    "apps/web/package.json",
    ".github/workflows/ci.yml",
    "apphosting.yaml",
    "firestore.rules",
    "firestore.indexes.json",
    "apps/web/next.config.mjs",
    "apps/web/proxy.ts",
    "packages/schema/src/projectRecord.ts",
    "apps/web/app/mcp/route.ts",
    "apps/web/app/api/agent/mcp/route.ts",
    "apps/web/src/adapters/mcp/publicServer.ts",
    "apps/web/src/adapters/mcp/publicTools.json",
    "apps/web/src/composition/securityHeaders.json",
    "apps/web/src/lib/http/gzippedPaths.json",
    "apps/web/src/data/jobs.json",
    "scripts/check-plan.mjs",
    "apps/web/scripts/route-layouts-intended.json",
  ]) {
    assert.equal(ciTier([m(path)]), "full", path);
  }
});

test("every risky path still names a file", () => {
  const files = execFileSync("git", ["ls-files", "-z"], {
    cwd: new URL("..", import.meta.url),
    encoding: "utf8",
    maxBuffer: 1 << 26,
  }).split("\0");
  assert.deepEqual(
    RISKY.filter((re) => !files.some((file) => re.test(file))).map(String),
    [],
    "These match nothing, so a change to the code they guarded now gets the small tier. Point them at where it moved, or delete them.",
  );
});

test("adding or removing a page changes what the build makes", () => {
  assert.equal(
    ciTier([{ status: "A", path: "apps/web/app/(link)/s/[token]/page.tsx" }]),
    "full",
  );
  assert.equal(
    ciTier([{ status: "M", path: "apps/web/app/(link)/s/[token]/page.tsx" }]),
    "small",
  );
});

test("root-level routes and file conventions count too", () => {
  for (const path of [
    "apps/web/app/page.tsx",
    "apps/web/app/not-found.tsx",
    "apps/web/app/sitemap.ts",
    "apps/web/app/(public)/jobs/opengraph-image.tsx",
  ]) {
    assert.equal(ciTier([{ status: "A", path }]), "full", path);
    assert.equal(ciTier([{ status: "D", path }]), "full", path);
  }
});

test("a big change gets everything", () => {
  const files = Array.from({ length: SMALL_LIMIT + 1 }, (_, i) =>
    m(`apps/web/src/x${i}.ts`),
  );
  assert.equal(ciTier(files), "full");
});

test("a moved route counts as removed and added", () => {
  const rows = parseNameStatus(
    "R100\tapps/web/app/api/auth/github/callback/route.ts\tapps/web/app/api/github/callback/signin/route.ts\nM\tapps/web/src/lib/http/oauthConnection.ts\n",
  );
  assert.deepEqual(rows.map((r) => r.status), ["D", "A", "M"]);
  assert.equal(ciTier(rows), "full");
});

test("coverage runs only when a file with a floor was added or edited", () => {
  const service = "apps/web/src/projects/service.ts";
  assert.equal(needsCoverage([m(service)]), true);
  assert.equal(needsCoverage([{ status: "D", path: service }]), false);
  assert.equal(
    needsCoverage([
      m(".github/workflows/ci.yml"),
      m("apps/web/src/projects/service.test.ts"),
      m("apps/web/src/components/Card.tsx"),
    ]),
    false,
  );
});
