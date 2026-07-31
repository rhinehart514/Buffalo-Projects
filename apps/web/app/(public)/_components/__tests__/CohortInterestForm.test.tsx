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

    expect(
      screen.getByRole("group", {
        name: "When could you usually meet?",
      }),
    ).toBeVisible();
    await user.type(screen.getByLabelText("Name"), "Jacob Rhinehart");
    await user.type(screen.getByLabelText("Email"), "jacob@example.com");
    await user.type(
      screen.getByLabelText(/What would you want help moving forward/),
      "A launch decision I am stuck on",
    );
    await user.click(screen.getByRole("radio", { name: /Either/i }));
    await user.click(
      screen.getByRole("checkbox", { name: "Weekday evenings" }),
    );
    await user.click(
      screen.getByRole("checkbox", {
        name: /I agree to receive email about Buffalo Projects cohorts/,
      }),
    );
    await user.click(
      screen.getByRole("button", { name: "Share my availability" }),
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith("/api/cohort-interest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Jacob Rhinehart",
          email: "jacob@example.com",
          participation: "either",
          availability: ["weekday_evening"],
          exploration: "A launch decision I am stuck on",
          communicationConsent: true,
          company: "",
        }),
      });
    });
    expect(
      await screen.findByText("Thanks. We have your availability."),
    ).toBeInTheDocument();
    expect(screen.getByText(/format, time, and next steps/i)).toBeVisible();
  });

  it("matches the backend exploration limit and keeps failures generic", async () => {
    const user = userEvent.setup();
    global.fetch = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 500 }));

    render(<CohortInterestForm />);

    expect(
      screen.getByLabelText(/What would you want help moving forward/),
    ).toHaveAttribute("maxlength", "280");

    await user.type(screen.getByLabelText("Name"), "Jacob Rhinehart");
    await user.type(screen.getByLabelText("Email"), "jacob@example.com");
    await user.type(
      screen.getByLabelText(/What would you want help moving forward/),
      "A launch decision I am stuck on",
    );
    await user.click(screen.getByRole("radio", { name: /^Virtual/i }));
    await user.click(screen.getByRole("checkbox", { name: "Weekends" }));
    await user.click(
      screen.getByRole("checkbox", {
        name: /I agree to receive email about Buffalo Projects cohorts/,
      }),
    );
    await user.click(
      screen.getByRole("button", { name: "Share my availability" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We couldn’t save your answers. Please try again.",
    );
  });
});
