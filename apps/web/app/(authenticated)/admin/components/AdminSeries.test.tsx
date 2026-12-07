import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { AdminSeries, byDateAscending } from "./AdminSeries";

const unit = ["click", "clicks"] as const;

it("says every bar in words and names the peak", () => {
  render(
    <AdminSeries
      points={[
        { label: "Nov 1", value: 0 },
        { label: "Nov 2", value: 3 },
        { label: "Nov 3", value: 1, flagged: true },
      ]}
      unit={unit}
      caption="Clicks per day"
      empty="No clicks."
    />,
  );
  expect(
    screen.getByText("Clicks per day; most in one day: 3 clicks."),
  ).toBeVisible();
  expect(screen.getByText("Nov 3: 1 click, flagged")).toBeInTheDocument();
});

it("says what moves it instead of drawing a flat strip", () => {
  render(
    <AdminSeries
      points={[
        { label: "Nov 1", value: 0 },
        { label: "Nov 2", value: 0 },
      ]}
      unit={unit}
      caption="Clicks per day"
      empty="No clicks yet."
    />,
  );
  expect(screen.getByText("No clicks yet.")).toBeVisible();
  expect(screen.queryByText(/Clicks per day/u)).not.toBeInTheDocument();
});

it("never draws a trend from one point", () => {
  const { container } = render(
    <AdminSeries
      points={[{ label: "Nov 1", value: 4 }]}
      unit={unit}
      caption="Clicks per day"
      empty="No clicks."
    />,
  );
  expect(container).toBeEmptyDOMElement();
});

it("orders a read oldest first", () => {
  expect(
    byDateAscending([{ date: "2026-11-03" }, { date: "2026-11-01" }]).map(
      (row) => row.date,
    ),
  ).toEqual(["2026-11-01", "2026-11-03"]);
});
