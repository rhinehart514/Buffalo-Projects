import { describe, expect, it } from "vitest";

import { FILM } from "./film";
import { betaMetadata } from "./metadata";
import { publicPage } from "./publicPage";

import { sitemapEntries } from "@/lib/publicPages";

describe("/beta metadata", () => {
  it("is indexable, with its own title, description and canonical", () => {
    expect(betaMetadata.robots).toMatchObject({ index: true, follow: true });
    expect(betaMetadata.title).toEqual({
      absolute: "Join the builders beta · Buffalo Projects",
    });
    expect(betaMetadata.description).toMatch(
      /^Buffalo Projects keeps the record of what you're making/,
    );
    expect(betaMetadata.alternates?.canonical).toBe(
      "https://buffaloprojects.com/beta",
    );
    expect(betaMetadata.openGraph).toMatchObject({
      title: "What you're making, kept true in one place.",
      url: "https://buffaloprojects.com/beta",
    });
  });

  it("goes in the sitemap at its path", () => {
    expect(sitemapEntries([publicPage])).toEqual([
      expect.objectContaining({ url: "https://buffaloprojects.com/beta" }),
    ]);
  });

  it("shows no film until one is finished", () => {
    expect(FILM).toBeNull();
  });
});
