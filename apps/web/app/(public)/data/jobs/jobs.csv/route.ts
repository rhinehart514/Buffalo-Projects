import { readJobsSnapshot } from "@/jobs/jobsSnapshot";
import { liveJobsCsv } from "@/reports/openJobsData";
import { liveOpenJobs } from "@/reports/openJobsDataLive";

/** Built with each deploy; the daily refresh deploys a new snapshot. */
export const dynamic = "force-static";

export async function GET() {
  return new Response(liveJobsCsv(liveOpenJobs(await readJobsSnapshot())), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'inline; filename="buffalo-jobs.csv"',
      "Access-Control-Allow-Origin": "*",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
