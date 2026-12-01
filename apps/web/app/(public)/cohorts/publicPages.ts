import { listPublicCohortProjections } from "@/cohorts/capabilities";
import { createFirestoreCohortRepository } from "@/cohorts/repository";
import { WEEKLY_COHORT_NIGHT } from "@/incubator/weeklyNight";
import type { PublicPageDescriptor } from "@/lib/publicPages";

export function cohortIndexPages(): PublicPageDescriptor[] {
  return [
    {
      discovery: {
        llms: {
          label: "Tuesday nights",
          description:
            "A free weekly check-in, every Tuesday 6\u20139 pm at 469 Franklin Street, Buffalo (independently operated): everyone shares what got done and what's next, then open time for feedback. Holiday weeks skipped; no registration needed.",
        },
        agents: { label: "Tuesday nights at 469 Franklin" },
      },
      path: WEEKLY_COHORT_NIGHT.path,
      lastModified: "2026-11-30",
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      path: "/cohorts/october-13/why",
      changeFrequency: "monthly",
      priority: 0.5,
    },
  ];
}
export async function cohortPublicPages(): Promise<PublicPageDescriptor[]> {
  const staticPaths = new Set(cohortIndexPages().map((page) => page.path));
  const cohorts = await listPublicCohortProjections(
    createFirestoreCohortRepository(),
  ).catch(() => []);
  return cohorts
    .filter(
      (cohort) => cohort.slug && !staticPaths.has(`/cohorts/${cohort.slug}`),
    )
    .map((cohort) => ({ path: `/cohorts/${cohort.slug}` }));
}
