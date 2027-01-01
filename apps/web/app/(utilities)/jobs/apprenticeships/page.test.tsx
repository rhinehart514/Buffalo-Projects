import { render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import ApprenticeshipsPage from "./page";

afterEach(() => vi.useRealTimers());

const row = (title: string) =>
  within(screen.getByRole("link", { name: title }).closest("li")!);

it("names the trade behind every pay figure", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2027-01-01T17:00:00Z"));
  render(await ApprenticeshipsPage());

  // One program, trades that pay differently: each has its own figure.
  const painter = row("Painter, drywall finisher or glazier");
  expect(
    painter.getByText(/^Painters, Construction.*\$[\d,]+ median pay/iu),
  ).toBeInTheDocument();
  expect(
    painter.getByText(/^Glaziers: \$[\d,]+ median pay/iu),
  ).toBeInTheDocument();

  // A program named for something else says whose pay it is.
  expect(
    row("Pile driver and dock builder").getByText(
      /^Carpenters: \$[\d,]+ median pay/iu,
    ),
  ).toBeInTheDocument();
});
