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
  it("registers interest before asking for optional planning details", async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ success: true }), { status: 200 }),
      );
    global.fetch = fetchMock;

    render(<CohortInterestForm />);

    expect(
      screen.queryByLabelText(/What would you like to learn or build/i),
    ).not.toBeInTheDocument();

    await user.type(
      screen.getByLabelText("Name (optional)"),
      "Jacob Rhinehart",
    );
    await user.type(screen.getByLabelText("Email"), "jacob@example.com");
    await user.click(
      screen.getByRole("checkbox", {
        name: /Email me about the Buffalo Projects Open Cohort/i,
      }),
    );
    await user.click(screen.getByRole("button", { name: "Register interest" }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenNthCalledWith(1, "/api/cohort-interest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "jacob@example.com",
          communicationConsent: true,
          company: "",
          name: "Jacob Rhinehart",
        }),
      });
    });

    expect(
      await screen.findByRole("heading", { name: "Interest registered." }),
    ).toHaveFocus();
    expect(
      screen.getByText(/schedule is ready with the details and next steps/i),
    ).toBeVisible();

    await user.type(
      screen.getByLabelText(/What would you like to learn or build/i),
      "A small local research tool",
    );
    await user.click(
      screen.getByRole("checkbox", { name: "Tuesday evenings" }),
    );
    await user.type(
      screen.getByLabelText(/Anything that would make the room easier/i),
      "Clear arrival instructions",
    );
    await user.click(
      screen.getByRole("button", { name: "Save planning details" }),
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenNthCalledWith(2, "/api/cohort-interest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "jacob@example.com",
          communicationConsent: true,
          participation: "in_person",
          name: "Jacob Rhinehart",
          exploration: "A small local research tool",
          accessNeeds: "Clear arrival instructions",
          availability: ["tuesday_evening"],
        }),
      });
    });
    expect(
      await screen.findByRole("heading", { name: "Planning details saved." }),
    ).toBeVisible();
  });

  it("preserves registration input when the request fails", async () => {
    const user = userEvent.setup();
    global.fetch = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 500 }));

    render(<CohortInterestForm />);

    await user.type(screen.getByLabelText("Email"), "jacob@example.com");
    await user.click(
      screen.getByRole("checkbox", {
        name: /Email me about the Buffalo Projects Open Cohort/i,
      }),
    );
    await user.click(screen.getByRole("button", { name: "Register interest" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Your answers are still here",
    );
    expect(screen.getByLabelText("Email")).toHaveValue("jacob@example.com");
  });

  it("keeps the registration receipt when optional planning fails", async () => {
    const user = userEvent.setup();
    global.fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 200 }))
      .mockResolvedValueOnce(new Response(null, { status: 500 }));

    render(<CohortInterestForm source="calendar" />);

    await user.type(screen.getByLabelText("Email"), "jacob@example.com");
    await user.click(
      screen.getByRole("checkbox", {
        name: /Email me about the Buffalo Projects Open Cohort/i,
      }),
    );
    await user.click(screen.getByRole("button", { name: "Register interest" }));
    await screen.findByRole("heading", { name: "Interest registered." });

    await user.click(
      screen.getByRole("checkbox", { name: "I’m not sure yet" }),
    );
    await user.click(
      screen.getByRole("button", { name: "Save planning details" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Your interest is registered",
    );
    expect(
      screen.getByRole("heading", { name: "Interest registered." }),
    ).toBeVisible();
    expect(global.fetch).toHaveBeenNthCalledWith(
      1,
      "/api/cohort-interest/calendar",
      expect.anything(),
    );
  });
});
