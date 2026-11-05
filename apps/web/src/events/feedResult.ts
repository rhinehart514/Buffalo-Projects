import type { EventSourceRecord } from "./schema";

export interface FeedParseResult {
  records: EventSourceRecord[];
  outOfScopeCount: number;
  cancelledCount: number;
  pastCount: number;
  /** Rejected by the Jev relevance gate ("classify" feeds). */
  notRelevantCount: number;
  /** Between the relevance gate's thresholds: held for review, not published. */
  awaitingReviewCount: number;
  /** Events the reader cannot represent yet, with the reason. */
  rejected: string[];
  /**
   * Record id to the listing's own words (title, categories, description).
   * Relevance quotes are checked against this text; it is never published.
   */
  listingText: Map<string, string>;
  /**
   * For AI-read records only: record id to the page text behind each field,
   * so a person can check the model's reading before approving a source.
   */
  evidence?: Record<string, EventEvidence>;
}

export function emptyFeedResult(): FeedParseResult {
  return {
    records: [],
    outOfScopeCount: 0,
    cancelledCount: 0,
    pastCount: 0,
    notRelevantCount: 0,
    awaitingReviewCount: 0,
    rejected: [],
    listingText: new Map(),
  };
}

export type EventEvidence = Partial<
  Record<"name" | "date" | "startTime" | "endTime" | "venue" | "url", string>
>;
