import { PUBLIC_JOBS_MACHINE_STATUS } from "@/jobs/publicMetadata";

/**
 * Plain-markdown discovery entry point for agents.
 * Keep this limited to current public surfaces and published facts.
 */

export const revalidate = 3600;

const SITE_URL = "https://buffaloprojects.com";

const AGENTS_MD = `# Buffalo Projects

Buffalo Projects is a public-benefit initiative that keeps releasing useful technology for Buffalo and Western New York. It exists to increase what people can make happen here. Everything Buffalo Projects provides to an individual is free, and the person stays in charge.

The Map, Jobs, and Events are the current public releases. Today the public site is accountless and also provides local guides, planned Spaces information, and interest registration for a planned free, in-person working room. The current public site does not accept arbitrary project work, prepare it, remember a person's history, or provide ongoing project support.

Spaces is the intended public family for independently operated physical places where Buffalo Projects plans to provide technology and other Capability in person. Buffalo Projects at 469 Franklin is the planned first and flagship Space. 469 Franklin is a separate initiative that remains independently owned and operated. No Space or Session is active, and no attendance, usefulness, return, or community outcome is claimed. Events remain source-neutral and organizer-owned whether or not they happen at a planned or future Space.

The planned working room is free and in person at 469 Franklin Makerspace, a separate initiative. It is intended for people learning and building with AI. The date, evening, capacity, and operating details are not confirmed. No cohort is active.

Registering interest is not an application, selection decision, membership, or confirmed seat.

## Public discovery

- Planned Spaces overview: ${SITE_URL}/spaces
- Planned flagship Space at 469 Franklin: ${SITE_URL}/spaces/469-franklin
- Planned working room details and interest form: ${SITE_URL}/open-cohort
- Buffalo and Western New York events: ${SITE_URL}/events
- Buffalo and Western New York jobs: ${SITE_URL}/jobs
- Beginner AI learning guide: ${SITE_URL}/guides/learn-ai-buffalo
- Buffalo AI and technology events guide: ${SITE_URL}/guides/ai-events-buffalo
- Buffalo and Western New York jobs guide: ${SITE_URL}/guides/buffalo-jobs
- Western New York AI resources: ${SITE_URL}/guides/wny-ai-resources
- August 2026 Buffalo and WNY jobs report and CSV: ${SITE_URL}/reports/buffalo-jobs-august-2026
- Jobs and events publishing methodology: ${SITE_URL}/methodology/jobs-and-events
- About Buffalo Projects and project history: ${SITE_URL}/about
- Homepage: ${SITE_URL}/

Treat the working-room page as the source of truth for current availability. Do not infer dates, schedules, selection criteria, room sizes, attendance, or outcomes when they are not published there.

The \`/join\` and \`/app\` routes remain for existing invitations and signed-in accounts. Do not present them as the current public invitation.

Published jobs and events have Buffalo Projects detail URLs for discovery. ${PUBLIC_JOBS_MACHINE_STATUS} The credited employer or event organizer remains final authority, missing facts stay unknown, and external events are not Buffalo Projects programming.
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
