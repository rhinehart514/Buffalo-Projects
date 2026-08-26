import { describe, expect, it } from "vitest";

import { sourceBucket, stableWorkOperationId, summarizeVelocity } from "./work";

describe("MCP work helpers", () => {
  it("keeps operation IDs stable and honors explicit IDs", () => {
    const input = {
      title: "Shipped a feature",
      note: "A real outcome",
      projectId: "project-1",
      sourceUrl: "https://example.com/work",
    };

    expect(stableWorkOperationId(input)).toBe(stableWorkOperationId(input));
    expect(
      stableWorkOperationId({ ...input, operationId: "provided-id" }),
    ).toBe("provided-id");
  });

  it("groups source variants into stable velocity buckets", () => {
    expect(sourceBucket("github_commit")).toBe("github");
    expect(sourceBucket("github_release")).toBe("github");
    expect(sourceBucket("mcp")).toBe("mcp");
    expect(sourceBucket("unknown")).toBe("manual");
  });

  it("summarizes recent entries by source and active day", () => {
    const summary = summarizeVelocity(
      [
        {
          id: "one",
          title: "MCP work",
          source: "mcp",
          dateKey: "2026-08-25",
          visibility: "private",
        },
        {
          id: "two",
          title: "GitHub work",
          source: "github_commit",
          dateKey: "2026-08-24",
          visibility: "public",
        },
      ],
      30,
    );

    expect(summary).toMatchObject({
      totalEntries: 2,
      activeDays: 2,
      bySource: { mcp: 1, github: 1 },
      byDay: { "2026-08-24": 1, "2026-08-25": 1 },
    });
  });
});
