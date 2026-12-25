import { describe, expect, it } from "vitest";

import { cardTime, runDays, stackTime, startsIn } from "./weekWords";

const days = ["Wed", "Thu", "Fri", "Sat"].map((weekday, index) => ({
  weekday,
  date: `2026-12-${String(9 + index).padStart(2, "0")}`,
}));

describe("the week's words", () => {
  it("says a card's hours once per half of the day", () => {
    expect(cardTime({ start: 1080, end: 1200 })).toBe("6–8 PM");
    expect(cardTime({ start: 660, end: 780 })).toBe("11 AM–1 PM");
    expect(cardTime({ start: 1140, end: null })).toBe("7 PM");
    expect(cardTime({ start: null, end: null })).toBe("All day");
  });

  it("says when a pile starts, first to last", () => {
    const pile = (...starts: (number | null)[]) =>
      stackTime({ cards: starts.map((start) => ({ start })) });
    expect(pile(960, 600, null)).toBe("10 AM–4 PM");
    expect(pile(600, 600)).toBe("10 AM");
    expect(pile(null)).toBe("All day");
  });

  it("names days in a row, and counts the rest", () => {
    expect(runDays(["2026-12-09", "2026-12-10", "2026-12-11"], days)).toBe(
      "Wed–Fri",
    );
    expect(runDays(["2026-12-09", "2026-12-11"], days)).toBe("2 days");
  });

  it("counts down in minutes, then hours", () => {
    expect(startsIn(0)).toBe("Starts in 1 min");
    expect(startsIn(59)).toBe("Starts in 59 min");
    expect(startsIn(100)).toBe("Starts in 2 hr");
  });
});
