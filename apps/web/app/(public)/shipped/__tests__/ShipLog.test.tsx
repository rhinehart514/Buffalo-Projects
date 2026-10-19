import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ShipLog } from "../ShipLog";

import type { Ship } from "@/shipped/shipLog";

const ship: Ship = {
  id: "a",
  what: "A class review site",
  ask: "Would you trust these reviews?",
  name: "Jacob",
  link: "https://collegeclassreviews.com/",
  author: null,
  week: "2026-10-13",
  createdAt: "2026-10-13T22:40:00.000Z",
  feedback: [
    {
      id: "f1",
      shipId: "a",
      text: "Put the workload score first.",
      name: "Priya",
      createdAt: "2026-10-13T22:50:00.000Z",
    },
  ],
};

describe("ShipLog", () => {
  it("shows a ship with its ask and feedback", () => {
    render(<ShipLog initialShips={[ship]} currentWeek="2026-10-13" />);
    expect(screen.getByText("A class review site")).toBeInTheDocument();
    expect(
      screen.getByText("Would you trust these reviews?"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Put the workload score first."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("textbox", {
        name: "Your feedback on A class review site",
      }),
    ).toBeInTheDocument();
  });

  it("links a profile ship to its author's profile", () => {
    render(
      <ShipLog
        initialShips={[
          { ...ship, id: "b", author: { handle: "jacob", name: "Jacob R" } },
        ]}
        currentWeek="2026-10-13"
      />,
    );
    expect(screen.getByRole("link", { name: "Jacob R" })).toHaveAttribute(
      "href",
      "/b/jacob",
    );
  });
});
