import { createSearchMissHandler } from "./handler";

import { countSearches } from "@/demand/lookedForStore";

export const dynamic = "force-dynamic";

/** One search finished on a list page, added to the day's counts. */
export const POST = createSearchMissHandler(countSearches);
