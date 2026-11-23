import { revalidateTag } from "next/cache";

import { LIVE_EVENTS_TAG } from "@/events/syncLiveEvents";
import { cronAuthorized } from "@/lib/http/cronAuth";
import { jsonResponse } from "@/lib/http/response";

export interface RevalidateSnapshotsDependencies {
  authorized: (request: Request) => boolean;
  revalidate: (tag: string) => void;
}

const defaultDependencies: RevalidateSnapshotsDependencies = {
  authorized: (request) => cronAuthorized(request),
  // Expire now: the next visit rebuilds from the new snapshot version.
  revalidate: (tag) => revalidateTag(tag, { expire: 0 }),
};

/**
 * The refresh calls this after publishing a snapshot store version, with
 * `Authorization: Bearer $CRON_SECRET`. Pages and feeds that read events
 * rebuild on their next visit from the new version, with no deploy. Jobs
 * still ship with the build, so the refresh's deploy hook covers them.
 */
export function revalidateSnapshots(
  request: Request,
  dependencies: RevalidateSnapshotsDependencies = defaultDependencies,
): Response {
  if (!dependencies.authorized(request)) {
    return jsonResponse({ error: "Unauthorized" }, { status: 401 });
  }
  dependencies.revalidate(LIVE_EVENTS_TAG);
  return jsonResponse({ revalidated: [LIVE_EVENTS_TAG] });
}
