/**
 * Plain-markdown discovery entry point for agents.
 * Keep this limited to current public surfaces and published facts.
 */

export const revalidate = 3600;

const SITE_URL = "https://buffaloprojects.com";

const AGENTS_MD = `# Buffalo Projects

Buffalo Projects is gathering interest in a planned free, in-person Open Cohort for people in Buffalo and Western New York who are learning or building with AI. No cohort is active and no dates have been announced.

The planned first format is 12 people at 469 Franklin Makerspace, twice monthly from 5–8 PM. Beginners are welcome. Registering interest is not an application, selection decision, membership, or confirmed seat.

## Public discovery

- Cohorts and availability form: ${SITE_URL}/#interest
- Buffalo builder events: ${SITE_URL}/events
- Buffalo and Western New York jobs: ${SITE_URL}/jobs
- Beginner AI learning guide: ${SITE_URL}/guides/learn-ai-buffalo
- Buffalo AI and technology events guide: ${SITE_URL}/guides/ai-events-buffalo
- Buffalo and Western New York jobs guide: ${SITE_URL}/guides/buffalo-jobs
- Western New York AI resources: ${SITE_URL}/guides/wny-ai-resources
- August 2026 Buffalo and WNY jobs report and CSV: ${SITE_URL}/reports/buffalo-jobs-august-2026
- Jobs and events publishing methodology: ${SITE_URL}/methodology/jobs-and-events
- About Buffalo Projects and project history: ${SITE_URL}/about
- Private hiring beta interest intake for Buffalo-area businesses with one real role: ${SITE_URL}/jobs/hiring-beta
- Homepage: ${SITE_URL}/

Treat the homepage as the source of truth for current cohort availability. Do not infer dates, schedules, selection criteria, or room sizes when they are not published there.

The \`/join\` and \`/app\` routes are compatibility surfaces for existing invitations, account handoffs, and signed-in accounts. Do not present them as public intake.

The hiring beta is also interest intake only. A request does not create an organization account, grant MCP access, return candidates, or promise a hiring outcome.

Current jobs and events have Buffalo Projects detail URLs for discovery. The credited employer or event organizer remains final authority, missing facts stay unknown, and external events are not Buffalo Projects programming.
`;

export function GET() {
  return new Response(AGENTS_MD, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=3600, must-revalidate",
    },
  });
}
