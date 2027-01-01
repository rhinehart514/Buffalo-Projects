import type { Metadata } from "next";
import { describe, expect, it } from "vitest";

import { metadata as auth } from "../(auth)/layout";
import { metadata as admin } from "../(authenticated)/admin/page";
import { metadata as app } from "../(authenticated)/app/layout";
import { metadata as cli } from "../cli/layout";
import { metadata as about } from "../(public)/about/page";
import { publicPageIndex } from "../publicPageIndex";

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

  it("lists neither /asks, which was cut, nor the retired Build-area and vision URLs", async () => {
    const urls = (await publicPageIndex()).map(({ path }) => path);
    for (const path of [
      "/asks",
      "/shipped",
      "/exhibits",
      "/production",
      "/science-fair",
      "/vision",
    ]) {
      expect(urls).not.toContain(path);
    }
  });
});
