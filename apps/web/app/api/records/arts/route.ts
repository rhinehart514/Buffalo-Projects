import { recordsFeed } from "../recordsFeed";

import { openKernel } from "@/capabilities/all";
import { artsAwards } from "@/capabilities/publicRecords";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/** GET /api/records/arts: the search_arts_awards tool over HTTP. */
export function GET(request: Request) {
  return recordsFeed(request, {
    path: "/api/records/arts",
    schema: artsAwards.input,
    read: async (input) => (await openKernel().call(artsAwards, input)).output,
    answered: ({ coverage }) => (coverage.source.ok ? "all" : "none"),
  });
}
