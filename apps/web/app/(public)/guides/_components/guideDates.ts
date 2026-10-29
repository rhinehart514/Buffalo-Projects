import { getPublicEvents } from "@/events/publicIndex";
import { buildTopicPage, type EventListRow } from "@/events/topicPages";
import { findEventTopic } from "@/events/topics";
import { formatBuffaloDate, todayIso } from "@/time/buffaloDate";

export { AI_GUIDE_TEXT_REVIEWED_AT, type AiGuidePath } from "./guideReviews";

export interface UpcomingTechEvents {
  readonly rows: readonly EventListRow[];
  readonly count: number;
  /** Newest source check among the listed events, as an ISO timestamp. */
  readonly checkedAt: string | undefined;
}

/** The next tech and AI events from the published calendar. */
export function upcomingTechEvents(
  limit = 8,
  today = todayIso(),
): UpcomingTechEvents {
  const topic = findEventTopic("tech");
  if (!topic) {
    return { rows: [], count: 0, checkedAt: undefined };
  }
  const page = buildTopicPage(topic, getPublicEvents(today), today, () => null);
  return {
    rows: page.rows.slice(0, limit),
    count: page.count,
    checkedAt: page.lastModified,
  };
}

/** The later of the text review and the listings check, as YYYY-MM-DD. */
export function guideModifiedAt(
  textReviewedAt: string,
  listingsCheckedAt: string | undefined,
): string {
  const listings = listingsCheckedAt?.slice(0, 10);
  return listings && listings > textReviewedAt ? listings : textReviewedAt;
}

export function formatGuideDate(isoDate: string): string {
  return formatBuffaloDate(isoDate.slice(0, 10), {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}
