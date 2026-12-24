import { describe, expect, it } from "vitest";

import {
  admissionWord,
  eventDayLabel,
  eventScheduleLabel,
  eventStartLabel,
  eventTimeLabel,
} from "./eventLabels";

describe("eventTimeLabel", () => {
  it("shows a stated range and a start alone when no end was published", () => {
    expect(eventTimeLabel("2026-10-20 8:30 AM to 10:00 AM", "2026-10-20")).toBe(
      "8:30 AM to 10:00 AM",
    );
    expect(eventTimeLabel("2026-10-20 6 PM", "2026-10-20")).toBe("6:00 PM");
    expect(eventTimeLabel("2026-10-20", "2026-10-20")).toBeNull();
  });

  it("never ends a range on a different day than it starts", () => {
    const run = "2026-11-13 7:30 PM to 2026-12-13 4:00 PM";
    expect(eventTimeLabel(run, "2026-11-13")).toBe("7:30 PM");
    expect(eventTimeLabel("2026-10-20 7:00 PM to 1:00 AM", "2026-10-20")).toBe(
      "7:00 PM to 1:00 AM",
    );
  });

  it("gives a run listed after its opening night no time", () => {
    const run = "2026-11-13 7:30 PM to 2026-12-13 4:00 PM";
    expect(eventTimeLabel(run, "2026-11-15")).toBeNull();
  });
});

describe("event figures", () => {
  it("says the day short, with the year only outside this one", () => {
    expect(eventDayLabel("2026-12-11", "2026-12-10")).toBe("Fri, Dec 11");
    expect(eventDayLabel("2027-01-08", "2026-12-10")).toBe("Fri, Jan 8, 2027");
  });

  it("gives the stated start time and nothing when none was stated", () => {
    expect(eventStartLabel("2026-12-11 7:30 PM to 9:00 PM", "2026-12-11")).toBe(
      "7:30 PM",
    );
    expect(eventStartLabel("2026-12-11 7:00 PM", "2026-12-11")).toBe("7 PM");
    expect(eventStartLabel("2026-12-11", "2026-12-11")).toBeNull();
  });

  it("names the cost only when the source stated it", () => {
    expect(admissionWord("free")).toBe("Free");
    expect(admissionWord("paid")).toBe("Paid");
    expect(admissionWord(undefined)).toBeNull();
  });
});

describe("eventScheduleLabel", () => {
  it("writes out the opening date and keeps the host's words", () => {
    expect(eventScheduleLabel("2026-10-13 6:00 PM to 9:00 PM")).toBe(
      "Tue, Oct 13, 2026 · 6:00 PM to 9:00 PM",
    );
    expect(eventScheduleLabel("2026-10-13")).toBe("Tue, Oct 13, 2026");
    expect(eventScheduleLabel("2026-10-13 7:00 PM to 2026-10-15")).toBe(
      "Tue, Oct 13, 2026 to Thu, Oct 15, 2026",
    );
    expect(eventScheduleLabel("First Tuesday monthly")).toBe(
      "First Tuesday monthly",
    );
  });
});
