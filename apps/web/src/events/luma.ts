import { z } from "zod";

import type { EventFeed } from "./feeds";
import type { StatedLocation } from "./venues";
import { cleanVenueText, REGISTERED_ONLY_SUFFIX } from "./venues";

/**
 * Luma's calendar export puts a link in LOCATION for in-person events whose
 * address is hidden, and for entries that point at another site. The
 * calendar's public item list states each event's own location type and
 * address, so the reader takes the venue from there.
 */

// Untrusted platform data: every field optional, malformed reads as missing.
const Text = z.string().trim().min(1).optional().catch(undefined);

const GeoAddressSchema = z
  .looseObject({
    mode: Text,
    address: Text,
    full_address: Text,
    city_state: Text,
  })
  .nullable()
  .optional()
  .catch(undefined);

const LumaItemSchema = z.looseObject({
  api_id: Text,
  event: z
    .looseObject({
      api_id: Text,
      location_type: Text,
      geo_address_info: GeoAddressSchema,
    })
    .optional()
    .catch(undefined),
});

export const LumaItemsPageSchema = z.looseObject({
  entries: z.array(z.unknown()).catch([]),
  has_more: z.boolean().optional().catch(false),
  next_cursor: Text,
});

const ONLINE_TYPES = new Set([
  "online",
  "zoom",
  "meet",
  "google-meet",
  "teams",
]);

type LumaItem = z.infer<typeof LumaItemSchema>;

/** One Luma item to the location it states; null when it states none. */
function lumaItemLocation(item: LumaItem): StatedLocation | null {
  const event = item.event;
  if (!event) {
    return null;
  }
  const type = event.location_type?.toLowerCase();
  if (type && ONLINE_TYPES.has(type)) {
    return { online: true, venue: "Online" };
  }
  const geo = event.geo_address_info;
  const full = geo?.full_address ?? null;
  if (full) {
    return { online: false, venue: cleanVenueText([full]) };
  }
  if (geo?.address && geo.city_state) {
    return {
      online: false,
      venue: cleanVenueText([geo.address, geo.city_state]),
    };
  }
  // In person with the street hidden until registration.
  if ((type === "offline" || geo) && geo?.city_state) {
    return {
      online: false,
      venue: `${geo.city_state} ${REGISTERED_ONLY_SUFFIX}`,
    };
  }
  return null;
}

/** Item ids, both the calendar entry (calev-) and the event (evt-), to locations. */
export function lumaLocations(
  pages: readonly unknown[],
): Map<string, StatedLocation> {
  const locations = new Map<string, StatedLocation>();
  for (const page of pages) {
    const parsed = LumaItemsPageSchema.safeParse(page);
    for (const raw of parsed.success ? parsed.data.entries : []) {
      const item = LumaItemSchema.safeParse(raw);
      const location = item.success ? lumaItemLocation(item.data) : null;
      if (!location || !item.success) {
        continue;
      }
      for (const id of [item.data.api_id, item.data.event?.api_id]) {
        if (id) {
          locations.set(id, location);
        }
      }
    }
  }
  return locations;
}

/** The calendar id of a Luma ICS feed, or null for any other feed. */
export function lumaCalendarId(feed: EventFeed): string | null {
  try {
    const url = new URL(feed.url);
    if (url.hostname !== "api.lu.ma" || url.pathname !== "/ics/get") {
      return null;
    }
    const id = url.searchParams.get("id");
    return url.searchParams.get("entity") === "calendar" &&
      id?.startsWith("cal-")
      ? id
      : null;
  } catch {
    return null;
  }
}

/** Upcoming items of one Luma calendar, a page at a time. */
export function lumaItemsUrl(calendarId: string, cursor?: string): string {
  const url = new URL("https://api.lu.ma/calendar/get-items");
  url.searchParams.set("calendar_api_id", calendarId);
  url.searchParams.set("period", "future");
  url.searchParams.set("pagination_limit", "50");
  if (cursor) {
    url.searchParams.set("pagination_cursor", cursor);
  }
  return url.toString();
}

/** Reads at most this many item pages (50 each) per calendar per run. */
export const LUMA_MAX_PAGES = 4;
