import { FUNDING_PATH, fundingKeyDate, fundingProgramPath } from "./catalog";
import {
  FUNDING_FACT_LABELS,
  FUNDING_KIND_LABELS,
  type FundingProgram,
} from "./contracts";

import type { FeedItem, FeedMeta } from "@/lib/feeds";
import { PUBLIC_SITE_URL } from "@/lib/publicPages";

export const FUNDING_FEED_PATH = `${FUNDING_PATH}/feed`;
export const FUNDING_CALENDAR_PATH = `${FUNDING_PATH}/calendar.ics`;

export const FUNDING_FEED_META: FeedMeta = {
  title: "Buffalo & WNY startup funding, accelerators and investors",
  description:
    "Every grant, loan, investor, pitch competition, accelerator and incubator open to startups in Buffalo and Western New York, soonest deadline first. Each fact is quoted from the organizer's own page. Free from Buffalo Projects; credit it and the organizer when you pass one on.",
  homePageUrl: `${PUBLIC_SITE_URL}${FUNDING_PATH}`,
  feedPath: FUNDING_FEED_PATH,
};

function longDay(day: string): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", {
    timeZone: "UTC",
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function when(program: FundingProgram): string {
  if (program.status === "deadline" && program.deadline) {
    return `apply by ${longDay(program.deadline)}`;
  }
  if (program.status === "upcoming" && program.opensAt) {
    return `opens ${longDay(program.opensAt)}`;
  }
  return "open now, no deadline";
}

/** One item per open program; its id changes when its date does, so readers post a new round. */
export function fundingFeedItem(program: FundingProgram): FeedItem {
  const kind = FUNDING_KIND_LABELS[program.kind];
  const facts = program.facts.map(
    (fact) => `${FUNDING_FACT_LABELS[fact.field]}: "${fact.quote}"`,
  );
  return {
    id: `funding:${program.id}:${fundingKeyDate(program) ?? "rolling"}`,
    url: `${PUBLIC_SITE_URL}${fundingProgramPath(program.id)}`,
    sourceUrl: program.applyUrl ?? program.sourceUrl,
    title: `${program.name} (${kind}): ${when(program)}`,
    summary: program.summary,
    text: [
      program.summary,
      `Run by ${program.organizer.name}.`,
      ...facts,
      `Quotes checked against ${program.sourceUrl} on ${program.checkedAt}.`,
    ].join("\n"),
    dateModified: `${program.checkedAt}T12:00:00Z`,
    tags: [kind, "Buffalo", "Western New York", "startups"],
  };
}
