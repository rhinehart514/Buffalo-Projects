import { render, screen } from "@testing-library/react";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { describe, expect, it } from "vitest";

import { FederalCalls } from "./FederalCalls";

const calls = Array.from({ length: 7 }, (_, i) => ({
  id: `call-${i}`,
  title: i === 6 ? "Robotics SBIR" : `Energy STTR ${i}`,
  url: `https://www.grants.gov/search-results-detail/${i}`,
  closes: "Closes Apr 5, 2027",
  detail: "Fixture Agency",
}));

const titles = () =>
  screen
    .getAllByRole("link")
    .map((link) => link.textContent)
    .filter((text) => /SBIR|STTR/u.test(text ?? ""));

function renderAt(searchParams: string) {
  render(<FederalCalls calls={calls} />, {
    wrapper: ({ children }) => (
      <NuqsTestingAdapter searchParams={searchParams}>
        {children}
      </NuqsTestingAdapter>
    ),
  });
}

describe("FederalCalls", () => {
  it("shows five, with the rest a link away", () => {
    renderAt("");
    expect(titles()).toHaveLength(5);
    expect(
      screen.getByRole("link", { name: /every open call on Grants.gov/u }),
    ).toBeInTheDocument();
  });

  it("follows the page's search", () => {
    renderAt("?q=robotics");
    expect(titles()).toHaveLength(1);
    expect(titles()[0]).toContain("Robotics SBIR");
  });
});
