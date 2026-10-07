import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { engagementFixture } from "../__tests__/fixtures";

import { ProjectOrganizations } from "./ProjectOrganizations";

const request =
  vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>();
const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(request);
afterAll(() => fetchSpy.mockRestore());

beforeEach(() => {
  request.mockReset();
});

describe("ProjectOrganizations", () => {
  it("invites the builder to answer a brief when there are no engagements", async () => {
    request.mockResolvedValueOnce(Response.json({ engagements: [] }));
    render(<ProjectOrganizations ownerId="maker" projectId="p1" canEdit />);
    expect(
      await screen.findByText(/Build for a Buffalo organization/),
    ).toBeInTheDocument();
    expect(request).toHaveBeenCalledWith(
      "/api/building/engagements?ownerId=maker&projectId=p1",
      expect.objectContaining({ cache: "no-store" }),
    );
    expect(
      new Headers(request.mock.calls[0]?.[1]?.headers).get("Authorization"),
    ).toBe("Bearer test-token");
  });

  it("sends commands and reloads, hiding closed engagements", async () => {
    request
      .mockResolvedValueOnce(
        Response.json({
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
        }),
      )
      .mockResolvedValueOnce(Response.json({ engagement: {} }))
      .mockResolvedValueOnce(Response.json({ engagements: [] }));
    render(<ProjectOrganizations ownerId="maker" projectId="p1" canEdit />);
    expect(await screen.findByText("The Hub")).toBeInTheDocument();
    expect(screen.queryByText("Old Org")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "End" }));
    await waitFor(() =>
      expect(request).toHaveBeenCalledWith(
        "/api/building/engagements",
        expect.objectContaining({ method: "POST" }),
      ),
    );
    expect(
      await screen.findByText(/Build for a Buffalo organization/),
    ).toBeInTheDocument();
  });

  it("shows collaborators a read-only summary and reports load failures", async () => {
    request.mockResolvedValueOnce(
      Response.json({ engagements: [engagementFixture()] }),
    );
    const { unmount } = render(
      <ProjectOrganizations ownerId="maker" projectId="p1" canEdit={false} />,
    );
    expect(await screen.findByText("The Hub · proposed")).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
    unmount();

    request.mockResolvedValueOnce(
      Response.json({ error: "Project access is required" }, { status: 403 }),
    );
    render(<ProjectOrganizations ownerId="maker" projectId="p1" canEdit />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Project access is required",
    );
  });
});
