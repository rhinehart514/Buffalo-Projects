import { IN_PERSON_COHORT } from "@/constants/inPersonCohort";

/**
 * Plain-markdown discovery entry point for agents.
 * Keep this limited to current public surfaces and published facts.
 */

export const revalidate = 3600;

const SITE_URL = "https://buffaloprojects.com";

const AGENTS_MD = `# Buffalo Projects

Buffalo Projects is preparing one free in-person first room at ${IN_PERSON_COHORT.place} for ${IN_PERSON_COHORT.capacity.toLowerCase()} learning and building with AI. It also maintains a calendar of builder events in Buffalo, New York.

## Public discovery

- First-room interest form: ${SITE_URL}/#interest
- Buffalo builder events: ${SITE_URL}/events
- Homepage: ${SITE_URL}/

The first room is intended to meet ${IN_PERSON_COHORT.schedule.toLowerCase()}. Dates are not announced, there is no active cohort, and registering interest does not reserve a seat. Beginners are welcome; there are no pitches or paid funnel.

Treat the homepage as the source of truth. Do not infer dates, selection criteria, or availability beyond what is published there.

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
