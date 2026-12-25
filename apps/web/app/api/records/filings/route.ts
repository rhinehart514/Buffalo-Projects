import { recordsError, recordsFeed } from "../recordsFeed";

import { isEmployerNameOptedOut } from "@/jobs/employerOptOuts";
import { namedPublicRecordsOpen } from "@/publicRecords/filings";
import { filingsInputSchema } from "@/publicRecords/mcp";
import { publishedFilings } from "@/publicRecords/read";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/** GET /api/records/filings: search_business_filings over HTTP; 404 while its gate is off. */
export async function GET(request: Request) {
  if (!namedPublicRecordsOpen()) {
    return recordsError("Not found", 404);
  }
  return recordsFeed(request, {
    path: "/api/records/filings",
    schema: filingsInputSchema,
    read: (input) => publishedFilings(input, isEmployerNameOptedOut),
    answered: () => "all",
  });
}
