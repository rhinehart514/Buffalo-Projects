import { listPublicCohortProjections } from "@/cohorts/capabilities";
import { createFirestoreCohortRepository } from "@/cohorts/repository";
import { WEEKLY_COHORT_NIGHT } from "@/incubator/weeklyNight";
import type { PublicPageDescriptor } from "@/lib/publicPages";

export function cohortIndexPages(): PublicPageDescriptor[] {
  return [
    {
      discovery: {
        llms: {
          label: "Working room details and interest form",
          description: "Source of truth for current working-room availability.",
        },
        agents: { label: "Working room details and interest form" },
      },
      path: "/open-cohort",
      lastModified: "2026-10-14",
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      discovery: {
        llms: {
          label: "Weekly build night",
          description:
            "Free, every Tuesday 6\u20139 pm at 469 Franklin Street, Buffalo; holiday weeks skipped; no registration needed.",
        },
      },
      path: WEEKLY_COHORT_NIGHT.path,
      lastModified: "2026-09-26",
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
