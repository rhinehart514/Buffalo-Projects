import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import {
  ApplyByTile,
  daysUntil,
  deadlineDay,
  PostingSays,
  postingQuotes,
  quoteWords,
} from "./postingSays";

import type { JobFacts } from "@/jobs/schema";

type QuotedFacts = Pick<JobFacts, "pay" | "workMode" | "licenses" | "benefits">;

const PAY_QUOTE = "Pay: $21.50 - $24.00 per hour";
const BENEFITS_QUOTE = "We offer medical, dental and vision coverage";

const FACTS: QuotedFacts = {
  pay: {
    value: { min: 21.5, max: 24, period: "hour", currency: "USD" },
    quote: PAY_QUOTE,
    origin: "description",
  },
  workMode: {
    value: "hybrid",
    quote: "Hybrid: 3 days in the office",
    origin: "description",
  },
  licenses: [
    {
      value: "rn",
      quote: "Current NYS RN license required",
      origin: "description",
    },
  ],
  benefits: [
    { value: "health", quote: BENEFITS_QUOTE, origin: "description" },
    { value: "dental", quote: BENEFITS_QUOTE, origin: "description" },
    { value: "vision", quote: BENEFITS_QUOTE, origin: "description" },
  ],
};

const NO_FACTS: QuotedFacts = {
  pay: null,
  workMode: null,
  licenses: [],
  benefits: [],
};

describe("What the posting says", () => {
  it("quotes each line once, verbatim, under what it states", () => {
    expect(postingQuotes(FACTS, true)).toEqual([
      { labels: ["Pay"], quote: PAY_QUOTE },
      { labels: ["Work mode"], quote: "Hybrid: 3 days in the office" },
      { labels: ["RN license"], quote: "Current NYS RN license required" },
      {
        labels: ["Health insurance", "Dental", "Vision"],
        quote: BENEFITS_QUOTE,
      },
    ]);
  });

  it("keeps the words and drops the Markdown around them", () => {
    expect(
      quoteWords(
        "**Compensation and perks:**\n\n*   Hourly wage of $19.00 - 21.00 + equity",
      ),
    ).toBe("Compensation and perks: Hourly wage of $19.00 - 21.00 + equity");
  });

  it("never quotes pay the page does not show as the employer's", () => {
    expect(
      postingQuotes(FACTS, false).some(({ labels }) => labels.includes("Pay")),
    ).toBe(false);
  });

  it("skips a fact that came from a hiring-system field without words", () => {
    expect(
      postingQuotes(
        {
          ...NO_FACTS,
          workMode: { value: "remote", quote: null, origin: "source-field" },
        },
        true,
      ),
    ).toEqual([]);
  });

  it("renders the quotes in a section, and nothing when there are none", () => {
    const { container, rerender } = render(
      <PostingSays quotes={postingQuotes(FACTS, true)} />,
    );
    expect(
      screen.getByRole("heading", { name: "What the posting says" }),
    ).toBeInTheDocument();
    expect(screen.getByText(`“${PAY_QUOTE}”`)).toBeInTheDocument();
    expect(
      screen.getByText("Health insurance, Dental, Vision"),
    ).toBeInTheDocument();

    rerender(<PostingSays quotes={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("the apply-by tile", () => {
  it("reads a deadline's Buffalo day from a date or a zoned time", () => {
    expect(deadlineDay("2026-12-23")).toBe("2026-12-23");
    // 03:00 UTC on the 24th is still the 23rd in Buffalo.
    expect(deadlineDay("2026-12-24T03:00:00Z")).toBe("2026-12-23");
    expect(deadlineDay("Open until filled")).toBeNull();
    expect(deadlineDay(null)).toBeNull();
  });

  it("counts whole days from today and stops once the day passed", () => {
    expect(daysUntil("2026-12-23", "2026-12-10")).toBe(13);
    expect(daysUntil("2026-12-10", "2026-12-10")).toBe(0);
    expect(daysUntil("2026-12-09", "2026-12-10")).toBeNull();
  });

  it("shows the days left, the day and where it closes", () => {
    const { container } = render(
      <ApplyByTile
        deadline="2026-12-23"
        closesAt="statejobs.ny.gov"
        today="2026-12-10"
      />,
    );
    const tile = container.querySelector('[data-slot="deadline-tile"]');
    expect(tile).toHaveTextContent("13");
    expect(tile).toHaveTextContent("apply by Dec 23");
    expect(tile).toHaveTextContent("Closes on statejobs.ny.gov");
  });

  it("shows nothing for a passed or rolling deadline", () => {
    const passed = render(
      <ApplyByTile deadline="2026-12-01" closesAt={null} today="2026-12-10" />,
    );
    expect(passed.container).toBeEmptyDOMElement();
    passed.unmount();
    const rolling = render(
      <ApplyByTile deadline="Rolling" closesAt={null} today="2026-12-10" />,
    );
    expect(rolling.container).toBeEmptyDOMElement();
  });
});
