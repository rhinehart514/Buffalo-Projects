import { createHash } from "node:crypto";

import { organizationRecordSchema } from "@buffalo/schema";

import { type OrganizationRecordV1 } from "@/organizationRecord/contracts";
import { canonicalIdentityKey } from "@/publicData/identity";

export function requestedOrganizationIdentity(name: string) {
  const key = canonicalIdentityKey(name);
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
