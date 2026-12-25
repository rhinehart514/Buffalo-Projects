import { listOpenFunding } from "@/funding/catalog";
import { FUNDING_FEED_META as META, fundingFeedItem } from "@/funding/feed";
import { feedResponse } from "@/lib/feeds";
import { FUNDING_FEED_PATH as PATH } from "@/lib/pagePaths";
import { logFeedRead } from "@/ops/mcpUsage";

/** Every open program, soonest deadline first, as RSS 2.0 or JSON Feed 1.1. */
export function serveFundingFeed(
  request: Request,
  format: "xml" | "json",
): Response {
  logFeedRead(request, `${PATH}.${format}`);
  return feedResponse(format, META, listOpenFunding().map(fundingFeedItem));
}
