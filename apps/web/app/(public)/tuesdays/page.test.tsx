import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import TuesdayNightsPage from "./page";

describe("Tuesday nights availability", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("shows the closure and omits signup inputs when intake is disabled", async () => {
    vi.stubEnv("COHORT_INTEREST_ENABLED", "false");
    render(await TuesdayNightsPage({ searchParams: Promise.resolve({}) }));

    expect(
      screen.getByRole("heading", {
        name: "Signup is temporarily unavailable.",
      }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Explore the Buffalo map" }),
    ).toHaveAttribute("href", "/map");
  });

  it("keeps registration available when intake is enabled", async () => {
    vi.stubEnv("COHORT_INTEREST_ENABLED", "true");
    render(await TuesdayNightsPage({ searchParams: Promise.resolve({}) }));

    expect(
      screen.getByRole("heading", {
        name: "Who would you like to meet?",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Sign up with email" }),
    ).toBeInTheDocument();
  });

  it("names Tuesday nights, keeps 469 Franklin independent and never says cohort", async () => {
    vi.stubEnv("COHORT_INTEREST_ENABLED", "true");
    const { container } = render(
      await TuesdayNightsPage({ searchParams: Promise.resolve({}) }),
    );

    expect(container).toHaveTextContent("Tuesday nights");
    expect(container).toHaveTextContent(
      "469 Franklin is independently operated.",
    );
    expect(container.textContent ?? "").not.toMatch(/cohort|\bspaces?\b/iu);
    expect(
      screen.getByRole("link", { name: "Add Tuesdays to your calendar" }),
    ).toHaveAttribute("href", "/tuesdays/calendar.ics");
  });

  it("preselects the group a link asked for", async () => {
    vi.stubEnv("COHORT_INTEREST_ENABLED", "true");
    render(
      await TuesdayNightsPage({
        searchParams: Promise.resolve({ group: "business" }),
      }),
    );

    expect(
      screen.getByRole("checkbox", { name: "Business leaders" }),
    ).toBeChecked();
  });
});
