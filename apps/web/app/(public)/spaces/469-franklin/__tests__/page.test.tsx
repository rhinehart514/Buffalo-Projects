import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import FranklinSpacePage, { metadata } from "../page";

describe("FranklinSpacePage", () => {
  it("states the planned relationship and keeps operating authority with 469 Franklin", () => {
    render(<FranklinSpacePage />);

    expect(
      screen.getByRole("heading", { name: "Buffalo Projects at 469 Franklin" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Planned Space")).toBeInTheDocument();
    expect(
      screen.getByText(
        /469 Franklin remains independently owned and operated/i,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /Buffalo Projects does not own or operate the building/i,
      ),
    ).toBeInTheDocument();
  });

  it("explains the technology Buffalo Projects intends to provide without claiming an active Session", () => {
    render(<FranklinSpacePage />);

    expect(
      screen.getByRole("heading", {
        name: "Technology that helps the room work.",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/finding useful local opportunities/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/preparing work and next steps/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/preserving enough context to continue/i),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("heading", { name: "No active Sessions yet." }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/upcoming session/i)).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /book|reserve/i }),
    ).not.toBeInTheDocument();
  });

  it("names what must be confirmed and offers truthful routes forward", () => {
    render(<FranklinSpacePage />);

    expect(
      screen.getByRole("heading", { name: "What still has to be confirmed." }),
    ).toBeInTheDocument();
    expect(screen.getByText(/schedule and availability/i)).toBeInTheDocument();
    expect(screen.getByText(/capacity and accessibility/i)).toBeInTheDocument();
    expect(
      screen.getByText(/safety, conduct, and cancellation/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", {
        name: "Register interest in the working room",
      }),
    ).toHaveAttribute("href", "/open-cohort");
    expect(
      screen.getByRole("link", { name: "Browse all events" }),
    ).toHaveAttribute("href", "/events");
  });

  it("publishes planned-detail metadata", () => {
    expect(metadata.title).toEqual({
      absolute: "Buffalo Projects at 469 Franklin",
    });
    expect(metadata.alternates).toEqual({
      canonical: "https://buffaloprojects.com/spaces/469-franklin",
    });
    expect(metadata.description).toMatch(/planned flagship Space/i);
  });
});
