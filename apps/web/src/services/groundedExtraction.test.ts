import { describe, expect, it } from "vitest";

import { isQuoted } from "./groundedExtraction";

describe("quote check", () => {
  const source =
    "Buffalo’s **Code & Coffee** meets at\n  Davis Hall — Room 101.";

  it("matches quotes across typography, Markdown, and whitespace", () => {
    expect(isQuoted("Buffalo's Code & Coffee", source)).toBe(true);
    expect(isQuoted("Davis Hall - Room 101", source)).toBe(true);
    expect(isQuoted("Davis Hall, Room 102", source)).toBe(false);
    expect(isQuoted("   ", source)).toBe(false);
  });
});
