import { eventsMcpRouteOptions } from "./options";

import { syncLiveEvents } from "@/events/syncLiveEvents";
import { createPublicDataMcpRoute } from "@/services/publicDataMcpRoute";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const route = createPublicDataMcpRoute(eventsMcpRouteOptions);

export const GET = route.GET;
export const OPTIONS = route.OPTIONS;
export async function POST(request: Request): Promise<Response> {
  await syncLiveEvents();
  return route.POST(request);
}
