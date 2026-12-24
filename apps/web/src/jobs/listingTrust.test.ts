import { PAY_PERIODS } from "@buffalo/schema";
import { describe, expect, it } from "vitest";

import {
  formatBoundedPay,
  inEmployerWording,
  postedAsNote,
  readFormattedPay,
  withoutPayNote,
  withoutWordingNote,
} from "./listingTrust";

describe("pay wording", () => {
  it.each(PAY_PERIODS)("reads back what it writes, by the %s", (period) => {
    const pay = { min: 1250.5, max: 1300, period, currency: "USD" };
    expect(readFormattedPay(formatBoundedPay(pay, null))).toEqual({
      bound: null,
      low: "1,250.50",
      high: "1,300.00",
      period,
    });
    for (const bound of ["From", "Up to"] as const) {
      expect(readFormattedPay(formatBoundedPay(pay, bound))).toEqual({
        bound,
        low: bound === "From" ? "1,250.50" : "1,300",
        high: null,
        period,
      });
    }
  });

  it("never reads the employer's own wording as the site's", () => {
    expect(readFormattedPay(inEmployerWording("$24 an hour"))).toBeNull();
    expect(readFormattedPay("$140 - $230 per 6 hr day")).toBeNull();
  });

  it("takes off the notes it adds", () => {
    expect(withoutWordingNote(inEmployerWording("$4,500 a course"))).toBe(
      "$4,500 a course",
    );
    const restated = `200,366 a year ${postedAsNote("hour")}`;
    expect(withoutPayNote(restated)).toBe("200,366 a year");
    expect(withoutWordingNote(restated)).toBe(restated);
  });
});
