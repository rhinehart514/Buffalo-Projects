import "@/lib/http/testRobots";

import { describe, expect, it } from "vitest";

import { statedEmploymentType } from "../statedEmploymentType";

/** Excerpts from published postings, 2026-10-26. */
describe("statedEmploymentType: appointment, status and schedule lines", () => {
  it("reads a school district's appointment field", () => {
    // Erie 2 BOCES via RecruitFront.
    expect(
      statedEmploymentType(
        "ESL Instructor",
        "**Division:**                 Adult & Community Education\n\n**Appointment:**       Temporary - July 1, 2026 - June 30, 2027, Part-Time Appointment - Approximately 20 hours per week\n\n**Hourly Rate:**         $21.20",
      ),
    ).toEqual({
      value: "temporary",
      quote: "Appointment: Temporary - July 1, 2026 - June 30, 2027, Part-Ti",
    });
    expect(
      statedEmploymentType(
        "Cleaner",
        "**Appointment:**         Full Time Probationary–6:00 a.m. – 2:30 p.m. - 5 days/week",
      ),
    ).toMatchObject({ value: "full_time" });
    expect(
      statedEmploymentType("Tutor", "**Appointment:** Per Diem – Temporary"),
    ).toMatchObject({ value: "per_diem" });
  });

  it("reads Catholic Health's status field", () => {
    expect(
      statedEmploymentType(
        "Cardiac Stress Technician EKG KMH",
        "**Shift: Shift 1**\n\n**Status:**     Per Diem      **FTE: 0.166667**",
      ),
    ).toMatchObject({ value: "per_diem" });
  });

  it("reads a line that is the schedule", () => {
    expect(
      statedEmploymentType(
        "Registered Professional Nurse",
        "**ANTICIPATED REGISTERED PROFESSIONAL NURSE (School) -FULL TIME**\n\n**SALARY:** $26.06 - $33.87/ hour",
      ),
    ).toEqual({
      value: "full_time",
      quote: "ANTICIPATED REGISTERED PROFESSIONAL NURSE (School) -FULL TIME",
    });
    expect(
      statedEmploymentType(
        "Bus Driver",
        "Classified Vacancy:\n\nFull Time - 10-month work year\n\nA Class B license is required.",
      ),
    ).toMatchObject({ value: "full_time" });
  });

  it("reads other stated types in a sentence", () => {
    expect(
      statedEmploymentType(
        "Quality Lab Associate",
        "This is a temporary role supporting the plant through the season.",
      ),
    ).toMatchObject({ value: "temporary" });
  });

  it("never reads values that are not a type", () => {
    for (const text of [
      "**Appointment:**       Probationary – 1.0 FTE",
      "*   **FLSA Status:** Exempt",
      "**Status:** Weekender **FTE: 0.400000**",
      "regardless of sex, race, creed, marital status, national origin",
      "This position is 8 hours per day.",
      "Alfred-Almond is seeking full/part-time and sub-bus drivers.",
      "LONG TERM SUBSTITUTE FOOD SERVICE HELPER",
    ]) {
      expect(statedEmploymentType("Role", text)).toBeNull();
    }
  });
});

describe("statedEmploymentType, November 2026 statements", () => {
  it("reads a title type and seasonal hiring, and not a residence rule", () => {
    expect(
      statedEmploymentType("Temporary Office Assistant 1 Pool", "")?.value,
    ).toBe("temporary");
    expect(
      statedEmploymentType("Tops Pharmacy Intern - All Levels", "")?.value,
    ).toBe("internship");
    expect(
      statedEmploymentType("Nurse - FT - Temporary Position", ""),
    ).toBeNull();
    expect(
      statedEmploymentType(
        "Barback",
        "Delaware North is hiring seasonal Barbacks.",
      )?.value,
    ).toBe("seasonal");
    expect(
      statedEmploymentType(
        "Rep",
        "We are searching for full-time Player Club Representatives.",
      )?.value,
    ).toBe("full_time");
    expect(
      statedEmploymentType(
        "Director",
        "Jerry.ai is only able to hire full-time salaried employees who currently reside in NY.",
      ),
    ).toBeNull();
    expect(
      statedEmploymentType(
        "Lecturer",
        "accepting applications to fill current and future part-time, temporary teaching positions",
      ),
    ).toBeNull();
  });
});
