// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";

import { rememberedLink, rememberLink } from "./linkMemory";

describe("linkMemory", () => {
  beforeEach(() => localStorage.clear());

  it("gives back the address it was handed, until it is nearly out of life", () => {
    rememberLink("a", "https://x/x/one", 1_000);
    expect(rememberedLink("a", 2_000)).toBe("https://x/x/one");
    expect(rememberedLink("b", 2_000)).toBeNull();
    expect(rememberedLink("a", 1_000 + 46 * 86_400_000)).toBeNull();
  });
});
