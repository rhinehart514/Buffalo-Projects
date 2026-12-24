import { describe, expect, it } from "vitest";

import { linkOrigin } from "./linkOrigin";
import { getSiteUrl } from "@/lib/siteOrigin";

const from = (url: string) => new Request(url);

describe("linkOrigin", () => {
  it("is the address the person is on outside production", () => {
    expect(linkOrigin(from("http://localhost:3401/api/x"), "development")).toBe(
      "http://localhost:3401",
    );
  });

  it("is the site's own address in production, whatever host was asked", () => {
    expect(
      linkOrigin(from("https://some-preview.vercel.app/api/x"), "production"),
    ).toBe(getSiteUrl());
    expect(
      linkOrigin(from("https://some-preview.vercel.app/api/x"), "production"),
    ).not.toContain("vercel.app");
  });
});
