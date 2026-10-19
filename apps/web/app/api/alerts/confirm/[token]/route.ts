import { createConfirmHandlers } from "./handler";

import { firestoreEmailAlertsStore } from "@/alerts/emailSubscriptionStore";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const handlers = createConfirmHandlers({
  store: firestoreEmailAlertsStore(adminDb),
  now: () => new Date(),
});

export const GET = handlers.GET;
export const POST = handlers.POST;
