import { createAlertsHandlers } from "./handler";

import { firestoreAlertsStore } from "@/alerts/store";
import { verifyBuilderSubject } from "@/lib/http/networkAuth";
import { enforce } from "@/lib/http/rateLimit";
import {
  interpretPublicSearchQuery,
  publicSearchJev,
} from "@/map/publicSearchJev";
import { adminAuth, adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/alerts   the viewer's saved searches and alert preferences
 * PUT /api/alerts   save-search | remove-search | preferences
 *
 * Auth: Bearer ID token for a Builder. A saved query is interpreted by Map
 * search's own Jev reading and spends the viewer's daily search budget.
 */
const handlers = createAlertsHandlers({
  viewer: async (request) =>
    (await verifyBuilderSubject(request, { requireBuilder: true }))?.uid ??
    null,
  limit: (uid) => enforce("api.write", uid),
  store: firestoreAlertsStore(adminDb, adminAuth),
  interpret: (query, uid) =>
    interpretPublicSearchQuery(query, [], publicSearchJev(`uid:${uid}`)),
});

export const GET = handlers.GET;
export const PUT = handlers.PUT;
