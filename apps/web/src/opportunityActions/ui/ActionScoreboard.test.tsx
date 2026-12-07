// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { ActionScoreboard } from "./ActionScoreboard";

import type { authenticatedJsonRequest as buildingRequest } from "@/lib/http/authenticatedJsonRequest";
import { useAuthStore } from "@/stores/authStore";

function setActor(uid?: string) {
  act(() =>
    useAuthStore.setState({
      user: uid
        ? {
            uid,
            email: `${uid}@example.test`,
            displayName: uid,
            photoURL: null,
            emailVerified: true,
          }
        : null,
    }),
  );
}

const scoreboard = {
  verifiedOpportunities: 3,
  buildersActivated: 2,
  thingsCreated: 1,
  realOutcomes: 0,
  selfReportedOutcomes: 4,
  recent: {
    windowDays: 30,
    buildersActivated: 1,
    thingsCreated: 0,
    realOutcomes: 0,
  },
  definitions: {
    verifiedOpportunities: "Current source evidence checked.",
    buildersActivated: "People recording meaningful work.",
    thingsCreated: "Reported artifacts with reachable links.",
    realOutcomes: "Independently reviewed results.",
    excluded: "Admin and fixture activity is excluded.",
  },
  measuredAt: "2026-11-04T16:00:00.000Z",
};
beforeEach(() => {
  setActor("admin-one");
});
afterEach(() => {
  cleanup();
  setActor("admin-one");
});
describe("administrator opportunity scoreboard", () => {
  it("shows each measure as state, its movement, and the service's definitions behind a disclosure", async () => {
    const send: typeof buildingRequest = async (_path, schema) =>
      schema.parse({ scoreboard });
    render(<ActionScoreboard send={send} />);
    const [measure] = await screen.findAllByText("Builders activated");
    expect(measure?.parentElement).toHaveTextContent(
      "Builders activated2+1 in 30 days",
    );
    expect(
      screen.getByText("Moves when you verify an outcome a builder reported."),
    ).toBeVisible();
    expect(screen.getAllByText("None in 30 days")).toHaveLength(2);
    expect(
      screen.getByText(
        /Self-reported outcomes awaiting independent verification: 4/,
      ),
    ).toBeVisible();
    expect(
      screen.getByText("Independently reviewed results."),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Admin and fixture activity is excluded/),
    ).toBeInTheDocument();
  });
  it("shows no movement it was not given", async () => {
    const send: typeof buildingRequest = async (_path, schema) =>
      schema.parse({ scoreboard: { ...scoreboard, recent: undefined } });
    render(<ActionScoreboard send={send} />);
    await screen.findAllByText("Things created");
    expect(screen.queryByText(/in 30 days/)).not.toBeInTheDocument();
  });
  it.each([
    "Administrator access required",
    "Scoreboard temporarily unavailable",
  ])("does not substitute zero counts for %s", async (message) => {
    const send: typeof buildingRequest = async () => {
      throw new Error(message);
    };
    render(<ActionScoreboard send={send} />);
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(screen.queryByText("Builders activated")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Try loading the scoreboard again" }),
    ).toBeVisible();
  });
  it("recovers after a failed load", async () => {
    let attempts = 0;
    const send: typeof buildingRequest = async (_path, schema) => {
      attempts++;
      if (attempts === 1) {
        throw new Error("Scoreboard temporarily unavailable");
      }
      return schema.parse({ scoreboard });
    };
    render(<ActionScoreboard send={send} />);
    await screen.findByRole("alert");
    fireEvent.click(
      screen.getByRole("button", { name: "Try loading the scoreboard again" }),
    );
    expect((await screen.findAllByText("Builders activated"))[0]).toBeVisible();
  });
  it("requests an administrator sign-in before showing data", () => {
    setActor();
    render(<ActionScoreboard />);
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/signin?redirect=%2Fmanage%2Fopportunities",
    );
    expect(screen.queryByText("Builders activated")).not.toBeInTheDocument();
  });
});
