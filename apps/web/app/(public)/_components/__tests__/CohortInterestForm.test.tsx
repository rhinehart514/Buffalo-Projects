import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CohortInterestForm } from "@/map/CohortInterestForm";

const originalFetch = global.fetch;

afterEach(() => {
  global.fetch = originalFetch;
  vi.restoreAllMocks();
});

describe("CohortInterestForm", () => {
  it("labels the registration fields in the server-rendered HTML", () => {
    const html = renderToStaticMarkup(
      <CohortInterestForm
        cohortGroups={["startup"]}
        initialExploration="Learn about Buffalo jobs"
      />,
    );
    // Insert the server HTML without hydrating the form: a layout effect
    // would otherwise repair the label mismatch and hide the crawler bug.
    const { container: page } = render(
      <div dangerouslySetInnerHTML={{ __html: html }} />,
    );
    expect(page.querySelector('input[name="name"]')).toHaveAccessibleName(
      "Name (optional)",
    );
    expect(page.querySelector('input[name="email"]')).toHaveAccessibleName(
      "Email",
    );
    expect(
      page.querySelector('textarea[name="exploration"]'),
    ).toHaveAccessibleName("What would you like to learn or build?");
  });

  const successResponse = () =>
    new Response(
      JSON.stringify({ success: true, planningToken: "planning-receipt" }),
      { status: 200 },
    );

  it("registers from the compact map form and expands private planning only on request", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockImplementation(successResponse);
    global.fetch = fetchMock;
    render(<CohortInterestForm compact source="map" cohortGroups={[]} />);
    expect(screen.queryByLabelText("Name (optional)")).not.toBeInTheDocument();
    await user.click(
      screen.getByRole("checkbox", { name: "Business leaders" }),
    );
    await user.type(screen.getByLabelText("Email"), "leader@example.com");
    await user.click(
      screen.getByRole("checkbox", { name: /Email me about these cohorts/ }),
    );
    await user.click(screen.getByRole("button", { name: "Sign up" }));
    expect(
      await screen.findByRole("heading", { name: "You’re signed up." }),
    ).toHaveFocus();
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/cohort-interest/map");
    expect(JSON.parse(fetchMock.mock.calls[0]?.[1].body)).toMatchObject({
      groups: ["business"],
      communicationConsent: true,
    });
    expect(
      screen.getByLabelText("What would you like to learn or build?"),
    ).not.toBeVisible();
    await user.click(
      screen.getByRole("button", { name: "Add planning details (optional)" }),
    );
    await user.type(
      screen.getByLabelText("What would you like to learn or build?"),
      "Improve our hiring process",
    );
    await user.click(
      screen.getByRole("button", { name: "Save planning details" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Planning details saved." }),
    ).toBeVisible();
    expect(JSON.parse(fetchMock.mock.calls[1]?.[1].body)).toMatchObject({
      planningToken: "planning-receipt",
      exploration: "Improve our hiring process",
    });
  });

  it("keeps the signup label readable and prevents duplicate requests while pending", async () => {
    const user = userEvent.setup();
    let finish!: (response: Response) => void;
    const fetchMock = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          finish = resolve;
        }),
    );
    global.fetch = fetchMock;
    render(<CohortInterestForm cohortGroups={["startup"]} />);
    await user.type(screen.getByLabelText("Email"), "builder@example.com");
    await user.click(
      screen.getByRole("checkbox", { name: /Email me about these cohorts/ }),
    );
    const button = screen.getByRole("button", {
      name: "Sign up",
    });
    await user.click(button);
    expect(button).toHaveAccessibleName("Sign up");
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(button).toHaveAttribute("data-status", "pending");
    expect(button).toBeDisabled();
    expect(button.querySelector('[data-slot="text-morph"]')).toBeNull();
    await user.click(button);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    finish(new Response("", { status: 500 }));
    await waitFor(() => expect(button).toBeEnabled());
    expect(button).not.toHaveAttribute("aria-busy");
    expect(button).toHaveAccessibleName("Sign up");
    expect(screen.getByLabelText("Email")).toHaveValue("builder@example.com");
  });

  it("preserves the chosen cohort and saves both selections with registration", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockImplementation(successResponse);
    global.fetch = fetchMock;
    render(<CohortInterestForm cohortGroups={["business"]} />);
    expect(
      screen.getByRole("checkbox", { name: "Business leaders" }),
    ).toBeChecked();
    expect(
      screen.getByRole("checkbox", { name: "Startup people" }),
    ).not.toBeChecked();
    await user.click(screen.getByRole("checkbox", { name: "Startup people" }));
    await user.type(screen.getByLabelText("Email"), "builder@example.com");
    await user.click(
      screen.getByRole("checkbox", { name: /Email me about these cohorts/ }),
    );
    await user.click(screen.getByRole("button", { name: "Sign up" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(JSON.parse(fetchMock.mock.calls[0]?.[1].body)).toMatchObject({
      groups: ["business", "startup"],
      participation: "in_person",
    });
  });

  it("requires a cohort selection and preserves answers after a failed request", async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response("", { status: 500 }));
    global.fetch = fetchMock;
    render(<CohortInterestForm cohortGroups={[]} />);
    await user.type(screen.getByLabelText("Email"), "builder@example.com");
    await user.click(
      screen.getByRole("checkbox", { name: /Email me about these cohorts/ }),
    );
    await user.click(screen.getByRole("button", { name: "Sign up" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Choose at least one cohort.",
    );
    expect(fetchMock).not.toHaveBeenCalled();
    await user.click(screen.getByRole("checkbox", { name: "Startup people" }));
    await user.click(screen.getByRole("button", { name: "Sign up" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Your answers are still here",
    );
    expect(
      screen.getByRole("checkbox", { name: "Startup people" }),
    ).toBeChecked();
    expect(screen.getByLabelText("Email")).toHaveValue("builder@example.com");
  });

  it("keeps a Map search editable and unsaved until planning approval", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockImplementation(successResponse);
    global.fetch = fetchMock;

    render(
      <CohortInterestForm
        source="map"
        initialExploration="Prototype a neighborhood history tool"
      />,
    );

    const carriedWords = screen.getByLabelText(
      /What would you like to learn or build/i,
    );
    expect(carriedWords).toHaveValue("Prototype a neighborhood history tool");
    expect(screen.getByText(/not saved when you sign up/i)).toBeVisible();
    await user.clear(carriedWords);
    await user.type(carriedWords, "Make a neighborhood history tool");

    await user.type(screen.getByLabelText("Email"), "jacob@example.com");
    await user.click(
      screen.getByRole("checkbox", {
        name: /Email me about the planned working room/i,
      }),
    );
    await user.click(screen.getByRole("button", { name: "Sign up" }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenNthCalledWith(1, "/api/cohort-interest/map", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "jacob@example.com",
          communicationConsent: true,
          company: "",
        }),
      });
    });
    expect(
      screen.getByLabelText(/What would you like to learn or build/i),
    ).toHaveValue("Make a neighborhood history tool");
    expect(
      screen.getByText(
        /will not store it unless you choose Save planning details/i,
      ),
    ).toBeVisible();

    await user.click(
      screen.getByRole("button", { name: "Save planning details" }),
    );
    await waitFor(() => {
      expect(fetchMock).toHaveBeenNthCalledWith(2, "/api/cohort-interest/map", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "jacob@example.com",
          communicationConsent: true,
          planningToken: "planning-receipt",
          participation: "in_person",
          exploration: "Make a neighborhood history tool",
        }),
      });
    });
  });

  it("registers interest before asking for optional planning details", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockImplementation(successResponse);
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
        name: /Email me about the planned working room/i,
      }),
    );
    await user.click(screen.getByRole("button", { name: "Sign up" }));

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
      await screen.findByRole("heading", { name: "You’re signed up." }),
    ).toHaveFocus();
    expect(
      screen.getByText(/We’ll send updates to jacob@example.com/i),
    ).toBeVisible();

    await user.type(
      screen.getByLabelText(/What would you like to learn or build/i),
      "A small local research tool",
    );
    await user.click(
      screen.getByRole("checkbox", { name: "Tuesday evenings" }),
    );
    await user.type(
      screen.getByLabelText(/Anything that would make it easier/i),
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
          planningToken: "planning-receipt",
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
        name: /Email me about the planned working room/i,
      }),
    );
    await user.click(screen.getByRole("button", { name: "Sign up" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Your answers are still here",
    );
    expect(screen.getByLabelText("Email")).toHaveValue("jacob@example.com");
  });

  it("keeps the registration receipt when optional planning fails", async () => {
    const user = userEvent.setup();
    global.fetch = vi
      .fn()
      .mockResolvedValueOnce(successResponse())
      .mockResolvedValueOnce(new Response(null, { status: 500 }));

    render(<CohortInterestForm source="map" />);

    await user.type(screen.getByLabelText("Email"), "jacob@example.com");
    await user.click(
      screen.getByRole("checkbox", {
        name: /Email me about the planned working room/i,
      }),
    );
    await user.click(screen.getByRole("button", { name: "Sign up" }));
    await screen.findByRole("heading", { name: "You’re signed up." });

    await user.click(
      screen.getByRole("checkbox", { name: "I’m not sure yet" }),
    );
    await user.click(
      screen.getByRole("button", { name: "Save planning details" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "You’re signed up",
    );
    expect(
      screen.getByRole("heading", { name: "You’re signed up." }),
    ).toBeVisible();
    expect(global.fetch).toHaveBeenNthCalledWith(
      1,
      "/api/cohort-interest/map",
      expect.anything(),
    );
  });
});
