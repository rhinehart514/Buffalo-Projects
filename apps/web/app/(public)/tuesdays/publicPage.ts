import { WEEKLY_COHORT_NIGHT } from "@/incubator/weeklyNight";
import type { PublicPageDescriptor } from "@/lib/publicPages";

export const publicPage: PublicPageDescriptor = {
  discovery: {
    llms: {
      label: "Tuesday nights",
      description:
        "Free, every Tuesday 6–9 pm at 469 Franklin Street, Buffalo (independently operated); holiday weeks skipped; no registration needed. Includes the interest form.",
    },
    agents: { label: "Tuesday nights and the interest form" },
  },
  path: WEEKLY_COHORT_NIGHT.path,
  lastModified: "2026-12-07",
  changeFrequency: "monthly",
  priority: 0.5,
};
