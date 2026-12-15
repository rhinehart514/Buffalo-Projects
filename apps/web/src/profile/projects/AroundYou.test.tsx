import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { AroundRows } from "./AroundYou";

import type { Around } from "@/profile/projects/around";

const around: Around = {
  night: {
    date: "2026-12-15",
    day: "Tuesday, December 15",
    phase: "today",
    hours: "6–9 pm",
    place: "469 Franklin",
    href: "/tuesday-nights",
  },
  deadlines: [
    {
      id: "reach",
      name: "Reach East Marketing Accelerator",
      organizer: "Reach East (The Exchange at Beverly Gray and The Foundry)",
      amount: "Up to $5,000",
      daysLeft: 31,
      href: "/funding/reach",
    },
    {
      id: "grant",
      name: "Seed Grant",
      organizer: "A Fund (Downtown)",
      amount: null,
      daysLeft: 1,
      href: "/funding/grant",
    },
  ],
  openPrograms: 2,
  mentors: [],
  jobs: null,
};

describe("AroundRows", () => {
  it("says when, what, then what it gives and who runs it, in every row", () => {
    render(<AroundRows around={around} />);
    const rows = screen.getAllByRole("link").map((row) => row.textContent);
    expect(rows).toEqual([
      "TonightTuesday nightFree · 6–9 pm at 469 Franklin, independently operated",
      // The organizer the name already says is not said again.
      "31 daysReach East Marketing AcceleratorUp to $5,000",
      "1 daySeed GrantA Fund",
    ]);
  });
});
