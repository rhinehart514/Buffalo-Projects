import type { ManagedResourceRouteType } from "@/lib/managedResourceRoutes";

export const WORKSPACE_LINKS = {
  profile: { href: "/app/profile", label: "Profile" },
  projects: { href: "/app/projects", label: "Projects" },
  grid: { href: "/app/import", label: "Grid" },
  work: { href: "/app", label: "Home" },
  overview: { href: "/manage", label: "Overview" },
  organization: { href: "/manage/organizations", label: "Organizations" },
  space: { href: "/manage/spaces", label: "Spaces" },
  cohort: { href: "/manage/cohorts", label: "Cohorts" },
  settings: { href: "/app/settings", label: "Settings" },
} as const;

export type WorkspaceSection = keyof typeof WORKSPACE_LINKS;

export function workspaceSection(pathname: string): WorkspaceSection | null {
  for (const section of [
    "organization",
    "space",
    "cohort",
    "profile",
    "grid",
    "projects",
    "settings",
  ] as const) {
    const { href } = WORKSPACE_LINKS[section];
    if (pathname === href || pathname.startsWith(`${href}/`)) {
      return section;
    }
  }
  if (pathname === "/app/profile-preview") {
    return "profile";
  }
  if (pathname === "/app") {
    return "work";
  }
  if (pathname.startsWith("/app/")) {
    return "projects";
  }
  if (pathname === "/manage") {
    return "overview";
  }
  return null;
}

export const RESOURCE_SECTIONS: readonly ManagedResourceRouteType[] = [
  "organization",
  "space",
  "cohort",
];
