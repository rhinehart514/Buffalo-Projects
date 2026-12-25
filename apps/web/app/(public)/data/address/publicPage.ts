import type { PublicPageDescriptor } from "@/lib/publicPages";
import { CITY_RECORDS_PATH } from "@/publicRecords/city/read";
import { CITY_RECORDS_TOOL } from "@/publicRecords/mcp";

const LABEL = "What the City of Buffalo's records say about an address";

export const publicPage: PublicPageDescriptor = {
  path: CITY_RECORDS_PATH,
  discovery: {
    llms: {
      label: LABEL,
      description: `Type a City of Buffalo address or a trade: zone, permits, business licenses with issue and expiry dates, and planning and zoning approvals, read live from the city's open data, each linked to its record. City of Buffalo only. JSON: /api/records/address?address=341+Delaware+Ave or ?trade=restaurant. MCP: ${CITY_RECORDS_TOOL}.`,
    },
    agents: { label: LABEL },
  },
  lastModified: "2026-12-25",
  changeFrequency: "daily",
  priority: 0.5,
};
