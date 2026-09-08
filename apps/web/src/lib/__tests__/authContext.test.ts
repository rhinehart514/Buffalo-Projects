import { describe, expect, it } from "vitest";

import { authContext } from "../authContext";

describe("destination-specific authentication context", () => {
  it.each([
    ["/organizations/tech-buffalo/claim", "Organization stewardship"],
    ["/manage/organizations/one", "Organization management"],
    ["/manage/spaces/one", "Space operations"],
    ["/manage/cohorts/one/invitations/two?token=local", "Group work"],
    ["/manage", "Manage"],
    ["/app/profile", "Your profile"],
    ["/app/profile-preview", "Your profile"],
    ["/app/project-one", "Your work"],
    [null, "Your work"],
  ])("keeps %s connected to its task", (destination, eyebrow) => {
    expect(authContext(destination).eyebrow).toBe(eyebrow);
  });

  it("does not interpret a similar project or public path as management", () => {
    expect(authContext("/app/profile-draft").eyebrow).toBe("Your work");
    expect(authContext("/organizations/example").eyebrow).toBe("Your work");
  });
});
