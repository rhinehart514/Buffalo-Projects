import { PAY_PERIODS } from "@buffalo/schema";
import { describe, expect, it, vi } from "vitest";

import {
  formatBoundedPay,
  formatPay,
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

describe("pay formatters", () => {
  /** What `formatPay` wrote when it built a formatter for every amount. */
  function freshAmount(value: number, currency: string, digits: number) {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(value);
  }

  it("builds one per currency and precision, however many jobs there are", () => {
    const built = vi.spyOn(Intl, "NumberFormat");
    try {
      for (let index = 0; index < 500; index += 1) {
        for (const currency of ["USD", "CAD", null, "ZZZ", `bad-${index}`]) {
          formatPay({ min: 20 + index, max: null, period: "hour", currency });
          formatPay({ min: 20.5, max: 30 + index, period: "hour", currency });
        }
      }
      // US and Canadian dollars, each with and without cents. A code that is
      // not a currency reads as US dollars, so it can never add one.
      expect(built.mock.calls.length).toBeLessThanOrEqual(4);
    } finally {
      built.mockRestore();
    }
  });

  it("writes what a new formatter would, whichever was used last", () => {
    for (const [currency, code] of [
      ["USD", "USD"],
      ["CAD", "CAD"],
      ["JPY", "JPY"],
      [null, "USD"],
      ["ZZZ", "USD"],
      ["USD", "USD"],
    ] as const) {
      const pay = { period: "year", currency } as const;
      expect(formatPay({ ...pay, min: 1250, max: 74193 })).toBe(
        `${freshAmount(1250, code, 0)}–${freshAmount(74193, code, 0)} a year`,
      );
      expect(formatPay({ ...pay, min: 16.5, max: 18 })).toBe(
        `${freshAmount(16.5, code, 2)}–${freshAmount(18, code, 2)} a year`,
      );
    }
  });
});
