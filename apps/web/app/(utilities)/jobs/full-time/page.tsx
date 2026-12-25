import { facetRoute } from "../_facets/facetRoutes";

// A day: jobs come from the deploy's snapshot, and an Organization's edit
// clears every job page (organizationProjectionPaths).
export const revalidate = 86400;

const route = facetRoute("full-time");

export const generateMetadata = route.generateMetadata;
export default route.Page;
