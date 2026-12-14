import { TEAM_FORMULA_FIELDS, type TeamFormulaField } from "@buffalo/schema";
import { describe, expect, it } from "vitest";

import {
  evaluateFormula,
  FormulaError,
  parseFormula,
  type FormulaRow,
  type FormulaValue,
} from "./formula";

const base = Object.fromEntries(
  Object.keys(TEAM_FORMULA_FIELDS).map((field) => [field, 0]),
) as Record<TeamFormulaField, FormulaValue>;

function row(values: Partial<Record<TeamFormulaField, FormulaValue>> = {}) {
  return { ...base, quiet: false, ...values } as FormulaRow;
}

const run = (source: string, values?: Partial<FormulaRow>) =>
  evaluateFormula(parseFormula(source), row(values));

describe("team formulas", () => {
  it("computes the examples a team writes", () => {
    expect(run("daysWorked / 28", { daysWorked: 14 })).toBe(0.5);
    expect(run("pace >= 1", { pace: 1.2 })).toBe(true);
    expect(run("max(longestQuiet, 0)", { longestQuiet: 9 })).toBe(9);
    expect(run("if(quiet, 0, daysThisWeek)", { quiet: true })).toBe(0);
    expect(run("round(daysWorked / 3, 2)", { daysWorked: 10 })).toBe(3.33);
    expect(run("-daysWorked + 2 * 3 % 4", { daysWorked: 1 })).toBe(1);
    expect(run("(1 + 2) * 3")).toBe(9);
    expect(
      run("not quiet and daysWorked > 3 or false", { daysWorked: 4 }),
    ).toBe(true);
    expect(run("!quiet && pace != null || false", { pace: 0.5 })).toBe(true);
  });

  it("knows what a formula comes out as", () => {
    expect(parseFormula("daysWorked / 28").type).toBe("number");
    expect(parseFormula("pace >= 1").type).toBe("yes-no");
    expect(parseFormula("null").type).toBe("number");
  });

  it("gives null for a missing measure and never a non-finite number", () => {
    expect(run("pace >= 1", { pace: null })).toBeNull();
    expect(run("pace * 2", { pace: null })).toBeNull();
    expect(run("daysWorked / 0")).toBeNull();
    expect(run("daysWorked % 0")).toBeNull();
    expect(run("sinceEvidence == null", { sinceEvidence: null })).toBe(true);
    expect(run("coalesce(pace, 0)", { pace: null })).toBe(0);
    expect(run("if(pace > 1, 1, 0)", { pace: null })).toBeNull();
    // Three-way logic: false decides an and, true an or.
    expect(run("pace > 1 and false", { pace: null })).toBe(false);
    expect(run("pace > 1 or true", { pace: null })).toBe(true);
    expect(run("pace > 1 or false", { pace: null })).toBeNull();
    expect(run("daysWorked * daysWorked", { daysWorked: 1e200 })).toBeNull();
  });

  it.each([
    ["process.exit(1)", /isn't part of a formula/u],
    ["constructor", /isn't a measure or a function/u],
    ["__proto__", /isn't part of a formula/u],
    ["toString()", /isn't a measure or a function/u],
    ["daysWorked.constructor", /isn't part of a formula/u],
    ["this", /isn't a measure or a function/u],
    ["eval('1')", /isn't part of a formula/u],
    ["`${1}`", /isn't part of a formula/u],
    ["daysWorked[0]", /isn't part of a formula/u],
    ["x = 1", /"=" isn't part of a formula/u],
    ["daysWorked; 1", /isn't part of a formula/u],
    ["Function('return 1')", /isn't part of a formula/u],
    ["require", /isn't a measure or a function/u],
    ["hasOwnProperty", /isn't a measure or a function/u],
    ["valueOf()", /isn't a measure or a function/u],
    ["1 + ", /ends too early/u],
    ["(1 + 2", /Close the bracket/u],
    ["1 2", /Unexpected "2"/u],
    ["1 < 2 < 3", /two things at a time/u],
    ["max(1,2,3,4,5,6,7,8,9)", /Too many|takes 1 to 8/u],
    ["abs(1, 2)", /abs takes 1 value/u],
    ["if(1, 2, 3)", /starts with something yes or no/u],
    ["quiet + 1", /works on numbers/u],
    ["quiet == 1", /Compare a number with a number/u],
    ["daysWorked and quiet", /joins yes-or-no/u],
    ["not daysWorked", /not takes yes or no/u],
    ["if(quiet, 1, true)", /same kind of value/u],
    ["", /Write a formula/u],
    ["1".repeat(201), /under 200 characters/u],
    ["(".repeat(30) + "1" + ")".repeat(30), /nests too deeply/u],
    ["-".repeat(30) + "1", /nests too deeply/u],
    ["1+".repeat(70) + "1", /too long/u],
  ])("refuses %j and says why", (source, message) => {
    let error: unknown;
    try {
      parseFormula(source);
    } catch (caught) {
      error = caught;
    }
    expect(error).toBeInstanceOf(FormulaError);
    expect((error as Error).message).toMatch(message);
  });

  it("reads only the row it is given, by the fixed list of measures", () => {
    const formula = parseFormula("daysWorked + eventsTotal");
    const tricky = Object.create({ daysWorked: 1000 }) as FormulaRow;
    expect(evaluateFormula(formula, tricky)).toBeNull();
    expect(Object.keys(TEAM_FORMULA_FIELDS)).not.toContain("constructor");
  });
});
