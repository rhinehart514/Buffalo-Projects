import { describe, expect, it } from "vitest";

import { readFundingAnswers } from "./naturalAnswers";

function placeOf(place: string) {
  const read = readFundingAnswers({ place });
  return read.ok ? read.answers.place : null;
}

describe("natural funding answers", () => {
  it("reads outside-the-state phrases as outside New York, not as New York", () => {
    expect(placeOf("outside New York")).toBe("outside-ny");
    expect(placeOf("outside of NY")).toBe("outside-ny");
    expect(placeOf("Toronto")).toBe("outside-ny");
  });

  it("still reads New York places", () => {
    expect(placeOf("Buffalo")).toBe("buffalo-city");
    expect(placeOf("Rochester, NY")).toBe("other-ny");
    expect(placeOf("Amherst")).toBe("erie");
  });

  const ageOf = (age: string | number) => {
    const read = readFundingAnswers({ age });
    return read.ok ? read.answers.age : null;
  };

  it.each([
    [18, "under-4y"],
    ["18 months", "under-4y"],
    ["18m", "under-4y"],
    ["2-4 years", "under-4y"],
    ["2 to 5 years", "under-4y"],
    ["3 to 6 months", "under-6m"],
    ["4 to 6 years", "4y-plus"],
    ["6 weeks", "under-6m"],
    ["30 days", "under-6m"],
    ["2 years", "under-4y"],
    ["2years", "under-4y"],
    ["3 and a half years", "under-4y"],
    ["5 yrs", "4y-plus"],
    ["less than 6 months", "under-6m"],
    ["under 4 years", "under-4y"],
    ["over 4 years", "4y-plus"],
    ["not started", "not-started"],
  ])("reads an age of %s as %s", (age, expected) => {
    expect(ageOf(age)).toBe(expected);
  });

  it("asks again for a year instead of counting it as months", () => {
    expect(readFundingAnswers({ age: "since 2023" })).toMatchObject({
      ok: false,
      error: expect.stringContaining("months"),
    });
  });

  it("keeps an amount someone is under below the line it names", () => {
    expect(
      readFundingAnswers({ team: "fewer than 10 people", raised: "under $2M" }),
    ).toMatchObject({ ok: true, answers: { team: "6-9", raised: "under-2m" } });
    expect(
      readFundingAnswers({ team: "4 people", raised: "$2 million" }),
    ).toMatchObject({
      ok: true,
      answers: { team: "up-to-5", raised: "2m-plus" },
    });
  });
});
