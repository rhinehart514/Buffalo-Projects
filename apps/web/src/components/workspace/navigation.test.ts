import { describe, expect, it } from "vitest";
import { workspaceSection } from "./navigation";

describe("shared workspace destinations", () => {
  it.each([
    ["/app", "work"],
    ["/app/projects", "projects"],
    ["/app/projects/new", "projects"],
    ["/app/project-1", "projects"],
    ["/app/private", "projects"],
    ["/app/profile", "profile"],
    ["/app/profile-preview", "profile"],
    ["/app/settings", "settings"],
    ["/app/team", "team"],
    ["/manage", "overview"],
    ["/manage/organizations", "organization"],
    ["/manage/organizations/organization%3Ademo", "organization"],
    ["/manage/spaces/space%3Ademo", "space"],
    ["/manage/cohorts/one/invitations/two", "cohort"],
  ])("keeps %s in its correct section", (path, expected) => {
    expect(workspaceSection(path)).toBe(expected);
  });
  it.each([
    "/organizations",
    "/spaces/demo",
    "/b/jacob",
    "/manage/spaces-other",
  ])("does not select a management section for %s", (path) => {
    expect(workspaceSection(path)).toBeNull();
  });
});
