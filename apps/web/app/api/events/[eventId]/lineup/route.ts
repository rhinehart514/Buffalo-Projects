import { nativeEventFor } from "@/composition/nativeEvents";
import { projectSpotFor } from "@/composition/projectNights";
import { createLineupHandler } from "@/events/lineupHandler";
import { firestoreLineupStore, isLineupHost } from "@/events/lineupStore";
import { verifyNetworkSubject } from "@/lib/http/networkAuth";
import { enforce, ipIdentifier } from "@/lib/http/rateLimit";
import { getSiteUrl } from "@/utils/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const handler = createLineupHandler({
  siteOrigin: new URL(getSiteUrl()).origin,
  allowRequestOrigin: process.env.NODE_ENV !== "production",
  eventFor: async (eventId) => (await nativeEventFor(eventId))?.lineup ?? null,
  authenticate: async (request) =>
    (await verifyNetworkSubject(request))?.uid ?? null,
  isHost: isLineupHost,
  projectSpot: (uid, projectId) => projectSpotFor(uid, projectId),
  limit: (request) => enforce("api.event-lineup-public", ipIdentifier(request)),
  store: firestoreLineupStore(),
  now: () => Date.now(),
});

interface Context {
  params: Promise<{ eventId: string }>;
}

/** The lineup, with `canHost` for the event's host. */
export async function GET(request: Request, { params }: Context) {
  return handler.GET(request, (await params).eventId);
}

/** Take a spot: a name and, if you like, a link; or one of your projects. */
export async function POST(request: Request, { params }: Context) {
  return handler.POST(request, (await params).eventId);
}

/** Give your spot back with the token taking it returned. */
export async function DELETE(request: Request, { params }: Context) {
  return handler.DELETE(request, (await params).eventId);
}

/** The host reorders, removes and moves "now". */
export async function PATCH(request: Request, { params }: Context) {
  return handler.PATCH(request, (await params).eventId);
}
