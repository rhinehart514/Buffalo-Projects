import { stableIdentityHash } from "./identity";

export function organizationSlugPart(value: string): string {
  return (
    value
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase()
      .replace(/&/g, " and ")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 100) || "organization"
  );
}

export function provisionalOrganizationSlug(
  displayName: string,
  identityId: string,
  collides = false,
): string {
  const base = organizationSlugPart(displayName);
  return collides ? `${base}-${stableIdentityHash(identityId)}` : base;
}

export function organizationPath(slug: string): string {
  return `/organizations/${slug}`;
}
