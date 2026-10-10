import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { OrganizationProjects } from "./OrganizationProjects";

import { engagementFixture } from "@/projectEngagements/__tests__/fixtures";

const request =
  vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>();
const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(request);
afterAll(() => fetchSpy.mockRestore());

beforeEach(() => {
  request.mockReset();
});

describe("OrganizationProjects", () => {
  it("groups engagements by what the organization needs to do", async () => {
    request.mockResolvedValueOnce(
      Response.json({
        engagements: [
          engagementFixture({ id: "a", projectTitle: "Waiting on us" }),
          engagementFixture({
            id: "b",
            projectTitle: "Underway",
            state: "active",
          }),
          engagementFixture({
            id: "c",
            projectTitle: "Done",
            state: "accepted",
          }),
          engagementFixture({
            id: "d",
            projectTitle: "Gone",
            state: "withdrawn",
          }),
        ],
      }),
    );
    render(<OrganizationProjects id="organization:hub" canAct />);
    for (const group of [
      "Needs your decision",
      "In progress",
      "Accepted and confirmed",
      "Closed",
    ]) {
      expect(
        await screen.findByRole("heading", { name: group }),
      ).toBeInTheDocument();
    }
    expect(screen.getByText("Waiting on us")).toBeInTheDocument();
  });

  it("connects a public project by link", async () => {
    request
      .mockResolvedValueOnce(Response.json({ engagements: [] }))
      .mockResolvedValueOnce(Response.json({ engagement: {} }))
      .mockResolvedValueOnce(Response.json({ engagements: [] }));
    render(<OrganizationProjects id="organization:hub" canAct />);
    expect(await screen.findByText(/No projects yet/)).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: "Connect a project" }),
    );
    await userEvent.type(
      screen.getByLabelText("Link to the project’s public page"),
      "https://buffaloprojects.com/b/maker/room-booking",
    );
    await userEvent.selectOptions(
      screen.getByLabelText("How is your organization involved?"),
      "attester",
    );
    await userEvent.type(
      screen.getByLabelText(/Note to the builders/),
      "Great work",
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Send to the builders" }),
    );
    await waitFor(() =>
      expect(request).toHaveBeenCalledWith(
        "/api/manage/organizations/organization%3Ahub/engagements",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({
            action: "propose",
            projectUrl: "https://buffaloprojects.com/b/maker/room-booking",
            role: "attester",
            message: "Great work",
            showCredit: true,
          }),
        }),
      ),
    );
    expect(await screen.findByRole("status")).toHaveTextContent("Sent.");
  });

  it("shows proposal failures and read-only access", async () => {
    request
      .mockResolvedValueOnce(
        Response.json({ engagements: [engagementFixture()] }),
      )
      .mockRejectedValueOnce(
        new Error("Paste the link to a public Buffalo Projects project page."),
      );
    const { unmount } = render(
      <OrganizationProjects id="organization:hub" canAct />,
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "Connect a project" }),
    );
    await userEvent.type(
      screen.getByLabelText("Link to the project’s public page"),
      "nope",
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Send to the builders" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "public Buffalo Projects",
    );
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    unmount();

    request.mockResolvedValueOnce(
      Response.json({ engagements: [engagementFixture()] }),
    );
    render(<OrganizationProjects id="organization:hub" canAct={false} />);
    expect(
      await screen.findByText("Room booking · proposed"),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Connect a project" }),
    ).toBeNull();
  });

  it("reports load failures", async () => {
    request.mockResolvedValueOnce(
      Response.json({ error: "Organization unavailable." }, { status: 403 }),
    );
    render(<OrganizationProjects id="organization:hub" canAct />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Organization unavailable.",
    );
  });
});
