import { describe, expect, it } from "vitest";

import { compactPay } from "./compactPay";

describe("compactPay", () => {
  it.each([
    ["$120,000–$205,000 per year", "$120–205K/yr"],
    ["$45,000 - $115,000 per year", "$45–115K/yr"],
    ["$24.50 - $30 per hour", "$24.50–30/hr"],
    ["$18 per hour", "$18/hr"],
    ["$85,500 annually", "$85.5K/yr"],
    ["Competitive", "Competitive"],
  ])("shortens %s", (pay, expected) => {
    expect(compactPay(pay)).toBe(expected);
  });
});
