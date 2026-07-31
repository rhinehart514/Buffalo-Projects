import { handleCohortInterestPost } from "../cohort-interest/handler";

/**
 * Temporary endpoint compatibility for cached clients. The legacy `building`
 * field is accepted, but explicit communication consent is still mandatory.
 */
export async function POST(request: Request) {
  return handleCohortInterestPost(request, {
    source: "legacy_waitlist_endpoint",
    acceptLegacyBuilding: true,
  });
}
