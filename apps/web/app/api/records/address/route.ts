import { recordsFeed } from "../recordsFeed";

import { openKernel } from "@/capabilities/all";
import { cityRecords } from "@/capabilities/publicRecords";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/** GET /api/records/address: the look_up_city_records tool over HTTP. */
export function GET(request: Request) {
  return recordsFeed(request, {
    path: "/api/records/address",
    schema: cityRecords.input,
    read: async (input) => (await openKernel().call(cityRecords, input)).output,
    answered: ({ coverage: { sources } }) =>
      sources.every(({ ok }) => ok)
        ? "all"
        : sources.some(({ ok }) => ok)
          ? "some"
          : "none",
  });
}
