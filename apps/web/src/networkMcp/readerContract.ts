import type {
  FindOrganizationInput,
  FindOrganizationOutput,
  ListOrganizationActivityInput,
  OrganizationActivityOutput,
  PublicOrganization,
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
}
