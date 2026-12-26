import { readJobsSnapshot } from "@/jobs/jobsSnapshot";
import { coverageCsv } from "@/reports/coverageCsv";
import { publishedCoverageByPlace } from "@/reports/regionalCoverageLive";

/** Built with each deploy, like the page that links it. */
export const dynamic = "force-static";

export async function GET() {
  const places = publishedCoverageByPlace(new Date(), await readJobsSnapshot());
  return new Response(coverageCsv(places), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'inline; filename="buffalo-jobs-coverage.csv"',
      "Access-Control-Allow-Origin": "*",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
