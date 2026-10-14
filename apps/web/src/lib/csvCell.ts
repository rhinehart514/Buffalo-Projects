/**
 * Spreadsheet apps evaluate a cell that starts with one of these as a
 * formula (CSV/formula injection). Tab and carriage return are included
 * because some apps strip them and then evaluate what follows.
 */
const FORMULA_PREFIX = /^[=+\-@\t\r]/u;

/**
 * One quoted CSV cell. Text that a spreadsheet would treat as a formula is
 * prefixed with a single quote so it renders as text. Numbers pass through
 * unchanged, so negative figures stay numeric.
 */
export function csvCell(value: string | number | null | undefined): string {
  if (typeof value === "number") {
    return `"${String(value)}"`;
  }
  const text = value ?? "";
  const safe = FORMULA_PREFIX.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}
