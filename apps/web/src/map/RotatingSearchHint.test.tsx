import { act, render, screen, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RotatingSearchHint } from "./RotatingSearchHint";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("RotatingSearchHint", () => {
  it("rotates idle hints and stops while the search is in use", async () => {
    vi.useFakeTimers();
    const { rerender } = render(<RotatingSearchHint active />);
    expect(screen.getByText("Search Buffalo")).toBeInTheDocument();
    await act(() => vi.advanceTimersByTime(5000));
    expect(screen.getByText("Try Buffalo Projects MCP")).toBeInTheDocument();
    rerender(<RotatingSearchHint active={false} />);
    expect(screen.queryByText("Try Buffalo Projects MCP")).toBeNull();
    await act(() => vi.advanceTimersByTime(10000));
    rerender(<RotatingSearchHint active />);
    expect(screen.getByText("Try Buffalo Projects MCP")).toBeInTheDocument();
  });
  it("keeps the initial prompt static for reduced motion", async () => {
    vi.useFakeTimers();
    vi.spyOn(window, "matchMedia").mockReturnValue({
      matches: true,
    } as MediaQueryList);
    render(<RotatingSearchHint active />);
    await act(() => vi.advanceTimersByTime(15000));
    expect(screen.getByText("Search Buffalo")).toBeInTheDocument();
  });
});
