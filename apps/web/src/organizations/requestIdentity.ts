import { createHash } from "node:crypto";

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
