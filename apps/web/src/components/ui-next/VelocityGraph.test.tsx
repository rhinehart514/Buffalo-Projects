import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { StatusTag } from "./StatusBadge";
import { VelocityGraph } from "./VelocityGraph";

describe("StatusTag", () => {
  it("renders the telemetry tone with a static dot", () => {
    const { container } = render(<StatusTag tone="live">Live</StatusTag>);
    expect(screen.getByText("Live")).toBeInTheDocument();
    // Static status glyph, never a pulse (doctrine bans pulsing affordances).
    // The dot is now a shape-encoded SVG glyph; tone reads via currentColor
    // (text-success), and the shape — not color alone — carries the state.
    const dot = container.querySelector("span span");
    expect(dot).not.toHaveClass("animate-pulse");
    expect(dot).toHaveClass("text-success");
    expect(dot?.querySelector("svg")).not.toBeNull();
  });

  it("can render machine values in monospace without a dot", () => {
    const { container } = render(
      <StatusTag tone="failed" mono dot={false}>
        404
      </StatusTag>,
    );
    const pill = container.firstChild as HTMLElement;
    expect(pill).toHaveClass("font-mono");
    expect(pill.querySelector("span")).toBeNull();
  });
});

describe("VelocityGraph", () => {
  const data = [
    { date: "2026-05-25", count: 0 },
    { date: "2026-05-26", count: 1 },
    { date: "2026-05-27", count: 4 },
    { date: "2026-05-28", count: 8 },
  ];

  it("renders one cell per day plus weekday-aligned padding", () => {
    const { container } = render(<VelocityGraph data={data} legend={false} />);
    const grid = container.querySelector('[role="img"]') as HTMLElement;
    // 2026-05-25 is a Monday → 1 leading pad cell + 4 day cells.
    expect(grid.children.length).toBe(1 + data.length);
  });

  it("buckets the busiest day to the strongest level", () => {
    render(<VelocityGraph data={data} legend={false} />);
    // 8 entries is the peak → full-strength success cell, surfaced via title.
    expect(screen.getByTitle(/2026-05-28.*8 entries/)).toHaveClass(
      "bg-success",
    );
  });
});
