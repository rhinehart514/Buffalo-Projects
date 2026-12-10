import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { EventMonths, eventMonthSlots } from "./EventMonths";

const month = (key: string, past = 0, upcoming = 0) => ({
  month: key,
  past,
  upcoming,
});

describe("events by month", () => {
  it("drops quiet months at the ends and folds a quiet run into one gap", () => {
    expect(
      eventMonthSlots([
        month("2025-10"),
        month("2025-11", 2),
        month("2025-12"),
        month("2026-01", 1),
        month("2026-02"),
        month("2026-03"),
        month("2026-04", 0, 1),
        month("2026-05"),
      ]),
    ).toEqual([
      { kind: "month", month: month("2025-11", 2) },
      { kind: "month", month: month("2025-12") },
      { kind: "month", month: month("2026-01", 1) },
      { kind: "gap", from: "2026-02", months: 2 },
      { kind: "month", month: month("2026-04", 0, 1) },
    ]);
  });

  it("names only months with events, and never says 'record'", () => {
    render(
      <EventMonths
        months={[
          month("2025-12", 3),
          month("2026-01"),
          month("2026-02"),
          month("2026-03", 0, 2),
        ]}
      />,
    );
    expect(screen.getByText("Events by month")).toBeInTheDocument();
    expect(screen.queryByText(/record/u)).toBeNull();
    expect(screen.queryByText(/none/u)).toBeNull();
    expect(
      screen.getByText(/December 2025: 3 past events/u),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/March 2026: 2 events listed/u),
    ).toBeInTheDocument();
  });
});
