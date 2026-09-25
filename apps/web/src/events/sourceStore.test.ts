import { describe, expect, it } from "vitest";

import { createFirestoreFixture } from "@/test/firestoreFixture";

import type { EventSourceRecord } from "./schema";
import type { EventSourceSubmission } from "./sourceContracts";
import { createEventSourceStore, EventSourceStoreError } from "./sourceStore";

const NOW = new Date("2026-09-25T12:00:00Z");

function submission(
  overrides: Partial<EventSourceSubmission> = {},
): EventSourceSubmission {
  return {
    feed: {
      id: "source-abc123",
      organization: "Test Organizer",
      format: "ics",
      url: "https://calendar.example.org/org.ics",
      allowedHosts: ["calendar.example.org"],
      scope: "wny-or-online",
      relevance: "all",
      defaults: { eventFamily: "Test Organizer", type: "", audience: "" },
    },
    organizationId: "organization:one",
    submittedUrl: "https://calendar.example.org/org.ics",
    submittedBy: "person:operator",
    detectedVia: "The link is a calendar feed (.ics).",
    previewEventCount: 3,
    screening: { publicCalendar: 0.97, westernNewYork: 0.93, spam: 0.02 },
    status: "pending",
    createdAt: "2026-09-24T12:00:00.000Z",
    updatedAt: "2026-09-24T12:00:00.000Z",
    reviewedAt: null,
    reviewedBy: null,
    reviewReason: null,
    ...overrides,
  };
}

const record: EventSourceRecord = {
  id: "pitch-night-2026-10-14",
  name: "Pitch Night",
  eventFamily: "Pitch Night",
  type: "pitch event",
  status: "upcoming",
  dateOrCadence: "2026-10-14 6:00 PM",
  host: "43North",
  venue: "Seneca One",
  audience: "founders",
  sourceUrl: "https://example.org/pitch",
  imagePath: null,
  imageAlt: null,
  imageSourceUrl: null,
  startDate: "2026-10-14",
  isRecurring: false,
  feedId: null,
};

function store() {
  return createEventSourceStore(createFirestoreFixture().db);
}

describe("event source store", () => {
  it("queues, reviews, and exposes only approved feeds to the refresh", async () => {
    const events = store();
    await events.submit(submission());

    expect(await events.listPending()).toHaveLength(1);
    expect(await events.listApprovedFeeds()).toEqual([]);

    const approved = await events.review({
      id: "source-abc123",
      decision: "approve",
      reviewerId: "admin-1",
      reason: "Official calendar",
      now: NOW,
    });
    expect(approved).toMatchObject({
      status: "approved",
      reviewedBy: "admin-1",
      reviewedAt: NOW.toISOString(),
    });
    expect(await events.listPending()).toEqual([]);
    expect(await events.listApprovedFeeds()).toEqual([submission().feed]);
    expect(await events.listForOrganization("organization:one")).toHaveLength(
      1,
    );
  });

  it("lets a rejected link be resubmitted but not an approved one", async () => {
    const events = store();
    await events.submit(submission());
    await events.review({
      id: "source-abc123",
      decision: "reject",
      reviewerId: "admin-1",
      reason: "Not an events page",
      now: NOW,
    });
    const again = await events.submit(
      submission({ createdAt: "2026-09-25T12:00:00.000Z" }),
    );
    // The first submission date survives the resubmission.
    expect(again).toMatchObject({
      status: "pending",
      createdAt: "2026-09-24T12:00:00.000Z",
    });

    await events.review({
      id: "source-abc123",
      decision: "approve",
      reviewerId: "admin-1",
      reason: "Fixed",
      now: NOW,
    });
    await expect(events.submit(submission())).rejects.toBeInstanceOf(
      EventSourceStoreError,
    );
    await expect(
      events.review({
        id: "source-abc123",
        decision: "reject",
        reviewerId: "admin-1",
        reason: "Twice",
        now: NOW,
      }),
    ).rejects.toThrow("already approved");
  });

  it("stores admin events validated by the record schema", async () => {
    const events = store();
    await events.saveEventRecord(record, "admin-1", NOW);
    expect(await events.listEventRecords()).toEqual([record]);

    await expect(
      events.saveEventRecord({ ...record, id: "Bad Id" }, "admin-1", NOW),
    ).rejects.toThrow();

    await events.deleteEventRecord(record.id);
    expect(await events.listEventRecords()).toEqual([]);
  });
});
