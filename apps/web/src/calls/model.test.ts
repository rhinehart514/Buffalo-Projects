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
