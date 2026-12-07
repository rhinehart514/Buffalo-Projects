// @vitest-environment node
import type { Actor, Recipe, RecordLoop, RecordProject } from "@buffalo/schema";
import { describe, expect, it } from "vitest";

import type { ActorGrant } from "./core";
import { recipesVisibleTo, recipeTask } from "./recipeStore";

/** Who sees a fix from another project, and what crosses when it's applied. */

const ana: Actor = { kind: "person", id: "ana" };

function project(
  id: string,
  members: Record<string, "owner" | "viewer">,
): RecordProject {
  return {
    id,
    name: `Secret ${id}`,
    line: "",
    status: "active",
    visibility: "private",
    members,
    memberIds: Object.keys(members),
    createdAt: "2026-11-01T00:00:00.000Z",
    createdBy: ana,
    updatedAt: "2026-11-01T00:00:00.000Z",
    revision: 1,
    groups: [],
    shareOutcomes: false,
    brief: { version: 1, lines: [], boundaries: {} },
  };
}

const recipe: Recipe = {
  id: "pA_l1",
  projectId: "pA",
  projectName: "Secret pA",
  loopId: "l1",
  title: "Security headers missing on the site",
  words: ["headers", "missing", "security", "site"],
  checkName: "Security headers",
  fix: "Added the headers in the proxy config",
  evidence: ["evA1"],
  closedBy: { kind: "person", id: "cleo" },
  closedAt: "2026-12-01T00:00:00.000Z",
  // Copied when the recipe was kept; cleo has since left pA.
  memberIds: ["ana", "cleo"],
  applied: {},
};

const target: RecordLoop = {
  id: "l9",
  projectId: "pB",
  kind: "finding",
  needs: "agent",
  title: "Security headers missing",
  state: "open",
  openedBy: ana,
  openedAt: "2026-12-02T00:00:00.000Z",
  openEventId: "ev9",
  claim: null,
  outcome: null,
  closedBy: null,
  closedAt: null,
  evidence: [],
  revision: 1,
  severity: "high",
};

const person = (id: string): ActorGrant => ({
  actor: { kind: "person", id },
  principalId: id,
  scopes: "person",
  projectIds: null,
});
const key = (holderId: string, projectIds: string[] | null): ActorGrant => ({
  actor: { kind: "agent", keyId: "k1", holderId, label: "koda" },
  principalId: holderId,
  scopes: ["read", "record", "loops"],
  projectIds,
});

describe("which recipes a grant sees", () => {
  const origins = new Map([["pA", project("pA", { ana: "owner" })]]);

  it("follows who is on the origin project now, not the copy on the recipe", () => {
    expect(recipesVisibleTo(person("ana"), [recipe], origins)).toHaveLength(1);
    expect(recipesVisibleTo(person("cleo"), [recipe], origins)).toEqual([]);
    expect(recipesVisibleTo(person("ana"), [recipe], new Map())).toEqual([]);
  });

  it("honors a key's projects: a key scoped to B never sees A's recipes", () => {
    expect(recipesVisibleTo(key("ana", ["pB"]), [recipe], origins)).toEqual([]);
    expect(
      recipesVisibleTo(key("ana", ["pA", "pB"]), [recipe], origins),
    ).toHaveLength(1);
    expect(
      recipesVisibleTo(
        { ...key("ana", null), scopes: ["record"] },
        [recipe],
        origins,
      ),
    ).toEqual([]);
  });
});

describe("applying a recipe to another project", () => {
  const origin = project("pA", { ana: "owner", cleo: "owner" });
  const shared = project("pB", { ana: "owner", cleo: "owner" });
  const mixed = project("pB", { ana: "owner", cleo: "owner", dev: "owner" });

  it("needs the caller on the origin project now", () => {
    expect(() =>
      recipeTask({
        grant: person("dev"),
        recipe,
        origin,
        project: mixed,
        target,
        to: undefined,
      }),
    ).toThrow(/unavailable/u);
    expect(() =>
      recipeTask({
        grant: key("ana", ["pB"]),
        recipe,
        origin,
        project: shared,
        target,
        to: undefined,
      }),
    ).toThrow(/unavailable/u);
  });

  it("is a person's act when the target has people the origin doesn't", () => {
    expect(() =>
      recipeTask({
        grant: key("ana", null),
        recipe,
        origin,
        project: mixed,
        target,
        to: undefined,
      }),
    ).toThrow(/a person applies it/u);
    expect(() =>
      recipeTask({
        grant: key("ana", null),
        recipe,
        origin,
        project: shared,
        target,
        to: undefined,
      }),
    ).not.toThrow();
  });

  it("carries the fix, never the origin's name, ids, evidence or closer", () => {
    const task = recipeTask({
      grant: person("ana"),
      recipe,
      origin,
      project: mixed,
      target,
      to: undefined,
    });
    expect(task.body).toContain(recipe.fix);
    const text = JSON.stringify(task);
    for (const secret of ["Secret", "pA", "evA1", "cleo", "l1"]) {
      expect(text).not.toContain(secret);
    }
    // Everyone on the target is on the origin: handing it back crosses nothing.
    const back = recipeTask({
      grant: person("ana"),
      recipe,
      origin,
      project: shared,
      target,
      to: undefined,
    });
    expect(back.data).toMatchObject({
      assignee: { holderId: "cleo", label: null },
    });
  });
});
