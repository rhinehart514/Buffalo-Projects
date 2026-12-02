import { isValidElement } from "react";
import { describe, expect, it } from "vitest";

import { peekEvent } from "./peekEvent";

describe("peekEvent", () => {
  it.each([
    "/events",
    "/events/this-week",
    "/events/this-weekend",
    "/events/holidays",
    "/events/host",
    "/events/calendar.ics",
    "/events/topic/tech",
    "/events/betas/stage",
    "/events/../jobs/x",
    "/events/Betas",
    "/jobs/betas",
    "https://example.com/events/betas",
    "/events/betas?x=1",
  ])("refuses %s", async (href) => {
    await expect(peekEvent(href)).rejects.toThrow(
      "Only an event's own page opens beside the grid.",
    );
  });

  it("opens an event's own page", async () => {
    expect(isValidElement(await peekEvent("/events/infotech-betas-2026"))).toBe(
      true,
    );
  });
});
