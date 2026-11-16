import { describe, expect, it } from "vitest";

import { findGroups, flat, withElsewhere, withRoles } from "./findModel";
import { composeTable, type TableInput } from "./tableModel";

import { openExchange } from "@/exchanges/core";
import { NO_PAPERS } from "@/papers/contracts";
import { NO_WANTS } from "@/wants/contracts";

const NOW = Date.parse("2026-11-24T15:00:00Z");

const model = composeTable({
  name: "Jacob",
  state: {
    login: "me",
    source: "oauth",
    projects: [
      {
        fullName: "me/puckapi",
        name: "puckapi",
        owner: "me",
        ownerIsOrg: false,
        private: false,
        description: null,
        topics: [],
        languages: [],
        liveUrl: "https://puckapi.dev",
        liveUrlSource: null,
        liveStatus: 200,
        lastDeploy: null,
        deployHistory: [],
        iconUrl: null,
        lastCommit: null,
        pushedAt: "2026-11-23T12:00:00Z",
        commits30d: 0,
        commitsCapped: false,
        agentCommits30d: 0,
        activeDays30d: 0,
        people: ["me"],
        agents: [],
        stage: "live",
        findings: [],
        commitsByDay: [],
      },
    ],
    importedAt: "2026-11-24T08:00:00.000Z",
    choices: {},
  },
  checks: [],
  handoffs: [],
  exchanges: [
    openExchange(
      {
        kind: "share",
        subject: "puckapi",
        with: { kind: "person", name: "Pat Doe" },
        about: { projectId: "me/puckapi" },
        sent: true,
      },
      "s1",
      new Date(NOW),
    ),
  ],
  events: [
    {
      id: "e1",
      name: "Buffalo Open Coffee Club",
      host: "Buffalo Open Coffee",
      date: "2026-11-26",
      href: "/events/e1",
      image: null,
    },
  ],
  wants: NO_WANTS,
  papers: NO_PAPERS,
  nowMs: NOW,
} satisfies TableInput);

describe("⌘K find", () => {
  it("lists only the actions before anything is typed", () => {
    const groups = findGroups(model, "", false);
    expect(groups.map((group) => group.kind)).toEqual(["action"]);
    expect(flat(groups).map((item) => item.label)).not.toContain(
      "Copy link for selection",
    );
    expect(
      flat(findGroups(model, "", true)).map((item) => item.label),
    ).toContain("Copy link for selection");
  });

  it("finds a call by a word of its name, which the old filter could not", () => {
    const [group] = findGroups(model, "coffee", false);
    expect(group).toMatchObject({
      kind: "call",
      label: "Events, jobs and public buyers",
    });
    expect(group?.items[0]).toMatchObject({
      label: "Buffalo Open Coffee Club",
      href: "/app?event=e1",
    });
  });

  it("finds projects and people, and opens each in place", () => {
    expect(flat(findGroups(model, "puck", false))[0]).toMatchObject({
      kind: "project",
      href: "/app/project/me/puckapi",
    });
    expect(flat(findGroups(model, "pat", false))[0]).toMatchObject({
      kind: "person",
      href: "/app?view=people&person=pat-doe",
    });
  });

  it("finds an action by its plain label", () => {
    expect(flat(findGroups(model, "team", false))[0]).toMatchObject({
      kind: "action",
      href: "/app/team",
    });
    expect(findGroups(model, "zzzz", false)).toEqual([]);
  });

  it("puts Buffalo's open roles above the actions, each on the employer's posting", () => {
    const groups = withRoles(findGroups(model, "show", false), {
      query: "show",
      total: 12,
      roles: [
        {
          id: "r1",
          title: "Show Runner",
          employer: "Example Theatre",
          pay: "$21 an hour",
          url: "https://example.org/apply",
        },
      ],
    });
    expect(groups.map((group) => group.kind)).toEqual(["role", "action"]);
    expect(groups[0]?.items).toEqual([
      {
        id: "role:r1",
        kind: "role",
        label: "Show Runner",
        hint: "$21 an hour · Example Theatre",
        href: "https://example.org/apply",
        external: true,
      },
      {
        id: "role:all",
        kind: "role",
        label: "All 12 roles for “show”",
        href: "/jobs?q=show",
      },
    ]);
  });

  it("adds no group when no role matches", () => {
    const base = findGroups(model, "coffee", false);
    expect(withRoles(base, { query: "coffee", total: 0, roles: [] })).toEqual(
      base,
    );
  });
});

describe("when nothing matches", () => {
  it("offers Buffalo's jobs and events searched for the same words", () => {
    const groups = withElsewhere(findGroups(model, "cook", false), "cook");
    expect(groups.map((group) => group.kind)).toEqual(["elsewhere"]);
    expect(groups[0]?.items.map((item) => [item.label, item.href])).toEqual([
      ["Search Buffalo jobs for “cook”", "/jobs?q=cook"],
      ["Search events for “cook”", "/events?q=cook"],
    ]);
  });

  it("stays out of the way when something matches or nothing was typed", () => {
    const found = findGroups(model, "coffee", false);
    expect(withElsewhere(found, "coffee")).toEqual(found);
    const empty = findGroups(model, "", false);
    expect(withElsewhere(empty, "")).toEqual(empty);
  });
});
