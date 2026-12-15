import { act, render } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { checkedAgo, CheckedAgo } from "./CheckedAgo";
import { SourceStamp } from "./PageHead";

const at = new Date("2026-12-15T12:17:00Z"); // 7:17 AM in Buffalo

describe("checkedAgo", () => {
  it("says how long ago in words a person reads", () => {
    const now = at.getTime();
    expect(checkedAgo(at, now + 20_000)).toBe("just now");
    expect(checkedAgo(at, now + 60_000)).toBe("1 minute ago");
    expect(checkedAgo(at, now + 12 * 60_000)).toBe("12 minutes ago");
    expect(checkedAgo(at, now + 2 * 3_600_000 + 5)).toBe("2 hours ago");
    // 7:17 AM Dec 15 to 9 AM Dec 16 in Buffalo is the next day.
    expect(checkedAgo(at, Date.parse("2026-12-16T14:00:00Z"))).toBe(
      "yesterday",
    );
  });

  it("counts a day-only check in Buffalo days", () => {
    const day = new Date("2026-12-07T12:00:00Z");
    expect(checkedAgo(day, Date.parse("2026-12-15T14:00:00Z"), true)).toBe(
      "8 days ago",
    );
    expect(checkedAgo(day, Date.parse("2026-12-07T23:00:00Z"), true)).toBe(
      "today",
    );
  });
});

describe("CheckedAgo", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("prints nothing on the server, so a cached page hydrates as built", () => {
    expect(
      renderToString(
        <SourceStamp
          from="180 employers’ postings"
          checkedAt={at.toISOString()}
        />,
      ),
    ).not.toMatch(/ago/u);
  });

  it("adds the ago after mount and moves it on the minute boundary", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    vi.setSystemTime(new Date("2026-12-15T12:47:30Z"));
    const { container } = render(<CheckedAgo at={at.toISOString()} />);
    expect(container.textContent).toBe(", 30 minutes ago");
    act(() => {
      vi.advanceTimersByTime(29_000);
    });
    expect(container.textContent).toBe(", 30 minutes ago");
    act(() => {
      vi.advanceTimersByTime(1_100);
    });
    expect(container.textContent).toBe(", 31 minutes ago");
  });
});
