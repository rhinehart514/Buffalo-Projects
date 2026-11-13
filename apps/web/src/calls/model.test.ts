import { describe, expect, it } from "vitest";

import { composeCalls, fitsOf } from "./model";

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
});
