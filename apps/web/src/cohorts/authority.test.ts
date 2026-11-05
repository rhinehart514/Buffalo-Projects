import { describe, expect, it } from "vitest";

import { requireCohortAuthority } from "./authority";
import { cohortGrantSchema } from "./contracts";
import { cohortScopesForRole } from "./policy";
import { createFirestoreCohortRepository, cohortDocument } from "./repository";

import { createFirestoreFixture } from "@/test/firestoreFixture";

async function setup() {
  const fixture = createFirestoreFixture();
  const repository = createFirestoreCohortRepository(fixture.db);
  await repository.createCohort(
    {
      schemaVersion: 1,
      id: "cohort",
      convenerSubjectId: "convener",
      name: "Working group",
      purpose: "Continue useful work together",
      cadence: "Weekly",
    },
    {
      actorSubjectId: "convener",
      reason: "Create group",
      now: "2026-01-01T00:00:00.000Z",
    },
  );
  const original = [...fixture.values.entries()].find(([path]) =>
    path.includes("/grants/"),
  )![1];
  const grant = cohortGrantSchema.parse({
    ...original,
    id: "participant-grant",
    subjectId: "participant",
    role: "participant",
    scope: cohortScopesForRole("participant"),
  });
  const path = cohortDocument("cohort", fixture.db).collection("grants").doc("participant-grant").path;
  fixture.seed(path, grant);
  return { ...fixture, grant, path };
}

describe("transactional Cohort operation authority", () => {
  it("keeps participant Space-request reads without granting convener mutations", async () => {
    const fixture = await setup();
    await expect(
      fixture.db.runTransaction((tx) =>
        requireCohortAuthority(tx, fixture.db, "cohort", "participant", {
          operation: "read-private",
        }),
      ),
    ).resolves.toMatchObject({ grant: { role: "participant" } });
    await expect(
      fixture.db.runTransaction((tx) =>
        requireCohortAuthority(tx, fixture.db, "cohort", "participant", {
          operation: "request-space",
        }),
      ),
    ).rejects.toThrow("Cohort is unavailable");
  });

  it("rejects revoked grants and scopes that overstate a participant's role", async () => {
    const fixture = await setup();
    fixture.seed(fixture.path, {
      ...fixture.grant,
      scope: [...fixture.grant.scope, "request-space"],
    });
    await expect(
      fixture.db.runTransaction((tx) =>
        requireCohortAuthority(tx, fixture.db, "cohort", "participant", {
          operation: "read-private",
        }),
      ),
    ).rejects.toThrow("Cohort is unavailable");
    fixture.seed(fixture.path, {
      ...fixture.grant,
      status: "revoked",
      revokedAt: "2026-11-05T00:00:00.000Z",
    });
    await expect(
      fixture.db.runTransaction((tx) =>
        requireCohortAuthority(tx, fixture.db, "cohort", "participant", {
          operation: "read-private",
        }),
      ),
    ).rejects.toThrow("Cohort is unavailable");
  });
});
