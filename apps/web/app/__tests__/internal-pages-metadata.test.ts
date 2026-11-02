import type { Metadata } from "next";
import { describe, expect, it } from "vitest";

import { metadata as auth } from "../(auth)/layout";
import { metadata as admin } from "../(authenticated)/admin/page";
import { metadata as app } from "../(authenticated)/app/layout";
import { metadata as manage } from "../(authenticated)/manage/layout";
import { metadata as cli } from "../cli/layout";
import { metadata as about } from "../(public)/about/page";
import { buildSeasonMetadata as buildSeason } from "../(public)/vision/metadata";
import { metadata as chat } from "../(public)/chat/page";
import { metadata as earlyAccess } from "../(public)/early-access/page";
import { metadata as shipped } from "../(public)/shipped/page";
import sitemap from "../sitemap";

const NOINDEX = { index: false, follow: false };

describe("internal pages", () => {
  it.each<[string, Metadata]>([
    ["account access", auth],
    ["administration", admin],
    ["personal workspace", app],
    ["management workspace", manage],
    ["CLI authorization", cli],
  ])("keeps %s out of search", (_name, metadata) => {
    expect(metadata?.robots).toEqual(NOINDEX);
  });

  it("gives the vision page its own canonical and share URL", () => {
    expect(buildSeason.alternates?.canonical).toBe(
      "https://buffaloprojects.com/vision",
    );
    expect(buildSeason.openGraph?.url).toBe(
      "https://buffaloprojects.com/vision",
    );
  });

  it("keeps an image in the About page's social preview", () => {
    expect(about.openGraph?.images).toEqual([
      expect.objectContaining({
        url: "https://buffaloprojects.com/og-image.png",
      }),
    ]);
  });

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

  it("lists the vision page for search", async () => {
    expect(buildSeason.robots).toBeUndefined();
    const urls = (await sitemap()).map((entry) => new URL(entry.url).pathname);
    expect(urls.filter((url) => url === "/vision")).toHaveLength(1);
  });

  it("leaves the site suffix to the root title template", () => {
    for (const page of [chat]) {
      expect(String(page.title)).not.toContain("Buffalo Projects");
    }
  });
});
