import { canonicalIdentityKey, stableIdentityHash } from "./identity";

export function organizationSlugPart(value: string): string {
  return (
    canonicalIdentityKey(value).replaceAll(" ", "-").slice(0, 100) ||
    "organization"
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
