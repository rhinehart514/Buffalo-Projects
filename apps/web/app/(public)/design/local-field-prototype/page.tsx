import type { Metadata } from "next";

import {
  LocalFieldPrototype,
  type LocalFieldItem,
} from "./LocalFieldPrototype";

import { EVENT_SOURCE_RECORDS } from "@/data/buffalo-events";
import { BUFFALO_JOBS } from "@/data/buffalo-jobs";

export const metadata: Metadata = {
  title: "Local field prototype",
  description:
    "A bounded interaction prototype for navigating source-attributed local context in Buffalo.",
  robots: { index: false, follow: false },
};

function requireJob(title: string) {
  const job = BUFFALO_JOBS.find((candidate) => candidate.title === title);
  if (!job) {
    throw new Error(`Prototype job fixture not found: ${title}`);
  }
  return job;
}

function requireEvent(id: string) {
  const event = EVENT_SOURCE_RECORDS.find((candidate) => candidate.id === id);
  if (!event) {
    throw new Error(`Prototype event fixture not found: ${id}`);
  }
  return event;
}

export default function LocalFieldPrototypePage() {
  const salesRole = requireJob("Sr Sales Executive");
  const engineeringRole = requireJob("Staff Embedded Engineer, Android OS");
  const designChallenge = requireEvent(
    "techbuffalo-businessready-design-challenge-20260818",
  );

  const items: LocalFieldItem[] = [
    {
      id: salesRole.id,
      kind: "job",
      title: salesRole.title,
      organization: salesRole.employer,
      location: salesRole.location ?? "Location not published",
      known: [
        salesRole.location ?? "Location not published",
        salesRole.pay ?? "Pay not published",
      ],
      unknown: "Application deadline not published",
      sourceName: salesRole.source.boardName ?? salesRole.source.organization,
      sourceUrl: salesRole.applicationUrl,
      marker: { x: 56, y: 42 },
    },
    {
      id: engineeringRole.id,
      kind: "job",
      title: engineeringRole.title,
      organization: engineeringRole.employer,
      location: engineeringRole.location ?? "Location not published",
      known: [
        engineeringRole.location ?? "Location not published",
        engineeringRole.pay ?? "Pay not published",
      ],
      unknown: "Application deadline not published",
      sourceName:
        engineeringRole.source.boardName ?? engineeringRole.source.organization,
      sourceUrl: engineeringRole.applicationUrl,
      marker: { x: 67, y: 30 },
    },
    {
      id: designChallenge.id,
      kind: "event",
      title: designChallenge.name,
      organization: `Hosted by ${designChallenge.host}`,
      location: "External event",
      known: [designChallenge.dateOrCadence, designChallenge.venue],
      unknown: "Attendance availability may change at the source",
      sourceName: designChallenge.host,
      sourceUrl: designChallenge.sourceUrl,
      marker: { x: 69, y: 59 },
    },
  ];

  return <LocalFieldPrototype items={items} />;
}
