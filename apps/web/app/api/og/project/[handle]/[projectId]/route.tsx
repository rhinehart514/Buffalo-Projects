import { createProjectOgHandler } from "./image";

import { readProjectPage } from "@/projectRecord/publicRead";
import { adminDb } from "@/services/firebaseAdmin";

// Crawlers are anonymous: the image shows only what any visitor may see.
export const GET = createProjectOgHandler((handle, projectId) =>
  readProjectPage(adminDb, handle, projectId, null),
);
