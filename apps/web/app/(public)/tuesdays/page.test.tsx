import { cohortInterestSubmissionSchema } from "@buffalo/schema";
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import TuesdayNightsPage from "./page";

import { tuesdayNightsPayload } from "@/components/public/cohort/TuesdayNightsSignup";
import { NextRouterFrame } from "@/test/NextRouterFrame";

const renderPage = async () =>
  render(
    <NextRouterFrame pathname="/tuesdays">
      {await TuesdayNightsPage({ searchParams: Promise.resolve({}) })}
    </NextRouterFrame>,
  );

describe("Tuesday nights", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("says when, where and that nobody needs to sign up, once", async () => {
    vi.stubEnv("COHORT_INTEREST_ENABLED", "true");
    const { container } = await renderPage();

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Tuesday nights at 469 Franklin",
      }),
    ).toBeInTheDocument();
    const text = container.querySelector("article")?.textContent ?? "";
    expect(text).toContain("469 Franklin is independently operated.");
    expect(text).toContain("Free, no sign-up.");
    expect(text.match(/6–9 pm/gu)).toHaveLength(1);
    expect(text).not.toMatch(
      /cohort|\bspaces?\b|register|startup people|business leaders/iu,
    );
    expect(
      screen.getByRole("link", { name: "Add to calendar" }),
    ).toHaveAttribute("href", "/tuesdays/calendar.ics");
  });

  it("asks only for an email, on one line", async () => {
    vi.stubEnv("COHORT_INTEREST_ENABLED", "true");
    await renderPage();

    expect(screen.getAllByRole("textbox")).toHaveLength(1);
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Send me Tuesday nights" }),
    ).toBeInTheDocument();
  });

  it("says sign-up is paused and asks for nothing when intake is off", async () => {
    vi.stubEnv("COHORT_INTEREST_ENABLED", "false");
    await renderPage();

    expect(screen.getByText(/Email sign-up is paused/u)).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("stores the same consented interest, with a group an older link named", () => {
    expect(tuesdayNightsPayload("landing", [])).toEqual({
      communicationConsent: true,
      source: "open_cohorts_landing",
    });
    expect(tuesdayNightsPayload("map", ["business"])).toEqual({
      communicationConsent: true,
      source: "map_search",
      groups: ["business"],
      participation: "in_person",
    });
    const stored = cohortInterestSubmissionSchema.omit({ email: true });
    expect(
      stored.safeParse(tuesdayNightsPayload("map", ["business"])).success,
    ).toBe(true);
  });
});
