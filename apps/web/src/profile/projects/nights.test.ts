import { describe, expect, it } from "vitest";

import { draftMissing, draftStartsAt, blankNight, parseNight } from "./nights";

// A Wednesday.
const TODAY = "2026-12-09";

describe("reading a night from the bar", () => {
  it("reads a name, a day, a time and a place", () => {
    expect(parseNight("Demo night Thu 7pm at 469 Franklin", TODAY)).toEqual({
      title: "Demo night",
      day: "2026-12-10",
      time: "19:00",
      place: "469 Franklin",
    });
  });

  it("reads dates, tonight and a time said after 'at'", () => {
    expect(parseNight("hack night tonight at 6:30pm", TODAY)).toMatchObject({
      title: "Hack night",
      day: TODAY,
      time: "18:30",
      place: "",
    });
    expect(
      parseNight("Host a pitch night Dec 17 7pm @ Seneca One", TODAY),
    ).toMatchObject({
      title: "Pitch night",
      day: "2026-12-17",
      place: "Seneca One",
    });
    expect(
      parseNight("Build night on 1/6 at 6pm at 469 Franklin", TODAY),
    ).toMatchObject({
      day: "2027-01-06",
      time: "18:00",
      place: "469 Franklin",
    });
  });

  it("leaves an idea alone unless it says both a day and a time", () => {
    expect(parseNight("A 7pm reminder app for parents", TODAY)).toBeNull();
    expect(parseNight("Demo night on Thursday", TODAY)).toBeNull();
    expect(parseNight("github.com/me/thing", TODAY)).toBeNull();
  });
});

describe("a draft night", () => {
  it("starts at Buffalo's wall clock and says what it still needs", () => {
    expect(draftStartsAt({ day: "2026-12-10", time: "19:00" })).toBe(
      "2026-12-11T00:00:00.000Z",
    );
    const draft = { ...blankNight("n1", "Dana"), title: "Demo night" };
    expect(draftMissing(draft)).toBe("Pick a day and a time.");
    expect(
      draftMissing({
        ...draft,
        day: "2026-12-10",
        time: "19:00",
        place: "469 Franklin",
        description: "Five-minute demos.",
      }),
    ).toBeNull();
  });
});
