import { describe, expect, it } from "vitest";

import { openExchangeSchema } from "./contracts";
import { aboutRole, JOB_ASK_DOOR, roleAskedAbout } from "./roleQuestion";

const role = {
  jobId: "nurse-1",
  title: "Registered Nurse",
  employer: "Kaleida Health",
  organizationSlug: "kaleida-health",
};

describe("a question about a role", () => {
  it("is one sent question to the employer about that posting", () => {
    expect(openExchangeSchema.parse(aboutRole("question", role))).toEqual({
      kind: "question",
      subject: "Is Registered Nurse still open?",
      with: {
        kind: "organization",
        name: "Kaleida Health",
        organizationSlug: "kaleida-health",
      },
      about: { jobId: "nurse-1" },
      sent: true,
    });
  });

  it("is put to an Organization only when it has a page and the role is named", () => {
    const asked = aboutRole("question", role);
    expect(roleAskedAbout(asked)).toEqual({
      organizationSlug: "kaleida-health",
      jobId: "nurse-1",
    });
    expect(roleAskedAbout(aboutRole("application", role))).toBeNull();
    expect(
      roleAskedAbout(
        aboutRole("question", { ...role, organizationSlug: undefined }),
      ),
    ).toBeNull();
    expect(roleAskedAbout({ ...asked, about: undefined })).toBeNull();
  });

  it("refuses a door payload that names no role", () => {
    expect(
      JOB_ASK_DOOR.payload.safeParse({ ...role, jobId: " " }).success,
    ).toBe(false);
  });
});
