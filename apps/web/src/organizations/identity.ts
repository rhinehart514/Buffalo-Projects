import type { OrganizationRecordV1 } from "@/organizationRecord/contracts";

export interface OrganizationIdentityReader {
  get(id: string): Promise<OrganizationRecordV1 | null>;
  getBySlug(slug: string): Promise<OrganizationRecordV1 | null>;
}

export function organizationById(
  reader: OrganizationIdentityReader,
  id: string,
) {
  return reader.get(id);
}

export function organizationBySlug(
  reader: OrganizationIdentityReader,
  slug: string,
) {
  return reader.getBySlug(slug);
}

// Public and management adapters historically resolve ambiguous identifiers differently.
export async function resolveOrganizationIdentifier(
  reader: OrganizationIdentityReader,
  identifier: string,
  precedence: "id" | "slug",
): Promise<OrganizationRecordV1 | null> {
  if (precedence === "id") {
    return (
      (await organizationById(reader, identifier)) ??
      organizationBySlug(reader, identifier)
    );
  }
  return (
    (await organizationBySlug(reader, identifier)) ??
    organizationById(reader, identifier)
  );
}
