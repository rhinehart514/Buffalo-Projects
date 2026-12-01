import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { buildWeeklyNightCalendar } from "@/incubator/weeklyNightCalendar";
import October13Page, { metadata } from "../page";
import { FAQ } from "../faq";
import { ESSAY } from "../why/essay";

import {
  holidayWeek,
  isHolidayWeek,
  upcomingCohortNights,
  upcomingTuesdays,
} from "@/incubator/weeklyNight";

describe("October13Page", () => {
  it("leads with the weekly night and the two actions", () => {
    vi.setSystemTime(new Date("2026-09-23T16:00:00Z"));
    render(<October13Page />);

    expect(
      screen.getByRole("heading", { level: 1, name: /Every Tuesday/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /Free, every Tuesday, 6–9 pm at 469 Franklin\. Everyone shares what got done and what's next, then open time for feedback\./,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("link", { name: "Get updates" })[0],
    ).toHaveAttribute("href", "/cohorts/october-13#updates");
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

  it("answers what people ask before their first Tuesday", () => {
    render(<October13Page />);
    const faq = screen.getByRole("region", { name: "What to expect" });
    expect(
      within(faq)
        .getAllByRole("term")
        .map((term) => term.textContent),
    ).toEqual([
      "What is this?",
      "What happens on a Tuesday?",
      "Do I have to be working on something?",
      "What should I bring?",
      "What happens at the end?",
    ]);
    expect(within(faq).getByText(/^Yourself\./)).toBeInTheDocument();
    const jsonLd = document.querySelector('script[type="application/ld+json"]');
    expect(JSON.parse(jsonLd?.textContent ?? "{}")).toMatchObject({
      "@type": "FAQPage",
      mainEntity: FAQ.map(({ question }) =>
        expect.objectContaining({ name: question }),
      ),
    });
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
      "Nov 24 | — | No night · Thanksgiving",
      "Dec 1 | 6–9 pm | Up next · Learn more",
      "Dec 8 | 6–9 pm | Open",
      "Dec 15 | 6–9 pm | Open",
      "Dec 22 | — | No night · Christmas",
      "Dec 29 | — | No night · New Year’s",
      "Jan 5 | 6–9 pm | Open",
      "Jan 12 | 6–9 pm | Open",
      "Jan 19 | 6–9 pm | Open",
      "Jan 26 | 6–9 pm | Open",
      "Feb 2 | 6–9 pm | Open",
    ]);
    vi.useRealTimers();
  });

  it("moves to next week after Tuesday doors close", () => {
    vi.setSystemTime(new Date("2026-11-10T21:00:00-05:00"));
    render(<October13Page />);
    const table = screen.getByRole("table", { name: "Upcoming Tuesdays" });
    expect(within(table).queryByText("Nov 10")).not.toBeInTheDocument();
    expect(within(table).getByText("Nov 17")).toBeInTheDocument();
    vi.useRealTimers();
  });

  it("marks Election Day off and points to the next Tuesday", () => {
    vi.setSystemTime(new Date("2026-11-03T12:00:00-05:00"));
    render(<October13Page />);
    const table = screen.getByRole("table", { name: "Upcoming Tuesdays" });
    expect(
      within(table).getByText("No night · Election Day"),
    ).toBeInTheDocument();
    const upNext = within(table)
      .getByRole("link", { name: "Up next · Learn more" })
      .closest("tr");
    expect(upNext).toHaveTextContent("Nov 10");
    vi.useRealTimers();
  });

  it("leads from the next night to the essay", () => {
    render(<October13Page />);
    expect(
      screen.getByRole("link", { name: "Up next · Learn more" }),
    ).toHaveAttribute("href", "#learn-more");
    expect(
      screen.getByRole("heading", { level: 2, name: ESSAY.title }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Read the essay" }),
    ).toHaveAttribute("href", ESSAY.path);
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

  it("calls off Election Day 2026 and resumes the next Tuesday", () => {
    expect(holidayWeek("2026-11-03")).toBe("Election Day");
    expect(upcomingCohortNights("2026-11-02", 1)).toEqual(["2026-11-10"]);
    expect(upcomingTuesdays("2026-11-02", 1)).toEqual([
      { date: "2026-11-03", holiday: "Election Day" },
      { date: "2026-11-10", holiday: null },
    ]);
  });
});

describe("weekly night calendar", () => {
  it("is one weekly Tuesday event from 6 to 9 pm Eastern", () => {
    const ics = buildWeeklyNightCalendar();
    expect(ics).toContain("DTSTART;TZID=America/New_York:20261013T180000");
    expect(ics).toContain("DTEND;TZID=America/New_York:20261013T210000");
    expect(ics).toContain("RRULE:FREQ=WEEKLY;BYDAY=TU");
    for (const skipped of ["20261103", "20261124", "20261222", "20261229"]) {
      expect(ics).toContain(`EXDATE;TZID=America/New_York:${skipped}T180000`);
    }
    expect(ics.split("\r\n")[0]).toBe("BEGIN:VCALENDAR");
  });
});
