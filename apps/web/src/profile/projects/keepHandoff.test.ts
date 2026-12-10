import { describe, expect, it } from "vitest";

import { markKeepHandoff, takeKeepHandoff } from "./keepHandoff";

function memory() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
  };
}

describe("keep handoff", () => {
  it("keeps once after this tab sent the same words to sign-in", () => {
    const storage = memory();
    markKeepHandoff("a tool for co-ops", storage);
    expect(takeKeepHandoff("a tool for co-ops", storage)).toBe(true);
    expect(takeKeepHandoff("a tool for co-ops", storage)).toBe(false);
  });

  it("asks first for a link nobody started here", () => {
    expect(takeKeepHandoff("spam project", memory())).toBe(false);
  });

  it("asks first when the link's words differ from what was marked", () => {
    const storage = memory();
    markKeepHandoff("my idea", storage);
    expect(takeKeepHandoff("someone else's words", storage)).toBe(false);
    expect(takeKeepHandoff("my idea", storage)).toBe(false);
  });

  it("asks first when storage is blocked", () => {
    const blocked = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => undefined,
    };
    markKeepHandoff("words", blocked);
    expect(takeKeepHandoff("words", blocked)).toBe(false);
    expect(takeKeepHandoff("words", null)).toBe(false);
  });
});
