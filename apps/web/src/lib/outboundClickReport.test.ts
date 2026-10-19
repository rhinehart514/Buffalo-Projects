import { expect, it } from "vitest";

import {
  OutboundClickReportSchema,
  summarizeOutboundClicks,
} from "./outboundClickReport";

const doc = (
  date: string,
  listingId: string,
  apply: number,
  source = 0,
  kind: "job" | "event" = "job",
) => ({
  kind,
  listingId,
  organization: "Acme",
  sourceId: "acme",
  date,
  count: apply + source,
  targets: { apply, source },
});

it("totals clicks per day by kind and link, and ranks listings", () => {
  const report = summarizeOutboundClicks({
    docs: [
      doc("2026-10-17", "acme-1", 2, 1),
      doc("2026-10-17", "night", 1, 0, "event"),
      doc("2026-10-18", "acme-1", 1),
      doc("2026-10-18", "acme-2", 0, 1),
      { kind: "project", listingId: "x", date: "2026-10-18", count: 1 },
      doc("2026-09-01", "outside-window", 9),
    ],
    since: "2026-10-16",
    until: "2026-10-18",
  });
  expect(OutboundClickReportSchema.parse(report)).toEqual(report);
  expect(report.total).toBe(6);
  expect(report.unreadable).toBe(1);
  expect(report.days.map((day) => day.date)).toEqual([
    "2026-10-18",
    "2026-10-17",
    "2026-10-16",
  ]);
  expect(report.days[1]).toEqual({
    date: "2026-10-17",
    total: 4,
    job: 3,
    event: 1,
    apply: 3,
    source: 1,
    listings: 2,
    spike: false,
  });
  expect(report.topListings[0]).toEqual({
    kind: "job",
    listingId: "acme-1",
    organization: "Acme",
    detailPath: "/jobs/acme-1",
    clicks: 4,
    apply: 3,
    source: 1,
    days: 2,
  });
  expect(
    report.topListings.find((row) => row.kind === "event")?.detailPath,
  ).toBe("/events/night");
});

it("flags a sweep-sized day against a quiet baseline", () => {
  const quiet = Array.from({ length: 9 }, (_, index) =>
    doc(`2026-10-1${index}`, `quiet-${index}`, 20),
  );
  const sweep = Array.from({ length: 810 }, (_, index) =>
    doc("2026-10-19", `listing-${index}`, 1, 1),
  );
  const report = summarizeOutboundClicks({
    docs: [...quiet, ...sweep],
    since: "2026-10-10",
    until: "2026-10-19",
  });
  expect(report.medianDaily).toBe(20);
  expect(report.days[0]).toMatchObject({
    date: "2026-10-19",
    total: 1620,
    spike: true,
  });
  expect(report.days.slice(1).every((day) => !day.spike)).toBe(true);
});
