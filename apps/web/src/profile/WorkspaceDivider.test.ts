import { describe, expect, it } from "vitest";

import { LIST_WIDTH, clampListWidth } from "./WorkspaceDivider";

describe("clampListWidth", () => {
  it("keeps the list between its limits", () => {
    expect(clampListWidth(10)).toBe(LIST_WIDTH.min);
    expect(clampListWidth(9999)).toBe(LIST_WIDTH.max);
    expect(clampListWidth(300.4)).toBe(300);
  });

  it("starts narrower than the 344px it replaced", () => {
    expect(LIST_WIDTH.initial).toBeLessThan(344);
  });
});
