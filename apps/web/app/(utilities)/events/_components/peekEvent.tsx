"use server";

import type { ReactNode } from "react";

import { EventPeek } from "./EventPeek";
import { hostSlugLookup } from "./topicData";

import { readEventContext } from "@/events/readContext";
import { readJobsSnapshot } from "@/jobs/jobsSnapshot";

/** The event hubs that share the `/events/<segment>` shape with an event. */
const HUBS = new Set(["holidays", "host", "new", "this-week", "this-weekend"]);

/** Only an event's own page: `/events/<id>`, never a hub or another site. */
const EVENT_PAGE = /^\/events\/([a-z0-9][a-z0-9-]{0,200})$/u;

/**
 * The event a row in an events grid opens beside it. Public data only; the
 * path comes from the browser, so anything but an event's page is refused.
 */
export async function peekEvent(href: string): Promise<ReactNode> {
  const id = EVENT_PAGE.exec(href)?.[1];
  if (!id || HUBS.has(id)) {
    throw new Error("Only an event's own page opens beside the grid.");
  }
  const [jobs, context] = await Promise.all([
    readJobsSnapshot(),
    readEventContext(),
  ]);
  const event = context.events.find((candidate) => candidate.id === id);
  return (
    <EventPeek
      eventId={id}
      event={event ?? null}
      today={context.today}
      hostSlug={
        event ? hostSlugLookup(jobs, context)(event.organization.id) : null
      }
    />
  );
}
