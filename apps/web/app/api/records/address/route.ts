import { recordsFeed } from "../recordsFeed";

import { isEmployerNameOptedOut } from "@/jobs/employerOptOuts";
import { lookUpCityRecords } from "@/publicRecords/cachedRead";
import { cityRecordsInputSchema } from "@/publicRecords/mcp";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/** GET /api/records/address: the look_up_city_records tool over HTTP. */
export function GET(request: Request) {
  return recordsFeed(request, {
    path: "/api/records/address",
    schema: cityRecordsInputSchema,
    read: (input) => lookUpCityRecords(input, isEmployerNameOptedOut),
    answered: ({ coverage: { sources } }) =>
      sources.every(({ ok }) => ok)
        ? "all"
        : sources.some(({ ok }) => ok)
          ? "some"
          : "none",
  });
}
