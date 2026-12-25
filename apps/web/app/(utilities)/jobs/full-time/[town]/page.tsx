import { townFacetRoute } from "../../_facets/facetRoutes";

// A day: jobs come from the deploy's snapshot, and an Organization's edit
// clears every job page (organizationProjectionPaths).
export const revalidate = 86400;

/**
 * Nothing is prebuilt: pages render on first request and stay cached (ISR).
 * Each town page took seconds of CPU at build; with more pages in flight
 * they passed Next's 60-second limit and failed the App Hosting build.
 * Unknown towns still 404 through notFound().
 */
export function generateStaticParams(): Array<{ town: string }> {
  return [];
}

const route = townFacetRoute("full-time");

export const generateMetadata = route.generateMetadata;
export default route.Page;
