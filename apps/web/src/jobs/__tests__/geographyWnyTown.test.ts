import "@/jobs/collectors/testRobots";

import { describe, expect, it } from "vitest";

import { isWnyLocationText } from "../geography";

describe("isWnyLocationText for listed WNY municipalities", () => {
  it("accepts a listed WNY town when the posting says New York", () => {
    expect(isWnyLocationText("Jamestown, NY")).toBe(true);
    expect(isWnyLocationText("Salamanca, New York")).toBe(true);
  });

  it("keeps same-named towns elsewhere out", () => {
    expect(isWnyLocationText("Jamestown, ND")).toBe(false);
    expect(isWnyLocationText("Youngstown, OH")).toBe(false);
    expect(isWnyLocationText("Jamestown")).toBe(false);
  });
});
