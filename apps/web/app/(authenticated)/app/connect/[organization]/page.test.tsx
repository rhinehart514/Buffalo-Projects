// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as capabilities from "@/organizations/capabilities";
import * as offerings from "@/organizations/offerings";
import { OrganizationTeamError } from "@/organizations/team";

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const find = vi.spyOn(capabilities, "findPublicOrganization");
const list = vi.fn();
vi.spyOn(offerings, "createOrganizationOfferings").mockReturnValue({
  list,
  mutate: vi.fn(),
  follow: vi.fn(),
});
const { default: ConnectProjectPage } = await import("./page");

function found() {
  // SAFETY: the page reads only the organization identity from the projection.
  find.mockResolvedValue({
    found: true,
    projection: {
      organization: {
        id: "organization:hub",
        slug: "the-hub",
        displayName: "The Hub",
      },
    },
  } as never);
}

const offering = {
  id: "brief",
  kind: "project",
  title: "Booking page",
  description: "A page.",
  deadline: null,
};

function page(offeringId?: string) {
  return ConnectProjectPage({
    params: Promise.resolve({ organization: "the-hub" }),
    searchParams: Promise.resolve(offeringId ? { offering: offeringId } : {}),
  });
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
    expect(element.props).toMatchObject({
      organization: {
        id: "organization:hub",
        slug: "the-hub",
        displayName: "The Hub",
      },
      brief: { offeringId: "brief", title: "Booking page", deadline: null },
    });
  });

  it("connects without a brief, and hides unknown or non-project offerings", async () => {
    found();
    list.mockRejectedValueOnce(
      new OrganizationTeamError("Organization unavailable.", 404),
    );
    expect((await page()).props).toMatchObject({ brief: null });
    list.mockResolvedValue([{ ...offering, kind: "event" }]);
    await expect(page("brief")).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("returns not found for an unknown organization", async () => {
    // SAFETY: a not-found result carries no projection.
    find.mockResolvedValue({ found: false } as never);
    await expect(page()).rejects.toThrow("NEXT_NOT_FOUND");
  });
});
