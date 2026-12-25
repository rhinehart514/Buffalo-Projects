import { sourceDescription } from "../[eventId]/eventPageMeta";

import { eventRowAction } from "./eventRowAction";

import { Link } from "@/components/common/Link";
import { OutboundLink } from "@/components/common/OutboundLink";
import {
  Peek,
  PeekAction,
  PeekCover,
  PeekFacts,
  PeekKeep,
  PeekNote,
  PeekSection,
  type PeekFact,
} from "@/components/patterns/Peek";
import { ButtonLink } from "@/components/ui/Button";
import { eventTimeLabel } from "@/events/eventLabels";
import { longDate } from "@/events/pageText";
import { eventUpcomingDate } from "@/events/publicIndex";
import type { PublishedEvent } from "@/events/schema";
import { eventOrganizerUrl } from "@/events/topicPages";
import { eventVenueLabel } from "@/events/venues";
import { displayHost } from "@/lib/displayHost";
import { eventPath, organizationPath } from "@/lib/pagePaths";
import { AddToProject } from "@/profile/projects/AddToProject";
import { SaveButton } from "@/saved/SaveButton";

const NOT_LISTED = "Not listed";

/**
 * An event as it opens beside an events grid: when, where, who hosts it and
 * what the organizer said it costs, then the organizer's page. The full page
 * at the same address keeps everything else.
 */
export function EventPeek({
  eventId,
  event,
  today,
  hostSlug,
}: {
  eventId: string;
  /** Null once the event is no longer in the current listings. */
  event: PublishedEvent | null;
  /** The Buffalo calendar day the listings were read for. */
  today: string;
  /** Its host's Organization page, when there is one. */
  hostSlug: string | null;
}) {
  if (!event) {
    return (
      <PeekNote>
        This event is no longer in the current listings.{" "}
        <Link href={eventPath(eventId)}>Open its page</Link> for what we last
        saw.
      </PeekNote>
    );
  }
  const date = eventUpcomingDate(event, today);
  const time = date ? eventTimeLabel(event.dateOrCadence, date) : null;
  const venue = eventVenueLabel(event.place?.label ?? event.venue, event.name);
  const action = eventRowAction({
    path: eventPath(event.id),
    organizerUrl: eventOrganizerUrl(event),
  });
  const source = displayHost(event.source.canonicalUrl);
  const description = sourceDescription(event);
  const facts: PeekFact[] = [
    date
      ? { label: "Date", value: longDate(date) }
      : { label: "Date or cadence", value: event.dateOrCadence },
    {
      label: "Time",
      value: time ?? NOT_LISTED,
      unstated: !time,
    },
    {
      label: "Venue",
      value: venue ?? NOT_LISTED,
      unstated: !venue,
    },
    {
      label: "Host",
      value: hostSlug ? (
        <Link href={organizationPath(hostSlug)}>{event.organization.name}</Link>
      ) : (
        event.organization.name
      ),
    },
    {
      label: "Admission",
      value:
        event.admission === "free"
          ? "Free, according to the organizer"
          : event.admission === "paid"
            ? "Paid, according to the organizer"
            : "Not stated",
      unstated: !event.admission,
    },
    ...(event.audience.trim()
      ? [{ label: "Audience", value: event.audience }]
      : []),
    { label: "Type", value: event.type },
    ...(source ? [{ label: "Source", value: source }] : []),
  ];
  return (
    <Peek
      title={event.name}
      subtitle={`Hosted by ${event.organization.name}`}
      cover={
        event.imagePath && event.imageAlt && event.imageSourceUrl ? (
          <PeekCover src={event.imagePath} alt={event.imageAlt} />
        ) : null
      }
      action={
        action ? (
          <PeekAction
            note={`Opens ${displayHost(action.href) ?? "the organizer’s page"}`}
          >
            <ButtonLink
              variant="primary"
              render={
                <OutboundLink url={action.href} goPath={action.outbound.goPath}>
                  {action.label}
                </OutboundLink>
              }
            >
              {action.label}
            </ButtonLink>
          </PeekAction>
        ) : null
      }
    >
      {date ? (
        <PeekKeep>
          <SaveButton path={eventPath(event.id)} title={event.name} />
          <AddToProject path={eventPath(event.id)} />
        </PeekKeep>
      ) : null}
      <PeekFacts facts={facts} />
      {description ? (
        <PeekSection title="From the organizer">
          <p>{description}</p>
        </PeekSection>
      ) : null}
      <PeekNote>
        Every event is independently organized. Check the time, cost and
        registration with the host before you go.
      </PeekNote>
    </Peek>
  );
}
