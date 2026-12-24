import { organizationPath } from "@/lib/pagePaths";
import { publicPageUrl } from "@/lib/publicPages";

export function organizationPageUrl(slug: string): string {
  return publicPageUrl(organizationPath(slug));
}

/** The JSON-LD node every page about this organization points at. */
export function organizationEntityId(slug: string): string {
  return `${organizationPageUrl(slug)}#organization`;
}
