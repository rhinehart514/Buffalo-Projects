import { describe, expect, it } from "vitest";

import { isPersonManagedGrant } from "@/publicData/networkManagementPolicy";

describe("network management grant subjects", () => {
  it.each(["organization", "space"] as const)(
    "requires person subjectKind for %s discovery",
    (resourceType) => {
      expect(
        isPersonManagedGrant(resourceType, {
          subjectKind: "person",
          subjectType: null,
        }),
      ).toBe(true);
      expect(
        isPersonManagedGrant(resourceType, {
          subjectKind: "service",
          subjectType: null,
        }),
      ).toBe(false);
      expect(
        isPersonManagedGrant(resourceType, {
          subjectKind: "organization",
          subjectType: null,
        }),
      ).toBe(false);
      expect(
        isPersonManagedGrant(resourceType, {
          subjectKind: null,
          subjectType: "person",
        }),
      ).toBe(false);
    },
  );

  it("requires person subjectType for Cohort discovery", () => {
    expect(
      isPersonManagedGrant("cohort", {
        subjectKind: null,
        subjectType: "person",
      }),
    ).toBe(true);
    expect(
      isPersonManagedGrant("cohort", {
        subjectKind: null,
        subjectType: "service",
      }),
    ).toBe(false);
    expect(
      isPersonManagedGrant("cohort", {
        subjectKind: "person",
        subjectType: null,
      }),
    ).toBe(false);
  });
});
