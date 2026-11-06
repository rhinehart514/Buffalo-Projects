import { describe, expect, it, vi } from "vitest";

import { findPublishedOpening } from "./capabilities";
import { jobSlug } from "./publicPresentation";
import { getPublicJobs } from "./read";
import { PUBLISHED_JOBS_SNAPSHOT } from "./publishedSnapshot";

describe("Jobs read capabilities", () => {
  it("resolves only openings already admitted to the public index", () => {
    const readAt = new Date(PUBLISHED_JOBS_SNAPSHOT.generatedAt);
    const opening = getPublicJobs(readAt)[0];
    expect(opening).toBeDefined();
    if (!opening) {
      throw new Error("Expected a published opening fixture");
    }

    vi.useFakeTimers();
    let result: ReturnType<typeof findPublishedOpening>;
    try {
      vi.setSystemTime(readAt);
      result = findPublishedOpening({ slug: jobSlug(opening) });
    } finally {
      vi.useRealTimers();
    }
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
