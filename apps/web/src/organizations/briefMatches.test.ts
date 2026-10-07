import { describe, expect, it } from "vitest";

import { briefMatchesResponseSchema } from "./briefMatchContract";
import { matchBriefs, type PublishedBrief } from "./briefMatches";

const source = {
  projectId: "p",
  title: "Door list",
  text: ["Community events sign-in"],
};
const brief: PublishedBrief = {
  organizationId: "org",
  organizationName: "Demo organization",
  offering: {
    id: "brief",
    kind: "project",
    title: "Community events sign-in",
    description: "Help record attendance",
    audience: "",
    action: "Inquire",
    url: "https://example.org",
    deadline: null,
  },
};

describe("brief matches", () => {
  it("connects matching work to the precise brief without applying", () => {
    const matches = matchBriefs([source], [brief]);
    expect(matches[0]).toMatchObject({
      projectId: "p",
      offeringId: "brief",
      path: "/app/connect/org?offering=brief",
      because: ["community", "event", "sign"],
    });
    expect(briefMatchesResponseSchema.parse({ matches }).matches).toHaveLength(
      1,
    );
  });
  it("excludes expired and non-project offerings and weak coincidences", () => {
    expect(
      matchBriefs(
        [source],
        [
          {
            ...brief,
            offering: { ...brief.offering, deadline: "2026-01-01T00:00:00Z" },
          },
          { ...brief, offering: { ...brief.offering, kind: "job" } },
          {
            ...brief,
            offering: {
              ...brief.offering,
              title: "Community garden",
              description: "Plants",
              audience: "",
            },
          },
        ],
        Date.parse("2026-10-07T00:00:00Z"),
      ),
    ).toEqual([]);
  });
  it("returns no matches without owned inputs", () => {
    expect(matchBriefs([], [brief])).toEqual([]);
  });
});
