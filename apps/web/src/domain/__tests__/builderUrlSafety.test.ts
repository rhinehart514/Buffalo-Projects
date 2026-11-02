import { describe, expect, it } from "vitest";

import {
  BuilderUrlValidationError,
  normalizeBuilderUrlPatch,
} from "../builderUrlSafety";

describe("normalizeBuilderUrlPatch", () => {
  it("keeps a GitHub connect working when the read model left links undefined", () => {
    // The shape the GitHub callback writes: the hydrated socialLinks spread,
    // where a missing or unsafe legacy link reads back as undefined.
    const patch = normalizeBuilderUrlPatch({
      socialLinks: {
        twitter: undefined,
        linkedin: "https://www.linkedin.com/in/someone",
        github: "https://github.com/someone",
        website: undefined,
      },
    });
    expect(patch["socialLinks"]).toEqual({
      linkedin: "https://www.linkedin.com/in/someone",
      github: "https://github.com/someone",
    });
  });

  it("still rejects a non-URL value someone actually wrote", () => {
    expect(() =>
      normalizeBuilderUrlPatch({ socialLinks: { twitter: "@someone" } }),
    ).toThrow(BuilderUrlValidationError);
  });

  it("still clears a link written as an empty string", () => {
    expect(
      normalizeBuilderUrlPatch({ socialLinks: { website: "" } })["socialLinks"],
    ).toEqual({ website: "" });
  });
});
