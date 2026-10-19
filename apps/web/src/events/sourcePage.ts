import { z } from "zod";

import { readPageEventFacts, type PageEventFacts } from "./jsonLd";

import { HostThrottle, type HostLimit } from "@/jobs/collectors/hostThrottle";
import {
  CollectorError,
  fetchTextWithStatus,
  isGoneHttpError,
} from "@/jobs/collectors/http";
import type { CollectorFetcher } from "@/jobs/collectors/types";
import { htmlToMarkdown } from "@/services/pageText";

/**
 * One read of an event's own source page, shared by the Meetup venue reader,
 * the curated-event re-check, and the events audit. Three outcomes, kept
 * apart on purpose: a page that answered, a page the host says is gone
 * (HTTP 404 or 410), and a read that failed for any other reason. Only the
 * second is evidence that an event was removed.
 */
export const SourcePageReadSchema = z.discriminatedUnion("outcome", [
  z.object({
    outcome: z.literal("read"),
    url: z.string(),
    httpStatus: z.number().int(),
    readAt: z.iso.datetime(),
    events: z.array(
      z.object({
        name: z.string().nullable(),
        url: z.string().nullable(),
        startDate: z.string().nullable(),
        endDate: z.string().nullable(),
        status: z.enum([
          "scheduled",
          "cancelled",
          "postponed",
          "moved-online",
          "other",
        ]),
        attendance: z.enum(["online", "offline", "mixed"]).nullable(),
        place: z.string().nullable(),
      }),
    ),
    /** The page as plain text, capped; used to find a stated date. */
    text: z.string(),
  }),
  z.object({
    outcome: z.literal("gone"),
    url: z.string(),
    httpStatus: z.number().int(),
    readAt: z.iso.datetime(),
  }),
  z.object({
    outcome: z.literal("failed"),
    url: z.string(),
    httpStatus: z.number().int().nullable(),
    readAt: z.iso.datetime(),
    reason: z.string(),
  }),
]);

export type SourcePageRead = z.infer<typeof SourcePageReadSchema>;
export type SourcePageReader = (url: string) => Promise<SourcePageRead>;

export interface SourcePageCache {
  get(url: string): SourcePageRead | undefined;
  set(url: string, read: SourcePageRead): void;
}

export function memorySourcePageCache(): SourcePageCache {
  const entries = new Map<string, SourcePageRead>();
  return {
    get: (url) => entries.get(url),
    set: (url, read) => {
      entries.set(url, read);
    },
  };
}

/** One request at a time per host, 1.5 seconds apart: the jobs audit's pace. */
export const SOURCE_PAGE_LIMIT: HostLimit = {
  concurrency: 1,
  minIntervalMs: 1_500,
};

/** A read is reused for this long; a daily refresh reads each page once. */
export const SOURCE_PAGE_TTL_MS = 20 * 60 * 60 * 1000;

const TEXT_CAP = 40_000;
const MAX_BYTES = 3_000_000;

export interface SourcePageReaderOptions {
  userAgent: string;
  fetcher?: CollectorFetcher;
  throttle?: HostThrottle;
  cache?: SourcePageCache;
  ttlMs?: number;
  now?: () => Date;
  /** Network reads allowed per run; cached reads do not count. */
  maxReads?: number;
}

function hostsFor(url: URL): string[] {
  const bare = url.hostname.replace(/^www\./, "");
  return [...new Set([url.hostname, bare, `www.${bare}`])];
}

export function sourcePageReader(
  options: SourcePageReaderOptions,
): SourcePageReader & { reads: () => number } {
  const throttle =
    options.throttle ?? new HostThrottle(() => SOURCE_PAGE_LIMIT);
  const ttl = options.ttlMs ?? SOURCE_PAGE_TTL_MS;
  const now = options.now ?? (() => new Date());
  let reads = 0;
  const reader = async (url: string): Promise<SourcePageRead> => {
    const readAt = now().toISOString();
    const cached = options.cache?.get(url);
    if (
      cached &&
      cached.outcome !== "failed" &&
      now().getTime() - new Date(cached.readAt).getTime() < ttl
    ) {
      return cached;
    }
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      return {
        outcome: "failed",
        url,
        httpStatus: null,
        readAt,
        reason: "not a URL",
      };
    }
    if (options.maxReads !== undefined && reads >= options.maxReads) {
      return {
        outcome: "failed",
        url,
        httpStatus: null,
        readAt,
        reason: `read budget of ${options.maxReads} pages used this run`,
      };
    }
    reads += 1;
    let read: SourcePageRead;
    try {
      const response = await fetchTextWithStatus(url, {
        allowedHosts: hostsFor(parsed),
        allowedHostRelation: "exact",
        userAgent: options.userAgent,
        headers: {
          Accept: "text/html, application/xhtml+xml;q=0.9, */*;q=0.1",
        },
        timeoutMs: 20_000,
        maxResponseBytes: MAX_BYTES,
        fetcher: options.fetcher,
        throttle,
      });
      read = {
        outcome: "read",
        url,
        httpStatus: response.status,
        readAt,
        events: readPageEventFacts(response.text),
        text: htmlToMarkdown(response.text, url).slice(0, TEXT_CAP),
      };
    } catch (error) {
      if (error instanceof CollectorError && isGoneHttpError(error)) {
        read = { outcome: "gone", url, httpStatus: error.status!, readAt };
      } else {
        read = {
          outcome: "failed",
          url,
          httpStatus: error instanceof CollectorError ? error.status : null,
          readAt,
          reason: error instanceof Error ? error.message : String(error),
        };
      }
    }
    if (read.outcome !== "failed") {
      options.cache?.set(url, read);
    }
    return read;
  };
  return Object.assign(reader, { reads: () => reads });
}

/** A page event spanning more than this is a series or season, not one event. */
const SERIES_SPAN_DAYS = 14;

/**
 * The page event for one occurrence: same local date first, then same URL.
 * A page event matched only by URL or as the page's sole event must be one
 * that can speak for this occurrence: not already over (with `today`), and
 * not a series range. An Eventbrite series page states one event from its
 * first to its last session (Buffalo Open Coffee Club: 2026-02-17 to
 * 2026-12-15), which neither confirms nor contradicts a weekly date.
 */
export function matchPageEvent(
  events: readonly PageEventFacts[],
  input: {
    startDate: string | null;
    sourceUrl: string;
    today?: string;
  },
  localDateOf: (iso: string) => string | null,
): PageEventFacts | null {
  const current = (event: PageEventFacts) => {
    const start = event.startDate ? localDateOf(event.startDate) : null;
    const end = event.endDate ? localDateOf(event.endDate) : start;
    if (input.today && end && end < input.today) {
      return false;
    }
    if (start && end) {
      const span =
        (Date.parse(`${end}T12:00:00Z`) - Date.parse(`${start}T12:00:00Z`)) /
        86_400_000;
      return span <= SERIES_SPAN_DAYS;
    }
    return true;
  };
  const sameUrl = (event: PageEventFacts) => {
    try {
      return (
        event.url !== null &&
        new URL(event.url).pathname.replace(/\/+$/, "") ===
          new URL(input.sourceUrl).pathname.replace(/\/+$/, "")
      );
    } catch {
      return false;
    }
  };
  const sameDate = (event: PageEventFacts) =>
    input.startDate !== null &&
    event.startDate !== null &&
    localDateOf(event.startDate) === input.startDate;
  return (
    events.find((event) => sameDate(event) && sameUrl(event)) ??
    events.find(sameDate) ??
    events.find((event) => sameUrl(event) && current(event)) ??
    (events.length === 1 && current(events[0]!) ? events[0]! : null)
  );
}
