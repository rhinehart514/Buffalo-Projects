import { describe, expect, it } from "vitest";

import { roleTitleKey } from "./roles";

describe("roleTitleKey", () => {
  it("ignores case and spacing, so repeats of a title share one key", () => {
    expect(roleTitleKey("Acct Rec Biller Collections")).toBe(
      roleTitleKey("  acct rec  biller collections "),
    );
    expect(roleTitleKey("Cook")).not.toBe(roleTitleKey("Cooks"));
  });
});
