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
  it("submits accountless interest for the in-person first room", async () => {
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
        name: "Which evenings could work?",
      }),
    ).toBeVisible();
    expect(screen.getByDisplayValue("in_person")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Name"), "Jacob Rhinehart");
    await user.type(screen.getByLabelText("Email"), "jacob@example.com");
    await user.type(
      screen.getByLabelText(/What would you want to learn or build with AI/),
      "A launch decision I am stuck on",
    );
    await user.click(
      screen.getByRole("checkbox", { name: "Weekday evenings" }),
    );
    await user.click(
      screen.getByRole("checkbox", {
        name: /I agree to receive email about the Buffalo Projects/i,
      }),
    );
    await user.click(screen.getByRole("button", { name: "Register interest" }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith("/api/cohort-interest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Jacob Rhinehart",
          email: "jacob@example.com",
          participation: "in_person",
          availability: ["weekday_evening"],
          exploration: "A launch decision I am stuck on",
          communicationConsent: true,
          company: "",
        }),
      });
    });
    expect(
      await screen.findByText("Thanks. Your interest is registered."),
    ).toBeInTheDocument();
    expect(screen.getByText(/date is ready/i)).toBeVisible();
  });

  it("matches the backend exploration limit and keeps failures generic", async () => {
    const user = userEvent.setup();
    global.fetch = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 500 }));

    render(<CohortInterestForm />);

    expect(
      screen.getByLabelText(/What would you want to learn or build with AI/),
    ).toHaveAttribute("maxlength", "280");

    await user.type(screen.getByLabelText("Name"), "Jacob Rhinehart");
    await user.type(screen.getByLabelText("Email"), "jacob@example.com");
    await user.type(
      screen.getByLabelText(/What would you want to learn or build with AI/),
      "A launch decision I am stuck on",
    );
    await user.click(
      screen.getByRole("checkbox", { name: "Weekday evenings" }),
    );
    await user.click(
      screen.getByRole("checkbox", {
        name: /I agree to receive email about the Buffalo Projects/i,
      }),
    );
    await user.click(screen.getByRole("button", { name: "Register interest" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We couldn’t save your answers. Please try again.",
    );
  });
});
