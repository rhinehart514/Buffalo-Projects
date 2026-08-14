import { describe, expect, it } from "vitest";

import { findPublicEvent, PUBLIC_EVENTS } from "./publicIndex";

describe("public events index", () => {
  it("publishes only recurring or not-yet-past events with stable ids", () => {
    const today = new Date().toISOString().slice(0, 10);
    const ids = PUBLIC_EVENTS.map((event) => event.id);

    expect(PUBLIC_EVENTS.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
    expect(
      PUBLIC_EVENTS.every(
        (event) =>
          event.isRecurring ||
          Boolean(event.startDate && event.startDate >= today),
      ),
    ).toBe(true);
    expect(ids.every((id) => findPublicEvent(id) !== null)).toBe(true);
  });
});
