import { JOBS_MCP_DESCRIPTION, JOBS_MCP_PATH, JOBS_MCP_TOOLS } from "./options";

import { createPublicDataMcpRoute } from "@/composition/publicDataMcpRoute";
import { createJobsMcpServer } from "@/jobs/jobsMcpService";
import { publicJobReporting } from "@/jobs/reports/reporting";
import { ipIdentifier } from "@/lib/http/rateLimit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const route = createPublicDataMcpRoute({
  path: JOBS_MCP_PATH,
  rateLimitScope: "jobs-mcp",
  name: "Buffalo Jobs MCP",
  description: JOBS_MCP_DESCRIPTION,
  privacy:
    "Send non-identifying search criteria only. Buffalo Jobs does not accept resumes, candidate identities, contact details, or case notes.",
  tools: JOBS_MCP_TOOLS,
  // Reports share POST /api/jobs/reports' per-IP budget and store.
  createServer: (request) =>
    createJobsMcpServer({
      reports: {
        identifier: ipIdentifier(request),
        ...publicJobReporting(),
      },
    }),
});

export const GET = route.GET;
export const OPTIONS = route.OPTIONS;
export const POST = route.POST;
