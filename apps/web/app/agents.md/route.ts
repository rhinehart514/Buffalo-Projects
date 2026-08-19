/**
 * Plain-markdown discovery entry point for agents.
 * Keep this limited to current public surfaces and published facts.
 */

export const revalidate = 3600;

const SITE_URL = "https://buffaloprojects.com";

const AGENTS_MD = `# Buffalo Projects

Buffalo Projects makes it easier to make things happen in Buffalo and Western New York. It is building a free incubator for Buffalo, beginning with free public utilities and a planned Open Cohort.

Today Buffalo Projects publishes source-attributed Jobs and Events and is gathering interest in a planned free, in-person Open Cohort for people learning or building with AI. No cohort is active and no dates have been announced.

The planned room is free and in person at 469 Franklin Makerspace. Beginners are welcome. Registering interest is not an application, selection decision, membership, or confirmed seat.

## Public discovery

- Open Cohort details and interest form: ${SITE_URL}/open-cohort
- Buffalo builder events: ${SITE_URL}/events
- Buffalo and Western New York jobs: ${SITE_URL}/jobs
- Beginner AI learning guide: ${SITE_URL}/guides/learn-ai-buffalo
- Buffalo AI and technology events guide: ${SITE_URL}/guides/ai-events-buffalo
- Buffalo and Western New York jobs guide: ${SITE_URL}/guides/buffalo-jobs
- Western New York AI resources: ${SITE_URL}/guides/wny-ai-resources
- August 2026 Buffalo and WNY jobs report and CSV: ${SITE_URL}/reports/buffalo-jobs-august-2026
- Jobs and events publishing methodology: ${SITE_URL}/methodology/jobs-and-events
- About Buffalo Projects and project history: ${SITE_URL}/about
- Homepage: ${SITE_URL}/

Treat the Open Cohort page as the source of truth for current cohort availability. Do not infer dates, schedules, selection criteria, room sizes, attendance, or outcomes when they are not published there.

The \`/join\` and \`/app\` routes are compatibility surfaces for existing invitations, account handoffs, and signed-in accounts. Do not present them as public intake.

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
