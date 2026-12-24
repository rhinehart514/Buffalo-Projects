/**
 * The site's pay wording (`formatPay`), shortened to fit one line:
 * "$120,000–$205,000 a year" reads "$120–205K/yr", "$24.50–$30.00 an hour"
 * reads "$24.50–30/hr", "Up to $45,000 a year" reads "Up to $45K/yr".
 * Anything else (the source's own wording, which `formatCompensation` keeps
 * when it can't read it confidently) is returned as published: a cut quote
 * would misstate it.
 */
const HOUSE_PAY =
  /^(?:(Up to|From) )?\$([\d,]+(?:\.\d+)?)(?:–\$([\d,]+(?:\.\d+)?))?(?: an? (hour|day|week|month|year))?$/u;

const UNITS = new Map([
  ["hour", "/hr"],
  ["day", "/day"],
  ["week", "/wk"],
  ["month", "/mo"],
  ["year", "/yr"],
]);

function plain(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

/** Thousands to one decimal, two when one would make a range read as one figure. */
function inThousands(values: readonly number[]): string[] {
  for (const digits of [1, 2]) {
    const shown = values.map((value) =>
      String(Number((value / 1000).toFixed(digits))),
    );
    if (new Set(shown).size === new Set(values).size) {
      return shown;
    }
  }
  return values.map((value) => String(value / 1000));
}

export function compactPay(pay: string): string {
  const match = HOUSE_PAY.exec(pay.trim());
  if (!match) {
    return pay;
  }
  const [, bound, lowText, highText, period] = match;
  const values = [lowText, highText]
    .filter((text): text is string => text !== undefined)
    .map((text) => Number(text.replaceAll(",", "")));
  if (values.some(Number.isNaN)) {
    return pay;
  }
  const thousands = values.every((value) => value >= 1000);
  const shown = thousands ? inThousands(values) : values.map(plain);
  const amount = `$${shown.join("–")}${thousands ? "K" : ""}${period ? (UNITS.get(period) ?? "") : ""}`;
  return bound ? `${bound} ${amount}` : amount;
}
