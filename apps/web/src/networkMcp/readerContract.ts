import type {
  FindOrganizationInput,
  FindOrganizationOutput,
  ListOrganizationActivityInput,
  OrganizationActivityOutput,
  PublicOrganization,
  PublicSpace,
  ListPublicCohortsInput,
  ListPublicCohortsOutput,
  PublicCohort,
  ResolveCanonicalIdentityInput,
  ResolveCanonicalIdentityOutput,
} from "./contracts";

/** Public projections are supplied by the owning domain modules. */
export interface PublicNetworkMcpReader {
  findOrganizations(
    input: FindOrganizationInput,
  ): Promise<readonly FindOrganizationOutput["results"][number][]>;
  getOrganization(idOrSlug: string): Promise<PublicOrganization | null>;
  listOrganizationActivity(
    input: ListOrganizationActivityInput,
  ): Promise<OrganizationActivityOutput>;
  getSpace(idOrSlug: string): Promise<PublicSpace | null>;
  listPublicCohorts(
    input: ListPublicCohortsInput,
  ): Promise<readonly ListPublicCohortsOutput["results"][number][]>;
  getPublicCohort(idOrSlug: string): Promise<PublicCohort | null>;
  resolveCanonicalIdentity(
    input: ResolveCanonicalIdentityInput,
  ): Promise<
    Pick<
      ResolveCanonicalIdentityOutput,
      "canonical" | "detailsUrl" | "correctionUrl"
    >
  >;
}
