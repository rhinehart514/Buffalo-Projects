import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import OpenCohortPage from "./page";

describe("Open Cohort availability", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("shows the closure and omits signup inputs when intake is disabled", async () => {
    vi.stubEnv("COHORT_INTEREST_ENABLED", "false");
    render(await OpenCohortPage({ searchParams: Promise.resolve({}) }));

    expect(
      screen.getByRole("heading", {
        name: "Signup is temporarily unavailable.",
      }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Explore the Buffalo map" }),
    ).toHaveAttribute("href", "/");
  });

  it("keeps registration available when intake is enabled", async () => {
    vi.stubEnv("COHORT_INTEREST_ENABLED", "true");
    render(await OpenCohortPage({ searchParams: Promise.resolve({}) }));

    expect(
      screen.getByRole("heading", {
        name: "Which cohort interests you?",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Sign up with email" }),
    ).toBeInTheDocument();
  });
});
