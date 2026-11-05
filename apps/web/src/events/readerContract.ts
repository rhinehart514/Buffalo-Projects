export const EVENT_SOURCE_FORMATS = [
  "ics",
  "squarespace",
  "jsonld",
  "tribe",
  "libcal",
  "sheas",
  "page",
] as const;

import type { FeedParseResult } from "./feedResult";
import type { EventFeed } from "./feeds";
import type { MeetupVenueStats } from "./meetupVenues";
import type { SourcePageReader } from "./sourcePage";

import type { RobotsGuard } from "@/jobs/collectors/robots";
import type { CollectorFetcher } from "@/jobs/collectors/types";
import type { ExtractionCache } from "@/services/groundedExtraction";
import type { JevRunner, JevStats } from "@/services/jev";

export interface EventReaderOptions {
  now: Date;
  /** Defaults to global fetch; server routes pass publicFetcher. */
  fetcher?: CollectorFetcher;
  /** Defaults to the process-wide robots.txt guard. */
  robots?: RobotsGuard;
  /** Jev reads "page" sources; null or absent means cached decisions only. */
  run?: JevRunner | null;
  cache?: ExtractionCache;
  stats?: JevStats;
  /**
   * The refresh reads past the calendar export: Luma's item list for each
   * event's location type and address, and each Meetup event page for its
   * venue. Absent (previews, tests of the parser alone) skips both.
   */
  /** Waits between a source's requests; tests pass a no-op. */
  sleep?: (ms: number) => Promise<void>;
  enrich?: {
    pages: SourcePageReader;
    meetup?: MeetupVenueStats;
    /** Luma calendars whose item list could not be read, with the reason. */
    lumaFailures?: string[];
  };
}

export type FeedCompleteness =
  | { kind: "complete" }
  | { kind: "partial"; reasons: readonly string[] };

export interface FeedReadResult {
  result: FeedParseResult;
  page: { blocks: number; pending: number } | null;
  completeness: FeedCompleteness;
}

export interface DetectedSource {
  format: EventFeed["format"];
  url: string;
  allowedHosts: string[];
  detectedVia: string;
  text: string;
}

export interface EventSourceAdapter {
  readonly format: EventFeed["format"];
  readonly accept: string;
  readonly discoveryOrder?: number;
  recognizes?(text: string, pageUrl: URL): boolean;
  read(
    feed: EventFeed,
    options: EventReaderOptions,
    prefetched?: string,
  ): Promise<FeedReadResult>;
  discover?(
    html: string,
    pageUrl: URL,
    options: EventReaderOptions,
  ): DetectedSource | null | Promise<DetectedSource | null>;
}

export function completeFeed(result: FeedParseResult): FeedReadResult {
  return { result, page: null, completeness: { kind: "complete" } };
}
