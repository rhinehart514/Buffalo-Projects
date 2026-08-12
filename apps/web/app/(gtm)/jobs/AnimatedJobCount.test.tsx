import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AnimatedJobCount } from "./AnimatedJobCount";

describe("AnimatedJobCount", () => {
  afterEach(() => vi.restoreAllMocks());

  it("interpolates the displayed number when the value changes", () => {
    let nextFrame: FrameRequestCallback | undefined;
    vi.spyOn(performance, "now").mockReturnValue(0);
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
      nextFrame = callback;
      return 1;
    });
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});

    const { rerender } = render(<AnimatedJobCount value={10} />);
    expect(screen.getByText("10")).toBeVisible();

    rerender(<AnimatedJobCount value={20} />);
    act(() => nextFrame?.(180));
    expect(screen.getByText("19")).toBeVisible();

    act(() => nextFrame?.(360));
    expect(screen.getByText("20")).toBeVisible();
  });
});
