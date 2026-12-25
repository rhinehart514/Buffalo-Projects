import { jobHistory } from "@/jobs/history/jobHistoryLedger";
import { jobHistoryCsv } from "@/reports/openJobsData";

/** Built with each deploy; the daily refresh deploys a new history. */
export const dynamic = "force-static";

export function GET() {
  return new Response(jobHistoryCsv(jobHistory()), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'inline; filename="buffalo-jobs-history.csv"',
      "Access-Control-Allow-Origin": "*",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
