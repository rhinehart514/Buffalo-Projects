import { createJobsMcpServer } from "@/services/jobsMcpService";
import { createPublicDataMcpRoute } from "@/services/publicDataMcpRoute";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const route = createPublicDataMcpRoute({
  path: "/api/jobs/mcp",
  rateLimitScope: "jobs-mcp",
  name: "Buffalo Jobs MCP",
  description:
    "Free, read-only agent access to source-backed Buffalo and Western New York openings.",
  privacy:
    "Send non-identifying search criteria only. Buffalo Jobs does not accept resumes, candidate identities, contact details, or case notes.",
  tools: ["search_jobs", "get_job", "list_job_sources", "match_internships"],
  createServer: () => createJobsMcpServer(),
});

export const GET = route.GET;
export const OPTIONS = route.OPTIONS;
export const POST = route.POST;
