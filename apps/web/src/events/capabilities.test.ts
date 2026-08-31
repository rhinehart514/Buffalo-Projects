import { describe, expect, it } from "vitest";

import { findPublishedEvent } from "./capabilities";
import { PUBLIC_EVENTS } from "./publicIndex";

describe("Events read capabilities", () => {
  it("resolves a published event by stable identity", () => {
    const expected = PUBLIC_EVENTS[0];
    expect(expected).toBeDefined();
    if (!expected) {
      throw new Error("Expected at least one published event fixture");
    }

    expect(findPublishedEvent({ id: expected.id })).toBe(expected);
  });

  it("returns null for unknown or malformed identities", () => {
    expect(findPublishedEvent({ id: "missing-event" })).toBeNull();
    expect(findPublishedEvent({ id: "   " })).toBeNull();
    expect(
      findPublishedEvent({ id: 42 } as unknown as { id: string }),
    ).toBeNull();
  });
});
