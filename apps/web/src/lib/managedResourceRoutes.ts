export type ManagedResourceRouteType = "organization" | "space" | "cohort";

const SEGMENT_BY_TYPE = {
  organization: "organizations",
  space: "spaces",
  cohort: "cohorts",
} as const satisfies Record<ManagedResourceRouteType, string>;

export function managedResourceHref(
  type: ManagedResourceRouteType,
  id: string,
): string {
  return `/manage/${SEGMENT_BY_TYPE[type]}/${encodeURIComponent(id)}`;
}

export function cohortInvitationHref(
  cohortId: string,
  invitationId: string,
  token: string,
): string {
  const path = `/manage/cohorts/${encodeURIComponent(cohortId)}/invitations/${encodeURIComponent(invitationId)}`;
  const query = new URLSearchParams({ token });
  return `${path}?${query.toString()}`;
}
