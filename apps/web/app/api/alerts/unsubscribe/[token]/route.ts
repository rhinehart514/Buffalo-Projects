import {
  handleUnsubscribeGet,
  handleUnsubscribePost,
  type RouteParams,
} from "./handler";

import { firestoreEmailAlertsStore } from "@/alerts/emailSubscriptionStore";
import { firestoreAlertsStore } from "@/alerts/store";
import { adminAuth, adminDb } from "@/services/firebaseAdmin";

export function GET(request: Request, context: RouteParams) {
  return handleUnsubscribeGet(request, context);
}

export function POST(request: Request, context: RouteParams) {
  const builders = firestoreAlertsStore(adminDb, adminAuth);
  const email = firestoreEmailAlertsStore(adminDb);
  return handleUnsubscribePost(request, context, {
    writePreferences: (uid, choice) => builders.writePreferences(uid, choice),
    unsubscribeEmail: (subscriberId) =>
      email.unsubscribe(subscriberId, new Date()),
  });
}
