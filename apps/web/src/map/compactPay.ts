import { isEmployerWording } from "@/queries/jobListingPresentation";

const AMOUNT = /\$\s?(\d[\d,]*(?:\.\d+)?)(\s?[kK])?/g;

function amount(value: number, thousands: boolean): string {
  if (thousands) {
    const k = value / 1000;
    return `${Number.isInteger(k) ? k : k.toFixed(1)}`;
  }
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

/**
 * Published pay, shortened to fit one line: "$120,000–$205,000 per year"
 * reads "$120–205K/yr", "$24.50 - $30 per hour" reads "$24.50–30/hr".
 * Anything it can't read confidently is returned as published.
 */
export function compactPay(pay: string): string {
  // Not a rate: "$4,500 per 3 credit hour course" must not become "$4.5K/hr".
  if (isEmployerWording(pay)) {
    return pay;
  }
  const values = [...pay.matchAll(AMOUNT)].map((match) => {
    const number = Number((match[1] ?? "").replaceAll(",", ""));
    return match[2] ? number * 1000 : number;
  });
  if (!values.length || values.length > 2 || values.some(Number.isNaN)) {
    return pay;
  }
  const unit = /\b(hour|hourly|hr)\b/i.test(pay)
    ? "/hr"
    : /\b(year|yearly|annual|annually|yr)\b/i.test(pay)
      ? "/yr"
      : "";
  const thousands = values.every((value) => value >= 1000);
  const [low, high] = values;
  if (low === undefined) {
    return pay;
  }
  const range =
    high === undefined || high === low
      ? amount(low, thousands)
      : `${amount(low, thousands)}–${amount(high, thousands)}`;
  return `$${range}${thousands ? "K" : ""}${unit}`;
}
