import { randomUUID } from "node:crypto";

import { createProjectFieldHandler } from "./handler";
import { createProjectFieldRateLimiter } from "./rateLimit";

import { getProjectFieldCapabilityCatalog } from "@/composition/projectField";
import { enforce, ipIdentifier } from "@/lib/rateLimit";
import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { getBuffaloNowProjection } from "@/queries/buffaloNow";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";
export const maxDuration = 30;

const enforceProjectFieldRateLimit = createProjectFieldRateLimiter({
  enforceBudget: enforce,
  enforceGeneric: enforceApiRateLimit,
  identify: ipIdentifier,
});

export const POST = createProjectFieldHandler({
  createContextId: () => `context-${randomUUID()}`,
  enforceRateLimit: enforceProjectFieldRateLimit,
  getCapabilityCatalog: getProjectFieldCapabilityCatalog,
  getBuffaloNowProjection,
  identify: ipIdentifier,
  now: () => new Date().toISOString(),
});
