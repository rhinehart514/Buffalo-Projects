import { findPublicOrganization } from "@/organizations/capabilities";
import { createOrganizationOfferings } from "@/organizations/offerings";
import { OrganizationTeamError } from "@/organizations/managementErrors";

type Dependencies = {
  find: typeof findPublicOrganization;
  list: ReturnType<typeof createOrganizationOfferings>["list"];
};

/** Read only the public identity and published offerings used by the connect form. */
export async function readConnectProject(
  routeIdentifier: string,
  offeringId?: string,
  dependencies: Dependencies = {
    find: findPublicOrganization,
    list: createOrganizationOfferings().list,
  },
) {
  let idOrSlug: string;
  try {
    idOrSlug = decodeURIComponent(routeIdentifier);
  } catch {
    return null;
  }
  const result = await dependencies.find({ idOrSlug });
  if (!result.found) {
    return null;
  }
  const organization = result.projection.organization;
  const offerings = await dependencies.list(organization.id).catch((error) => {
    if (error instanceof OrganizationTeamError && error.status === 404) {
      return [];
    }
    throw error;
  });
  const offering = offeringId
    ? offerings.find(
        (candidate) =>
          candidate.id === offeringId && candidate.kind === "project",
      )
    : undefined;
  return offeringId && !offering ? null : { organization, offering };
}
