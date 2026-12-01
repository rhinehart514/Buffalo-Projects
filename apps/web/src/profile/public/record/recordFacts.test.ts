import { describe, expect, it } from "vitest";

import {
  gridWork,
  linkFacts,
  ownerFacts,
  pageWork,
  visitorFacts,
} from "./recordFacts";
import { recordView, visitorReads } from "./recordView";

import type { Background } from "@/background/contracts";
import type { PublicBuilderRecordProjection } from "@/composition/publicBuilderReads";
import type { ImportedProject } from "@/projectImport/github";
import type { ImportState } from "@/projectImport/model";
import type { Wants } from "@/wants/contracts";

const repo = (name: string): ImportedProject => ({
  fullName: `jreyes/${name}`,
  name,
  owner: "jreyes",
  ownerIsOrg: false,
  private: false,
  description: `${name} says what it is`,
  topics: [],
  languages: ["TypeScript"],
  liveUrl: null,
  liveUrlSource: null,
  liveStatus: null,
  lastDeploy: null,
  deployHistory: [],
  iconUrl: null,
  lastCommit: null,
  pushedAt: "2026-11-15T12:00:00.000Z",
  commits30d: 9,
  commitsCapped: false,
  agentCommits30d: 0,
  activeDays30d: 4,
  people: ["jreyes"],
  agents: [],
  stage: "building",
  findings: [],
});

const GRID: ImportState = {
  login: "jreyes",
  importedAt: "2026-11-18T00:00:00.000Z",
  source: "oauth",
  projects: [repo("pucktracker"), repo("rink-model")],
  choices: {
    "jreyes/pucktracker": { show: true, public: true, sharing: "public" },
    "jreyes/rink-model": {
      show: true,
      sharing: "team",
      team: ["Sam"],
    },
  },
};

const PROJECTION = {
  builder: {
    name: "Jordan Reyes",
    handle: "jreyes",
    track: "builder",
    tags: [],
    oneLiner: "Building PuckTracker",
  },
  privacy: "public",
  profileUrl: "https://buffalo.test/b/jreyes",
  jsonUrl: "https://buffalo.test/b/jreyes/json",
  cacheScope: "public",
  agentIdentity: { seekingTypes: [], metric: null, createdAt: null },
  projects: [],
  vouches: [
    {
      id: "v1",
      authorName: "Northtown Ice Center",
      authorRole: null,
      text: "Built the rink tablet app with us",
      completedAt: "2026-11-12T12:00:00.000Z",
    },
  ],
  workEntries: [],
  ownerCreditsByProject: {},
  organizationCredits: [],
  personCredits: [],
  partyCredits: [],
  hiddenProjectCount: 3,
} satisfies PublicBuilderRecordProjection;

const WANTS: Wants = {
  wants: ["clients"],
  terms: { rate: "$65 an hour" },
  shown: false,
  saidAt: "2026-11-03T12:00:00.000Z",
};

const BACKGROUND: Background = {
  lines: ["Shift lead, campus rink 2022 - 2023", "Call me at 716-555-0100"],
  roles: [{ title: "Shift lead", at: "campus rink", when: "2022 - 2023" }],
  listed: [],
  place: null,
  shown: false,
  saidAt: "2026-11-03T12:00:00.000Z",
};

describe("visitorFacts", () => {
  it("keeps wants, past roles and private projects from a visitor", () => {
    const facts = visitorFacts({
      projection: PROJECTION,
      grid: GRID,
      wants: WANTS,
      background: BACKGROUND,
      profilesOpen: true,
    });
    expect(facts.wants).toEqual({
      kinds: [],
      terms: {},
      shown: false,
      saidAt: null,
    });
    expect(facts.roles).toEqual({
      list: [],
      lines: [],
      shown: false,
      saidAt: null,
    });
    // A vouch never reaches a visitor, even if a projection carried one.
    expect(facts.work.map((fact) => fact.id)).toEqual(["jreyes/pucktracker"]);
    expect(facts.hiddenProjects).toBe(0);
    expect(JSON.stringify(facts)).not.toContain("rink-model");
  });

  it("passes shown parts through, never the lines behind past roles", () => {
    const facts = visitorFacts({
      projection: PROJECTION,
      grid: GRID,
      wants: { ...WANTS, shown: true },
      background: { ...BACKGROUND, shown: true },
      profilesOpen: true,
    });
    expect(facts.wants.kinds).toEqual(["clients"]);
    expect(facts.roles.list).toHaveLength(1);
    expect(facts.roles.lines).toEqual([]);
    expect(JSON.stringify(facts)).not.toContain("716-555-0100");
  });
});

describe("ownerFacts", () => {
  it("gives the owner every project with its own setting", () => {
    const facts = ownerFacts({
      projection: PROJECTION,
      name: "Jordan Reyes",
      oneLiner: "Building PuckTracker",
      grid: GRID,
      wants: WANTS,
      background: BACKGROUND,
      profilesOpen: false,
    });
    expect(
      facts.work
        .filter((fact) => fact.kind === "made")
        .map(({ id, isPublic, team }) => ({ id, isPublic, team })),
    ).toEqual([
      { id: "jreyes/pucktracker", isPublic: true, team: [] },
      { id: "jreyes/rink-model", isPublic: false, team: ["Sam"] },
    ]);
    expect(facts.hiddenProjects).toBe(3);
    expect(facts.roles.lines).toHaveLength(2);
  });

  it("previews for the owner exactly what the public page shows: no vouches", () => {
    const facts = ownerFacts({
      projection: PROJECTION,
      name: "Jordan Reyes",
      oneLiner: "Building PuckTracker",
      grid: GRID,
      wants: WANTS,
      background: BACKGROUND,
      profilesOpen: true,
    });
    // The public read of the same page carries no vouches.
    const publicView = recordView(
      visitorFacts({
        projection: { ...PROJECTION, vouches: [] },
        grid: GRID,
        wants: WANTS,
        background: BACKGROUND,
        profilesOpen: true,
      }),
      "visitor",
    );
    const preview = recordView(facts, "visitor");
    expect(preview.witnessed).toEqual(publicView.witnessed);
    expect(preview.witnessed).toEqual([]);
    expect(visitorReads(facts).join(", ")).not.toMatch(/saw it/u);
    expect(recordView(facts, "owner").witnessed).toEqual([
      expect.objectContaining({
        who: "Northtown Ice Center",
        reach: "Kept",
      }),
    ]);
  });
});

describe("gridWork", () => {
  it("credits GitHub for what it read and the person for what they added", () => {
    const named: ImportedProject = {
      ...repo("named-shop"),
      fullName: "link/named-shop",
      owner: "link",
    };
    const work = gridWork(
      {
        ...GRID,
        projects: [],
        linked: [named],
        choices: { "link/named-shop": { show: true, public: true } },
      },
      "public",
    );
    expect(work[0]).toMatchObject({
      source: { by: "you" },
      href: null,
      detail: null,
      at: null,
    });
    expect(gridWork(null, "public")).toEqual([]);
  });
});

describe("pageWork", () => {
  const project = (
    id: string,
    slug: string,
    privacy: "public" | "private",
  ) => ({
    id,
    slug,
    title: slug,
    description: `${slug} says what it is`,
    privacy,
    order: 0,
  });
  const withProjects = {
    ...PROJECTION,
    projects: [
      project("p-puck", "pucktracker", "public"),
      project("p-stall", "market-stall", "public"),
    ],
    vouches: [],
  };
  const tied: ImportState = {
    ...GRID,
    workProjectIds: { "jreyes/pucktracker": "p-puck" },
  };

  it("lists a public Work Project that no Grid entry stands for", () => {
    const work = pageWork(withProjects, tied, "public");
    expect(work.map((fact) => [fact.kind, fact.id])).toEqual([
      ["project", "p-stall"],
      ["made", "jreyes/pucktracker"],
    ]);
  });

  it("lists a tied Project once, as its Grid entry, opening the Project's page", () => {
    const work = pageWork(withProjects, tied, "public");
    expect(work.filter((fact) => fact.id === "p-puck")).toEqual([]);
    expect(work.find((fact) => fact.id === "jreyes/pucktracker")?.href).toBe(
      "/b/jreyes/pucktracker",
    );
  });

  it("never lists a Project that is not public", () => {
    const facts = visitorFacts({
      projection: {
        ...withProjects,
        projects: [project("p-secret", "secret", "private")],
      },
      grid: null,
      wants: WANTS,
      background: BACKGROUND,
      profilesOpen: true,
    });
    expect(facts.work).toEqual([]);
  });
});

describe("linkFacts", () => {
  it("lists only the addresses the person gave, with GitHub from their login", () => {
    expect(
      linkFacts({
        ...PROJECTION.builder,
        githubUsername: "jreyes",
        socialLinks: { linkedin: "https://linkedin.com/in/jreyes" },
      }),
    ).toEqual([
      { label: "GitHub", href: "https://github.com/jreyes" },
      { label: "LinkedIn", href: "https://linkedin.com/in/jreyes" },
    ]);
    expect(linkFacts(PROJECTION.builder)).toEqual([]);
  });
});
