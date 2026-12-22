import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import {
  ApplyByTile,
  daysUntil,
  deadlineDay,
  factRows,
  payQuote,
  quoteWords,
  skillsBeyondLicenses,
} from "./postingSays";

import type { JobSkill } from "@/jobs/schema";

const LICENSE_QUOTE = "Current NYS RN license required";

function rows(facts: Parameters<typeof factRows>[0]) {
  return render(
    <dl>
      {factRows(facts).map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>,
  );
}

describe("the facts table", () => {
  it("quotes each line once, under the first fact it states", () => {
    rows([
      {
        label: "Benefits",
        value: "Dental, Vision",
        quotes: ["Dental and vision", "Dental and vision"],
      },
      {
        label: "Work mode",
        value: "Hybrid",
        quotes: ["dental and vision", null],
      },
      { label: "Shift", value: "Nights", quotes: ["Nights"] },
    ]);
    expect(screen.getAllByText("“Dental and vision”")).toHaveLength(1);
    expect(screen.getAllByRole("blockquote")).toHaveLength(1);
  });

  it("lets the words stand alone, and drops a fact with neither", () => {
    rows([
      { label: "Pay", value: null, quotes: ["$21.50 an hour"] },
      { label: "Education", value: null, quotes: [null] },
    ]);
    expect(screen.getByText("“$21.50 an hour”")).toBeInTheDocument();
    expect(screen.queryByText("Education")).not.toBeInTheDocument();
  });

  it("keeps the words and drops the Markdown around them", () => {
    expect(
      quoteWords(
        "**Compensation and perks:**\n\n*   Hourly wage of $19.00 - 21.00 + equity",
      ),
    ).toBe("Compensation and perks: Hourly wage of $19.00 - 21.00 + equity");
  });

  it("quotes only the lines of a pay passage that carry an amount", () => {
    expect(payQuote("Our team is growing\nPay: $21.50 per hour")).toBe(
      "Pay: $21.50 per hour",
    );
    expect(payQuote("Competitive pay")).toBe("Competitive pay");
    expect(payQuote(null)).toBeNull();
  });

  it("leaves out skills that only echo the required license", () => {
    const skill = (value: string, quote: string): JobSkill => ({
      value,
      requirement: "required",
      quote,
    });
    expect(
      skillsBeyondLicenses({
        licenses: [
          { value: "rn", quote: LICENSE_QUOTE, origin: "description" },
        ],
        skills: [
          skill("nursing", `* ${LICENSE_QUOTE}`),
          skill("excel", "Comfortable in Excel"),
        ],
      }).map(({ value }) => value),
    ).toEqual(["excel"]);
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
