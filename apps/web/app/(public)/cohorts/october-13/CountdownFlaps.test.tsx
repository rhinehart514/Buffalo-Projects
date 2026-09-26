import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CountdownFlaps } from "./CountdownFlaps";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("countdown board", () => {
  it("keeps the full doors-open message on a single-digit date", () => {
    vi.useFakeTimers({
      toFake: [
        "Date",
        "setTimeout",
        "clearTimeout",
        "setInterval",
        "clearInterval",
        "performance",
      ],
    });
    const now = Date.parse("2026-11-03T18:30:00-05:00");
    vi.setSystemTime(now);
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(
          private readonly callback: (
            entries: { isIntersecting: boolean }[],
          ) => void,
        ) {}
        observe() {
          this.callback([{ isIntersecting: true }]);
        }
        disconnect() {}
      },
    );
    const { container } = render(
      <CountdownFlaps
        date="TUE 3 NOV"
        startsAt={now - 60_000}
        endsAt={now + 60_000}
      />,
    );
    expect(container.textContent).toBe("TUE 3 NOV ");
    for (let elapsed = 0; elapsed < 5_000; elapsed += 50) {
      void act(() => vi.advanceTimersByTime(50));
    }
    expect(container.textContent).toBe("DOORS OPEN");
  });
});
