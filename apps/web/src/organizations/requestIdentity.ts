import { createHash } from "node:crypto";

import { organizationRecordSchema } from "@buffalo/schema";

import { type OrganizationRecordV1 } from "@/organizationRecord/contracts";

export const requestedOrganizationKey = (value: string) =>
  value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

export function requestedOrganizationIdentity(name: string) {
  const key = requestedOrganizationKey(name);
  return {
    id: `requested-${createHash("sha256").update(key).digest("hex").slice(0, 24)}`,
    slug: key.replaceAll(" ", "-").slice(0, 100),
  };
}

/** An Organization asked for by name: nothing is public until it is approved. */
export function requestedOrganization(
  name: string,
  website: string | null,
  now: string,
): OrganizationRecordV1 {
  const { id, slug } = requestedOrganizationIdentity(name);
  return organizationRecordSchema.parse({
    schemaVersion: 1,
    id,
    slug,
    displayName: name,
    aliases: [],
    identityState: "provisional",
    lifecycle: "inactive",
    stewardship: "unclaimed",
    canonicalWebsite: website,
    authoredDescription: null,
    authoredLinks: [],
    createdAt: now,
    updatedAt: now,
    revision: 0,
  });
}
