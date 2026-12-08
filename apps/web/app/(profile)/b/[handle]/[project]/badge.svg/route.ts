import { createBadgeHandler } from "./badge";

import { readProjectPage } from "@/projectRecord/publicRead";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
// Anonymous: a badge shows only what any visitor may see.
export const GET = createBadgeHandler((handle, project) =>
  readProjectPage(adminDb, handle, project, null),
);
