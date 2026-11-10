import type { Service } from "./contracts";

/**
 * Read services typed one per line, each ending in its value: "Booking page
 * $1,200" or "Two training sessions - 300". A line with no amount at its end
 * is refused rather than guessed at.
 */
export function parseServices(
  text: string,
): { services: Service[]; totalCents: number } | { badLine: string } {
  const services: Service[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) {
      continue;
    }
    const match = /^(.*?)[\s:,–—-]*\$?\s*([\d,]+(?:\.\d{1,2})?)\s*$/.exec(line);
    const what = match?.[1]?.trim();
    const amount = Number((match?.[2] ?? "").replace(/,/g, ""));
    if (!match || !what || !Number.isFinite(amount)) {
      return { badLine: line };
    }
    services.push({ what, valueCents: Math.round(amount * 100) });
  }
  return {
    services,
    totalCents: services.reduce((sum, item) => sum + item.valueCents, 0),
  };
}
