export type ManagedResourceRouteType = "organization" | "space" | "cohort";

const TYPE_BY_SEGMENT: Readonly<Record<string, ManagedResourceRouteType>> = {
  organization: "organization",
  organizations: "organization",
  space: "space",
  spaces: "space",
  cohort: "cohort",
  cohorts: "cohort",
};

const SEGMENT_BY_TYPE: Readonly<Record<ManagedResourceRouteType, string>> = {
  organization: "organizations",
  space: "spaces",
  cohort: "cohorts",
};

export function normalizeManagedResourceType(
  segment: string,
): ManagedResourceRouteType | null {
  return TYPE_BY_SEGMENT[segment] ?? null;
}

export function managedResourceHref(
  type: ManagedResourceRouteType,
  id: string,
): string {
  return `/manage/${SEGMENT_BY_TYPE[type]}/${encodeURIComponent(id)}`;
}

export function managedResourceApiHrefFromManagementHref(
  href: string,
): string | null {
  const match = /^\/manage\/([^/]+)\/([^/]+)$/.exec(href);
  if (!match) {
    return null;
  }
  const type = normalizeManagedResourceType(match[1] ?? "");
  const encodedId = match[2];
  if (!type || !encodedId) {
    return null;
  }
  return `/api/manage/resources/${type}/${encodedId}`;
}
