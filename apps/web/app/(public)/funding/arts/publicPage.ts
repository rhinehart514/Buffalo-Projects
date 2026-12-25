import type { PublicPageDescriptor } from "@/lib/publicPages";
import { ARTS_AWARDS_PATH } from "@/publicRecords/arts";
import { ARTS_AWARDS_TOOL } from "@/publicRecords/mcp";

const LABEL = "Past state arts grants in Western New York";

export const publicPage: PublicPageDescriptor = {
  path: ARTS_AWARDS_PATH,
  discovery: {
    llms: {
      label: LABEL,
      description: `Who the New York State Council on the Arts has paid in the eight counties since 2003, for what and how much, each linked to its record. JSON: /api/records/arts?query=dance. MCP: ${ARTS_AWARDS_TOOL}.`,
    },
    agents: { label: LABEL },
  },
  lastModified: "2026-12-25",
  changeFrequency: "monthly",
  priority: 0.5,
};
