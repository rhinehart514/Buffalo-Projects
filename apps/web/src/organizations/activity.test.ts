import { describe, expect, it } from "vitest";

import { newRoleIds, organizationRecordEvents } from "./activity";
import type { OrganizationChanges } from "./changes";

const job = (recordId: string) => ({
  recordType: "jobs.opening" as const,
  recordId,
  title: "Nurse",
  href: `/jobs/${recordId}`,
  locationLabel: "Buffalo, NY",
  sourceId: "kaleida",
  sourceUrl: null,
  observedAt: "2026-10-23T11:17:00.000Z",
});

const entry = (firstSeenAt: string) => ({ firstSeenAt, removedAt: null });

const ledger = {
  updatedAt: "2026-10-23T11:17:00.000Z",
  jobs: {
    "kaleida:board-start": entry("2026-10-21T11:17:00.000Z"),
    "kaleida:new": entry("2026-10-22T11:17:00.000Z"),
    "kaleida:old": entry("2026-10-01T11:17:00.000Z"),
    "wegmans:first": entry("2026-10-21T11:17:00.000Z"),
  },
  events: {
    "evt:fresh": entry("2026-10-20T11:17:00.000Z"),
    "evt:stale": entry("2026-08-01T11:17:00.000Z"),
  },
};

describe("newRoleIds", () => {
  it("counts roles first listed in the last week but not a board's first read", () => {
    // kaleida's earliest entry is Oct 1, so board-start (Oct 21) is genuinely new.
    expect(
      [
        ...newRoleIds(
          [job("kaleida:board-start"), job("kaleida:new"), job("kaleida:old")],
          ledger,
        ),
      ].sort(),
    ).toEqual(["kaleida:board-start", "kaleida:new"]);
  });

  it("skips roles that arrived with a freshly added board", () => {
    // wegmans:first is the first posting ever seen from that source.
    expect(newRoleIds([job("wegmans:first")], ledger).size).toBe(0);
  });

  it("ignores roles the ledger has not seen", () => {
    expect(newRoleIds([job("kaleida:unknown")], ledger).size).toBe(0);
  });
});

describe("organizationRecordEvents", () => {
  const changes: OrganizationChanges = {
    asOf: "2026-10-23T11:17:00.000Z",
    week: null,
    month: null,
    activeDays: [
      { date: "2026-10-20", opened: 3, closed: 0 },
      { date: "2026-10-21", opened: 1, closed: 2 },
    ],
    daysListed: null,
  };
  const events = [
    {
      recordType: "events.event" as const,
      recordId: "evt:fresh",
      name: "Pitch night",
      href: "/events/x",
      occurrenceDates: ["2026-11-04"],
      venueLabel: null,
      sourceId: "s",
      sourceUrl: null,
      observedAt: "2026-10-23T11:17:00.000Z",
    },
    {
      recordType: "events.event" as const,
      recordId: "evt:stale",
      name: "Old night",
      href: "/events/y",
      occurrenceDates: ["2026-11-05"],
      venueLabel: null,
      sourceId: "s",
      sourceUrl: null,
      observedAt: "2026-10-23T11:17:00.000Z",
    },
  ];

  it("turns active days and new events into dated, newest-first lines", () => {
    expect(
      organizationRecordEvents(changes, events, ledger).map(
        (event) => event.label,
      ),
    ).toEqual([
      "1 role opened",
      "2 roles closed",
      "3 roles opened",
      "New event: Pitch night",
    ]);
  });

  it("is empty without history", () => {
    expect(organizationRecordEvents(null, [], ledger)).toEqual([]);
  });
});
