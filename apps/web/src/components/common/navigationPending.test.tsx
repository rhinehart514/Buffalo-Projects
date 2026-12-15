import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  holdNavigation,
  useNavigationPending,
  useReportPending,
} from "./navigationPending";

import { NextRouterFrame } from "@/test/NextRouterFrame";

function Signal() {
  return <p>{useNavigationPending() ? "loading" : "still"}</p>;
}

function Reporter({ on }: { on: boolean }) {
  useReportPending(on);
  return null;
}

function Page({
  pathname,
  reporter,
}: {
  pathname: string;
  reporter: boolean | null;
}) {
  return (
    <NextRouterFrame pathname={pathname}>
      <Signal />
      {reporter === null ? null : <Reporter on={reporter} />}
    </NextRouterFrame>
  );
}

afterEach(() => {
  vi.useRealTimers();
});

describe("navigation pending", () => {
  it("shows while a move is pending and stops when it ends", () => {
    const { rerender } = render(<Page pathname="/events" reporter={false} />);
    expect(screen.getByText("still")).toBeInTheDocument();
    rerender(<Page pathname="/events" reporter />);
    expect(screen.getByText("loading")).toBeInTheDocument();
    rerender(<Page pathname="/events" reporter={false} />);
    expect(screen.getByText("still")).toBeInTheDocument();
  });

  it("holds a move whose link left until the page arrives", () => {
    const { rerender } = render(<Page pathname="/events" reporter={null} />);
    // The phone menu closes as the place is tapped: only the hold is left.
    act(() => holdNavigation("/jobs"));
    expect(screen.getByText("loading")).toBeInTheDocument();
    rerender(<Page pathname="/jobs" reporter={null} />);
    expect(screen.getByText("still")).toBeInTheDocument();
  });

  it("holds nothing for a move to the page already open", () => {
    render(<Page pathname="/" reporter={null} />);
    act(() => holdNavigation(window.location.href));
    expect(screen.getByText("still")).toBeInTheDocument();
  });

  it("lets go of a held move that never arrives", () => {
    vi.useFakeTimers();
    render(<Page pathname="/events" reporter={null} />);
    act(() => holdNavigation("/jobs"));
    expect(screen.getByText("loading")).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(8000);
    });
    expect(screen.getByText("still")).toBeInTheDocument();
  });
});
