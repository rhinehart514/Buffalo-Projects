import { organizationPath } from "@/lib/pagePaths";
import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";
import type {
  OrganizationEventReferenceV1,
  OrganizationJobReferenceV1,
  OrganizationPublicProjectionV1,
  OrganizationSourceReferenceV1,
} from "@/organizationRecord/contracts";

type OrganizationSummary = OrganizationPublicProjectionV1["organization"];

export interface OrganizationObjectViewModel {
  readonly kind: "organization-object";
  readonly id: string;
  readonly slug: string;
  readonly displayName: string;
  readonly aliases: readonly string[];
  readonly identityState: OrganizationSummary["identityState"];
  readonly lifecycle: OrganizationSummary["lifecycle"];
  readonly stewardship: OrganizationSummary["stewardship"];
  readonly canonicalWebsite: string | null;
  readonly authoredDescription: string | null;
  readonly authoredLinks: OrganizationSummary["authoredLinks"];
  readonly revision: number;
  readonly organization: OrganizationSummary;
  readonly jobs: readonly OrganizationJobReferenceV1[];
  readonly events: readonly OrganizationEventReferenceV1[];
  readonly sources: readonly OrganizationSourceReferenceV1[];
  readonly observedLocations: readonly string[];
  readonly corrections: OrganizationPublicProjectionV1["corrections"];
  readonly generatedAt: string;
  readonly sourceLabel: string;
  readonly sourceUrl: string;
  readonly continuationUrl: string | null;
}

function organizationPage(slug: string): string {
  return organizationPath(slug);
}

function sourceForProjection(projection: OrganizationPublicProjectionV1): {
  readonly id: string;
  readonly label: string;
  readonly url: string;
} {
  const source = projection.sources[0];
  if (source) {
    return {
      id: source.sourceId,
      label: source.ownerName,
      url: source.canonicalUrl,
    };
  }

  const website = projection.organization.canonicalWebsite;
  if (website) {
    return {
      id: `organization:${projection.organization.id}`,
      label: projection.organization.displayName,
      url: website,
    };
  }

  return {
    id: "organizations.public-index",
    label: "Buffalo Projects public record",
    url: PUBLIC_SITE_URL,
  };
}

/** What an organization's own page shows, with the source it rests on. */
export function organizationView(
  projection: OrganizationPublicProjectionV1,
): OrganizationObjectViewModel {
  const { organization } = projection;
  const source = sourceForProjection(projection);
  const ownRecord = source.id === "organizations.public-index";
  return {
    kind: "organization-object",
    ...organization,
    organization,
    jobs: projection.jobs,
    events: projection.events,
    sources: projection.sources,
    observedLocations: projection.observedLocations,
    corrections: projection.corrections,
    generatedAt: projection.generatedAt,
    sourceLabel: source.label,
    sourceUrl: source.url,
    continuationUrl: ownRecord
      ? organizationPage(organization.slug)
      : source.url,
  };
}
