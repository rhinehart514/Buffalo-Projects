import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { NextNightDate } from "./NextNightDate";

describe("NextNightDate", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("names the coming Tuesday once a night has passed", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-10-14T12:00:00-04:00"));
    const { container } = render(
      <p>
        Free.
        <NextNightDate />
      </p>,
    );
    expect(container).toHaveTextContent("Free. Next one: Tuesday, October 20.");
  });

  it("says tonight on the night itself", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-10-20T10:00:00-04:00"));
    const { container } = render(<NextNightDate />);
    expect(container).toHaveTextContent("Next one: tonight, 6–9 pm.");
  });
});
