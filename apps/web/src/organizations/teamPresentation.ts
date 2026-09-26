import type { OrganizationGrantV1 } from "./contracts";

/** Keep team email addresses private to members who can manage grants. */
export function organizationTeamMemberView(
  grant: OrganizationGrantV1,
  user: { displayName?: string | null; email?: string | null } | null,
  canManage: boolean,
) {
  if (grant.subjectKind !== "person") {
    return { ...grant, name: "Connected service", email: null };
  }
  return {
    ...grant,
    name: user?.displayName ?? "Team member",
    email: canManage ? (user?.email ?? null) : null,
  };
}
