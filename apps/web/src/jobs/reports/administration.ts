import { summarizeJobReports } from "./aggregate";
import { jobReportStore } from "./firestore";

import { DAY_MS } from "@/time/duration";

export async function readJobReports(days: number, now: Date = new Date()) {
  const since = new Date(now.getTime() - days * DAY_MS).toISOString();
  const { reports, truncated } = await jobReportStore.listSince(since);
  return summarizeJobReports(reports, { since, days, truncated });
}
