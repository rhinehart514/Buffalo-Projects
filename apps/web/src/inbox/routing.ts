import {
  INBOX_DOMAIN,
  RESERVED_LOCAL_PARTS,
  TIPS_LOCAL_PART,
  type InboxRoute,
} from "./contracts";

import type { OrganizationRecordV1 } from "@/organizationRecord/contracts";

export type RouteDecision =
  | { readonly ok: true; readonly route: InboxRoute }
  | {
      readonly ok: false;
      readonly reason:
        | "no-inbox-recipient"
        | "reserved-address"
        | "unknown-organization"
        | "inactive-organization";
    };

const ADDRESS = /<([^<>\s]+@[^<>\s]+)>|([^\s<>,;"]+@[^\s<>,;"]+)/;

/** The bare lowercase address from `a@b` or `Name <a@b>`, or null. */
export function bareAddress(value: string): string | null {
  const match = ADDRESS.exec(value);
  const address = match?.[1] ?? match?.[2];
  return address ? address.toLowerCase() : null;
}

/** Local parts addressed to the inbox domain, envelope recipients first. */
export function inboxLocalParts(recipients: readonly string[]): string[] {
  const parts: string[] = [];
  for (const recipient of recipients) {
    const address = bareAddress(recipient);
    if (!address) {
      continue;
    }
    const at = address.lastIndexOf("@");
    const local = address.slice(0, at).split("+")[0] ?? "";
    if (
      address.slice(at + 1) === INBOX_DOMAIN &&
      local &&
      !parts.includes(local)
    ) {
      parts.push(local);
    }
  }
  return parts;
}

/**
 * `tips@` is a community tip, `<organization-slug>@` is that organization
 * (which must exist and be active), and anything else is refused. The first
 * inbox address decides: one message lands in one queue.
 */
export async function routeRecipients(
  recipients: readonly string[],
  findBySlug: (slug: string) => Promise<OrganizationRecordV1 | null>,
): Promise<RouteDecision> {
  const local = inboxLocalParts(recipients)[0];
  if (!local) {
    return { ok: false, reason: "no-inbox-recipient" };
  }
  if (local === TIPS_LOCAL_PART) {
    return { ok: true, route: { kind: "tip" } };
  }
  if (RESERVED_LOCAL_PARTS.has(local)) {
    return { ok: false, reason: "reserved-address" };
  }
  const organization = /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(local)
    ? await findBySlug(local)
    : null;
  if (!organization) {
    return { ok: false, reason: "unknown-organization" };
  }
  if (organization.lifecycle !== "active") {
    return { ok: false, reason: "inactive-organization" };
  }
  return {
    ok: true,
    route: {
      kind: "organization",
      organizationId: organization.id,
      organizationSlug: organization.slug,
      organizationName: organization.displayName,
    },
  };
}
