import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { engagementFixture } from "../testFixtures";

import { ProjectOrganizations } from "./ProjectOrganizations";

import { clientRequest } from "@/lib/clientRequest";

vi.mock("@/lib/clientRequest", () => ({ clientRequest: vi.fn() }));
const request = vi.mocked(clientRequest);

beforeEach(() => {
  request.mockReset();
});

describe("ProjectOrganizations", () => {
  it("invites the builder to answer a brief when there are no engagements", async () => {
    request.mockResolvedValueOnce({ engagements: [] });
    render(<ProjectOrganizations ownerId="maker" projectId="p1" canEdit />);
    expect(
      await screen.findByText(/Build for a Buffalo organization/),
    ).toBeInTheDocument();
    expect(request).toHaveBeenCalledWith(
      "/api/building/engagements?ownerId=maker&projectId=p1",
      { cache: "no-store" },
      expect.any(String),
    );
  });

  it("sends commands and reloads, hiding closed engagements", async () => {
    request
      .mockResolvedValueOnce({
        engagements: [
          engagementFixture({
            state: "active",
            credit: { builder: true, organization: true },
          }),
          engagementFixture({
            id: "old",
            state: "declined",
            organizationName: "Old Org",
          }),
        ],
      })
      .mockResolvedValueOnce({ engagement: {} })
      .mockResolvedValueOnce({ engagements: [] });
    render(<ProjectOrganizations ownerId="maker" projectId="p1" canEdit />);
    expect(await screen.findByText("The Hub")).toBeInTheDocument();
    expect(screen.queryByText("Old Org")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "End" }));
    await waitFor(() =>
      expect(request).toHaveBeenCalledWith(
        "/api/building/engagements",
        expect.objectContaining({ method: "POST" }),
        expect.any(String),
      ),
    );
    expect(
      await screen.findByText(/Build for a Buffalo organization/),
    ).toBeInTheDocument();
  });

  it("shows collaborators a read-only summary and reports load failures", async () => {
    request.mockResolvedValueOnce({ engagements: [engagementFixture()] });
    const { unmount } = render(
      <ProjectOrganizations ownerId="maker" projectId="p1" canEdit={false} />,
    );
    expect(await screen.findByText("The Hub · proposed")).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
    unmount();

    request.mockRejectedValueOnce(new Error("Project access is required"));
    render(<ProjectOrganizations ownerId="maker" projectId="p1" canEdit />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Project access is required",
    );
  });
});
