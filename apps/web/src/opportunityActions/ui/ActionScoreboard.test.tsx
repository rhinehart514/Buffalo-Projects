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
  it("shows service-provided measures and definitions without inventing verified outcomes", async () => {
    const send: typeof buildingRequest = async (_path, schema) =>
      schema.parse({ scoreboard });
    render(<ActionScoreboard send={send} />);
    expect(await screen.findByRole("table")).toHaveTextContent(
      "Verified opportunities",
    );
    expect(
      screen.getByRole("row", {
        name: "Real outcomes 0 Independently reviewed results.",
      }),
    ).toBeVisible();
    expect(
      screen.getByText(
        /Self-reported outcomes awaiting independent verification: 4/,
      ),
    ).toBeVisible();
    expect(
      screen.getByText(/Admin and fixture activity is excluded/),
    ).toBeVisible();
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
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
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
    expect(await screen.findByRole("table")).toHaveTextContent(
      "Builders activated",
    );
  });
  it("requests an administrator sign-in before showing data", () => {
    setActor();
    render(<ActionScoreboard />);
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/signin?redirect=%2Fmanage%2Fopportunities",
    );
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});
