import { z } from "zod";

import { eventDescription } from "./description";
import { stretchBetween, writeEventWords } from "./eventTiming";
import { plainText, publishedHttpsUrl } from "./feedRecords";
import { emptyFeedResult, type FeedParseResult } from "./feedResult";
import type { EventFeed } from "./feeds";
import { occurrenceId } from "./identity";
import { EventSourceRecordSchema } from "./schema";
import type { PageEventFacts } from "./sourceFacts";
import { hostAllowed } from "./sourcePlatforms";
import { cleanVenueText, isOnline } from "./venues";

import { parseJsonScriptPayloads } from "@/lib/http/jsonScriptPayloads";
import { isWnyLocationText } from "@/places/geography";
import { minutesIn, todayIso as localDate } from "@/time/buffaloDate";

// JSON-LD is untrusted page data: every field is optional, and a malformed
// value reads as missing (catch) instead of hiding the rest of the event.
const Text = z.string().trim().min(1).optional().catch(undefined);
const Image = z.union([
  z.string(),
  z
    .looseObject({ url: Text, contentUrl: Text })
    .transform((image) => image.url ?? image.contentUrl),
]);
const Offer = z.looseObject({ url: Text });

/** A PostalAddress or plain text, read as one line. */
const Address = z
  .union([
    z.string().trim().min(1),
    z
      .looseObject({
        streetAddress: Text,
        addressLocality: Text,
        addressRegion: Text,
      })
      .transform((address) =>
        cleanVenueText([
          address.streetAddress,
          address.addressLocality,
          address.addressRegion,
        ]),
      ),
  ])
  .optional()
  .catch(undefined);

/** A Place, VirtualLocation, or plain text, read as { virtual, text }. */
const Location = z.union([
  z
    .string()
    .trim()
    .min(1)
    .transform((text) => ({ virtual: isOnline(text), text })),
  z
    .looseObject({ "@type": Text, name: Text, address: Address })
    .transform((place) => ({
      virtual: place["@type"] === "VirtualLocation",
      text: cleanVenueText([place.name, place.address]),
    })),
]);

const EventNodeSchema = z.looseObject({
  "@type": z.union([z.string(), z.array(z.string())]),
  "@id": Text,
  name: Text,
  description: Text,
  image: z
    .union([Image, z.array(Image)])
    .optional()
    .catch(undefined),
  offers: z
    .union([Offer, z.array(Offer)])
    .optional()
    .catch(undefined),
  url: Text,
  startDate: Text,
  endDate: Text,
  eventStatus: Text,
  eventAttendanceMode: Text,
  eventSchedule: z.unknown().optional(),
  location: z
    .union([Location, z.array(Location)])
    .optional()
    .catch(undefined),
});
type EventNode = z.infer<typeof EventNodeSchema>;

const Container = z.union([
  z.array(z.unknown()),
  z.record(z.string(), z.unknown()),
]);

/** schema.org Event and its subtypes (SocialEvent, BusinessEvent, ...). */
function isEvent(node: EventNode): boolean {
  const types = [node["@type"]].flat();
  return types.some((type) => /(^|:)\w*Event$/.test(type));
}

/** Walks @graph, arrays, and nested objects; bounded like the jobs reader. */
function eventNodes(html: string): EventNode[] {
  const found: EventNode[] = [];
  const stack = parseJsonScriptPayloads(html).reverse();
  for (let visited = 0; stack.length > 0 && visited < 2_000; visited += 1) {
    const value = stack.pop();
    const container = Container.safeParse(value);
    if (!container.success) {
      continue;
    }
    const event = EventNodeSchema.safeParse(value);
    if (event.success && isEvent(event.data)) {
      found.push(event.data);
      continue;
    }
    const children = Array.isArray(container.data)
      ? container.data
      : Object.values(container.data);
    stack.push(...children.reverse());
  }
  return found;
}

function venue(node: EventNode): string {
  if (/OnlineEventAttendanceMode$/.test(node.eventAttendanceMode ?? "")) {
    return "Online";
  }
  for (const location of [node.location ?? []].flat()) {
    if (location.virtual) {
      return "Online";
    }
    if (location.text) {
      return location.text;
    }
  }
  return "";
}

function eventUrl(node: EventNode, feed: EventFeed): string {
  const candidate = node.url ?? node["@id"];
  if (candidate) {
    try {
      const url = new URL(candidate, feed.url).toString();
      if (hostAllowed(url, feed)) {
        return url;
      }
    } catch {
      // Fall through to the page itself.
    }
  }
  return feed.url;
}

/**
 * Reads schema.org Event markup. The page's own structured data states every
 * field, so nothing here needs a model or a quote check.
 */
export function parseJsonLdEvents(
  html: string | readonly string[],
  feed: EventFeed,
  now: Date,
  descriptions: ReadonlyMap<string, string> = new Map(),
): FeedParseResult {
  const today = localDate(now);
  const result = emptyFeedResult();
  const ids = new Set<string>();
  const seen = new Set<string>();

  const pages = [html].flat();
  // Bound traversal per page: one page's metadata must never consume the
  // traversal budget of later shows on a linked calendar.
  for (const node of pages.flatMap(eventNodes)) {
    const name = node.name ? plainText(node.name) : undefined;
    const label = name ?? "unnamed event";
    if (!name) {
      result.rejected.push(`${label}: no name`);
      continue;
    }
    if (/EventCancelled$/.test(node.eventStatus ?? "")) {
      result.cancelledCount += 1;
      continue;
    }
    if (node.eventSchedule !== undefined) {
      result.rejected.push(`${label}: recurring schedules are not expanded`);
      continue;
    }
    const startText = node.startDate;
    const dateOnly = Boolean(
      startText && /^\d{4}-\d{2}-\d{2}$/.test(startText),
    );
    const floating = Boolean(
      startText && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/.test(startText),
    );
    const start =
      startText && !dateOnly && !floating ? new Date(startText) : null;
    if (
      !startText ||
      (!dateOnly && !floating && (!start || Number.isNaN(start.getTime())))
    ) {
      result.rejected.push(`${label}: no readable startDate`);
      continue;
    }
    // A bare date carries no time or zone; keep it as the calendar day.
    const startDate =
      dateOnly || floating ? startText.slice(0, 10) : localDate(start!);
    if (startDate < today) {
      result.pastCount += 1;
      continue;
    }
    const place = venue(node);
    if (
      feed.scope === "wny-or-online" &&
      place &&
      place !== "Online" &&
      !isWnyLocationText(place)
    ) {
      result.outOfScopeCount += 1;
      continue;
    }
    const endText = node.endDate;
    const sourceUrl = eventUrl(node, feed);
    const key = `${sourceUrl}|${startText}|${name}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    const endFloating = Boolean(
      endText && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/.test(endText),
    );
    const end = endText && !dateOnly && !endFloating ? new Date(endText) : null;

    const id = occurrenceId({
      name,
      feedId: feed.id,
      startDate,
      ids,
      collision: "jsonld",
    });
    ids.add(id);

    // A page that states a wall time gives the end's clock only.
    const time =
      dateOnly || floating
        ? {
            startDate,
            startMinutes: floating ? minutesIn(startText) : null,
            endDate:
              dateOnly &&
              endText &&
              /^\d{4}-\d{2}-\d{2}$/.test(endText) &&
              endText > startDate
                ? endText
                : null,
            endMinutes:
              floating && endFloating && endText ? minutesIn(endText) : null,
          }
        : stretchBetween(
            start!,
            end && !Number.isNaN(end.getTime()) ? end : null,
          );

    const parsed = EventSourceRecordSchema.safeParse({
      id,
      name,
      eventFamily: feed.defaults.eventFamily,
      type: feed.defaults.type,
      status: "upcoming",
      dateOrCadence: writeEventWords(time),
      host: feed.organization,
      venue: place,
      audience: feed.defaults.audience,
      sourceUrl,
      imagePath: null,
      imageAlt: null,
      imageSourceUrl: null,
      sourceImageUrl: [node.image ?? []]
        .flat()
        .map(publishedHttpsUrl)
        .find(Boolean),
      ticketUrl: [node.offers ?? []]
        .flat()
        .map((offer) => publishedHttpsUrl(offer.url))
        .find(Boolean),
      startDate,
      isRecurring: false,
      feedId: feed.id,
      description: eventDescription(
        node.description ?? descriptions.get(sourceUrl),
        name,
      ),
    });
    if (parsed.success) {
      result.records.push(parsed.data);
    } else {
      result.rejected.push(`${label}: ${parsed.error.issues[0]?.message}`);
    }
  }
  return result;
}

function statusOf(value: string | undefined): PageEventFacts["status"] {
  if (!value || /EventScheduled$|EventRescheduled$/.test(value)) {
    return "scheduled";
  }
  if (/EventCancelled$/.test(value)) {
    return "cancelled";
  }
  if (/EventPostponed$/.test(value)) {
    return "postponed";
  }
  return /EventMovedOnline$/.test(value) ? "moved-online" : "other";
}

function attendanceOf(node: EventNode): PageEventFacts["attendance"] {
  const mode = node.eventAttendanceMode ?? "";
  if (/MixedEventAttendanceMode$/.test(mode)) {
    return "mixed";
  }
  if (/OnlineEventAttendanceMode$/.test(mode)) {
    return "online";
  }
  if (/OfflineEventAttendanceMode$/.test(mode)) {
    return "offline";
  }
  const locations = [node.location ?? []].flat();
  if (locations.length === 0) {
    return null;
  }
  const virtual = locations.filter((location) => location.virtual).length;
  if (virtual === locations.length) {
    return "online";
  }
  return virtual > 0 ? "mixed" : "offline";
}

/**
 * Every schema.org Event on one page with the facts an event check needs.
 * Meetup and Luma event pages publish exactly one; calendar pages may
 * publish many.
 */
export function readPageEventFacts(html: string): PageEventFacts[] {
  return eventNodes(html).map((node) => {
    const place =
      [node.location ?? []]
        .flat()
        .find((location) => !location.virtual && location.text)?.text ?? null;
    return {
      name: node.name ?? null,
      url: node.url ?? node["@id"] ?? null,
      startDate: node.startDate ?? null,
      endDate: node.endDate ?? null,
      status: statusOf(node.eventStatus),
      attendance: attendanceOf(node),
      place,
    };
  });
}

export function hasJsonLdEvents(html: string): boolean {
  return eventNodes(html).length > 0;
}
