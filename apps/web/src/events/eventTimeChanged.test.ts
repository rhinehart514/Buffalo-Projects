import { describe, expect, it } from "vitest";

import { eventTimeChanged } from "./eventTimeChanged";

describe("eventTimeChanged", () => {
  it.each([
    ["2026-11-10 8:30 AM to 5:00 PM", "2026-11-10 8:30 AM - 5:00 PM"],
    ["2026-11-10 8:30 AM to 5:00 PM", "2026-11-10, 8:30 am–5 pm"],
    ["2026-11-10 6:00 PM to 8:00 PM", "Tuesday, Nov 10, 2026, 6-8 PM"],
    ["2026-11-10 11:00 AM to 1:00 PM", "November 10 at 11 to 1 p.m."],
    ["2026-10-23 to 2026-10-25", "Oct 23 – Oct 25, 2026"],
    ["First Tuesday monthly, 6 PM", "1st Tuesday of each month at 6:00 PM"],
    ["Tuesdays 7:30 AM to 9:00 AM", "Every Tuesday, 7:30–9 AM"],
    ["Cadence TBD", "Active"],
    ["2026-12-05 to 2026-12-06", "Dec 5–6, 2026"],
    ["2026-11-10 6:00 PM to 8:00 PM", "2026-11-10 18:00 to 20:00"],
    ["2026-11-10 12:00 PM", "Nov 10 at noon"],
    [
      "No upcoming event published; checked August 5 2026",
      "No upcoming event published; checked September 9 2026",
    ],
  ])("reads %j and %j as the same time", (was, now) => {
    expect(eventTimeChanged(was, now)).toBe(false);
    expect(eventTimeChanged(now, was)).toBe(false);
  });

  it.each([
    ["2026-11-10 8:30 AM to 5:00 PM", "2026-11-10 9:30 AM to 5:00 PM"],
    ["2026-11-10 8:30 AM to 5:00 PM", "2026-11-11 8:30 AM to 5:00 PM"],
    ["2026-11-10 6:00 PM", "Nov 17, 6 PM"],
    ["Fri, Dec 11, 6 PM", "Fri, Dec 18, 6 PM"],
    ["2026-10-23 to 2026-10-25", "2026-10-23 to 2026-10-26"],
    ["First Tuesday monthly, 6 PM", "Second Tuesday monthly, 6 PM"],
    ["Tuesdays 7:30 AM", "Thursdays 7:30 AM"],
    ["Weekly", "Every other week"],
    ["Fall 2026", "Spring 2027"],
    ["Cadence TBD", "2026-11-10 6:00 PM"],
    ["2026-05-13; 2026-09-16", "2026-05-13; 2026-09-23"],
    [
      "2026-12-05 6:00 PM; 2026-12-12 6:00 PM",
      "2026-12-05 6:00 PM; 2026-12-12 7:00 PM",
    ],
    [
      "2026-12-05 9:00 AM to 11:00 AM; 2:00 PM to 4:00 PM",
      "2026-12-05 9:00 AM to 11:00 AM; 3:00 PM to 5:00 PM",
    ],
    ["2026-11-10 6:00 PM", "Postponed; was 2026-11-10 6:00 PM"],
    ["2026-02 to 2026-03", "2026-04 to 2026-05"],
    ["Dec 5-6, 2026", "Dec 5-7, 2026"],
    ["Weekdays 10 AM", "Weekends 10 AM"],
    ["2026-11-10 18:00", "2026-11-10 19:00"],
    ["2026-11-10 noon", "2026-11-10 midnight"],
    ["2026-11-10 9:00 to 11:00", "2026-11-10 10:00 to 11:00"],
    ["The 5th of each month", "The 12th of each month"],
  ])("reads %j and %j as different times", (was, now) => {
    expect(eventTimeChanged(was, now)).toBe(true);
  });
});
