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
});
