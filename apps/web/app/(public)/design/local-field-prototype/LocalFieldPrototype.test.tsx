import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import {
  LocalFieldPrototype,
  type LocalFieldItem,
} from "./LocalFieldPrototype";

const items: LocalFieldItem[] = [
  {
    id: "job-1",
    kind: "job",
    title: "A local job",
    organization: "Local employer",
    location: "Buffalo, NY",
    known: ["Buffalo, NY", "$70,000/year"],
    unknown: "Deadline not published",
    sourceName: "Official source",
    sourceUrl: "https://example.com/job",
    marker: { x: 56, y: 42 },
  },
  {
    id: "event-1",
    kind: "event",
    title: "A local event",
    organization: "Hosted by Local host",
    location: "External event",
    known: ["Tomorrow", "Buffalo"],
    unknown: "Availability may change",
    sourceName: "Local host",
    sourceUrl: "https://example.com/event",
    marker: { x: 69, y: 59 },
  },
];

describe("LocalFieldPrototype", () => {
  it("filters the field, updates the inspector, and saves the selected item", async () => {
    const user = userEvent.setup();
    render(<LocalFieldPrototype items={items} />);

    expect(screen.getAllByText("A local job").length).toBeGreaterThan(0);

    await user.click(screen.getByRole("button", { name: "Events" }));
    expect(screen.getByText("Upcoming events")).toBeInTheDocument();
    expect(screen.queryByText("A local job")).not.toBeInTheDocument();
    expect(screen.getAllByText("A local event").length).toBeGreaterThan(0);

    await user.click(screen.getByRole("button", { name: "Save for later" }));
    expect(screen.getByRole("button", { name: "Saved" })).toBeInTheDocument();
  });
});
