import { expect, it } from "vitest";

import { RECORD_COLLECTIONS } from "./collectionsStore";
import { findLeftovers, removeLeftover } from "./deletedLeftovers";
import { createProject, personGrant } from "./store";

import { createFirestoreFixture } from "@/test/firestoreFixture";

it("finds and deletes only what names a project that is gone", async () => {
  const { db, values, seed } = createFirestoreFixture();
  const { id } = await createProject(
    db,
    personGrant("ana"),
    { name: "Kiln", line: "", status: "active" },
    new Date("2027-01-01T12:00:00Z"),
  );
  for (const projectId of [id, "gone"]) {
    seed(`${RECORD_COLLECTIONS.sourceKeys}/key-${projectId}`, { projectId });
    seed(`${RECORD_COLLECTIONS.delivered}/done-${projectId}`, { projectId });
    seed(`teamValues/value-${projectId}`, { projectId });
    seed(`${RECORD_COLLECTIONS.handoffRoutes}/route-${projectId}`, {
      scopeKey: `p_${projectId}`,
    });
    seed(`${RECORD_COLLECTIONS.handoffRules}/p_${projectId}`, { on: true });
    seed(`${RECORD_COLLECTIONS.handoffRuleRuns}/${projectId}`, { day: "x" });
  }
  // A team's rules, and something handed outside any project, name none.
  seed(`${RECORD_COLLECTIONS.handoffRules}/t_team`, { on: true });
  seed(`${RECORD_COLLECTIONS.delivered}/outside`, { projectId: null });

  const before = [...values.keys()];
  const left = await findLeftovers(db);
  expect(new Set(left.map((one) => one.projectId))).toEqual(new Set(["gone"]));
  expect(left).toHaveLength(6);
  // Looking changes nothing.
  expect([...values.keys()]).toEqual(before);

  // Taken by a project that exists since it was found: left alone.
  const taken = `${RECORD_COLLECTIONS.sourceKeys}/key-gone`;
  values.set(taken, { projectId: id });
  for (const one of left) {
    await removeLeftover(db, one);
  }
  expect(before.filter((path) => !values.has(path))).toHaveLength(5);
  expect(values.has(taken)).toBe(true);
  expect([...values.keys()].filter((path) => path.includes("gone"))).toEqual([
    taken,
  ]);
});
