import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

const appRoot = resolve(process.cwd(), "app");

function routeExists(relativePath: string): boolean {
  return existsSync(resolve(appRoot, relativePath));
}

describe("Organization, Space, and Cohort route contract", () => {
  it("backs every advertised public object route with an App Router entry", () => {
    expect(routeExists("(public)/organizations/[slug]/page.tsx")).toBe(true);
    expect(
      routeExists("(public)/organizations/[slug]/corrections/page.tsx"),
    ).toBe(true);
    expect(routeExists("(public)/spaces/[slug]/page.tsx")).toBe(true);
    expect(routeExists("(public)/cohorts/[slug]/page.tsx")).toBe(true);
  });

  it("backs every management handoff with a dedicated resource page", () => {
    expect(
      routeExists("(authenticated)/manage/organizations/[id]/page.tsx"),
    ).toBe(true);
    expect(
      routeExists("(authenticated)/manage/spaces/[spaceId]/page.tsx"),
    ).toBe(true);
    expect(
      routeExists("(authenticated)/manage/cohorts/[cohortId]/page.tsx"),
    ).toBe(true);
    expect(
      routeExists(
        "(authenticated)/manage/cohorts/[cohortId]/invitations/[invitationId]/page.tsx",
      ),
    ).toBe(true);
  });

  it("does not advertise a nonexistent public Cohort correction workflow", () => {
    const source = readFileSync(
      resolve(appRoot, "../src/networkMcp/registerPublicReads.ts"),
      "utf8",
    );
    expect(source).not.toContain("/cohorts/${cohort.slug}/corrections");
    expect(source).not.toContain("/cohorts/${cohort.id}/corrections");
  });
});
