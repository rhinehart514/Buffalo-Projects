import { describe, expect, it } from "vitest";

import { organizationGrantFixture } from "./testFixtures";
import { organizationTeamMemberView } from "./teamPresentation";

const member = organizationGrantFixture();
const user = { displayName: "Team Member", email: "member@example.com" };

describe("organization team member presentation", () => {
  it("redacts email from viewers", () => {
    expect(organizationTeamMemberView(member, user, false)).toMatchObject({
      name: "Team Member", email: null,
    });
  });

  it("shows email to members who can manage grants", () => {
    expect(organizationTeamMemberView(member, user, true)).toMatchObject({
      name: "Team Member", email: "member@example.com",
    });
  });

  it("does not use email as a fallback display name", () => {
    expect(organizationTeamMemberView(member, { email: "member@example.com" }, false)).toMatchObject({
      name: "Team member", email: null,
    });
  });
});
