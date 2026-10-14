import { describe, expect, it } from "vitest";

import { csvCell } from "../csvCell";

describe("csvCell", () => {
  it("quotes ordinary text and escapes quotes", () => {
    expect(csvCell("Acme")).toBe('"Acme"');
    expect(csvCell('Say "hi"')).toBe('"Say ""hi"""');
    expect(csvCell(null)).toBe('""');
    expect(csvCell(undefined)).toBe('""');
  });

  it("neutralizes cells a spreadsheet would evaluate as formulas", () => {
    expect(csvCell('=HYPERLINK("http://evil","x")')).toBe(
      '"\'=HYPERLINK(""http://evil"",""x"")"',
    );
    expect(csvCell("+1+1")).toBe('"\'+1+1"');
    expect(csvCell("-2+3")).toBe('"\'-2+3"');
    expect(csvCell("@SUM(A1)")).toBe('"\'@SUM(A1)"');
    expect(csvCell("\t=1")).toBe('"\'\t=1"');
    expect(csvCell("\r=1")).toBe('"\'\r=1"');
  });

  it("leaves numbers numeric and inner operators alone", () => {
    expect(csvCell(-5)).toBe('"-5"');
    expect(csvCell(42)).toBe('"42"');
    expect(csvCell("a=b")).toBe('"a=b"');
  });
});
