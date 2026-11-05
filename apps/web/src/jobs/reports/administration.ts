import { summarizeJobReports } from "./aggregate";
import { jobReportStore } from "./firestore";

export async function readJobReports(days: number, now: Date = new Date()) {
  const since = new Date(now.getTime() - days * 86_400_000).toISOString();
  const { reports, truncated } = await jobReportStore.listSince(since);
  return summarizeJobReports(reports, { since, days, truncated });
}
