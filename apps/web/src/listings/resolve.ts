import "server-only";

import type { AroundItem } from "./item";
import { jobAtAddress } from "./jobStanding";
import type { ListingReads } from "./kept";
import { listingAt } from "./kinds";
import { staysOut } from "./optOut";

import { eventUpcomingDate, findPublicEvent } from "@/events/publicIndex";
import { readEventContext } from "@/events/readContext";
import type { PublishedEvent } from "@/events/schema";
import {
  fundingProgramPath,
  isFundingOpen,
  listOpenFunding,
} from "@/funding/catalog";
import type { FundingProgram } from "@/funding/contracts";
import { fundingAmount } from "@/funding/display";
import { nextNight } from "@/incubator/night";
import { WEEKLY_COHORT_NIGHT } from "@/incubator/weeklyNight";
import { jobDeadline } from "@/jobs/facts";
import { readJobsSnapshot } from "@/jobs/jobsSnapshot";
import { findPublicJob } from "@/jobs/publicIndex";
import { employerName, jobPath, jobSlug } from "@/jobs/publicPresentation";
import type { PublishedJob } from "@/jobs/publishedSnapshot";
import { shortPay } from "@/jobs/shortPay";
import { employerStatedPay } from "@/jobs/trust";
import { eventPath } from "@/lib/pagePaths";
import { organizationMark } from "@/organizations/marks";
import { todayIso } from "@/time/buffaloDate";

/*
 * A page's address as the thing on it, read from the same public record its
 * page renders. Null once the source no longer lists it. Every field is what
 * the source said; an amount or a date it doesn't state is null.
 */

const markOf = (name: string) => organizationMark(name)?.src ?? null;

export function eventItem(
  event: PublishedEvent,
  today: string,
): AroundItem | null {
  const date = eventUpcomingDate(event, today);
  return date
    ? {
        path: eventPath(event.id),
        kind: "event",
        title: event.name,
        organization: event.host,
        date,
        detail: null,
        mark: markOf(event.host),
      }
    : null;
}

export function fundingItem(program: FundingProgram): AroundItem {
  return {
    path: fundingProgramPath(program.id),
    kind: "funding",
    title: program.name,
    organization: program.organizer.name,
    date: program.deadline,
    opensAt: program.opensAt,
    detail: fundingAmount(program),
    mark: markOf(program.organizer.name),
  };
}

export function jobItem(job: PublishedJob): AroundItem {
  const employer = employerName(job);
  const pay = employerStatedPay(job);
  return {
    path: jobPath(job),
    kind: "job",
    title: job.title ?? "Untitled opening",
    organization: employer,
    date: jobDeadline(job),
    detail: pay ? shortPay(pay) : null,
    mark: markOf(employer),
  };
}

export function nightItem(now: Date): AroundItem {
  return {
    path: WEEKLY_COHORT_NIGHT.path,
    kind: "event",
    title: "Tuesday night",
    organization: WEEKLY_COHORT_NIGHT.place,
    date: nextNight(now.getTime()).date,
    detail: null,
    mark: "/brand/buffalo-projects-rocket.svg",
  };
}

function resolveOne(
  path: string,
  now: Date,
  { jobs, events }: ListingReads,
): AroundItem | null {
  const listing = listingAt(path);
  if (!listing) {
    return null;
  }
  const { kind, id } = listing;
  if (id === null) {
    return nightItem(now);
  }
  const today = todayIso(now);
  switch (kind) {
    case "job": {
      // An address kept before its employer reworded the title still names it.
      const renamed = findPublicJob(id, now, jobs)
        ? null
        : jobAtAddress(id, jobs);
      const job = findPublicJob(renamed ? jobSlug(renamed) : id, now, jobs);
      return job ? jobItem(job) : null;
    }
    case "event": {
      const event = findPublicEvent(id, events);
      return event ? eventItem(event, today) : null;
    }
    case "funding": {
      const program = listOpenFunding(today).find((each) => each.id === id);
      return program && isFundingOpen(program, today)
        ? fundingItem(program)
        : null;
    }
  }
}

/**
 * What is on each of these pages now. One that isn't listed is absent, which
 * alone never means its source closed it: `readKept` says which.
 */
export async function resolveListing(
  paths: readonly string[],
  now: Date,
): Promise<ReadonlyMap<string, AroundItem>> {
  if (!paths.length) {
    return new Map();
  }
  const [jobs, events] = await Promise.all([
    readJobsSnapshot(),
    readEventContext(),
  ]);
  return new Map(
    paths.flatMap((path) => {
      const item = resolveOne(path, now, { jobs, events });
      return item && !staysOut(item) ? [[path, item] as const] : [];
    }),
  );
}
