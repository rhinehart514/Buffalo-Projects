import { describe, expect, it } from "vitest";

import {
  draftBar,
  recordView,
  termsLine,
  whenWords,
  type RecordFacts,
  type WorkFact,
} from "./recordView";

const made = (id: string, isPublic: boolean): WorkFact => ({
  id,
  kind: "made",
  title: id.split("/")[1] ?? id,
  line: null,
  href: null,
  isPublic,
  source: { by: "github" },
  at: "2026-11-18T13:00:00.000Z",
  detail: "9 commits in 30 days",
  team: [],
});

const FACTS: RecordFacts = {
  handle: "jreyes",
  name: "Jordan Reyes",
  oneLiner: "Building PuckTracker",
  avatarUrl: null,
  privacy: "private",
  profilesOpen: false,
  wants: {
    kinds: ["collaborator"],
    terms: { rate: "from $65 an hour", location: "Buffalo or remote" },
    shown: false,
    saidAt: "2026-11-03T15:00:00.000Z",
  },
  roles: {
    list: [{ title: "Data intern", at: "Lakeside Robotics", when: "2024" }],
    lines: ["Data intern, Lakeside Robotics 2024", "Skills: Python"],
    shown: false,
    saidAt: "2026-11-03T15:00:00.000Z",
  },
  work: [made("jreyes/pucktracker", true), made("jreyes/dotfiles", false)],
  hiddenProjects: 2,
};

describe("recordView", () => {
  it("gives a visitor nothing the owner kept to themselves", () => {
    const view = recordView(FACTS, "visitor");
    expect(view.wants).toBeNull();
    expect(view.roles).toBeNull();
    expect(view.shelf).toEqual([]);
    expect(view.work.map((statement) => statement.id)).toEqual([
      "made:jreyes/pucktracker",
    ]);
    // No visibility word anywhere a visitor reads.
    const statements = [view.oneLiner, ...view.work].filter(Boolean);
    expect(statements.every((statement) => !statement?.reach)).toBe(true);
    expect(JSON.stringify(view)).not.toContain("Skills: Python");
  });

  it("names the person by first name to a visitor and as you to the owner", () => {
    expect(recordView(FACTS, "visitor").oneLiner?.signer.who).toBe("Jordan");
    expect(recordView(FACTS, "owner").oneLiner?.signer.who).toBe("you");
  });

  it("shows a visitor what they're after and past roles once shown", () => {
    const view = recordView(
      {
        ...FACTS,
        wants: { ...FACTS.wants, shown: true },
        roles: { ...FACTS.roles, shown: true },
      },
      "visitor",
    );
    expect(view.wants?.statements.map((statement) => statement.text)).toEqual([
      "Looking for a collaborator",
      "from $65 an hour · Buffalo or remote",
    ]);
    expect(view.roles?.statements[0]?.text).toBe(
      "Data intern, Lakeside Robotics · 2024",
    );
    expect(view.roles?.reach).toBeUndefined();
  });

  it("gives the owner every fact with the word for who it reaches", () => {
    const view = recordView(FACTS, "owner");
    expect(view.oneLiner?.reach).toBe("Only you");
    expect(view.wants?.reach).toBe("Only you");
    expect(view.roles?.reach).toBe("Hidden");
    expect(view.work[0]?.reach).toBe("Public");
    expect(view.work[0]?.signer).toMatchObject({
      verb: "Reported by",
      who: "GitHub",
    });
    expect(view.shelf.map((fact) => fact.id)).toEqual(["jreyes/dotfiles"]);
  });

  it("reads the one-liner as public only once visitors can open the page", () => {
    expect(
      recordView({ ...FACTS, privacy: "public" }, "owner").oneLiner?.reach,
    ).toBe("Only you");
    expect(
      recordView({ ...FACTS, privacy: "public", profilesOpen: true }, "owner")
        .oneLiner?.reach,
    ).toBe("Public");
  });
});

describe("draftBar", () => {
  it("lists what publishing shows, and says profiles are closed", () => {
    expect(draftBar(FACTS)).toEqual({
      title: "Only you can see this page",
      detail:
        "Publishing shows your name, your one-liner and 1 piece of work. Visitors can't open profiles yet; yours opens when they do.",
      canPublish: true,
    });
  });

  it("drops Publish once the page is set to public", () => {
    expect(draftBar({ ...FACTS, privacy: "public" })?.canPublish).toBe(false);
  });

  it("is gone once visitors can read the page", () => {
    expect(
      draftBar({ ...FACTS, privacy: "public", profilesOpen: true }),
    ).toBeNull();
  });
});

describe("words", () => {
  const now = Date.parse("2026-11-18T17:00:00.000Z");

  it("dates in Buffalo's day", () => {
    expect(whenWords("2026-11-18T13:00:00.000Z", now)).toBe("today");
    expect(whenWords("2026-11-17T13:00:00.000Z", now)).toBe("yesterday");
    expect(whenWords("2026-11-03T15:00:00.000Z", now)).toBe("Nov 3");
    expect(whenWords("2025-11-03T15:00:00.000Z", now)).toBe("Nov 3, 2025");
    expect(whenWords(null, now)).toBeNull();
  });

  it("joins only the terms the person gave", () => {
    expect(termsLine({ availability: "Evenings", notFor: "Unpaid work" })).toBe(
      "Evenings",
    );
  });
});
