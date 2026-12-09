import { cleanEventName, shortEventDate, titleVenue } from "./eventPageMeta";

import { compilePublishedEventObject } from "@/composition/runtime";
import { eventUpcomingDate } from "@/events/publicIndex";
import { readEventContext } from "@/events/readContext";
import { eventTimeLabel } from "@/events/topics";
import { publicPageUrl } from "@/lib/publicPages";
import {
  SHARE_CARD_SIZE,
  SHARE_CARD_TYPE,
  shareCardImage,
  shareCardPhoto,
} from "@/lib/shareCard";

export const runtime = "nodejs";
export const alt = "Event in Buffalo on Buffalo Projects";
export const size = SHARE_CARD_SIZE;
export const contentType = SHARE_CARD_TYPE;
// Rendered once per eventId and cached like the page beside it, not drawn
// again on every unfurl: each render is server time billed by the second.
export const revalidate = 3600;

/** Nothing is prebuilt; an empty list keeps the card cached (ISR) on demand. */
export function generateStaticParams(): Array<{ eventId: string }> {
  return [];
}

/**
 * The event as its link preview: name, host, the next date, the place, and
 * the host's own picture when they published one.
 */
export default async function EventCard({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const [{ eventId }, context] = await Promise.all([
    params,
    readEventContext(),
  ]);
  const record = context.events.find((event) => event.id === eventId);
  const compiled = record ? compilePublishedEventObject(record) : null;
  if (!record || !compiled?.ok) {
    return shareCardImage({
      kind: "Events",
      title: "Events in Buffalo and WNY",
    });
  }
  const { view } = compiled;
  const date =
    eventUpcomingDate(record, context.today) ??
    record.occurrenceDates[0] ??
    null;
  const time = date ? eventTimeLabel(view.dateOrCadence, date) : null;
  const photo = await shareCardPhoto(
    view.imagePath ? publicPageUrl(view.imagePath) : null,
  );
  return shareCardImage({
    kind: "Event",
    title: cleanEventName(view.name),
    subtitle: view.host,
    facts: [
      date
        ? [shortEventDate(date, context.today), time].filter(Boolean).join(", ")
        : view.dateOrCadence,
      titleVenue(view.venue, view.host),
      record.admission === "free" ? "Free" : null,
    ],
    footer: "Every event in Buffalo and WNY, from its source",
    photo,
  });
}
