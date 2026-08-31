import { describe, expect, it } from "vitest";

import { findPublishedOpening } from "./capabilities";
import { jobSlug, PUBLIC_JOBS } from "./publicIndex";

describe("Jobs read capabilities", () => {
  it("resolves only openings already admitted to the public index", () => {
    const opening = PUBLIC_JOBS[0];
    expect(opening).toBeDefined();
    if (!opening) {
      throw new Error("Expected a published opening fixture");
    }

    const result = findPublishedOpening({ slug: jobSlug(opening) });
    expect(result).toEqual({ found: true, opening });
    expect(result.found && result.opening.sourceId).toBe(opening.sourceId);
  });

  it("returns a typed miss for blank or unknown slugs without a fallback", () => {
    expect(findPublishedOpening({ slug: "   " })).toEqual({
      found: false,
      opening: null,
    });
    expect(findPublishedOpening({ slug: "not-a-published-opening" })).toEqual({
      found: false,
      opening: null,
    });
  });

  it("rejects malformed capability input", () => {
    expect(findPublishedOpening(null)).toEqual({
      found: false,
      opening: null,
    });
    expect(findPublishedOpening({ slug: 42 })).toEqual({
      found: false,
      opening: null,
    });
  });
});
