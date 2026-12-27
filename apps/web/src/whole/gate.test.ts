import { afterEach, describe, expect, it, vi } from "vitest";

import { wholeOpen, wholeOpenFor, wholeOpenToAll } from "./gate";

afterEach(() => vi.unstubAllEnvs());

describe("WHOLE_APP_OPEN", () => {
  it.each([
    [undefined, false, false, false],
    ["", false, false, false],
    ["0", false, false, false],
    ["no", false, false, false],
    ["off", false, false, false],
    ["1", true, true, true],
    [" 1 ", true, true, true],
    ["builder-1", true, true, false],
    ["builder-2, builder-1", true, true, false],
    ["builder-2", true, false, false],
    ["builder-10", true, false, false],
  ])("%s: loads %s, for builder-1 %s, for all %s", (gate, any, me, all) => {
    vi.stubEnv("WHOLE_APP_OPEN", gate);
    expect(wholeOpen()).toBe(any);
    expect(wholeOpenFor("builder-1")).toBe(me);
    expect(wholeOpenToAll()).toBe(all);
  });
});
