import { recordRequest } from "@/exchanges/http";
import { buildJson } from "@/lib/http/response";
import { upcomingCallEvents } from "@/profile/callEvents";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/builder/calls: events coming up that a project could be brought to. */
export function GET(request: Request) {
  return recordRequest(request, () =>
    Promise.resolve(buildJson({ events: upcomingCallEvents() })),
  );
}
