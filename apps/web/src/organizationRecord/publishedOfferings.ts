import "server-only";

import type { OrganizationOffering } from "./offeringContracts";

export function publishedOffering(
  stored: OrganizationOffering,
  legacy: "allow" | "require-published-fields" = "allow",
): OrganizationOffering | null {
  if (stored.state === "closed") {
    return null;
  }
  if (stored.publishedFields) {
    return { ...stored, ...stored.publishedFields, state: "published" };
  }
  return legacy === "allow" && stored.state === "published" ? stored : null;
}

export function offeringDeadlinePassed(
  offering: OrganizationOffering,
  now: number,
): boolean {
  return Boolean(offering.deadline && Date.parse(offering.deadline) <= now);
}
