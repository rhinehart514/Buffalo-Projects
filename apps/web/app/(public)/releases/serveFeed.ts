import { feedResponse } from "@/lib/feeds";
import { logFeedRead } from "@/ops/mcpUsage";
import {
  liveReleases,
  RELEASES_FEED_META as META,
  RELEASES_FEED_PATH as PATH,
  releaseFeedItems,
} from "@/releases/releases";

/** Every release live today, newest first, as RSS 2.0 or JSON Feed 1.1. */
export function serveReleasesFeed(
  request: Request,
  format: "xml" | "json",
): Response {
  logFeedRead(request, `${PATH}.${format}`);
  return feedResponse(format, META, releaseFeedItems(liveReleases()));
}
