import { describe, expect, it } from "vitest";

import {
  cohortInvitationHref,
  managedResourceHref,
} from "../managedResourceRoutes";

describe("managed resource routes", () => {
  it.each([
    ["organization", "/manage/organizations/organization%3Aexample"],
    ["space", "/manage/spaces/space%3Aexample"],
    ["cohort", "/manage/cohorts/cohort%3Aexample"],
  ] as const)("routes %s records to their dedicated manager", (type, href) => {
    expect(managedResourceHref(type, `${type}:example`)).toBe(href);
  });

  it("builds a private Cohort invitation handoff", () => {
    expect(
      cohortInvitationHref(
        "cohort:thursday",
        "invitation:one",
        "token with / reserved? characters",
      ),
    ).toBe(
      "/manage/cohorts/cohort%3Athursday/invitations/invitation%3Aone?token=token+with+%2F+reserved%3F+characters",
    );
  });
});
