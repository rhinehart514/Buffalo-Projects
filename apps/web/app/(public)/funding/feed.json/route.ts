import { listOpenFunding } from "@/funding/catalog";
import {
  FUNDING_FEED_META,
  FUNDING_FEED_PATH,
  fundingFeedItem,
} from "@/funding/feed";
import { feedResponse } from "@/lib/feeds";
import { logFeedRead } from "@/ops/mcpUsage";

export const dynamic = "force-dynamic";

/** Every open program, soonest deadline first, as JSON Feed 1.1. */
export function GET(request: Request): Response {
  logFeedRead(request, `${FUNDING_FEED_PATH}.json`);
  return feedResponse(
    "json",
    FUNDING_FEED_META,
    listOpenFunding().map(fundingFeedItem),
  );
}
