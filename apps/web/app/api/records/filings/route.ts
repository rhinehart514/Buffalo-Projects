import { recordsError, recordsFeed } from "../recordsFeed";

import { openKernel } from "@/capabilities/all";
import { businessFilings } from "@/capabilities/publicRecords";
import { namedPublicRecordsOpen } from "@/publicRecords/filings";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/** GET /api/records/filings: search_business_filings over HTTP; 404 while its gate is off. */
export async function GET(request: Request) {
  if (!namedPublicRecordsOpen()) {
    return recordsError("Not found", 404);
  }
  return recordsFeed(request, {
    path: "/api/records/filings",
    schema: businessFilings.input,
    read: async (input) =>
      (await openKernel().call(businessFilings, input)).output,
    answered: () => "all",
  });
}
