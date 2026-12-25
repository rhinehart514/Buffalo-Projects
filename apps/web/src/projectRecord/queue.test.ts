import { describe, expect, it } from "vitest";

import type { HandoffRead } from "./handoffStore";
import {
  ageWords,
  ESCALATE_DAYS,
  holderWords,
  queueOf,
  type QueueReading,
} from "./queue";

const NOW = new Date("2026-12-16T15:00:00Z");
const ago = (days: number) =>
  new Date(NOW.getTime() - days * 86_400_000).toISOString();

const reading = (
  over: Partial<QueueReading> & { pace?: number } = {},
): QueueReading => ({
  sinceEvidence: 1,
  quiet: false,
  backBurner: false,
  reports: { progress: true, live: false, saved: false },
  measures: { pace: [over.pace ?? 1] },
  health: { urgent: [] },
  ...over,
});

function handoff(over: Partial<HandoffRead> = {}): HandoffRead {
  return {
    id: "h1",
    projectId: "p1",
    projectName: "Rink",
    ask: "Draft the launch post",
    detail: null,
    url: null,
    needsPerson: false,
    from: { kind: "person", id: "me" },
    to: { kind: "agent", keyId: "k1", holderId: "sam", label: "Claude" },
    state: "working",
    history: [
      {
        state: "submitted",
        at: ago(5),
        by: { kind: "person", id: "me" },
        message: null,
        artifacts: [],
      },
    ],
    artifacts: [],
    consent: null,
    createdAt: ago(5),
    updatedAt: ago(1),
    stateWords: "Working",
    link: "https://buffaloprojects.com/h/h1",
    turn: "theirs",
    next: "",
    ...over,
  } as HandoffRead;
}

const projects = [
  { id: "p1", name: "Rink", href: "/b/me/p1" },
  { id: "p2", name: "Bakery", href: "/b/me/p2" },
];

describe("queueOf", () => {
  it("is empty when every project goes as usual and nothing waits", () => {
    expect(
      queueOf({
        projects,
        readings: { p1: reading(), p2: reading() },
        waiting: { waiting: [], asked: [], people: {} },
        viewerUid: "me",
        now: NOW,
      }),
    ).toEqual([]);
  });

  it("puts an approval that is yours first, with its page as the move", () => {
    const queue = queueOf({
      projects,
      readings: { p1: reading({ sinceEvidence: 10 }), p2: reading() },
      waiting: {
        waiting: [
          handoff({
            id: "h2",
            state: "input-required",
            consent: {
              ask: "Publish the post",
              status: "pending",
              askedAt: ago(2),
              askedBy: { kind: "person", id: "sam" },
              answeredAt: null,
              answeredBy: null,
              note: null,
            },
            updatedAt: ago(2),
          }),
        ],
        asked: [],
        people: {},
      },
      viewerUid: "me",
      now: NOW,
    });
    expect(queue[0]).toMatchObject({
      key: "handoff:h2",
      holder: { kind: "you" },
      fact: "Approve: Publish the post",
      ageDays: 2,
      tier: 0,
      move: { label: "Approve", href: "/h/h2" },
    });
    expect(queue[1]).toMatchObject({
      key: "need:p1",
      fact: "Nothing new in 10 days",
      move: { label: "Look", href: "/b/me/p1", peek: "p1" },
    });
  });

  it("puts a suggested next step in front of you, and never chases one you suggested", () => {
    const checkIn = { on: "2026-12-08", accepted: false };
    const queue = queueOf({
      projects,
      readings: { p1: reading(), p2: reading() },
      waiting: {
        waiting: [handoff({ id: "h2", checkIn })],
        asked: [
          handoff({ id: "h3", checkIn, updatedAt: ago(30) }),
          handoff({
            id: "h4",
            checkIn: { ...checkIn, accepted: true },
            updatedAt: ago(30),
          }),
        ],
        people: {},
      },
      viewerUid: "me",
      now: NOW,
    });
    expect(queue.map(({ key, fact }) => [key, fact])).toEqual([
      ["handoff:h2", "Suggested next step: Draft the launch post"],
    ]);
  });

  it("keeps what waits on someone else calm until the timeout, then raises it", () => {
    const waiting = (days: number) => ({
      waiting: [],
      asked: [handoff({ updatedAt: ago(days) })],
      people: { sam: { name: "Sam", initials: "S", photo: null } },
    });
    const calm = queueOf({
      projects,
      readings: { p1: reading({ sinceEvidence: 10 }) },
      waiting: waiting(1),
      viewerUid: "me",
      now: NOW,
    });
    expect(calm.map((item) => item.key)).toEqual(["need:p1", "handoff:h1"]);
    expect(calm[1]).toMatchObject({
      tier: 3,
      overdue: false,
      holder: { kind: "agent", label: "Claude", whose: "Sam" },
    });
    const late = queueOf({
      projects,
      readings: { p1: reading({ sinceEvidence: 10 }) },
      waiting: waiting(ESCALATE_DAYS),
      viewerUid: "me",
      now: NOW,
    });
    expect(late[0]).toMatchObject({
      key: "handoff:h1",
      tier: 0,
      overdue: true,
    });
  });

  it("turns a missing source into the connect step for that project", () => {
    const queue = queueOf({
      projects,
      readings: {
        p2: reading({
          health: {
            urgent: [
              {
                why: "not-connected",
                fact: "Nothing counts people using it yet",
                part: "usage",
                points: 33,
                fills: ["analytics", "payments"],
              },
            ],
          },
        }),
      },
      waiting: null,
      viewerUid: "me",
      now: NOW,
    });
    expect(queue).toEqual([
      expect.objectContaining({
        key: "source:p2:usage",
        tier: 2,
        move: {
          label: "Connect Plausible",
          href: "/projects?view=sources&connect=plausible&project=p2",
        },
      }),
    ]);
  });

  it("leaves a missing source on a teammate's project in its owner's court (12/15)", () => {
    const queue = queueOf({
      projects: [{ id: "p3", name: "Kiln", href: "/b/maya/p3", owner: "Maya" }],
      readings: {
        p3: reading({
          health: {
            urgent: [
              {
                why: "not-connected",
                fact: "Nothing counts people using it yet",
                part: "usage",
                points: 33,
                fills: ["analytics", "payments"],
              },
            ],
          },
        }),
      },
      waiting: null,
      viewerUid: "me",
      now: NOW,
    });
    expect(queue).toEqual([
      expect.objectContaining({
        key: "source:p3:usage",
        holder: { kind: "person", name: "Maya" },
        tier: 3,
        move: { label: "Look", href: "/b/maya/p3", peek: "p3" },
      }),
    ]);
  });

  it("clears itself when the evidence changes: the item is simply gone", () => {
    const before = queueOf({
      projects,
      readings: { p1: reading({ sinceEvidence: 10 }) },
      waiting: null,
      viewerUid: "me",
      now: NOW,
    });
    const after = queueOf({
      projects,
      readings: { p1: reading({ sinceEvidence: 0 }) },
      waiting: null,
      viewerUid: "me",
      now: NOW,
    });
    expect(before).toHaveLength(1);
    expect(after).toEqual([]);
  });

  it("opens a quiet project's repository, else its site, in one press", () => {
    const workOf = (
      sources: { kind: "repo" | "site"; label: string; url: string | null }[],
    ) =>
      queueOf({
        projects: [{ id: "p1", name: "Rink", href: "/b/me/p1", sources }],
        readings: { p1: reading({ sinceEvidence: 19 }) },
        waiting: null,
        viewerUid: "me",
        now: NOW,
      })[0]?.move.work;
    const site = {
      kind: "site" as const,
      label: "rink.example",
      url: "https://rink.example/",
    };
    expect(
      workOf([site, { kind: "repo", label: "ada/rink", url: null }]),
    ).toEqual({
      label: "Open repository",
      url: "https://github.com/ada/rink",
    });
    expect(workOf([site])).toEqual({ label: "Open site", url: site.url });
    expect(workOf([])).toBeUndefined();
  });

  it("leaves back-burner projects out", () => {
    expect(
      queueOf({
        projects,
        readings: { p1: reading({ sinceEvidence: 10, backBurner: true }) },
        waiting: null,
        viewerUid: "me",
        now: NOW,
      }),
    ).toEqual([]);
  });
});

describe("words", () => {
  it("says whose court and how long in plain words", () => {
    expect(holderWords({ kind: "you" })).toBe("You");
    expect(holderWords({ kind: "agent", label: "Claude", whose: "you" })).toBe(
      "Your Claude",
    );
    expect(holderWords({ kind: "agent", label: "Claude", whose: "Sam" })).toBe(
      "Claude (Sam's)",
    );
    expect(ageWords(null)).toBe("");
    expect(ageWords(0)).toBe("today");
    expect(ageWords(1)).toBe("1 day");
    expect(ageWords(4)).toBe("4 days");
  });
});

describe("queueOf on the switchboard (12/17)", () => {
  it("says what closes a handoff by itself, for people, without agent instructions", () => {
    const [item] = queueOf({
      projects,
      readings: {},
      waiting: {
        waiting: [],
        asked: [
          handoff({
            closesWhen:
              "a page on lakeside answering (set url to the page's address on lakeside.example)",
          }),
        ],
        people: {},
      },
      viewerUid: "me",
      now: NOW,
    });
    expect(item?.closesOn).toBe("a page on lakeside answering");
    const [page] = queueOf({
      projects,
      readings: {},
      waiting: {
        waiting: [],
        asked: [
          handoff({ closesWhen: "https://lakeside.example/rentals answering" }),
        ],
        people: {},
      },
      viewerUid: "me",
      now: NOW,
    });
    expect(page?.closesOn).toBe("lakeside.example/rentals answering");
  });

  it("names someone outside by handle, or by the name a link was given", () => {
    const outside = (handle: string | null) =>
      queueOf({
        projects,
        readings: {},
        waiting: {
          waiting: [],
          asked: [handoff({ to: { kind: "outside", name: "Riley", handle } })],
          people: {},
        },
        viewerUid: "me",
        now: NOW,
      })[0]?.holder;
    expect(outside("riley")).toEqual({ kind: "person", name: "@riley" });
    expect(outside(null)).toEqual({ kind: "person", name: "Riley (by link)" });
  });
});
