import { JOBS_EDITION_INDEX } from "@/data/reports/jobsEditionIndex";
import type { PublicPageDescriptor } from "@/lib/publicPages";
import { LATEST_JOBS_EDITION } from "@/reports/editions";
import { jobsEditionPath } from "@/reports/jobsEditionPaths";
import { reportPublicPages } from "@/reports/publicPages";

export function reportDiscoveryPages(): PublicPageDescriptor[] {
  return [
    {
      ...reportPublicPages()[0]!,
      discovery: {
        llms: {
          label: "Buffalo jobs report",
          description:
            "The newest monthly Buffalo and WNY jobs report with a downloadable CSV, published early each month.",
        },
        agents: { label: "Newest monthly Buffalo and WNY jobs report and CSV" },
      },
    },
    // The newest month is the report above; list only the months before it.
    ...[...JOBS_EDITION_INDEX]
      .filter((edition) => edition.edition !== LATEST_JOBS_EDITION.edition)
      .reverse()
      .map((edition) => ({
        path: jobsEditionPath(edition.edition),
        discovery: {
          llms: {
            label: `${edition.monthLabel} Buffalo and WNY jobs report`,
            description: "Monthly jobs report with a downloadable CSV.",
          },
          agents: {
            label: `${edition.monthLabel} Buffalo and WNY jobs report and CSV`,
          },
        },
      })),
  ];
}
