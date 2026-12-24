import { afterEach, describe, expect, it } from "vitest";

import {
  adoptEventRecords,
  BUNDLED_EVENT_RECORDS,
  currentEventRecords,
  findClosedEventRecord,
  resetEventRecordsForTests,
  type EventRecordsVersion,
} from "./liveRecords";
import {
  composeOrganizationEvents,
  eventWording,
  postedEventId,
  type OrganizationEventParty,
  type OrganizationEventRecord,
  type OrganizationPostedEvent,
} from "./organizationRecord";
import {
  assertValidPublishedEventsSnapshot,
  buildPublishedEventsSnapshot,
} from "./pipeline";
import { EventSourceRecordSchema, type EventSourceRecord } from "./schema";

import { NO_ROLE_ANSWER } from "@/organizationRecord/adjustmentContracts";
import {
  adoptOrganizationRecord,
  EMPTY_ORGANIZATION_RECORD_READ,
  resetOrganizationRecordForTests,
} from "@/organizationRecord/said";
import { organizationIdentity } from "@/publicData/identity";

const READ_AT = "2026-11-10T15:00:00.000Z";
const TODAY = "2026-11-10";

const hostId = organizationIdentity("Pitch Hall").id;
const party: OrganizationEventParty = {
  id: hostId,
  name: "Pitch Hall",
  identityIds: [hostId],
};
const stranger: OrganizationEventParty = {
  id: "organization:stranger",
  name: "Stranger Org",
  identityIds: [organizationIdentity("Stranger Org").id],
};

function sourceEvent(
  overrides: Partial<EventSourceRecord> = {},
): EventSourceRecord {
  return {
    id: "pitch-night-2026-12-03",
    name: "Pitch Night",
    eventFamily: "Pitch Night",
    type: "pitch",
    status: "upcoming",
    dateOrCadence: "2026-12-03 6:00 PM to 8:00 PM",
    host: "Pitch Hall",
    venue: "Pitch Hall, Buffalo, NY",
    audience: "founders",
    sourceUrl: "https://feed.example/pitch-night",
    imagePath: null,
    imageAlt: null,
    imageSourceUrl: null,
    startDate: "2026-12-03",
    isRecurring: false,
    feedId: "feed-1",
    ...overrides,
  };
}

function posting(
  overrides: Partial<OrganizationPostedEvent> = {},
): OrganizationPostedEvent {
  return {
    organizationId: hostId,
    offeringId: "Offer-1",
    name: "Demo Day",
    description: "Ten teams show what they built.",
    audience: "anyone curious",
    url: "https://pitchhall.example/demo-day",
    startsAt: "2026-12-10T23:00:00.000Z",
    endsAt: "2026-12-11T01:00:00.000Z",
    venue: "Pitch Hall, 1 Main St, Buffalo",
    updatedAt: "2026-11-09T12:00:00.000Z",
    ...overrides,
  };
}

function record(
  overrides: Partial<OrganizationEventRecord> = {},
): OrganizationEventRecord {
  return {
    readAt: READ_AT,
    organizations: [party, stranger],
    postings: [],
    adjustments: [],
    ...overrides,
  };
}

const base: EventRecordsVersion = {
  version: "test",
  generatedAt: READ_AT,
  records: [sourceEvent()],
};

function publishedNames(records: readonly EventSourceRecord[]) {
  const snapshot = buildPublishedEventsSnapshot(records, {
    generatedAt: READ_AT,
    today: TODAY,
  });
  assertValidPublishedEventsSnapshot(snapshot);
  return snapshot.events.map((event) => event.name);
}

afterEach(() => {
  resetOrganizationRecordForTests();
  resetEventRecordsForTests();
});

describe("an event Offering's time", () => {
  it("is written the way event records carry it, in Buffalo time", () => {
    // 11 PM UTC on December 10 is 6 PM in Buffalo.
    expect(
      eventWording("2026-12-10T23:00:00.000Z", "2026-12-11T01:00:00.000Z"),
    ).toBe("2026-12-10 6:00 PM to 8:00 PM");
    // A July evening is Eastern Daylight Time.
    expect(eventWording("2026-07-04T23:30:00.000Z", null)).toBe(
      "2026-07-04 7:30 PM",
    );
  });

  it("names both days when it runs past midnight", () => {
    expect(
      eventWording("2026-12-10T23:00:00.000Z", "2026-12-11T14:00:00.000Z"),
    ).toBe("2026-12-10 6:00 PM to 2026-12-11 9:00 AM");
  });
});

describe("an event Offering posted by an Organization", () => {
  it("with no link of its own, links to its page here", () => {
    const { source } = composeOrganizationEvents(
      base,
      record({ postings: [posting({ url: null })] }),
    );
    const posted = source.records.find((entry) => entry.name === "Demo Day")!;
    expect(EventSourceRecordSchema.safeParse(posted).success).toBe(true);
    expect(posted.sourceUrl).toBe(
      `https://buffaloprojects.com/events/${postedEventId("Offer-1")}`,
    );
  });

  it("becomes an event the Organization hosts, valid like any feed's record", () => {
    const { source } = composeOrganizationEvents(
      base,
      record({ postings: [posting()] }),
    );
    const posted = source.records.find((entry) => entry.name === "Demo Day")!;
    expect(EventSourceRecordSchema.safeParse(posted).success).toBe(true);
    expect(posted).toMatchObject({
      id: postedEventId("Offer-1"),
      host: "Pitch Hall",
      sourceUrl: "https://pitchhall.example/demo-day",
      dateOrCadence: "2026-12-10 6:00 PM to 8:00 PM",
      startDate: "2026-12-10",
      venue: "Pitch Hall, 1 Main St, Buffalo",
      feedId: null,
      organizationRecord: {
        organizationId: hostId,
        organizationName: "Pitch Hall",
        posted: true,
        alsoListedAt: null,
      },
    });
    expect(publishedNames(source.records)).toEqual(["Pitch Night", "Demo Day"]);
    expect(source.version).toContain("organizations");
  });

  it("drops out once it has happened, like any event", () => {
    const { source } = composeOrganizationEvents(
      base,
      record({
        postings: [
          posting({
            startsAt: "2026-11-01T23:00:00.000Z",
            endsAt: null,
          }),
        ],
      }),
    );
    expect(publishedNames(source.records)).toEqual(["Pitch Night"]);
  });

  it("is left out rather than breaking the index when its link is not https", () => {
    const { source } = composeOrganizationEvents(
      base,
      record({ postings: [posting({ url: "http://pitchhall.example/demo" })] }),
    );
    expect(source.records).toEqual(base.records);
  });

  it("replaces a feed's copy of the same event and keeps the feed's link as a fallback", () => {
    const { source } = composeOrganizationEvents(
      base,
      record({
        postings: [
          posting({
            name: "pitch night!",
            startsAt: "2026-12-04T00:00:00.000Z",
            endsAt: null,
          }),
        ],
      }),
    );
    expect(source.records).toHaveLength(1);
    expect(source.records[0]).toMatchObject({
      sourceUrl: "https://pitchhall.example/demo-day",
      organizationRecord: {
        posted: true,
        alsoListedAt: "https://feed.example/pitch-night",
      },
    });
  });

  it("does not replace the same name on another day", () => {
    const { source } = composeOrganizationEvents(
      base,
      record({
        postings: [posting({ name: "Pitch Night" })],
      }),
    );
    expect(source.records).toHaveLength(2);
  });

  it("does not replace another host's event of the same name and day", () => {
    const { source } = composeOrganizationEvents(
      { ...base, records: [sourceEvent({ host: "Someone Else" })] },
      record({
        postings: [
          posting({
            name: "Pitch Night",
            startsAt: "2026-12-04T00:00:00.000Z",
            endsAt: null,
          }),
        ],
      }),
    );
    expect(source.records).toHaveLength(2);
  });
});

describe("an Adjustment to an event a feed listed", () => {
  const adjustment = {
    organizationId: hostId,
    recordId: "pitch-night-2026-12-03",
    closed: false,
    location: null,
    note: null,
    updatedAt: "2026-11-09T09:00:00.000Z",
  };

  it("closes the event: it leaves every listing, and its page can say so", () => {
    const { source, closed } = composeOrganizationEvents(
      base,
      record({ adjustments: [{ ...adjustment, closed: true }] }),
    );
    expect(source.records).toHaveLength(0);
    expect(publishedNames(source.records)).toEqual([]);
    expect(closed.get("pitch-night-2026-12-03")).toMatchObject({
      closedAt: "2026-11-09T09:00:00.000Z",
      organizationName: "Pitch Hall",
    });
  });

  it("moves the event and adds a note, credited to the Organization", () => {
    const { source } = composeOrganizationEvents(
      base,
      record({
        adjustments: [
          { ...adjustment, location: "The Annex", note: "Doors at 5:30" },
        ],
      }),
    );
    expect(source.records[0]).toMatchObject({
      venue: "The Annex",
      sourceUrl: "https://feed.example/pitch-night",
      organizationRecord: {
        posted: false,
        location: "The Annex",
        note: "Doors at 5:30",
      },
    });
  });

  it("applies only to events its Organization hosts", () => {
    const { source, closed } = composeOrganizationEvents(
      base,
      record({
        adjustments: [
          { ...adjustment, organizationId: stranger.id, closed: true },
        ],
      }),
    );
    expect(source.records).toEqual(base.records);
    expect(closed.size).toBe(0);
  });
});

/** Say `events` as Organizations would, through the one record both indexes read. */
function organizationsSay(events: OrganizationEventRecord): void {
  adoptOrganizationRecord({
    readAt: events.readAt,
    organizations: events.organizations,
    offerings: events.postings.map(({ offeringId, name, ...posting }) => ({
      ...posting,
      id: offeringId,
      kind: "event" as const,
      title: name,
      deadline: null,
      pay: null,
      applyEmail: null,
      applyPhone: null,
      location: null,
      publishedAt: posting.updatedAt,
      off: null,
    })),
    adjustments: events.adjustments.map((adjustment) => ({
      ...NO_ROLE_ANSWER,
      ...adjustment,
      recordType: "events.event" as const,
      pay: null,
      updatedBy: "team:steward",
      revision: 1,
    })),
  });
}

describe("what every reader of the events index receives", () => {
  it("reads exactly the feeds with nothing from Organizations", () => {
    expect(currentEventRecords()).toBe(BUNDLED_EVENT_RECORDS);
    adoptOrganizationRecord(EMPTY_ORGANIZATION_RECORD_READ);
    expect(currentEventRecords()).toBe(BUNDLED_EVENT_RECORDS);
    expect(findClosedEventRecord("anything")).toBeNull();
  });

  it("applies the adopted record to whatever feeds are current", () => {
    adoptEventRecords({
      version: "feeds-2",
      generatedAt: "2099-01-01T00:00:00.000Z",
      records: [sourceEvent()],
    });
    organizationsSay(
      record({
        postings: [posting()],
        adjustments: [
          {
            organizationId: hostId,
            recordId: "pitch-night-2026-12-03",
            closed: true,
            location: null,
            note: null,
            updatedAt: READ_AT,
          },
        ],
      }),
    );
    expect(currentEventRecords().records.map((entry) => entry.name)).toEqual([
      "Demo Day",
    ]);
    expect(findClosedEventRecord("pitch-night-2026-12-03")?.record.name).toBe(
      "Pitch Night",
    );
    // The feeds' own copy is untouched: closing is a layer, not an edit.
    adoptOrganizationRecord(EMPTY_ORGANIZATION_RECORD_READ);
    expect(currentEventRecords().records.map((entry) => entry.name)).toEqual([
      "Pitch Night",
    ]);
  });
});
