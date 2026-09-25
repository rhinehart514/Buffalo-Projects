import { describe, expect, it } from "vitest";

import {
  listJobSourcesMcpOutputSchema,
  searchJobsForMcp,
  searchJobsMcpInputSchema,
  searchJobsMcpOutputSchema,
} from "../jobsMcpService";
import { listPublishedJobSources } from "../jobSearchService";

describe("jobs MCP output contract", () => {
  it("matches every live search result and source list", async () => {
    const result = await searchJobsForMcp(
      searchJobsMcpInputSchema.parse({ limit: 50 }),
    );
    expect(result.jobs.length).toBeGreaterThan(0);
    expect(searchJobsMcpOutputSchema.safeParse(result).success).toBe(true);
    expect(
      listJobSourcesMcpOutputSchema.safeParse(listPublishedJobSources())
        .success,
    ).toBe(true);
  });
});
