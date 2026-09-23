import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/font/google", () => ({
  Libre_Franklin: () => ({ className: "franklin", variable: "font-franklin" }),
}));

import { ESSAY, isBeat } from "../essay";
import EssayPage, { metadata } from "../page";

describe("EssayPage", () => {
  it("publishes the essay in full, in order", () => {
    render(<EssayPage />);
    expect(
      screen.getByRole("heading", { level: 1, name: ESSAY.title }),
    ).toBeInTheDocument();
    // Some paragraphs split words into spans for motion; match the whole
    // paragraph text so the essay is still verbatim.
    const rendered = ESSAY.paragraphs.map((paragraph) =>
      screen.getByText(
        (_, element) =>
          element?.tagName === "P" && element.textContent === paragraph,
      ),
    );
    for (let index = 1; index < rendered.length; index += 1) {
      const previous = rendered[index - 1]!;
      expect(
        previous.compareDocumentPosition(rendered[index]!) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    }
  });

  it("sets short lines as beats and hides the repeated pull quote", () => {
    expect(isBeat("That mattered.")).toBe(true);
    expect(isBeat(ESSAY.paragraphs[0])).toBe(false);
    render(<EssayPage />);
    // The pull quote and its Monday-to-Wednesday tiles repeat the text, so
    // assistive tech skips them.
    const quote = screen.getByText(ESSAY.pullQuote);
    expect(quote.closest("[aria-hidden='true']")).not.toBeNull();
  });

  it("ends by inviting the reader to join the October 13 cohort", () => {
    vi.setSystemTime(new Date("2026-09-23T16:00:00Z"));
    render(<EssayPage />);
    expect(
      screen.getByRole("heading", { level: 2, name: "Come build something." }),
    ).toBeInTheDocument();
    expect(screen.getByText("Tuesday, October 13")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Join the cohort" }),
    ).toHaveAttribute("href", "/cohorts/interest");
    expect(
      screen.getByRole("link", { name: "See every Tuesday" }),
    ).toHaveAttribute("href", "/cohorts/october-13");
    expect(metadata.alternates?.canonical).toBe(
      "https://buffaloprojects.com/cohorts/october-13/why",
    );
    vi.useRealTimers();
  });
});
