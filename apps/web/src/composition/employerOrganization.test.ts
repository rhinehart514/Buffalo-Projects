// @vitest-environment node
import { describe, expect, it } from "vitest";

import {
  employerCollectionJobs,
  organizationPathForEmployer,
  type EmployerOrganizationReads,
} from "./employerOrganization";

const jobs = [
  { employer: "Moog", detailPath: "/jobs/moog-1" },
  { employer: "Moog", detailPath: "/jobs/moog-2" },
];

function organization(displayName: string, hrefs: readonly string[]) {
  return {
    projection: {
      organization: {
        displayName,
        slug: "moog-inc",
        authoredDescription: null,
        stewardship: "unclaimed" as const,
      },
      jobs: hrefs.map((href) => ({ href })),
      events: [],
    },
  };
}

type Found = Awaited<ReturnType<EmployerOrganizationReads["find"]>>;

const reads = (
  found: Found | Error,
  listed: ReturnType<EmployerOrganizationReads["jobs"]> = jobs,
): EmployerOrganizationReads => ({
  jobs: () => listed,
  find: () =>
    found instanceof Error ? Promise.reject(found) : Promise.resolve(found),
});

describe("organizationPathForEmployer", () => {
  it("links the Organization page when it lists every opening", async () => {
    await expect(
      organizationPathForEmployer(
        "moog",
        reads(organization("Moog", ["/jobs/moog-1", "/jobs/moog-2"])),
      ),
    ).resolves.toBe("/organizations/moog-inc");
  });

  it("leaves the careers page alone when the Organization misses one", async () => {
    await expect(
      organizationPathForEmployer(
        "moog",
        reads(organization("Moog", ["/jobs/moog-1"])),
      ),
    ).resolves.toBeNull();
  });

  it("never links a different Organization reached by the same name", async () => {
    await expect(
      organizationPathForEmployer(
        "moog",
        reads(organization("Moog Music", ["/jobs/moog-1", "/jobs/moog-2"])),
      ),
    ).resolves.toBeNull();
  });

  it("links nothing without openings or when the read fails", async () => {
    await expect(
      organizationPathForEmployer("moog", reads(null, [])),
    ).resolves.toBeNull();
    await expect(
      organizationPathForEmployer("moog", reads(new Error("down"))),
    ).resolves.toBeNull();
    await expect(
      organizationPathForEmployer("moog", reads(null)),
    ).resolves.toBeNull();
  });
});

describe("employerCollectionJobs", () => {
  it("reads only the openings an employer's collection lists", async () => {
    const listed = await employerCollectionJobs("/jobs/employer/nobody-at-all");
    expect(listed).toEqual([]);
  });
});
