import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ConnectProjectScreen } from "./screen";

import { clientRequest } from "@/lib/clientRequest";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, prefetch: vi.fn() }),
}));
vi.mock("@/lib/clientRequest", () => ({ clientRequest: vi.fn() }));
const request = vi.mocked(clientRequest);
const organization = {
  id: "organization:hub",
  slug: "the-hub",
  displayName: "The Hub",
};
const brief = {
  offeringId: "brief",
  title: "Booking page",
  description: "A page where neighbors book the community room.",
  deadline: "2026-12-01T00:00:00.000Z",
};

beforeEach(() => {
  request.mockReset();
  push.mockReset();
});

describe("ConnectProjectScreen", () => {
  it("starts a new project from a brief and proposes it as requested work", async () => {
    request
      .mockResolvedValueOnce({ projects: [] })
      .mockResolvedValueOnce({
        project: {
          id: "new-1",
          builderId: "maker",
          title: "Booking page",
          privacy: "private",
        },
      })
      .mockResolvedValueOnce({ engagement: {} });
    render(<ConnectProjectScreen organization={organization} brief={brief} />);
    expect(
      screen.getByRole("heading", { name: "Take on this brief" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Booking page")).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole("combobox")).not.toBeDisabled(),
    );
    expect(screen.getByLabelText("New project title")).toHaveValue(
      "Booking page",
    );
    await userEvent.type(
      screen.getByLabelText(/Note to The Hub/),
      "Two Tuesdays",
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Send to take this on" }),
    );
    await waitFor(() => expect(push).toHaveBeenCalledWith("/app/new-1"));
    expect(request).toHaveBeenNthCalledWith(
      2,
      "/api/builder/projects",
      expect.objectContaining({ method: "POST" }),
      expect.any(String),
    );
    const proposal = JSON.parse(String(request.mock.calls[2]?.[1]?.body));
    expect(proposal).toEqual({
      action: "propose",
      organizationId: "organization:hub",
      project: { ownerId: "maker", projectId: "new-1" },
      role: "requester",
      offeringId: "brief",
      message: "Two Tuesdays",
      showCredit: true,
    });
  });

  it("asks an organization to confirm a supporting role on an existing project", async () => {
    request
      .mockResolvedValueOnce({
        projects: [
          {
            id: "p1",
            builderId: "maker",
            title: "Room booking",
            privacy: "public",
          },
        ],
      })
      .mockRejectedValueOnce(new Error("Nobody manages this organization"));
    render(<ConnectProjectScreen organization={organization} brief={null} />);
    expect(
      screen.getByRole("heading", { name: "Connect a project" }),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByLabelText("Project")).toHaveValue("p1"),
    );
    await userEvent.selectOptions(
      screen.getByLabelText("How is The Hub involved?"),
      "host",
    );
    await userEvent.click(screen.getByRole("checkbox"));
    await userEvent.click(
      screen.getByRole("button", { name: "Ask them to confirm" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Nobody manages",
    );
    const proposal = JSON.parse(String(request.mock.calls[1]?.[1]?.body));
    expect(proposal).toMatchObject({
      role: "host",
      offeringId: null,
      showCredit: false,
      project: { ownerId: "maker", projectId: "p1" },
    });
    expect(push).not.toHaveBeenCalled();
  });

  it("reports when projects can't load", async () => {
    request.mockRejectedValueOnce(new Error("Sign in again to continue."));
    render(<ConnectProjectScreen organization={organization} brief={null} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Sign in again");
  });
});
