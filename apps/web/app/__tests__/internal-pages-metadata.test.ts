import type { Metadata } from "next";
import { describe, expect, it } from "vitest";

import { metadata as auth } from "../(auth)/layout";
import { metadata as admin } from "../(authenticated)/admin/page";
import { metadata as app } from "../(authenticated)/app/layout";
import { metadata as cli } from "../cli/layout";
import { metadata as about } from "../(public)/about/page";
import { metadata as chat } from "../(public)/chat/page";
import { metadata as asks } from "../(public)/asks/page";
import sitemap from "../sitemap";

const NOINDEX = { index: false, follow: false };

describe("internal pages", () => {
  it.each<[string, Metadata]>([
    ["account access", auth],
    ["administration", admin],
    ["personal workspace", app],
    ["CLI authorization", cli],
  ])("keeps %s out of search", (_name, metadata) => {
    expect(metadata?.robots).toEqual(NOINDEX);
  });

  it("keeps an image in the About page's social preview", () => {
    expect(about.openGraph?.images).toEqual([
      expect.objectContaining({
        url: "https://buffaloprojects.com/og-image.png",
      }),
    ]);
  });

  it("lists no page that now redirects to another", async () => {
    const urls = (await sitemap()).map((entry) => new URL(entry.url).pathname);
    for (const path of [
      "/start",
      "/early-access",
      "/open-cohort",
      "/spaces",
      "/spaces/469-franklin",
      "/vision",
      "/chatgpt",
      "/reports",
      "/methodology/jobs-and-events",
      "/guides/wny-ai-resources",
      "/cohorts/interest",
    ]) {
      expect(urls).not.toContain(path);
    }
    expect(urls).toContain("/reports/buffalo-jobs");
    expect(urls).toContain("/cohorts/october-13");
  });

  it("lists the asks index once and none of the retired Build-area URLs", async () => {
    expect(asks.robots).toBeUndefined();
    const urls = (await sitemap()).map((entry) => new URL(entry.url).pathname);
    expect(urls.filter((url) => url === "/asks")).toHaveLength(1);
    for (const path of [
      "/shipped",
      "/exhibits",
      "/production",
      "/science-fair",
    ]) {
      expect(urls).not.toContain(path);
    }
  });

  it("leaves the site suffix to the root title template", () => {
    for (const page of [chat]) {
      expect(String(page.title)).not.toContain("Buffalo Projects");
    }
  });
});
