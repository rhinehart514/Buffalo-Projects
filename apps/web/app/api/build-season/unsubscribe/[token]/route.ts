import {
  handleBuildSeasonUnsubscribeGet,
  handleBuildSeasonUnsubscribePost,
  type RouteParams,
} from "./handler";

import { adminDb } from "@/services/firebaseAdmin";

export const runtime = "nodejs";

export function GET(request: Request, context: RouteParams) {
  return handleBuildSeasonUnsubscribeGet(request, context);
}

export function POST(request: Request, context: RouteParams) {
  return handleBuildSeasonUnsubscribePost(request, context, {
    removeAll: async (emailKey) => {
      const records = await adminDb
        .collection("buildSeasonInterest")
        .where("emailKey", "==", emailKey)
        .get();
      const batch = adminDb.batch();
      records.docs.forEach((record) => batch.delete(record.ref));
      await batch.commit();
    },
  });
}
