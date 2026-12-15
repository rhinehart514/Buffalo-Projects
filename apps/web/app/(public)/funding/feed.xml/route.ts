import { listOpenFunding } from "@/funding/catalog";
import { FUNDING_FEED_META, fundingFeedItem } from "@/funding/feed";
import { feedResponse } from "@/lib/feeds";

export const revalidate = 3600;

/** Every open program, soonest deadline first, as RSS 2.0. */
export function GET(): Response {
  return feedResponse(
    "xml",
    FUNDING_FEED_META,
    listOpenFunding().map(fundingFeedItem),
  );
}
