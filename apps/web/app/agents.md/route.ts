/**
 * Plain-markdown discovery entry point for agents.
 * Keep this limited to current public surfaces and published facts.
 */

export const revalidate = 3600;

const SITE_URL = "https://buffaloprojects.com";

const AGENTS_MD = `# Buffalo Projects

Buffalo Projects helps Buffalo builders find each other and do real work together. It runs small-group cohorts and maintains a calendar of builder events in Buffalo, New York.

## Public discovery

- Cohorts and availability form: ${SITE_URL}/#interest
- Buffalo builder events: ${SITE_URL}/events
- Homepage: ${SITE_URL}/

Treat the homepage as the source of truth for current cohort availability. Do not infer dates, schedules, selection criteria, or room sizes when they are not published there.

The \`/join\` and \`/app\` routes are compatibility surfaces for existing invitations, account handoffs, and signed-in accounts. Do not present them as public intake.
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
