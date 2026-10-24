import type { Metadata } from "next";
import { describe, expect, it } from "vitest";

import { buildSeasonMetadata as buildSeason } from "../(public)/build-season/metadata";
import { metadata as chat } from "../(public)/chat/page";
import { metadata as earlyAccess } from "../(public)/early-access/page";
import { metadata as shipped } from "../(public)/shipped/page";
import sitemap from "../sitemap";

const NOINDEX = { index: false, follow: false };

describe("internal pages", () => {
  it.each([["/early-access", earlyAccess]] as [string, Metadata][])(
    "keeps %s out of search",
    async (path, page) => {
      expect(page.robots).toEqual(NOINDEX);
      const urls = (await sitemap()).map(
        (entry) => new URL(entry.url).pathname,
      );
      expect(urls).not.toContain(path);
    },
  );

  it("lists the Build area once and none of the index URLs it replaced", async () => {
    expect(shipped.robots).toBeUndefined();
    const urls = (await sitemap()).map((entry) => new URL(entry.url).pathname);
    expect(urls.filter((url) => url === "/shipped")).toHaveLength(1);
    for (const path of ["/asks", "/exhibits", "/production", "/science-fair"]) {
      expect(urls).not.toContain(path);
    }
  });

  it("lists Build Season for search now that it is public", async () => {
    expect(buildSeason.robots).toBeUndefined();
    const urls = (await sitemap()).map((entry) => new URL(entry.url).pathname);
    expect(urls.filter((url) => url === "/build-season")).toHaveLength(1);
  });

  it("leaves the site suffix to the root title template", () => {
    for (const page of [chat]) {
      expect(String(page.title)).not.toContain("Buffalo Projects");
    }
  });
});
