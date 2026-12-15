import { feedResponse } from "@/lib/feeds";
import { logFeedRead } from "@/ops/mcpUsage";
import {
  liveReleases,
  RELEASES_FEED_META,
  RELEASES_FEED_PATH,
  releaseFeedItems,
} from "@/releases/releases";

export const dynamic = "force-dynamic";

/** Every release live today, newest first. */
export function GET(request: Request): Response {
  logFeedRead(request, `${RELEASES_FEED_PATH}.json`);
  return feedResponse(
    "json",
    RELEASES_FEED_META,
    releaseFeedItems(liveReleases()),
  );
}
