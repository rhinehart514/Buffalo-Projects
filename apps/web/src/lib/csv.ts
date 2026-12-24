export type CsvValue = string | number | null | undefined;

/**
 * Spreadsheet apps evaluate a cell that starts with one of these as a
 * formula (CSV/formula injection). Tab and carriage return are included
 * because some apps strip them and then evaluate what follows.
 */
const FORMULA_PREFIX = /^[=+\-@\t\r]/u;

/** A plain decimal literal such as "-5" or "1.5e3": a value, never a formula. */
const NUMERIC_LITERAL = /^-?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/iu;

/**
 * One quoted CSV cell. Text that a spreadsheet would treat as a formula is
 * prefixed with a single quote so it renders as text. Plain numeric literals
 * pass through unchanged, so negative figures stay numeric.
 */
export function csvCell(value: CsvValue): string {
  const text = value === null || value === undefined ? "" : String(value);
  const safe =
    FORMULA_PREFIX.test(text) && !NUMERIC_LITERAL.test(text)
      ? `'${text}`
      : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

/** A whole CSV file: the headings, then a line per row. */
export function toCsv(
  headings: readonly string[],
  rows: readonly (readonly CsvValue[])[],
): string {
  return [headings, ...rows]
    .map((row) => `${row.map(csvCell).join(",")}\n`)
    .join("");
}
