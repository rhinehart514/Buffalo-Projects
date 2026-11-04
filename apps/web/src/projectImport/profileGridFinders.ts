import "server-only";

import type { GridFinders, GridMatches } from "./profileGrid";

import { getEventsSnapshot } from "@/events/publicIndex";
import { searchEvents } from "@/events/search";
import { searchPublishedJobs } from "@/services/jobSearchService";
import { todayIso } from "@/time/buffaloDate";

const SHOWN = 5;
const EVENT_WINDOW_DAYS = 30;

function shortDate(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

/** Published Buffalo jobs whose posting asks for this skill. */
async function jobsForSkill(skill: string): Promise<GridMatches> {
  const result = await searchPublishedJobs({
    search: null,
    location: null,
    opportunityKind: null,
    sector: null,
    workMode: null,
    sourceTier: null,
    minPay: null,
    compensationPeriod: null,
    minAnnualPay: null,
    payDisclosed: false,
    noDegreeRequired: false,
    seniority: null,
    skill,
    occupation: null,
    techOnly: false,
    newSince: null,
    sort: "newest",
    cursor: null,
    limit: SHOWN,
  });
  return {
    basis: skill,
    total: result.pagination.totalMatching,
    items: result.jobs.flatMap((job) =>
      job.id && job.title
        ? [
            {
              id: job.id,
              title: job.title,
              detail: job.employer ?? "",
              href: `/jobs/${job.id}`,
            },
          ]
        : [],
    ),
  };
}

/** Upcoming events the calendar scores as most useful to builders. */
function builderEvents(): Promise<GridMatches> {
  const today = todayIso();
  const to = new Date(
    Date.parse(`${today}T12:00:00Z`) + EVENT_WINDOW_DAYS * 86_400_000,
  )
    .toISOString()
    .slice(0, 10);
  const { matches } = searchEvents(getEventsSnapshot(today).events, {
    text: null,
    from: today,
    to,
    host: null,
    type: null,
    offset: 0,
    limit: 500,
  });
  const forBuilders = matches.filter(
    ({ event }) => (event.builderFit ?? 0) >= 2,
  );
  return Promise.resolve({
    basis: "Builder events, 30 days",
    total: forBuilders.length,
    items: forBuilders.slice(0, SHOWN).map(({ event, nextDate }) => ({
      id: event.id,
      title: event.name,
      detail: `${shortDate(nextDate)}, ${event.host}`,
      href: `/events/${event.id}`,
    })),
  });
}

export const profileGridFinders: GridFinders = { jobsForSkill, builderEvents };
