import { describe, expect, it } from "vitest";

import { organizationMark } from "./marks";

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
