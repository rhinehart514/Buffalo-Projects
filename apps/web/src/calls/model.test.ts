import { describe, expect, it } from "vitest";

import { composeCalls, fitsOf } from "./model";

import { applyMove, openExchange } from "@/exchanges/core";

const role = {
  projectId: "p1",
  projectTitle: "Puckapi",
  jobTitle: "API Engineer",
  employer: "Moog",
  location: "East Aurora",
  kind: "Full-time",
  path: "/jobs/api-engineer",
  because: ["api"],
};

const nothingOpen = {
  doors: [],
  lead: "",
  rows: [],
  nothingFor: null,
  papers: [],
};

describe("calls", () => {
  it("says a role fits until the person notes they applied", () => {
    const [call] = composeCalls({
      events: [],
      roles: [role],
      skillMatches: [],
      exchanges: [],
      open: nothingOpen,
      names: new Map(),
    });
    expect(call).toMatchObject({
      kind: "job",
      name: "API Engineer",
      from: "Moog · East Aurora",
      withProject: "Puckapi",
      state: { word: "Fits", tone: "yours" },
      apply: { role: "API Engineer", employer: "Moog" },
      meta: "shares api",
    });
  });

  it("scores a fit only from requirements the posting states", () => {
    expect(fitsOf([role], [])[0]?.score).toBeNull();
  });

  it("asks about an event nobody touched, and only a choice says going", () => {
    const event = {
      id: "e1",
      name: "Build Night",
      host: "469 Franklin",
      date: "2026-11-26",
      href: "/events/e1",
      image: null,
    };
    const going = openExchange(
      {
        kind: "application",
        subject: "Build Night",
        with: { kind: "organization", name: "469 Franklin" },
        about: { projectId: "p1" },
        sent: true,
      },
      "going",
      new Date("2026-11-22T12:00:00Z"),
    );
    const read = (exchanges: Parameters<typeof composeCalls>[0]["exchanges"]) =>
      composeCalls({
        events: [event],
        roles: [],
        skillMatches: [],
        exchanges,
        open: nothingOpen,
        names: new Map([["p1", "Puckapi"]]),
      })[0];
    expect(read([])).toMatchObject({
      state: { word: "Going?" },
      going: undefined,
    });
    expect(read([going])).toMatchObject({
      state: { word: "Going", tone: "good" },
      withProject: "Puckapi",
      going: { exchangeId: "going", projectId: "p1" },
    });
    // Taken back, it is as if nothing was said.
    const taken = applyMove(
      going,
      { did: "withdrawn" },
      "owner",
      new Date("2026-11-23T12:00:00Z"),
    );
    expect(read([taken])).toMatchObject({ state: { word: "Going?" } });
  });
});

describe("calls by what the person is after", () => {
  const event = {
    id: "e1",
    name: "West Side Holiday Market",
    host: "West Side Bazaar",
    date: "2026-12-05",
    href: "/events/e1",
    image: null,
    place: "25 Grant St",
  };
  const base = {
    events: [event],
    roles: [role],
    skillMatches: [],
    exchanges: [],
    open: nothingOpen,
    names: new Map<string, string>(),
  };

  it("lists roles first for someone who wants a job", () => {
    expect(
      composeCalls({ ...base, wants: ["job"] }).map((call) => call.kind),
    ).toEqual(["job", "event"]);
  });

  it("lists events before roles for someone who wants a collaborator", () => {
    expect(
      composeCalls({ ...base, wants: ["collaborator"] }).map(
        (call) => call.kind,
      ),
    ).toEqual(["event", "job"]);
  });

  it("carries where an event happens", () => {
    expect(
      composeCalls(base).find((call) => call.kind === "event")?.place,
    ).toBe("25 Grant St");
  });

  it("says a role listed only because they asked for that kind is open, not a fit", () => {
    const [call] = composeCalls({
      ...base,
      events: [],
      roles: [{ ...role, projectId: null, projectTitle: "", because: [] }],
    });
    expect(call).toMatchObject({
      withProject: null,
      state: { word: "Open", tone: "quiet" },
    });
  });

  it("lists a role only a skill fit found", () => {
    const calls = composeCalls({
      ...base,
      events: [],
      roles: [],
      skillMatches: [
        {
          jobId: "j2",
          jobTitle: "Billing Specialist",
          employer: "Kaleida Health",
          location: "Buffalo",
          kind: "Job",
          path: "/jobs/billing-specialist",
          applicationUrl: null,
          checkedAt: null,
          skills: [
            {
              skill: "epic",
              label: "Epic",
              requirement: "required",
              postingQuote: "Experience with Epic",
              work: {
                line: "Processed claims in Epic",
                entryId: "background#3",
                projectId: null,
                occurredAt: "2026-11-13T00:00:00.000Z",
              },
              vouched: false,
            },
          ],
          credentials: [],
          notShownYet: [],
        },
      ],
    });
    expect(calls[0]).toMatchObject({
      name: "Billing Specialist",
      state: { word: "Fits", tone: "yours" },
      score: { met: 1, of: 1 },
    });
  });
});
