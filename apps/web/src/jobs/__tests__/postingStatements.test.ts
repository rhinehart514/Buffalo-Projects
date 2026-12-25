import "@/lib/http/testRobots";

import { describe, expect, it } from "vitest";

import { PUBLISHED_PRECISION_FLOOR } from "../evalFloors";
import { loadStatementFixtures, runStatementEval } from "../factsEval";
import {
  allStatements,
  checkedStatements,
  PUBLISHED_STATEMENTS,
  quotedIn,
  readStatements,
  STATEMENT_FIELDS,
  statementRows,
} from "../postingStatements";
import { PublicJobFactsSchema } from "../publicJobSchema";

const read = (markdown: string, title = "Associate") =>
  allStatements({ title, markdown });

/** Excerpts from published postings in the bundled snapshot, 2026-10-23. */
describe("posting statements", () => {
  it("reads a Workday shift field and the weekly hours under its label", () => {
    const facts = read(
      "## **Weekly Hours:**\n\n40\n\n## FTE:\n\n1\n\n## **Shift:**\n\nFirst Shift (United States of America)\n\n## **Summary:**\n\nPerforms work.",
    );
    expect(facts.shifts.map((shift) => shift.value)).toEqual(["day"]);
    expect(facts.hoursPerWeek).toMatchObject({
      value: { min: 40, max: 40 },
      quote: "Weekly Hours: 40",
    });
  });

  it("reads shifts from a title, a clock schedule and an availability line", () => {
    expect(
      read("Make parts.", "Machinist III - 2nd & 3rd Shift").shifts.map(
        (shift) => shift.value,
      ),
    ).toEqual(["evening", "night"]);
    expect(
      read("**Schedule:** 1035pm-635am Sunday-Thursday").shifts.map(
        (shift) => shift.value,
      ),
    ).toEqual(["night"]);
    expect(
      read(
        "**Availability Requirement for this role:**\n\nMorning, afternoon, evening (includes weekends).",
      ).shifts.map((shift) => shift.value),
    ).toEqual(["day", "evening", "weekend"]);
  });

  it("does not take a differential, overtime or a facility's hours for the job's shift", () => {
    expect(
      read(
        "*   Night Weekend Shift: $3.75/hour\n*   Availability to work overtime when necessary, including possible weekends",
      ).shifts,
    ).toEqual([]);
  });

  it("reads required licenses and leaves preferred or alternative ones out", () => {
    const facts = read(
      "**Requirements**\n\n*   Current New York State RN license required\n*   Valid driver's license\n\n**Preferred**\n\n*   ACLS certification",
    );
    expect(facts.licenses.map((license) => license.value)).toEqual([
      "rn",
      "drivers_license",
    ]);
    expect(
      read(
        "Certified Public Accountant (CPA) or Certified Internal Auditor (CIA) or similar certification required",
      ).licenses,
    ).toEqual([]);
    expect(
      read(
        "Maintain proper food temperatures in accordance with ServSafe standards.",
      ).licenses,
    ).toEqual([]);
  });

  it("reads benefits under a benefits heading, not in duties or the HIPAA name", () => {
    const facts = read(
      "**What we offer**\n\n*   Medical, dental, and vision insurance\n*   401(k) with up to 4% company match\n*   Paid vacation days and holidays",
    );
    expect(facts.benefits.map((benefit) => benefit.value).sort()).toEqual([
      "dental",
      "health",
      "pto",
      "retirement",
      "vision",
    ]);
    expect(
      read(
        "*   Verify patients' dental insurance coverage before appointments.\n*   Comply with the Health Insurance Portability Accountability Act (HIPAA).",
      ).benefits,
    ).toEqual([]);
    expect(
      read("**Compensation**\n\n$24/hour (No Benefits)\n\n*   Medical, dental")
        .benefits,
    ).toEqual([]);
  });

  it("reads a sign-on bonus only with its amount", () => {
    expect(
      read(
        "This position is compensated at a fixed rate of $23 hourly and is eligible to receive a $2,000 sign-on bonus.",
      ).signOnBonus?.value,
    ).toEqual({ amount: 2000, currency: "USD", upTo: false });
    expect(read("Sign-on bonus available!").signOnBonus).toBeNull();
    expect(read("$500 referral bonus for every hire.").signOnBonus).toBeNull();
  });

  it("reads entry level from the posting's words, not from a duty", () => {
    expect(
      read("Paid training (no prior experience required)").entryLevel,
    ).not.toBeNull();
    expect(
      read(
        "Prior laboratory animal experience is not required for this position.",
      ).entryLevel,
    ).toBeNull();
    expect(
      read("Mentor entry-level staff on the floor.").entryLevel,
    ).toBeNull();
  });

  it("states no required degree when experience can replace it", () => {
    expect(
      read(
        "**Qualifications**\n\n*   Bachelor’s degree required. Master’s degree preferred. An additional four (4) years of experience will be considered in lieu of degree.",
      ).requiredDegree,
    ).toBeNull();
    expect(
      read(
        "**Qualifications**\n\n*   High school diploma or equivalent required",
      ).requiredDegree?.value,
    ).toBe("high_school");
  });

  it("keeps a statement only when its words are in the posting", () => {
    expect(
      quotedIn("Work Arrangement: Onsite", "**Work Arrangement:** Onsite"),
    ).toBe(true);
    expect(quotedIn("Shift: Nights", "Shift: Days")).toBe(false);
    const posting = {
      title: "Cook",
      markdown: "*   Valid driver's license required",
    };
    const statements = allStatements(posting);
    expect(
      checkedStatements(
        {
          ...statements,
          licenses: [
            ...statements.licenses,
            {
              value: "cdl",
              quote: "CDL Class A required",
              origin: "description",
            },
          ],
        },
        posting,
      ).licenses.map((license) => license.value),
    ).toEqual(["drivers_license"]);
  });

  it("never stores a gated field", () => {
    const facts = readStatements({
      title: "Nurse",
      markdown:
        "**Requirements**\n\n*   Bachelor’s degree in Nursing required\n\nBargaining Unit: CSEA\n\nThis is a part-time position.",
    });
    for (const field of STATEMENT_FIELDS) {
      if (!PUBLISHED_STATEMENTS[field]) {
        expect(facts[field], field).toEqual(
          Array.isArray(facts[field]) ? [] : null,
        );
      }
    }
  });

  it("serves exactly the published fields in the public job record", () => {
    expect(
      STATEMENT_FIELDS.filter((field) => field in PublicJobFactsSchema.shape),
    ).toEqual(STATEMENT_FIELDS.filter((field) => PUBLISHED_STATEMENTS[field]));
  });

  it("shows a shift on the job page once", () => {
    const facts = read(
      "**Shift:** Nights\n\n**What we offer**\n\n*   Medical, dental",
    );
    expect(statementRows(facts).map(([label]) => label)).toEqual([
      "Shift",
      "Benefits listed",
    ]);
    expect(
      statementRows(facts, new Set(["shift"])).map(([label]) => label),
    ).toEqual(["Benefits listed"]);
  });
});

describe("posting statements eval", () => {
  it("has at least sixty labeled postings in each half", () => {
    expect(loadStatementFixtures("tune").length).toBeGreaterThanOrEqual(60);
    expect(loadStatementFixtures("holdout").length).toBeGreaterThanOrEqual(60);
  });

  it("publishes only fields at or above the floor on the holdout", () => {
    const { holdout } = runStatementEval();
    for (const field of STATEMENT_FIELDS) {
      const precision = holdout.fields[field].precision;
      expect(
        PUBLISHED_STATEMENTS[field],
        `${field} at ${precision.toFixed(3)}`,
      ).toBe(precision >= PUBLISHED_PRECISION_FLOOR);
    }
  });
});
