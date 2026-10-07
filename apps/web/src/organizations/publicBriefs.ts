import "server-only";

import type { PublishedBrief } from "./briefMatches";
import { publicOrganizationOffering } from "./offeringContracts";
import { createOrganizationOfferings } from "./offerings";
import { isPublicOrganization } from "./policy";
import { createOrganizationRepository } from "./repository";

/** Reuses the public offering projection, including last-published drafts and withdrawal. */
export async function readPublishedBriefs(): Promise<PublishedBrief[]> {
  const organizations = (await createOrganizationRepository().list()).filter(
    (organization) =>
      isPublicOrganization(organization) &&
      organization.stewardship === "stewarded",
  );
  const offerings = createOrganizationOfferings();
  const briefs: PublishedBrief[] = [];
  // Bound concurrent transactions without truncating the organizations we inspect.
  for (let offset = 0; offset < organizations.length; offset += 8) {
    const batches = await Promise.all(
      organizations.slice(offset, offset + 8).map(async (organization) =>
        (await offerings.list(organization.id))
          .filter((offering) => offering.kind === "project")
          .map((offering) => ({
            organizationId: organization.id,
            organizationName: organization.displayName,
            offering: publicOrganizationOffering(offering),
          })),
      ),
    );
    briefs.push(...batches.flat());
  }
  return briefs;
}
