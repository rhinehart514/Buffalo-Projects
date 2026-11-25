import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { EngagementRows } from "./EngagementRows";

import type { EngagementView } from "@/projectEngagements/contracts";

const NOW = "2026-11-24T15:00:00.000Z";

function view(overrides: Partial<EngagementView> = {}): EngagementView {
  return {
    id: "e1",
    revision: 3,
    createdAt: NOW,
    updatedAt: NOW,
    partyKind: "organization",
    partyId: "organization:hub",
    ownerId: "maya",
    projectId: "mural",
    projectTitle: "Room booking",
    role: "requester",
    brief: {
      source: "offering",
      id: "brief",
      title: "Booking page",
      description: "A page to book the room.",
      deadline: null,
    },
    state: "active",
    proposal: {
      side: "project",
      actorId: "maya",
      message: "Two Tuesdays.",
      at: NOW,
    },
    decision: null,
    delivery: null,
    updates: [],
    credit: { project: true, party: true },
    confirmedAt: NOW,
    acceptedAt: null,
    viewer: "project",
    counterpart: { name: "The Hub", path: "/organizations/the-hub" },
    projectPath: "/b/maya/room-booking",
    ...overrides,
  };
}

function renderRows(
  views: EngagementView[],
  send = vi.fn(async () => undefined),
) {
  const onChanged = vi.fn();
  render(<EngagementRows views={views} send={send} onChanged={onChanged} />);
  return { send, onChanged };
}

describe("engagement rows", () => {
  it("lets the Project side deliver requested work, and reloads after", async () => {
    const { send, onChanged } = renderRows([view()]);
    expect(screen.getByText("In progress")).toBeInTheDocument();
    expect(screen.getByText("Answers: Booking page")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Accept" })).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Deliver" }));
    await userEvent.type(
      screen.getByLabelText("What is ready"),
      "Ready to try",
    );
    await userEvent.type(
      screen.getByLabelText("A link (optional)"),
      "https://room.example",
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Send it as delivered" }),
    );
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
    expect(send).toHaveBeenCalledWith({
      action: "deliver",
      id: "e1",
      expectedRevision: 3,
      text: "Ready to try",
      url: "https://room.example",
    });
  });

  it("gives the party the decision on delivered work, and asks for words before sending it back", async () => {
    const { send } = renderRows([
      view({
        viewer: "party",
        state: "delivered",
        counterpart: { name: "Maya", path: "/b/maya" },
        delivery: {
          at: NOW,
          side: "project",
          actorId: "maya",
          text: "Done",
          url: null,
        },
      }),
    ]);
    expect(screen.getByText("Delivered, your call")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Deliver" })).toBeNull();

    await userEvent.click(
      screen.getByRole("button", { name: "Ask for changes" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Send it back" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Say a few words",
    );
    expect(send).not.toHaveBeenCalled();

    await userEvent.type(
      screen.getByLabelText("What should change"),
      "Add a cancel button",
    );
    await userEvent.click(screen.getByRole("button", { name: "Send it back" }));
    await waitFor(() =>
      expect(send).toHaveBeenCalledWith({
        action: "request_changes",
        id: "e1",
        expectedRevision: 3,
        note: "Add a cancel button",
      }),
    );
  });

  it("asks the side that did not propose to confirm or decline, and lets the proposer withdraw", async () => {
    renderRows([
      view({
        state: "proposed",
        viewer: "party",
        proposal: { side: "project", actorId: "maya", message: "", at: NOW },
        counterpart: { name: "Maya", path: "/b/maya" },
      }),
      view({
        id: "e2",
        state: "proposed",
        viewer: "project",
        proposal: { side: "project", actorId: "maya", message: "", at: NOW },
      }),
    ]);
    expect(screen.getByRole("button", { name: "Confirm" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Decline" })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Withdraw" })).toHaveLength(1);
    expect(screen.getByText("Asks you to confirm")).toBeInTheDocument();
    expect(screen.getByText("Waiting for The Hub")).toBeInTheDocument();
  });

  it("sends the confirmation with the reader's own choice to show the credit", async () => {
    const { send } = renderRows([
      view({
        role: "contributor",
        brief: null,
        state: "proposed",
        viewer: "party",
        credit: { project: true, party: false },
        counterpart: { name: "Maya", path: "/b/maya" },
      }),
    ]);
    await userEvent.click(screen.getByRole("button", { name: "Confirm" }));
    await userEvent.click(screen.getByRole("checkbox"));
    await userEvent.click(
      screen.getAllByRole("button", { name: "Confirm" })[1]!,
    );
    await waitFor(() =>
      expect(send).toHaveBeenCalledWith({
        action: "confirm",
        id: "e1",
        expectedRevision: 3,
        note: "",
        showCredit: false,
      }),
    );
  });

  it("lets either side take back a credit once the relationship is agreed", async () => {
    const { send } = renderRows([
      view({ role: "contributor", brief: null, state: "active" }),
    ]);
    expect(screen.getByText("Shown on both pages")).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: "Take back the credit" }),
    );
    await waitFor(() =>
      expect(send).toHaveBeenCalledWith({
        action: "credit",
        id: "e1",
        expectedRevision: 3,
        show: false,
      }),
    );
  });

  it("shows the server's reason when a move fails, and leaves the row as it was", async () => {
    const { ClientRequestError } = await import("@/lib/http/clientRequest");
    const send = vi.fn(async () => {
      throw new ClientRequestError(
        "This engagement changed. Reload before acting.",
        409,
      );
    });
    const { onChanged } = renderRows(
      [view({ role: "contributor", brief: null })],
      send,
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Post an update" }),
    );
    await userEvent.type(screen.getByLabelText("What happened"), "Primed");
    await userEvent.click(
      screen.getByRole("button", { name: "Post the update" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("changed");
    expect(onChanged).not.toHaveBeenCalled();
  });
});
