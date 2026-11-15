import { describe, expect, it } from "vitest";

import { postedPay } from "./jobsFeed";

describe("postedPay", () => {
  it("says an hourly range the way it was posted", () => {
    expect(
      postedPay({
        min: 18,
        max: 23.08,
        period: "hour",
        provenance: "disclosed",
      }),
    ).toBe("$18–$23.08 an hour");
  });

  it("rounds a yearly range to thousands", () => {
    expect(
      postedPay({
        min: 85800,
        max: 143000,
        period: "year",
        provenance: "disclosed",
      }),
    ).toBe("$86k–$143k a year");
  });

  it("says one figure when the range is one number", () => {
    expect(
      postedPay({ min: 23, max: 23, period: "hour", provenance: "disclosed" }),
    ).toBe("$23 an hour");
  });

  it("shows nothing the employer didn't post", () => {
    expect(
      postedPay({
        min: 50000,
        max: 60000,
        period: "year",
        provenance: "estimated",
      }),
    ).toBeNull();
    expect(postedPay(null)).toBeNull();
  });
});
