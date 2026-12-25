import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Changelog } from "./Changelog";
import { SidebarShipped } from "./WhatsNew";

describe("the shipped-daily line", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("counts the days in a row while there are any", () => {
    vi.setSystemTime(new Date("2026-12-21T17:00:00Z"));
    render(<SidebarShipped />);
    expect(screen.getByText("SHIPPED DAILY · DAY 2")).toBeInTheDocument();
  });

  it("drops the count once the streak is over", () => {
    vi.setSystemTime(new Date("2027-02-01T17:00:00Z"));
    render(<SidebarShipped />);
    expect(screen.getByText("SHIPPED DAILY")).toBeInTheDocument();
  });
});

describe("the change log", () => {
  it("is headed What’s new once the streak is over, with every change kept", () => {
    render(<Changelog today="2027-02-01" />);
    expect(
      screen.getByRole("heading", { level: 1, name: "What’s new" }),
    ).toBeInTheDocument();
    expect(screen.getByText("The board")).toBeInTheDocument();
    expect(screen.queryByText(/\b0 days?\b/iu)).not.toBeInTheDocument();
  });
});
