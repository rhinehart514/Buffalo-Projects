import { describe, expect, it } from "vitest";

import type { SpaceRecordV1 } from "./contracts";
import { createFirestoreFixture } from "../test/firestoreFixture";
import {
  createSpaceRepository,
  SPACES_COLLECTION,
  spaceDocument,
  SpaceRepositoryError,
  SpaceRequestConflictError,
  SpaceRevisionConflictError,
} from "./repository";
import {
  SPACE_NOW as NOW,
  SPACE_OPERATOR as AUTHOR,
  spaceGrantFixture,
  spaceRecordFixture,
  spaceRequestFixture,
} from "./testFixtures";

const LATER = "2026-09-03T13:00:00.000Z";

function record(overrides: Partial<SpaceRecordV1> = {}): SpaceRecordV1 {
  return spaceRecordFixture({ lifecycle: "draft", ...overrides });
}

const grant = spaceGrantFixture;
const request = spaceRequestFixture;

describe("SpaceRepository persistence", () => {
  it("creates, finds, lists, updates, transitions, and rejects stale writes", async () => {
    const fixture = createFirestoreFixture();
    let sequence = 0;
    const repository = createSpaceRepository({
      db: fixture.db,
      now: () => LATER,
      idFactory: (prefix) => `${prefix}:${++sequence}`,
    });

    expect(() => spaceDocument(" ", fixture.db)).toThrow(SpaceRepositoryError);
    await expect(repository.get("space:missing")).resolves.toBeNull();
    await expect(repository.getBySlug(" ")).resolves.toBeNull();
    await expect(
      repository.create(record(), { actor: AUTHOR, now: NOW }),
    ).resolves.toEqual(record());
    await expect(repository.getBySlug("one-space")).resolves.toEqual(record());
    await expect(repository.list({ limit: 1 })).resolves.toEqual([record()]);
    await expect(repository.list({ limit: -1 })).rejects.toThrow(RangeError);
    await expect(
      repository.update(
        "space:one",
        { displayName: "Renamed", slug: "renamed-space" },
        { actor: AUTHOR, expectedRevision: 1, now: LATER },
      ),
    ).resolves.toMatchObject({
      displayName: "Renamed",
      slug: "renamed-space",
      revision: 2,
    });
    await expect(
      repository.update(
        "space:one",
        { displayName: "Stale" },
        { actor: AUTHOR, expectedRevision: 1, now: LATER },
      ),
    ).rejects.toBeInstanceOf(SpaceRevisionConflictError);
    await expect(
      repository.transition(
        "space:one",
        "active",
        { actor: AUTHOR, expectedRevision: 2, now: LATER },
        (current, lifecycle) => ({ ...current, lifecycle }),
      ),
    ).resolves.toMatchObject({ lifecycle: "active", revision: 3 });
  });

  it("persists and validates grants, requests, decisions, and revisions", async () => {
    const fixture = createFirestoreFixture();
    fixture.seed(`${SPACES_COLLECTION}/space:one`, record());
    const repository = createSpaceRepository({
      db: fixture.db,
      idFactory: (prefix) => `${prefix}:one`,
    });

    await expect(repository.saveGrant(grant())).resolves.toEqual(grant());
    await expect(repository.listGrants("space:one")).resolves.toEqual([
      grant(),
    ]);
    await expect(repository.saveRequest(request())).resolves.toEqual(request());
    await expect(
      repository.getRequest("space:one", "request:one"),
    ).resolves.toEqual(request());
    await expect(repository.listRequests("space:one")).resolves.toEqual([
      request(),
    ]);
    await expect(
      repository.listRequestsForRequester("cohort", " cohort:one "),
    ).resolves.toEqual([request()]);
    await expect(repository.createRequest(request())).resolves.toEqual(
      request(),
    );
    await expect(
      repository.createRequest(request({ requesterId: "cohort:two" })),
    ).rejects.toBeInstanceOf(SpaceRequestConflictError);
    await expect(
      repository.decideRequest("space:one", "request:one", NOW, (current) => ({
        ...current,
        status: "accepted",
        updatedAt: LATER,
        operatorResponse: "Welcome",
      })),
    ).resolves.toMatchObject({ status: "accepted", updatedAt: LATER });
    await expect(
      repository.decideRequest(
        "space:one",
        "request:one",
        NOW,
        (current) => current,
      ),
    ).rejects.toBeInstanceOf(SpaceRequestConflictError);

    await repository.update(
      "space:one",
      { displayName: "Renamed" },
      { actor: AUTHOR, expectedRevision: 1, now: LATER },
    );
    await expect(repository.listRevisions("space:one")).resolves.toHaveLength(
      1,
    );
  });
});
