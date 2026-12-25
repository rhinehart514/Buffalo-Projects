import { expect, it } from "vitest";

import { dayWord } from "./words";

it("says today, yesterday, the weekday within six days, else the date", () => {
  const now = Date.parse("2026-12-14T18:00:00Z");
  expect(dayWord("2026-12-14T14:40:00.000Z", now)).toBe("today");
  expect(dayWord("2026-12-13T14:40:00.000Z", now)).toBe("yesterday");
  expect(dayWord("2026-12-11T14:40:00.000Z", now)).toBe("Friday");
  expect(dayWord("2026-12-03T14:40:00.000Z", now)).toBe("Dec 3");
});
