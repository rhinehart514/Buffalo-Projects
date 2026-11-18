import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { Empty } from "./Empty";

describe("Empty", () => {
  it("leads an empty place with its next step", () => {
    render(
      <Empty
        title="Nothing saved yet"
        description="Save a result from the Map."
        action={{ label: "Open the Map", href: "/" }}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Nothing saved yet" }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Open the Map" })).toHaveAttribute(
      "href",
      "/",
    );
    expect(
      screen.getByText("Nothing saved yet").closest('[data-slot="empty"]'),
    ).toHaveAttribute("data-variant", "nothing-yet");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("says a gated place is gated without announcing an error", () => {
    render(<Empty variant="gated" title="Only the owner can publish this" />);

    expect(
      screen
        .getByText("Only the owner can publish this")
        .closest('[data-slot="empty"]'),
    ).toHaveAttribute("data-variant", "gated");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("announces an inline error and keeps its retry", () => {
    const retry = vi.fn();
    render(
      <Empty
        variant="error"
        title="Could not load events"
        action={<button onClick={retry}>Retry</button>}
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Could not load events",
    );
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(retry).toHaveBeenCalledOnce();
  });

  it("fills a route's error boundary with a reference and a retry", () => {
    const retry = vi.fn();
    const error = Object.assign(new Error("boom"), { digest: "abc123" });
    render(
      <Empty
        variant="error"
        page
        error={error}
        onRetry={retry}
        title="Couldn't load projects"
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Couldn't load projects",
    );
    expect(screen.getByText("Error reference: abc123")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledOnce();
  });
});
