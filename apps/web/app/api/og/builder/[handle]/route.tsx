import { createBuilderOgHandler } from "./image";

import { readBuilderPage } from "@/projectRecord/publicRead";
import { adminDb } from "@/services/firebaseAdmin";

// Crawlers are anonymous: the image shows only what any visitor may see.
export const GET = createBuilderOgHandler((handle) =>
  readBuilderPage(adminDb, handle, null),
);
