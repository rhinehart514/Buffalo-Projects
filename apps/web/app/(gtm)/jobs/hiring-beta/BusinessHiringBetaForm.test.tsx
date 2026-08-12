import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BusinessHiringBetaForm } from "./BusinessHiringBetaForm";

const originalFetch = global.fetch;

afterEach(() => {
  global.fetch = originalFetch;
  vi.restoreAllMocks();
});

describe("BusinessHiringBetaForm", () => {
  it("submits one real role and returns an honest receipt", async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ success: true })));
    global.fetch = fetchMock;

    render(<BusinessHiringBetaForm />);

    await user.type(screen.getByLabelText("Your name"), "Jacob Rhinehart");
    await user.type(screen.getByLabelText("Work email"), "jacob@example.com");
    await user.type(
      screen.getByLabelText("Buffalo-area business"),
      "Buffalo Works",
    );
    await user.type(
      screen.getByLabelText("One role you need to fill"),
      "Operations lead",
    );
    await user.type(
      screen.getByLabelText("What must this person be able to do?"),
      "Build a dependable weekly customer delivery operation.",
    );
    await user.click(
      screen.getByRole("checkbox", {
        name: /Buffalo Projects may email me about this private hiring beta/i,
      }),
    );
    await user.click(
      screen.getByRole("button", { name: "Request beta access" }),
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith("/api/discover/org/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contactName: "Jacob Rhinehart",
          email: "jacob@example.com",
          businessName: "Buffalo Works",
          roleTitle: "Operations lead",
          roleOutcome: "Build a dependable weekly customer delivery operation.",
          hiringTiming: "hiring_now",
          communicationConsent: true,
          faxNumber: "",
        }),
      });
    });

    expect(
      await screen.findByRole("heading", { name: "We have the role." }),
    ).toHaveFocus();
    expect(screen.getByText(/does not create an account/i)).toBeVisible();
  });

  it("preserves the role when saving fails", async () => {
    const user = userEvent.setup();
    global.fetch = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 500 }));
    render(<BusinessHiringBetaForm />);

    await user.type(screen.getByLabelText("Your name"), "Jacob Rhinehart");
    await user.type(screen.getByLabelText("Work email"), "jacob@example.com");
    await user.type(
      screen.getByLabelText("Buffalo-area business"),
      "Buffalo Works",
    );
    await user.type(
      screen.getByLabelText("One role you need to fill"),
      "Operations lead",
    );
    await user.type(
      screen.getByLabelText("What must this person be able to do?"),
      "Build a dependable weekly customer delivery operation.",
    );
    await user.click(
      screen.getByRole("checkbox", {
        name: /Buffalo Projects may email me about this private hiring beta/i,
      }),
    );
    await user.click(
      screen.getByRole("button", { name: "Request beta access" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Your answers are still here",
    );
    expect(screen.getByLabelText("One role you need to fill")).toHaveValue(
      "Operations lead",
    );
  });
});
