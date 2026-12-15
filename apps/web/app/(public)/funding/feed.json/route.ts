import { listOpenFunding } from "@/funding/catalog";
import { FUNDING_FEED_META, fundingFeedItem } from "@/funding/feed";
import { feedResponse } from "@/lib/feeds";

export const revalidate = 3600;

/** Every open program, soonest deadline first, as JSON Feed 1.1. */
export function GET(): Response {
  return feedResponse(
    "json",
    FUNDING_FEED_META,
    listOpenFunding().map(fundingFeedItem),
  );
}
