import type { Metadata } from "next";
import { describe, expect, it } from "vitest";

import { metadata as asks } from "../(public)/asks/page";
import { metadata as chat } from "../(public)/chat/page";
import { metadata as earlyAccess } from "../(public)/early-access/page";
import { metadata as exhibits } from "../(public)/exhibits/page";
import { metadata as production } from "../(public)/production/page";
import { metadata as scienceFair } from "../(public)/science-fair/page";
import { metadata as datatest } from "../datatest/page";
import sitemap from "../sitemap";

const NOINDEX = { index: false, follow: false };

describe("internal pages", () => {
  it.each([
    ["/asks", asks],
    ["/production", production],
    ["/science-fair", scienceFair],
    ["/exhibits", exhibits],
    ["/datatest", datatest],
    ["/early-access", earlyAccess],
  ] as [string, Metadata][])("keeps %s out of search", async (path, page) => {
    expect(page.robots).toEqual(NOINDEX);
    const urls = (await sitemap()).map((entry) => new URL(entry.url).pathname);
    expect(urls).not.toContain(path);
  });

  it("leaves the site suffix to the root title template", () => {
    for (const page of [asks, chat, production, scienceFair]) {
      expect(String(page.title)).not.toContain("Buffalo Projects");
    }
  });
});
