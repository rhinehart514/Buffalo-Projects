import type { BuildersApiDeps } from "./handlers";

import { enforceApiRateLimit } from "@/lib/http/requestRateLimit";
import {
  listPublicBuilders,
  readBuilderPage,
} from "@/projectRecord/publicRead";
import { adminDb } from "@/services/firebaseAdmin";

/** Anonymous reads: no viewer, so only what any visitor may see. */
export const buildersApiDeps: BuildersApiDeps = {
  limit: enforceApiRateLimit,
  readBuilder: (handle) => readBuilderPage(adminDb, handle, null),
  listBuilders: (opts) => listPublicBuilders(adminDb, opts),
};
