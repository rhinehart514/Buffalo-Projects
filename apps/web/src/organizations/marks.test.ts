import { describe, expect, it } from "vitest";

import { organizationMark } from "./marks";

describe("organizationMark", () => {
  it("takes a verified brand mark first", () => {
    expect(organizationMark("Tapecon")).toEqual({
      src: "/jobs/brands/tapecon-mark.png",
      sourceUrl: "https://www.tapecon.com/",
    });
  });

  it("finds the logo read from the employer's own careers pages by its name", () => {
    expect(organizationMark("Wegmans Food Markets")?.src).toMatch(
      /^\/jobs\/sources\/[0-9a-f]{64}\.png$/u,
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
    expect(organizationMark("Mean Guppy")).toBeNull();
    expect(organizationMark("")).toBeNull();
  });

  it("never uses a careers photo, a job board's masthead or an ATS vendor's logo", () => {
    expect(organizationMark("Catholic Health")).toBeNull();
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
