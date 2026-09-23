import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/font/google", () => ({
  Libre_Franklin: () => ({ className: "franklin", variable: "font-franklin" }),
}));

import { buildWeeklyNightCalendar } from "../calendar.ics/route";
import October13Page, { metadata } from "../page";

import {
  holidayWeek,
  isHolidayWeek,
  upcomingCohortNights,
} from "@/incubator/weeklyNight";

describe("October13Page", () => {
  it("leads with the weekly night and the two actions", () => {
    vi.setSystemTime(new Date("2026-09-23T16:00:00Z"));
    render(<October13Page />);

    expect(
      screen.getByRole("heading", { level: 1, name: /Every Tuesday/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/6–9 pm at 469 Franklin. Free/),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("link", { name: "Join the cohort" })[0],
    ).toHaveAttribute("href", "/cohorts/interest");
    for (const link of screen.getAllByRole("link", {
      name: /Add to calendar|Subscribe to the calendar/,
    })) {
      expect(link).toHaveAttribute("href", "/cohorts/october-13/calendar.ics");
    }
    expect(metadata.alternates?.canonical).toBe(
      "https://buffaloprojects.com/cohorts/october-13",
    );
    vi.useRealTimers();
  });

  it("features the next night and schedules every Tuesday", () => {
    vi.setSystemTime(new Date("2026-11-18T16:00:00Z"));
    render(<October13Page />);
    expect(screen.getByText("Next night")).toBeInTheDocument();
    const table = screen.getByRole("table", { name: "Upcoming Tuesdays" });
    const rows = within(table)
      .getAllByRole("row")
      .slice(1)
      .map((row) =>
        [...row.querySelectorAll("th, td")]
          .map((cell) => {
            // Read what assistive tech reads: flap tiles are aria-hidden.
            const copy = cell.cloneNode(true) as HTMLElement;
            copy
              .querySelectorAll("[aria-hidden='true']")
              .forEach((node) => node.remove());
            return copy.textContent?.trim();
          })
          .join(" | "),
      );
    // Thanksgiving week is skipped, so the next night is December 1.
    expect(rows).toEqual([
      "Nov 24 | 18:00 | No night — Thanksgiving week | — | No night",
      "Dec 1 | 18:00 | Come build until 21:00 | 469 Franklin | Up next",
      "Dec 8 | 18:00 | Come build until 21:00 | 469 Franklin | Open",
      "Dec 15 | 18:00 | Come build until 21:00 | 469 Franklin | Open",
      "Dec 22 | 18:00 | No night — Christmas week | — | No night",
      "Dec 29 | 18:00 | No night — New Year’s week | — | No night",
      "Jan 5 | 18:00 | Come build until 21:00 | 469 Franklin | Open",
      "Jan 12 | 18:00 | Come build until 21:00 | 469 Franklin | Open",
      "Jan 19 | 18:00 | Come build until 21:00 | 469 Franklin | Open",
      "Jan 26 | 18:00 | Come build until 21:00 | 469 Franklin | Open",
      "Feb 2 | 18:00 | Come build until 21:00 | 469 Franklin | Open",
    ]);
    vi.useRealTimers();
  });

  it("reads the doors and last call from the night's hours", () => {
    render(<October13Page />);
    expect(
      screen.getByRole("heading", {
        level: 2,
        name: "Doors at six. Last call at nine.",
      }),
    ).toBeInTheDocument();
  });

  it("describes 469 Franklin without claiming ownership", () => {
    render(<October13Page />);
    expect(document.body.textContent).not.toMatch(/owns|owned|operated by/i);
  });
});

describe("upcomingCohortNights", () => {
  it("starts on October 13 before launch", () => {
    expect(upcomingCohortNights("2026-09-23", 3)).toEqual([
      "2026-10-13",
      "2026-10-20",
      "2026-10-27",
    ]);
  });

  it("keeps the current Tuesday and rolls forward after it", () => {
    expect(upcomingCohortNights("2026-10-20", 1)).toEqual(["2026-10-20"]);
    expect(upcomingCohortNights("2026-11-18", 2)).toEqual([
      "2026-12-01",
      "2026-12-08",
    ]);
    expect(upcomingCohortNights("2026-10-21", 1)).toEqual(["2026-10-27"]);
  });
});

describe("isHolidayWeek", () => {
  it("skips Thanksgiving, Christmas, New Year's and July 4th weeks only", () => {
    expect(isHolidayWeek("2026-11-24")).toBe(true);
    expect(isHolidayWeek("2026-12-22")).toBe(true);
    expect(isHolidayWeek("2026-12-29")).toBe(true);
    expect(isHolidayWeek("2027-06-29")).toBe(true);
    expect(isHolidayWeek("2026-10-13")).toBe(false);
    expect(isHolidayWeek("2026-11-10")).toBe(false);
    expect(holidayWeek("2026-11-24")).toBe("Thanksgiving");
  });
});

describe("weekly night calendar", () => {
  it("is one weekly Tuesday event from 6 to 9 pm Eastern", () => {
    const ics = buildWeeklyNightCalendar();
    expect(ics).toContain("DTSTART;TZID=America/New_York:20261013T180000");
    expect(ics).toContain("DTEND;TZID=America/New_York:20261013T210000");
    expect(ics).toContain("RRULE:FREQ=WEEKLY;BYDAY=TU");
    for (const skipped of ["20261124", "20261222", "20261229"]) {
      expect(ics).toContain(`EXDATE;TZID=America/New_York:${skipped}T180000`);
    }
    expect(ics.split("\r\n")[0]).toBe("BEGIN:VCALENDAR");
  });
});
