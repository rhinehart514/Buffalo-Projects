/**
 * Only scripts/package-buffalo-plugin.mjs reads this, as text. The list the
 * site uses is src/adapters/mcp/publicTools.json, and serverCard.test.ts fails
 * when the two disagree.
 */
export const PUBLIC_MCP_TOOLS = [
  "find_what_matters",
  "find_organizations",
  "get_organization",
  "search_jobs",
  "get_job",
  "list_job_sources",
  "report_job_issue",
  "get_jobs_report",
  "get_pay_by_role",
  "get_industry_employment",
  "search_events",
  "get_event",
  "list_event_sources",
  "show_buffalo_opportunities",
  "search_funding",
  "check_funding_fit",
  "find_funding_calls",
  "check_project_address",
] as const;
