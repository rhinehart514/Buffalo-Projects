import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { OwnerVouchPanel, type OwnerVouchItem } from "../OwnerVouchPanel";

const pendingVouch: OwnerVouchItem = {
  id: "pending-1",
  status: "pending",
  requestedAt: "2026-01-02T12:00:00.000Z",
  completedAt: null,
  authorName: null,
  authorRole: null,
  relationship: null,
  contribution: null,
  outcome: null,
};

const completedVouch: OwnerVouchItem = {
  id: "completed-1",
  status: "completed",
  requestedAt: "2026-01-01T12:00:00.000Z",
  completedAt: "2026-02-03T12:00:00.000Z",
  authorName: "Maya Chen",
  authorRole: "Mentor at UB",
  relationship: "Mentor",
  contribution: "Watched Jordan ship the neighborhood tool.",
  outcome: "It gave residents a clear way to find the next meeting.",
};

describe("OwnerVouchPanel", () => {
  it("announces a quiet loading region instead of an empty state", () => {
    const { container } = render(<OwnerVouchPanel vouches={[]} isLoading />);

    expect(
      screen.getByRole("region", { name: "Your vouches" }),
    ).toBeInTheDocument();
    expect(container.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(
      2,
    );
    expect(screen.queryByText("No vouches yet")).not.toBeInTheDocument();
  });

  it("offers the owner one request action when there are no vouches", async () => {
    const user = userEvent.setup();
    const onRequestVouch = vi.fn();

    render(<OwnerVouchPanel vouches={[]} onRequestVouch={onRequestVouch} />);

    expect(screen.getByText("No vouches yet")).toBeInTheDocument();
    expect(
      screen.getByText(/One real vouch beats ten claims/),
    ).toBeInTheDocument();
    const requestButtons = screen.getAllByRole("button", {
      name: "Request a vouch",
    });
    expect(requestButtons).toHaveLength(2);

    await user.click(requestButtons[1]);
    expect(onRequestVouch).toHaveBeenCalledOnce();
  });

  it("separates pending requests from completed proof and keeps private metadata visible only in the owner panel", () => {
    render(<OwnerVouchPanel vouches={[pendingVouch, completedVouch]} />);

    expect(screen.getByText("Pending")).toBeInTheDocument();
    expect(screen.getByText("Awaiting response")).toBeInTheDocument();
    expect(screen.getByText("Requested Jan 2, 2026")).toBeInTheDocument();
    expect(screen.getByText("On the record")).toBeInTheDocument();
    expect(screen.getByText("Maya Chen")).toBeInTheDocument();
    expect(screen.getByText("Mentor · Mentor at UB")).toBeInTheDocument();
    expect(
      screen.getByText("Watched Jordan ship the neighborhood tool."),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "It gave residents a clear way to find the next meeting.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("Vouched Feb 3, 2026")).toBeInTheDocument();
    expect(screen.getByText("Only you can see this")).toBeInTheDocument();
  });

  it("disables and labels the request action while a link is being created", () => {
    render(
      <OwnerVouchPanel
        vouches={[completedVouch]}
        onRequestVouch={vi.fn()}
        isRequesting
      />,
    );

    expect(
      screen.getByRole("button", { name: "Creating link" }),
    ).toBeDisabled();
  });
});
