import { describe, expect, it } from "vitest";

import {
  doorDay,
  insideLabel,
  nextDoorSentence,
  seasonDoorDates,
  seasonNow,
} from "./handoff";

describe("the card in the workspace", () => {
  it("has a door for each release day and one for Jan 5", () => {
    const dates = seasonDoorDates();
    expect(dates).toHaveLength(16);
    expect(dates[0]).toBe("2026-12-18");
    expect(dates.at(-2)).toBe("2027-01-01");
    expect(dates.at(-1)).toBe("2027-01-05");
  });

  it("before Day 1 says when the first door opens and lists nothing", () => {
    const now = seasonNow("2026-12-17");
    expect(now.open).toBeNull();
    expect(insideLabel(now)).toBe("Behind Door 18 · Opens tomorrow");
    expect(nextDoorSentence(now)).toBe("The first opens tomorrow, Fri Dec 18.");
  });

  it("once a door is live, names it open and the next one by when it opens", () => {
    const now = seasonNow("2026-12-19");
    expect(now.open?.date).toBe("2026-12-18");
    expect(insideLabel(now)).toBe("Behind Door 18 · Open now");
    expect(now.next?.number).toBe(21);
    expect(nextDoorSentence(now)).toBe("Door 21 opens on Mon Dec 21.");
    expect(nextDoorSentence(seasonNow("2026-12-20"))).toBe(
      "Door 21 opens tomorrow.",
    );
  });

  it("stays offered through Jan 5 and not after", () => {
    expect(seasonNow("2027-01-05").showing).toBe(true);
    expect(seasonNow("2027-01-06").showing).toBe(false);
  });

  it("writes a door's day the way the card does", () => {
    expect(doorDay("2026-12-17")).toBe("Thu Dec 17");
  });
});
