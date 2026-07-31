import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CohortInterestForm } from "../CohortInterestForm";

const originalFetch = global.fetch;

afterEach(() => {
  global.fetch = originalFetch;
  vi.restoreAllMocks();
});

describe("CohortInterestForm", () => {
  it("submits accountless interest with explicit communication consent", async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ success: true }), { status: 201 }),
      );
    global.fetch = fetchMock;

    render(<CohortInterestForm />);

    await user.type(screen.getByLabelText("Email"), "jacob@example.com");
    await user.type(
      screen.getByLabelText(/What do you want to explore/),
      "Build a useful AI workflow",
    );
    await user.click(
      screen.getByRole("checkbox", {
        name: /I agree to receive email about Buffalo Projects Open Cohorts/,
      }),
    );
    await user.click(screen.getByRole("button", { name: "Share my interest" }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith("/api/cohort-interest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "jacob@example.com",
          communicationConsent: true,
          exploration: "Build a useful AI workflow",
          company: "",
        }),
      });
    });
    expect(await screen.findByText("Interest received.")).toBeInTheDocument();
    expect(screen.getByText(/does not reserve a date or seat/i)).toBeVisible();
    expect(screen.getByText(/email is not an RSVP/i)).toBeVisible();
  });

  it("matches the backend exploration limit and keeps failures generic", async () => {
    const user = userEvent.setup();
    global.fetch = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 500 }));

    render(<CohortInterestForm />);

    expect(
      screen.getByLabelText(/What do you want to explore/),
    ).toHaveAttribute("maxlength", "280");

    await user.type(screen.getByLabelText("Email"), "jacob@example.com");
    await user.click(
      screen.getByRole("checkbox", {
        name: /I agree to receive email about Buffalo Projects Open Cohorts/,
      }),
    );
    await user.click(screen.getByRole("button", { name: "Share my interest" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We couldn’t save your interest. Please try again.",
    );
  });
});
