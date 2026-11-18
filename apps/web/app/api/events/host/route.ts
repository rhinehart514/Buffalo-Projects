import { createHostRequestHandler } from "@/inbox/hostRequestHandler";
import { createHostRequestStore } from "@/inbox/hostRequestStore";
import { verifyNetworkSubject } from "@/lib/http/networkAuth";
import { enforce } from "@/lib/http/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const handler = createHostRequestHandler({
  authenticate: async (request) =>
    (await verifyNetworkSubject(request))?.uid ?? null,
  limit: (uid) => enforce("api.event-host-request", `uid:${uid}`),
  store: createHostRequestStore(),
  now: () => new Date(),
});

/** Where this person's requests to host stand. */
export async function GET(request: Request) {
  return handler.GET(request);
}

/** Ask to host an event; it goes live only once it's reviewed. */
export async function POST(request: Request) {
  return handler.POST(request);
}
