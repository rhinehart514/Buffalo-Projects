import type { PublicPageDescriptor } from "@/lib/publicPages";
import {
  FILINGS_PATH,
  FILINGS_TOOL,
  namedPublicRecordsOpen,
} from "@/publicRecords/filings";

const LABEL = "Liquor license applications and agency projects in WNY, by name";

/** Nothing while the gate is off, so no list of pages mentions it. */
export function filingsPublicPages(): PublicPageDescriptor[] {
  return namedPublicRecordsOpen()
    ? [
        {
          path: FILINGS_PATH,
          discovery: {
            llms: {
              label: LABEL,
              description: `Who applied for a liquor license, and which projects development agencies approved, by town, ZIP code or county, with the day the list was read. An application is not an opening. JSON: /api/records/filings?near=Lockport. MCP: ${FILINGS_TOOL}.`,
            },
            agents: { label: LABEL },
          },
          changeFrequency: "daily",
          priority: 0.5,
        },
      ]
    : [];
}
