import {
  handleUnsubscribeGet,
  handleUnsubscribePost,
  type RouteParams,
} from "./handler";

import { firestoreAlertsStore } from "@/alerts/store";
import { adminAuth, adminDb } from "@/services/firebaseAdmin";

export function GET(request: Request, context: RouteParams) {
  return handleUnsubscribeGet(request, context);
}

export function POST(request: Request, context: RouteParams) {
  return handleUnsubscribePost(
    request,
    context,
    firestoreAlertsStore(adminDb, adminAuth),
  );
}
