import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { listChecksForLink } from "./linkChecks";
import { setColumnSharing } from "./store";
import { visibleToLinks, visibleToPublic } from "./visibility";

import { createFirestoreFixture } from "@/test/firestoreFixture";

const run = {
  repo: "me/app",
  verdict: "$207",
  tone: "yes",
  detail: "",
  source: "",
  simulated: false,
  runAt: "2026-11-13T12:00:00.000Z",
  runBy: "Stripe",
  history: [],
};
const stripe = {
  ...run,
  analysis: "stripe-revenue",
  postedBy: { kind: "connection", id: "c1", name: "Stripe" },
};
const vercel = {
  ...run,
  analysis: "vercel-deploy",
  runBy: "Vercel",
  postedBy: { kind: "connection", id: "c2", name: "Vercel" },
};
const search = {
  ...run,
  analysis: "search",
  runBy: "seo skill",
  postedBy: { kind: "agent", id: "seo", name: "seo" },
};
const unrecorded = { ...run, analysis: "a11y", postedBy: undefined };

describe("who sees what a connection posted", () => {
  it("keeps connection results from anyone sent a link, until the column is shared", () => {
    // @ts-expect-error fixtures are the stored shape without schema defaults
    const all = [stripe, vercel, search, unrecorded];
    expect(visibleToLinks(all, []).map((check) => check.analysis)).toEqual([
      "search",
      "a11y",
    ]);
    expect(
      visibleToLinks(all, ["stripe-revenue"]).map((check) => check.analysis),
    ).toEqual(["stripe-revenue", "search", "a11y"]);
  });

  it("never lets a connection result onto a public page, shared or not", () => {
    // @ts-expect-error fixtures are the stored shape without schema defaults
    const all = [stripe, vercel, search, unrecorded];
    expect(visibleToPublic(all).map((check) => check.analysis)).toEqual([
      "search",
      "a11y",
    ]);
  });

  it("is what a shared link reads from the store", async () => {
    const fixture = createFirestoreFixture();
    for (const check of [stripe, vercel, search]) {
      fixture.seed(
        `builders/owner/projectChecks/me~app~${check.analysis}`,
        check,
      );
    }
    const keys = async () =>
      (await listChecksForLink("owner", fixture.db))
        .map((check) => check.analysis)
        .sort();
    expect(await keys()).toEqual(["search"]);
    await setColumnSharing("owner", "vercel-deploy", "link", fixture.db);
    expect(await keys()).toEqual(["search", "vercel-deploy"]);
    // Another owner's setting shares nothing of this owner's.
    await setColumnSharing("someone", "stripe-revenue", "link", fixture.db);
    expect(await keys()).toEqual(["search", "vercel-deploy"]);
  });
});

/** Every source file under a folder, tests left out. */
function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      return name === "node_modules" ? [] : sources(path);
    }
    return /\.(ts|tsx)$/.test(name) && !/\.test\./.test(name) ? [path] : [];
  });
}

describe("every read that reaches someone else goes through the filter", () => {
  const root = join(__dirname, "../..");
  const reachingOthers = [
    "app/(public)",
    "src/exchanges",
    "src/profile/public",
    "src/record",
  ];
  it("no public, exchange or record source reads Results unfiltered", () => {
    const offenders = reachingOthers
      .flatMap((dir) => sources(join(root, dir)))
      .filter((file) => {
        const text = readFileSync(file, "utf8");
        return (
          /\blistChecks\b/.test(text) ||
          /collection\(["']projectChecks["']\)/.test(text)
        );
      });
    expect(offenders).toEqual([]);
  });

  it("the shared grid and the exchange view use the filtered read", () => {
    for (const file of [
      "app/(utilities)/grid/[token]/page.tsx",
      "src/exchanges/sharedProject.ts",
    ]) {
      expect(readFileSync(join(root, file), "utf8")).toContain(
        "listChecksForLink",
      );
    }
  });
});
