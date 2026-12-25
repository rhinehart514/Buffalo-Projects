import { describe, expect, it } from "vitest";

import { grantAtOnce, instantClaimDomain } from "./claimRules";
import { organizationHomepage, organizationMark } from "./marks";

import { ORGANIZATION_MARKS } from "@/data/organizationMarks";

describe("organizationMark", () => {
  it("takes a verified brand mark first", () => {
    expect(organizationMark("Tapecon")).toEqual({
      src: "/jobs/brands/tapecon-mark.png",
      sourceUrl: "https://www.tapecon.com/",
    });
  });

  it("takes the logo the organization's own homepage declares next", () => {
    expect(organizationMark("Wegmans Food Markets")).toEqual({
      src: ORGANIZATION_MARKS["Wegmans Food Markets"]?.file,
      sourceUrl: ORGANIZATION_MARKS["Wegmans Food Markets"]?.sourceUrl,
    });
  });

  it("finds the logo read from the employer's own careers pages by its name", () => {
    // KeyBank's homepage refuses our reader; its careers pages gave a logo.
    expect(Object.hasOwn(ORGANIZATION_MARKS, "KeyBank")).toBe(false);
    expect(organizationMark("KeyBank")?.src).toMatch(
      /^\/jobs\/sources\/[0-9a-f]{64}\.(?:png|ico)$/u,
    );
    // Case, punctuation and a company suffix do not change who it is.
    expect(organizationMark("MOOG, Inc.")).toEqual(organizationMark("Moog"));
    expect(organizationMark("Moog")).not.toBeNull();
  });

  it("finds it by another name the organization goes by", () => {
    expect(organizationMark("Wegmans", ["Wegmans Food Markets"])).toEqual(
      organizationMark("Wegmans Food Markets"),
    );
  });

  it("falls back to the letters when we hold no logo", () => {
    expect(organizationMark("Viridi")).toBeNull();
    expect(organizationMark("")).toBeNull();
  });

  it("never uses a careers photo, a job board's masthead or an ATS vendor's logo", () => {
    // Catholic Health's careers pages gave only a photo; its mark is the one
    // its homepage declares.
    expect(organizationMark("Catholic Health")?.src).toMatch(/^\/marks\//u);
    expect(organizationMark("The Buffalo News jobs board")).toBeNull();
    expect(
      organizationMark("Planned Parenthood of Central & Western New York"),
    ).toBeNull();
  });

  it("gives an employer who opted out no mark, under any of its names", () => {
    // Floe asked not to be listed (employerOptOuts.ts). A logo held under
    // another of its names must not bring it back.
    expect(organizationMark("Floe")).toBeNull();
    expect(organizationMark("Wegmans Food Markets", ["Floe"])).toBeNull();
    expect(organizationMark("Floe", ["Tapecon"])).toBeNull();
  });
});

describe("organizationHomepage", () => {
  it("is the homepage that said it is this organization, at its root", () => {
    expect(organizationHomepage(["Tapecon, Inc."])).toBe(
      "https://www.tapecon.com/",
    );
  });

  it("leaves chains and organizations based elsewhere to a person's review", () => {
    for (const name of [
      "Target",
      "Wegmans Food Markets",
      "Ryder System",
      "Tops Friendly Markets",
      "Buffalo Construction",
    ]) {
      expect(ORGANIZATION_MARKS).toHaveProperty([name]);
      expect(organizationHomepage([name])).toBeNull();
    }
  });

  it("is the checked homepage of a local employer we hold no logo for", () => {
    expect(organizationHomepage(["Dimar Manufacturing"])).toBe(
      "https://www.dimarmfg.com/",
    );
  });

  it("is never a careers page's address", () => {
    // Moog's logo came from its careers pages, so it has a mark, no homepage.
    expect(organizationMark("Moog")).not.toBeNull();
    expect(organizationHomepage(["Moog"])).toBeNull();
  });

  it("gives an employer who opted out none", () => {
    expect(organizationHomepage(["Floe", "Tapecon"])).toBeNull();
  });

  it("lets a work email take the page at once, and still reviews schools and governments", () => {
    const tapecon = organizationHomepage(["Tapecon"]);
    const claimsAtOnce = (email: string, website: string | null) =>
      grantAtOnce({ from: "work-email", email, website, admitted: true }) !==
      null;
    expect(claimsAtOnce("maria@tapecon.com", tapecon)).toBe(true);
    expect(claimsAtOnce("maria@gmail.com", tapecon)).toBe(false);
    expect(claimsAtOnce("a@canisius.edu", "https://www.canisius.edu/")).toBe(
      false,
    );
    expect(claimsAtOnce("a@erie.gov", "https://www3.erie.gov/")).toBe(false);
    // The page only promises "right away" where that is true.
    expect(instantClaimDomain(tapecon)).toBe("tapecon.com");
    expect(instantClaimDomain("https://www.canisius.edu/")).toBeNull();
  });
});
