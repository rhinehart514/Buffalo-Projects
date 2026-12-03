import { describe, expect, it } from "vitest";

import { addressLabel, sentOn } from "./sharedProjectWords";

describe("the shared page's words", () => {
  it("writes a date with one space", () => {
    expect(sentOn("2026-11-13T15:00:00Z")).toBe("Nov 13");
  });

  it("writes an address without its scheme, www or trailing slash", () => {
    expect(addressLabel("https://www.puck.dev/")).toBe("puck.dev");
    expect(addressLabel("https://github.com/me/puckapi")).toBe(
      "github.com/me/puckapi",
    );
    expect(addressLabel("http://puck.dev/a/b?x=1#top")).toBe("puck.dev/a/b");
  });
});
