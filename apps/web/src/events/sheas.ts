import { z } from "zod";

import { plainText, pushFeedEvent, type WallTime } from "./feedRecords";
import { emptyFeedResult, type FeedParseResult } from "./feedResult";
import type { EventFeed } from "./feeds";
import { hostAllowed } from "./sourcePlatforms";

import { todayIso as localDate } from "@/time/buffaloDate";

/**
 * Shea's Performing Arts Center publishes its season through the public
 * WordPress REST API its own site uses (/wp-json/wp/v2/performances): one
 * entry per show, each listing its dated performance times.
 */

const PerformanceTimeSchema = z.looseObject({
  performance_time: z.string().catch(""),
  on_school_time: z.boolean().catch(false),
});

const ShowSchema = z.looseObject({
  link: z.string(),
  title: z.looseObject({ rendered: z.string() }),
  class_list: z.array(z.string()).catch([]),
  theatre: z
    .looseObject({ label: z.string().catch("") })
    .nullable()
    .catch(null),
  performances: z
    .array(
      z.looseObject({
        performance_date: z.string().catch(""),
        performance_times: z.array(PerformanceTimeSchema).catch([]),
      }),
    )
    .nullable()
    .catch(null)
    .optional(),
  /** The show page's text blocks, above the dates; false when it has none. */
  show_details_top: z
    .array(
      z.looseObject({
        acf_fc_layout: z.string().catch(""),
        text: z.string().catch(""),
      }),
    )
    .catch([])
    .optional(),
});

/** Shea's own show categories, in the words a listing should use. */
const SHOW_TYPES = new Map([
  ["broadway", "Broadway show"],
  ["musical", "musical"],
  ["play", "play"],
  ["comedy", "comedy show"],
  ["holiday", "holiday show"],
  ["family-show", "family show"],
  ["concert", "concert"],
  ["tribute-band", "tribute band concert"],
  ["dance", "dance performance"],
  ["drag", "drag show"],
  ["fundraiser", "fundraiser"],
  ["free-film-series", "film screening"],
  ["arts-engagement-education", "arts education program"],
]);

function showTypes(classes: readonly string[]): string[] {
  return classes
    .map((name) => /^performance_type-(.+)$/.exec(name)?.[1])
    .filter((slug): slug is string => Boolean(slug));
}

function showType(slugs: readonly string[], fallback: string): string {
  if (slugs.includes("broadway") && slugs.includes("musical")) {
    return "Broadway musical";
  }
  for (const slug of slugs) {
    const type = SHOW_TYPES.get(slug);
    if (type) {
      return type;
    }
  }
  return fallback;
}

/** "01/09/2027" to "2027-01-09". */
function isoDate(value: string): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value.trim());
  return match ? `${match[3]}-${match[1]}-${match[2]}` : null;
}

/** "8:00 pm" to "20:00". */
function clock(value: string): string | null {
  const match = /^(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m\.?$/i.exec(value.trim());
  if (!match) {
    return null;
  }
  const hour =
    (Number(match[1]) % 12) + (match[3]!.toLowerCase() === "p" ? 12 : 0);
  return `${String(hour).padStart(2, "0")}:${match[2] ?? "00"}`;
}

export function parseSheasPerformances(
  text: string,
  feed: EventFeed,
  now: Date,
): FeedParseResult {
  const list = z.array(z.unknown()).safeParse(JSON.parse(text));
  if (!list.success) {
    throw new Error("response is not a list of performances");
  }
  const shows = list.data;
  const today = localDate(now);
  const result = emptyFeedResult();
  const ids = new Set<string>();
  for (const raw of shows) {
    const parsed = ShowSchema.safeParse(raw);
    if (!parsed.success) {
      result.rejected.push(
        `unreadable show: ${parsed.error.issues[0]?.message ?? "invalid"}`,
      );
      continue;
    }
    const show = parsed.data;
    const name = plainText(show.title.rendered);
    if (!hostAllowed(show.link, feed)) {
      result.rejected.push(`${name}: no show page on an allowed host`);
      continue;
    }
    const theatre = plainText(show.theatre?.label ?? "");
    const slugs = showTypes(show.class_list);
    const description = (show.show_details_top ?? [])
      .filter((block) => block.acf_fc_layout === "text_block")
      .map((block) => block.text)
      .join("\n");
    for (const performance of show.performances ?? []) {
      const date = isoDate(performance.performance_date);
      if (!date) {
        result.rejected.push(`${name}: unreadable performance date`);
        continue;
      }
      if (date < today) {
        result.pastCount += 1;
        continue;
      }
      for (const slot of performance.performance_times) {
        // School-day matinees are sold to school groups, not the public.
        if (slot.on_school_time) {
          continue;
        }
        const start: WallTime = { date, time: clock(slot.performance_time) };
        pushFeedEvent(result, ids, feed, {
          name,
          start,
          end: null,
          venue: theatre ? `${theatre}, Buffalo, NY` : "",
          sourceUrl: show.link,
          type: showType(slugs, feed.defaults.type),
          admission: slugs.includes("free-film-series") ? "free" : undefined,
          description,
          listing: [name, slugs.join(", "), theatre].filter(Boolean).join("\n"),
          uniqueKey: start.time ?? "all-day",
        });
      }
    }
  }
  return result;
}
