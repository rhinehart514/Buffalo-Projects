// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { findPublicOrganization } from "@/organizations/capabilities";
import type { createOrganizationOfferings } from "@/organizations/offerings";
import { readConnectProject } from "./read";
import { OrganizationTeamError } from "@/organizations/managementErrors";

import { organizationRecordFixture } from "@/organizations/testFixtures";
import { buildOrganizationPublicProjection } from "@/organizations/projections";

const find = vi.fn<typeof findPublicOrganization>();
const list = vi.fn<ReturnType<typeof createOrganizationOfferings>["list"]>();
const { default: ConnectProjectPage } = await import("./page");

function found() {
  find.mockResolvedValue({
    found: true,
    projection: buildOrganizationPublicProjection(
      organizationRecordFixture({
        id: "organization:hub",
        slug: "the-hub",
        displayName: "The Hub",
      }),
    ),
  });
}

const offering = {
  id: "brief",
  kind: "project",
  title: "Booking page",
  description: "A page.",
  deadline: null,
};

function page(offeringId?: string, routeIdentifier = "the-hub") {
  return readConnectProject(routeIdentifier, offeringId, { find, list });
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("connect project page", () => {
  it("passes the published brief to the screen", async () => {
    found();
    list.mockResolvedValue([
      offering,
      { ...offering, id: "event", kind: "event" },
    ]);
    const element = await page("brief");
    expect(element).toMatchObject({
      organization: {
        id: "organization:hub",
        slug: "the-hub",
        displayName: "The Hub",
      },
      offering: { id: "brief", title: "Booking page", deadline: null },
    });
  });

  it("connects without a brief, and hides unknown or non-project offerings", async () => {
    found();
    list.mockRejectedValueOnce(
      new OrganizationTeamError("Organization unavailable.", 404),
    );
    expect(await page()).toMatchObject({ offering: undefined });
    list.mockResolvedValue([{ ...offering, kind: "event" }]);
    expect(await page("brief")).toBeNull();
  });

  it("returns not found for an unknown organization", async () => {
    find.mockResolvedValue({ found: false, projection: null });
    expect(await page()).toBeNull();
  });
});

it("decodes canonical organization IDs from a route and rejects malformed encoding", async () => {
  found();
  list.mockResolvedValue([]);
  expect(await page(undefined, "organization%3Ahub")).not.toBeNull();
  expect(find).toHaveBeenCalledWith({ idOrSlug: "organization:hub" });
  find.mockClear();
  expect(await page(undefined, "%E0%A4%A")).toBeNull();
  expect(find).not.toHaveBeenCalled();
  await expect(
    ConnectProjectPage({
      params: Promise.resolve({ organization: "%E0%A4%A" }),
      searchParams: Promise.resolve({}),
    }),
  ).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
});
