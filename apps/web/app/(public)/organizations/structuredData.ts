import { BUFFALO_PROJECTS_ORGANIZATION } from "@/lib/jsonLd";
import { publicPageUrl } from "@/lib/publicPages";
import type { OrganizationPublicProjectionV1 } from "@/organizationRecord/contracts";
import { isIndexableOrganization } from "@/organizations/search";
import {
  organizationEntityId,
  organizationPageUrl,
} from "@/publicData/organizationPage";

export const ORGANIZATIONS_PAGE_URL = publicPageUrl("/organizations");

/** The directory as a CollectionPage. Lists only pages open to search, so it never points at noindex. */
export function organizationsCollectionJsonLd(
  projections: readonly OrganizationPublicProjectionV1[],
  description: string,
) {
  const listed = projections.filter(isIndexableOrganization);
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${ORGANIZATIONS_PAGE_URL}#webpage`,
    url: ORGANIZATIONS_PAGE_URL,
    name: "Organizations in Buffalo",
    description,
    inLanguage: "en-US",
    isPartOf: { "@id": publicPageUrl("/#website") },
    publisher: BUFFALO_PROJECTS_ORGANIZATION,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: listed.length,
      itemListElement: listed.slice(0, 100).map((projection, index) => ({
        "@type": "ListItem",
        position: index + 1,
        item: {
          "@type": "Organization",
          "@id": organizationEntityId(projection.organization.slug),
          name: projection.organization.displayName,
          url: organizationPageUrl(projection.organization.slug),
        },
      })),
    },
  };
}
