import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { engagementFixture, ENGAGEMENT_NOW } from "../__tests__/fixtures";

import { EngagementCard } from "./EngagementCard";

describe("EngagementCard", () => {
  it("lets the side that didn't propose confirm with or without public credit", async () => {
    const onCommand = vi.fn().mockResolvedValue(undefined);
    render(
      <EngagementCard
        engagement={engagementFixture({
          proposal: {
            side: "organization",
            actorId: "steward",
            message: "We use this weekly.",
            at: ENGAGEMENT_NOW,
          },
          role: "user",
          brief: null,
          credit: { builder: false, organization: true },
        })}
        side="builder"
        onCommand={onCommand}
      />,
    );
    expect(screen.getByText("Used by The Hub")).toBeInTheDocument();
    expect(screen.getByText(/They wrote/)).toBeInTheDocument();
    expect(screen.getByText(/you haven’t agreed/)).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: "Confirm and allow public credit" }),
    );
    expect(onCommand).toHaveBeenCalledWith({
      action: "confirm",
      note: "",
      showCredit: true,
      id: "engagement-1",
      expectedRevision: 1,
    });
    await userEvent.click(
      screen.getByRole("button", { name: "Confirm privately" }),
    );
    expect(onCommand).toHaveBeenLastCalledWith(
      expect.objectContaining({ action: "confirm", showCredit: false }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Decline" }));
    expect(onCommand).toHaveBeenLastCalledWith(
      expect.objectContaining({ action: "decline" }),
    );
  });

  it("lets the proposer withdraw but not confirm", async () => {
    const onCommand = vi.fn().mockResolvedValue(undefined);
    render(
      <EngagementCard
        engagement={engagementFixture()}
        side="builder"
        onCommand={onCommand}
      />,
    );
    expect(screen.queryByRole("button", { name: /Confirm/ })).toBeNull();
    expect(screen.getByText("Brief: Booking page")).toBeInTheDocument();
    expect(screen.getByText(/You wrote/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Withdraw" }));
    expect(onCommand).toHaveBeenCalledWith(
      expect.objectContaining({ action: "withdraw" }),
    );
  });

  it("lets builders deliver requested work with a link", async () => {
    const onCommand = vi.fn().mockResolvedValue(undefined);
    render(
      <EngagementCard
        engagement={engagementFixture({
          state: "active",
          revision: 3,
          credit: { builder: true, organization: true },
          updates: [
            {
              at: ENGAGEMENT_NOW,
              side: "organization",
              actorId: "steward",
              text: "Looks good so far",
              url: "https://hub.example/notes",
            },
          ],
        })}
        side="builder"
        onCommand={onCommand}
      />,
    );
    expect(screen.getByText("Looks good so far")).toBeInTheDocument();
    expect(
      screen.getByText(/appears once the work is accepted/),
    ).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: "Deliver for review" }),
    );
    await userEvent.type(
      screen.getByLabelText("What are you delivering?"),
      "Booking works",
    );
    await userEvent.type(
      screen.getByLabelText("Link (optional)"),
      "https://room.example",
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Deliver for review" }),
    );
    await waitFor(() =>
      expect(onCommand).toHaveBeenCalledWith({
        action: "deliver",
        text: "Booking works",
        url: "https://room.example",
        id: "engagement-1",
        expectedRevision: 3,
      }),
    );
  });

  it("lets builders share an update and toggle their own credit", async () => {
    const onCommand = vi.fn().mockResolvedValue(undefined);
    render(
      <EngagementCard
        engagement={engagementFixture({
          state: "active",
          role: "host",
          brief: null,
        })}
        side="builder"
        onCommand={onCommand}
      />,
    );
    expect(
      screen.queryByRole("button", { name: "Deliver for review" }),
    ).toBeNull();
    await userEvent.click(
      screen.getByRole("button", { name: "Share an update" }),
    );
    await userEvent.type(screen.getByLabelText("Update"), "Week two done");
    await userEvent.click(screen.getByRole("button", { name: "Share update" }));
    await waitFor(() =>
      expect(onCommand).toHaveBeenCalledWith(
        expect.objectContaining({
          action: "update",
          text: "Week two done",
          url: null,
        }),
      ),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Hide public credit" }),
    );
    expect(onCommand).toHaveBeenLastCalledWith(
      expect.objectContaining({ action: "credit", show: false }),
    );
    await userEvent.click(screen.getByRole("button", { name: "End" }));
    expect(onCommand).toHaveBeenLastCalledWith(
      expect.objectContaining({ action: "end" }),
    );
  });

  it("lets the organization accept or send back delivered work, and shows failures", async () => {
    const onCommand = vi
      .fn()
      .mockRejectedValueOnce(
        new Error("This engagement changed. Reload before acting."),
      )
      .mockResolvedValue(undefined);
    render(
      <EngagementCard
        engagement={engagementFixture({
          state: "delivered",
          revision: 4,
          delivery: {
            at: ENGAGEMENT_NOW,
            side: "builder",
            actorId: "maker",
            text: "Ready",
            url: "https://room.example",
          },
          decision: {
            kind: "changes_requested",
            side: "organization",
            actorId: "steward",
            note: "Add cancel",
            at: ENGAGEMENT_NOW,
          },
        })}
        side="organization"
        onCommand={onCommand}
      />,
    );
    expect(screen.getByText("Room booking")).toBeInTheDocument();
    expect(screen.getByText("We asked for this")).toBeInTheDocument();
    expect(screen.getByText(/Changes requested/)).toBeInTheDocument();
    expect(screen.getByText("https://room.example")).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: "Accept the work" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("changed");
    await userEvent.click(
      screen.getByRole("button", { name: "Ask for changes" }),
    );
    await userEvent.type(
      screen.getByLabelText("What should change?"),
      "Bigger buttons",
    );
    await userEvent.click(screen.getByRole("button", { name: "Send back" }));
    await waitFor(() =>
      expect(onCommand).toHaveBeenLastCalledWith(
        expect.objectContaining({
          action: "request_changes",
          note: "Bigger buttons",
        }),
      ),
    );
  });

  it("closes the composer on cancel and explains public credit once shown", async () => {
    render(
      <EngagementCard
        engagement={engagementFixture({
          state: "accepted",
          credit: { builder: true, organization: true },
          acceptedAt: ENGAGEMENT_NOW,
        })}
        side="organization"
        onCommand={vi.fn()}
      />,
    );
    expect(screen.getByText(/shown on both public pages/)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Share an update" }),
    ).toBeNull();
  });
});
