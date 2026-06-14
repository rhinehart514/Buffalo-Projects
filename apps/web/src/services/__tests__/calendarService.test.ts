import { describe, expect, it } from "vitest";

import {
  calendarSourceRef,
  classifyCalendarEvent,
  type GoogleCalendarEvent,
} from "@/services/calendarService";

// classifyCalendarEvent + calendarSourceRef are pure — no Firestore, no
// OAuth, no fetch. These tests pin the "only likely-work events drafted,
// honestly + conservatively" contract.

function timed(summary: string, extra: Partial<GoogleCalendarEvent> = {}) {
  return {
    id: "evt_" + summary.replace(/\s+/g, "_"),
    status: "confirmed",
    summary,
    start: { dateTime: "2026-06-13T15:00:00Z" },
    end: { dateTime: "2026-06-13T16:00:00Z" },
    ...extra,
  } satisfies GoogleCalendarEvent;
}

describe("classifyCalendarEvent", () => {
  it("returns null without an id or a start time", () => {
    expect(classifyCalendarEvent({ summary: "no id" })).toBeNull();
    expect(classifyCalendarEvent({ id: "x", summary: "no start" })).toBeNull();
  });

  it("drafts work-keyword events", () => {
    const r = classifyCalendarEvent(timed("Ship the v2 launch"));
    expect(r?.isWork).toBe(true);
    expect(r?.reason).toBe("work-keyword");
    expect(r?.title).toBe("Ship the v2 launch");
    expect(r?.occurredAt instanceof Date).toBe(true);
  });

  it("does NOT draft obvious non-work errands", () => {
    expect(classifyCalendarEvent(timed("Lunch with Sam"))?.isWork).toBe(false);
    expect(classifyCalendarEvent(timed("Dentist appointment"))?.isWork).toBe(
      false,
    );
    expect(classifyCalendarEvent(timed("Gym"))?.isWork).toBe(false);
  });

  it("skips cancelled and declined events", () => {
    expect(
      classifyCalendarEvent(timed("Sprint planning", { status: "cancelled" }))
        ?.isWork,
    ).toBe(false);
    const declined = classifyCalendarEvent(
      timed("Design review", {
        attendees: [{ self: true, responseStatus: "declined" }],
      }),
    );
    expect(declined?.isWork).toBe(false);
    expect(declined?.reason).toBe("declined");
  });

  it("skips all-day, out-of-office, and free/transparent blocks", () => {
    const allDay = classifyCalendarEvent({
      id: "ad",
      summary: "Conference",
      start: { date: "2026-06-13" },
    });
    expect(allDay?.isWork).toBe(false);
    expect(allDay?.reason).toBe("all-day");

    expect(
      classifyCalendarEvent(timed("Away", { eventType: "outOfOffice" }))
        ?.isWork,
    ).toBe(false);
    expect(
      classifyCalendarEvent(timed("Hold", { transparency: "transparent" }))
        ?.isWork,
    ).toBe(false);
  });

  it("treats a multi-attendee timed meeting as weak-yes work", () => {
    const r = classifyCalendarEvent(
      timed("Project chat", {
        attendees: [{ self: true }, { responseStatus: "accepted" }],
      }),
    );
    expect(r?.isWork).toBe(true);
    expect(r?.reason).toBe("multi-attendee-meeting");
  });

  it("does NOT draft a solo, keyword-less block (conservative default)", () => {
    const r = classifyCalendarEvent(timed("Misc"));
    expect(r?.isWork).toBe(false);
    expect(r?.reason).toBe("solo-block-no-keyword");
  });

  it("a non-work keyword overrides the multi-attendee weak-yes", () => {
    const r = classifyCalendarEvent(
      timed("Team lunch", {
        attendees: [{ self: true }, { responseStatus: "accepted" }],
      }),
    );
    expect(r?.isWork).toBe(false);
    expect(r?.reason).toBe("non-work-keyword");
  });
});

describe("calendarSourceRef", () => {
  it("is stable per Google event id (idempotency key)", () => {
    expect(calendarSourceRef("abc123")).toBe("calendar:abc123");
    expect(calendarSourceRef("abc123")).toBe(calendarSourceRef("abc123"));
  });
});
