// @vitest-environment node

import { nowAnswer } from "buffalo-projects-mcp/servers";
import { describe, expect, it } from "vitest";

const SITE = "https://buffaloprojects.com";

const portfolio = {
  projects: [
    { project: { id: "p1", name: "Koda" }, state: { activity: [0, 3, 1] } },
    { project: { id: "p2", name: "Lathe" }, state: { activity: [0, 0, 0] } },
  ],
};

describe("buffalo.now", () => {
  it("lists every handoff first, with its project, then the focus project's facts", () => {
    const answer = nowAnswer({
      site: SITE,
      portfolio,
      handoffs: {
        waiting: [
          {
            projectId: "p2",
            ask: "Review the pricing page",
            next: 'buffalo.handoff_state { handoffId: "h1" }',
          },
        ],
        forYourPerson: [
          { projectId: "p1", ask: "Approve the share link", link: "/h/2" },
        ],
      },
      week: null,
      focus: {
        id: "p1",
        record: {
          sources: [],
          measures: { health: { funding: { meets: 2, unknown: 5 } } },
        },
      },
    });
    expect(answer.now.map((item) => item.kind)).toEqual([
      "your-move",
      "your-person",
      "open",
    ]);
    expect(answer.now[0]?.what).toBe("Review the pricing page (Lathe)");
    expect(answer.project).toEqual({ id: "p1", name: "Koda" });
    expect(answer.projects).toBe(2);
    expect(answer.week).toBeNull();
    expect(answer.next).toContain('buffalo.project { projectId: "p1" }');
  });

  it("gives someone with no project a way in and what is open, never an empty answer", () => {
    const answer = nowAnswer({
      site: SITE,
      portfolio: { projects: [] },
      handoffs: null,
      week: { since: null, searches: [], savedChanges: [], applications: [] },
      focus: null,
    });
    expect(answer.now).toEqual([]);
    expect(answer.project).toBeNull();
    expect(answer.next).toMatch(/buffalo\.onboard/u);
    expect(answer.next).toMatch(/search_jobs and search_events/u);
  });

  it("counts what is new in their week since they last looked", () => {
    const answer = nowAnswer({
      site: SITE,
      portfolio,
      handoffs: null,
      week: {
        since: "2026-12-10T00:00:00.000Z",
        searches: [
          {
            rows: [
              { firstSeenAt: "2026-12-12T00:00:00.000Z" },
              { firstSeenAt: "2026-12-01T00:00:00.000Z" },
            ],
          },
        ],
        savedChanges: [{ title: "Came down" }],
        applications: [],
      },
      focus: null,
    });
    expect(answer.week).toEqual({
      searches: 1,
      new: 1,
      savedChanges: 1,
      applications: 0,
    });
    expect(answer.next).toMatch(/1 new for their saved searches/u);
  });

  it("names how many handoffs it left out", () => {
    const answer = nowAnswer({
      site: SITE,
      portfolio,
      handoffs: {
        waiting: Array.from({ length: 8 }, (_, n) => ({ ask: `Ask ${n}` })),
      },
      week: null,
      focus: null,
    });
    expect(answer.now).toHaveLength(5);
    expect(answer.next).toMatch(/^3 more handoffs wait: buffalo\.handoffs\./u);
  });
});
