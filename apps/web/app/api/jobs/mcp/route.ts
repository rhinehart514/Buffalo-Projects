import { jobReportStore } from "@/jobs/reports/firestore";
import { findReportedJob } from "@/jobs/reports/published";
import { jobReportSalt } from "@/jobs/reports/store";
import { enforce, ipIdentifier } from "@/lib/http/rateLimit";
import { createJobsMcpServer } from "@/services/jobsMcpService";
import { createPublicDataMcpRoute } from "@/services/publicDataMcpRoute";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const route = createPublicDataMcpRoute({
  path: "/api/jobs/mcp",
  rateLimitScope: "jobs-mcp",
  name: "Buffalo Jobs MCP",
  description:
    "Free agent access to source-backed Buffalo and Western New York openings, plus one write tool for reporting a listing that looks wrong.",
  privacy:
    "Send non-identifying search criteria only. Buffalo Jobs does not accept resumes, candidate identities, contact details, or case notes.",
  tools: [
    "search_jobs",
    "get_job",
    "list_job_sources",
    "report_job_issue",
    "get_buffalo_projects_vision",
  ],
  // Reports share POST /api/jobs/reports' per-IP budget and store.
  createServer: (request) =>
    createJobsMcpServer({
      reports: {
        identifier: ipIdentifier(request),
        limit: (identifier) => enforce("api.job-report-public", identifier),
        findJob: (jobId) => findReportedJob(jobId),
        save: (record) => jobReportStore.save(record),
        salt: () => jobReportSalt(),
        now: () => new Date(),
      },
    }),
});

export const GET = route.GET;
export const OPTIONS = route.OPTIONS;
export const POST = route.POST;
