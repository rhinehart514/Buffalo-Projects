import { z } from "zod";

import type { EventFeed } from "./feeds";
import {
  emptyFeedResult,
  localDateTimeRange,
  slug,
  hostAllowed,
  isOnline,
  localDate,
  type FeedParseResult,
} from "./ics";
import { EventSourceRecordSchema } from "./schema";

import { parseJsonScriptPayloads } from "@/jobs/collectors/jsonld";
import { isWnyLocationText } from "@/jobs/geography";

// JSON-LD is untrusted page data: every field is optional, and a malformed
// value reads as missing (catch) instead of hiding the rest of the event.
const Text = z.string().trim().min(1).optional().catch(undefined);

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
        [address.streetAddress, address.addressLocality, address.addressRegion]
          .filter(Boolean)
          .join(", "),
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
      text: [place.name, place.address].filter(Boolean).join(", "),
    })),
]);

const EventNodeSchema = z.looseObject({
  "@type": z.union([z.string(), z.array(z.string())]),
  "@id": Text,
  name: Text,
  url: Text,
  startDate: Text,
  endDate: Text,
  eventStatus: Text,
  eventAttendanceMode: Text,
  eventSchedule: z.unknown(),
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

function wallTime(value: string): string {
  const [, hourText = "0", minute = "00"] =
    /T(\d{2}):(\d{2})/.exec(value) ?? [];
  const hour = Number(hourText);
  return `${hour % 12 || 12}:${minute} ${hour < 12 ? "AM" : "PM"}`;
}

/**
 * Reads schema.org Event markup. The page's own structured data states every
 * field, so nothing here needs a model or a quote check.
 */
export function parseJsonLdEvents(
  html: string,
  feed: EventFeed,
  now: Date,
): FeedParseResult {
  const today = localDate(now);
  const result = emptyFeedResult();
  const ids = new Set<string>();

  for (const node of eventNodes(html)) {
    const name = node.name;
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
    const endFloating = Boolean(
      endText && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/.test(endText),
    );
    const end = endText && !dateOnly && !endFloating ? new Date(endText) : null;

    const baseId = `${slug(name) || feed.id}-${startDate}`;
    let id = baseId;
    for (let suffix = 2; ids.has(id); suffix += 1) {
      id = `${baseId}-${suffix}`;
    }
    ids.add(id);

    const parsed = EventSourceRecordSchema.safeParse({
      id,
      name,
      eventFamily: feed.defaults.eventFamily,
      type: feed.defaults.type,
      status: "upcoming",
      dateOrCadence: dateOnly
        ? startDate
        : floating
          ? `${startDate} ${wallTime(startText)}${endFloating && endText ? ` to ${wallTime(endText)}` : ""}`
          : localDateTimeRange(
              start!,
              end && !Number.isNaN(end.getTime()) ? end : null,
            ),
      host: feed.organization,
      venue: place,
      audience: feed.defaults.audience,
      sourceUrl: eventUrl(node, feed),
      imagePath: null,
      imageAlt: null,
      imageSourceUrl: null,
      startDate,
      isRecurring: false,
      feedId: feed.id,
    });
    if (parsed.success) {
      result.records.push(parsed.data);
    } else {
      result.rejected.push(`${label}: ${parsed.error.issues[0]?.message}`);
    }
  }
  return result;
}

/** True when the page carries at least one schema.org Event. */
export function hasJsonLdEvents(html: string): boolean {
  return eventNodes(html).length > 0;
}
