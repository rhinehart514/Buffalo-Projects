import { createCitationKitHandlers } from "./handler";

import { verifyBuilderSubject } from "@/builders/requestAuth";
import { citationKit } from "@/citations/live";
import { firestoreCitationKitStore } from "@/citations/store";
import { readBuffaloNowProjection } from "@/queries/buffaloNow";
import { adminDb } from "@/services/firebaseAdmin";
import { enforce } from "@/services/http/rateLimit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/citation-kit   the viewer's saved occupations, with today's text
 * PUT /api/citation-kit   save | remove one occupation
 *
 * Auth: Bearer ID token for a Builder. Only SOC codes are stored; every
 * paragraph is composed from the current data on each read.
 */
const handlers = createCitationKitHandlers({
  viewer: async (request) =>
    (await verifyBuilderSubject(request, { requireBuilder: true }))?.uid ??
    null,
  limit: (uid) => enforce("api.write", uid),
  store: firestoreCitationKitStore(adminDb),
  kits: async () => {
    const projection = await readBuffaloNowProjection();
    return (code) => citationKit(code, projection);
  },
});

export const GET = handlers.GET;
export const PUT = handlers.PUT;
