import { revalidateTag } from "next/cache";

import { LIVE_EVENTS_TAG } from "@/events/syncLiveEvents";
import { cronAuthorized } from "@/ops/refreshRunner";

export interface RevalidateSnapshotsDependencies {
  authorized: (request: Request) => boolean;
  revalidate: (tag: string) => void;
}

const defaultDependencies: RevalidateSnapshotsDependencies = {
  authorized: (request) => cronAuthorized(request),
  revalidate: revalidateTag,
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
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  dependencies.revalidate(LIVE_EVENTS_TAG);
  return Response.json({ revalidated: [LIVE_EVENTS_TAG] });
}
