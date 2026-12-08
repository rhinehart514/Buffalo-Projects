import { createBuilderJsonHandler } from "./handler";

import { verifyBuilderSubject } from "@/builders/requestAuth";
import { readBuilderPage } from "@/projectRecord/publicRead";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const GET = createBuilderJsonHandler({
  read: (handle, viewerUid) => readBuilderPage(adminDb, handle, viewerUid),
  viewer: async (request) =>
    (await verifyBuilderSubject(request, { requireBuilder: true }))?.uid ??
    null,
});
