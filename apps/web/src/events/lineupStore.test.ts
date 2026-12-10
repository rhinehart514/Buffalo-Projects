import { afterEach, describe, expect, it } from "vitest";

import { EMPTY_LINEUP, type LineupEvent } from "./lineup";
import {
  firestoreLineupStore,
  indexedEvent,
  isLineupHost,
} from "./lineupStore";
import {
  adoptEventRecords,
  BUNDLED_EVENT_RECORDS,
  resetEventRecordsForTests,
} from "./liveRecords";
import {
  adoptOrganizationEventRecord,
  postedEventId,
  resetOrganizationEventRecordForTests,
} from "./organizationRecord";

import type { OrganizationGrantV1 } from "@/organizations/contracts";
import { ORGANIZATIONS_COLLECTION } from "@/organizations/storagePaths";
import { organizationGrantFixture } from "@/organizations/testFixtures";
import { organizationIdentity } from "@/publicData/identity";
import { createFirestoreFixture } from "@/test/firestoreFixture";

const START = "2026-11-24T23:00:00.000Z";
const ORG = "organization:buffalo-projects";
const noSync = async () => undefined;

afterEach(() => {
  resetOrganizationEventRecordForTests();
  resetEventRecordsForTests();
});

function postNight(lineup: { slotMinutes: number } | null) {
  adoptEventRecords({ ...BUNDLED_EVENT_RECORDS, version: "lineup-test" });
  adoptOrganizationEventRecord({
    readAt: "2026-11-18T15:00:00.000Z",
    organizations: [
      {
        id: ORG,
        name: "Buffalo Projects",
        identityIds: [organizationIdentity("Buffalo Projects").id],
      },
    ],
    postings: [
      {
        organizationId: ORG,
        offeringId: "Night-1",
        name: "Build night",
        description: "Bring what you're making.",
        audience: "builders",
        url: lineup ? null : "https://example.org/night",
        startsAt: START,
        endsAt: null,
        venue: "469 Franklin",
        lineup,
        updatedAt: "2026-11-18T15:00:00.000Z",
      },
    ],
    adjustments: [],
  });
}

describe("the lineup store", () => {
  it("reads an empty lineup, then keeps each change in order", async () => {
    const { db } = createFirestoreFixture();
    const store = firestoreLineupStore(db);
    expect(await store.read("posted-night")).toEqual(EMPTY_LINEUP);
    const entry = {
      id: "aaaaaaaaaaaa",
      name: "Dana",
      link: null,
      tokenHash: "hash",
      createdAt: START,
    };
    await store.update("posted-night", (lineup) => ({
      ...lineup,
      entries: [entry],
      nowId: entry.id,
    }));
    expect(await store.read("posted-night")).toEqual({
      entries: [entry],
      nowId: entry.id,
      done: false,
    });
  });

  it("reads a damaged document as an empty lineup", async () => {
    const fixture = createFirestoreFixture();
    fixture.seed("eventLineups/posted-night", { entries: "not a list" });
    expect(await firestoreLineupStore(fixture.db).read("posted-night")).toEqual(
      EMPTY_LINEUP,
    );
  });
});

describe("an indexed event's lineup terms", () => {
  it("come from a Team's posting with a lineup", async () => {
    postNight({ slotMinutes: 3 });
    const event = await indexedEvent(postedEventId("Night-1"), noSync);
    expect(event).toEqual({
      name: "Build night",
      host: "Buffalo Projects",
      lineup: {
        host: { kind: "organization", organizationId: ORG },
        slotMinutes: 3,
        startsAt: Date.parse(START),
        endsAt: null,
      },
    });
  });

  it("are absent for a posting that links out, and for an unknown event", async () => {
    postNight(null);
    expect(
      (await indexedEvent(postedEventId("Night-1"), noSync))?.lineup,
    ).toBeNull();
    expect(await indexedEvent("posted-nothing", noSync)).toBeNull();
  });
});

describe("who hosts a lineup", () => {
  const organizationEvent: LineupEvent = {
    host: { kind: "organization", organizationId: ORG },
    slotMinutes: 3,
    startsAt: Date.parse(START),
    endsAt: null,
  };

  function teamWithHost(grant: Partial<OrganizationGrantV1> | null) {
    const fixture = createFirestoreFixture();
    fixture.seed(`organizationTeams/${ORG}`, { teamId: "team-1" });
    fixture.seed("teamMembers/team-1--uid-host", {
      teamId: "team-1",
      uid: "uid-host",
      role: "owner",
      joinedAt: "2026-11-01T00:00:00.000Z",
    });
    if (grant) {
      const {
        id,
        organizationId: _org,
        ...stored
      } = organizationGrantFixture({
        id: "grant-host",
        organizationId: ORG,
        subjectId: "uid-host",
        issuerId: "uid-host",
        ...grant,
      });
      fixture.seed(`${ORGANIZATIONS_COLLECTION}/${ORG}/grants/${id}`, stored);
    }
    return fixture;
  }

  it("is anyone on the Team the Organization's record still names", async () => {
    const fixture = teamWithHost({});
    expect(await isLineupHost("uid-host", organizationEvent, fixture.db)).toBe(
      true,
    );
    expect(
      await isLineupHost("uid-stranger", organizationEvent, fixture.db),
    ).toBe(false);
  });

  it("is nobody whose grant was revoked, expired or never given, even on the Team", async () => {
    for (const grant of [
      null,
      { status: "revoked" as const, revokedAt: "2026-11-10T00:00:00.000Z" },
      { expiresAt: "2026-11-10T00:00:00.000Z" },
      { role: "viewer" as const },
    ]) {
      const fixture = teamWithHost(grant);
      expect(
        await isLineupHost(
          "uid-host",
          organizationEvent,
          fixture.db,
          new Date(START),
        ),
      ).toBe(false);
    }
  });

  it("is nobody when the Organization has no Team", async () => {
    const { db } = createFirestoreFixture();
    expect(await isLineupHost("uid-host", organizationEvent, db)).toBe(false);
  });

  it("is only the approved person for a person's event", async () => {
    const event: LineupEvent = {
      ...organizationEvent,
      host: { kind: "person", uid: "uid-dana" },
    };
    const { db } = createFirestoreFixture();
    expect(await isLineupHost("uid-dana", event, db)).toBe(true);
    expect(await isLineupHost("uid-sam", event, db)).toBe(false);
  });
});
