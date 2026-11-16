export const JOBS_MCP_PATH = "/api/jobs/mcp";

export const JOBS_MCP_DESCRIPTION =
  "Free agent access to source-backed Buffalo and Western New York openings, plus one write tool for reporting a listing that looks wrong.";

export const JOBS_MCP_TOOLS = [
  "search_jobs",
  "get_job",
  "list_job_sources",
  "report_job_issue",
  "get_buffalo_projects_vision",
] as const;
