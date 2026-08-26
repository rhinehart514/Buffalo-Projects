/**
 * Plain-markdown discovery entry point for agents.
 * Keep this limited to current public surfaces and published facts.
 */

export const revalidate = 3600;

const SITE_URL = "https://buffaloprojects.com";

const AGENTS_MD = `# Buffalo Projects

Buffalo Projects helps people make things happen in Buffalo and Western New York. Everything Buffalo Projects provides to the person is free.

A person should not need to understand Buffalo's maze before Buffalo can help them. Tell Buffalo Projects what you are trying to do. It should help you find what matters, work on it, and keep going while you remain in charge.

Today Buffalo Projects publishes source-attributed Jobs and Events and is gathering interest in a planned free, in-person Open Cohort for people learning or building with AI. The first room is planned for late September, but the exact evening is not confirmed. No cohort is active.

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

The \`/join\` and \`/app\` routes remain for existing invitations and signed-in accounts. Do not present them as the current public invitation.

Published jobs and events have Buffalo Projects detail URLs for discovery. The jobs snapshot was refreshed August 24, 2026; one incomplete 43North scan retains its last known inventory. The credited employer or event organizer remains final authority, missing facts stay unknown, and external events are not Buffalo Projects programming.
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
