import { recordsFeed } from "../recordsFeed";

import { isEmployerNameOptedOut } from "@/jobs/employerOptOuts";
import { findArtsAwards } from "@/publicRecords/cachedRead";
import { artsAwardsInputSchema } from "@/publicRecords/mcp";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/** GET /api/records/arts: the search_arts_awards tool over HTTP. */
export function GET(request: Request) {
  return recordsFeed(request, {
    path: "/api/records/arts",
    schema: artsAwardsInputSchema,
    read: (input) => findArtsAwards(input, isEmployerNameOptedOut),
    answered: ({ coverage }) => (coverage.source.ok ? "all" : "none"),
  });
}
