import { PAY_UNITS, readFormattedPay } from "./listingTrust";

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

/**
 * The site's pay wording (`formatPay`), shortened to fit one line:
 * "$120,000–$205,000 a year" reads "$120–205K/yr", "$24.50–$30.00 an hour"
 * reads "$24.50–30/hr", "Up to $45,000 a year" reads "Up to $45K/yr".
 * Anything else (the source's own wording, which `formatCompensation` keeps
 * when it can't read it confidently) is returned as published: a cut quote
 * would misstate it.
 */
export function compactPay(pay: string): string {
  const parts = readFormattedPay(pay);
  if (!parts) {
    return pay;
  }
  const { bound, low, high, period } = parts;
  const values = [low, high]
    .filter((text) => text !== null)
    .map((text) => Number(text.replaceAll(",", "")));
  if (values.some(Number.isNaN)) {
    return pay;
  }
  const thousands = values.every((value) => value >= 1000);
  const shown = thousands ? inThousands(values) : values.map(plain);
  const amount = `$${shown.join("–")}${thousands ? "K" : ""}${period ? PAY_UNITS[period] : ""}`;
  return bound ? `${bound} ${amount}` : amount;
}
