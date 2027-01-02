import { facetRoute } from "../_facets/facetRoutes";

import { TECH_PULSE_REPORT_INDEX } from "@/data/reports/techPulseReportIndex";

// A day: jobs come from the deploy's snapshot, and an Organization's edit
// clears every job page (organizationProjectionPaths).
export const revalidate = 86400;

const route = facetRoute("tech", [
  { href: "/jobs/entry-level-it", label: "Entry-level IT jobs" },
  { href: TECH_PULSE_REPORT_INDEX[0]!.path, label: "WNY tech hiring report" },
]);

export const generateMetadata = route.generateMetadata;
export default route.Page;
