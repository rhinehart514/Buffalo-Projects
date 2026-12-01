import { JOBS_EDITIONS, LATEST_JOBS_EDITION } from "./editions";
import { jobsEditionPath } from "./jobsEditionPaths";
import { TECH_PULSE_EDITIONS } from "./techPulseEditions";
import { techPulsePath } from "./techPulsePaths";

import type { PublicPageDescriptor } from "@/lib/publicPages";

export function reportPublicPages(): readonly PublicPageDescriptor[] {
  return [
    {
      path: "/reports/buffalo-jobs",
      lastModified: LATEST_JOBS_EDITION.rebuiltOn,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    // The newest month canonicalizes to /reports/buffalo-jobs above, so only
    // the months before it are listed on their own.
    ...JOBS_EDITIONS.filter(
      (edition) => edition.edition !== LATEST_JOBS_EDITION.edition,
    ).map(
      (edition): PublicPageDescriptor => ({
        path: jobsEditionPath(edition.edition),
        lastModified: edition.rebuiltOn,
        changeFrequency: "yearly",
        priority: 0.6,
      }),
    ),
    ...TECH_PULSE_EDITIONS.map(
      (edition): PublicPageDescriptor => ({
        path: techPulsePath(edition),
        lastModified: edition.rebuiltOn,
        changeFrequency: "yearly",
        priority: 0.6,
      }),
    ),
  ];
}
