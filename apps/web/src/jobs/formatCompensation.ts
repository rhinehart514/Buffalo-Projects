import type { PublishedJob } from "./schema";

export function formatCompensation(job: PublishedJob): string {
  const compensation = job.compensation;
  if (!compensation) {
    return "Not listed";
  }
  // "Salary Range: $0.00" is an empty hiring-system field, not pay.
  const amounts = [compensation.min, compensation.max].filter(
    (value) => value !== null,
  );
  if (amounts.length > 0 && amounts.every((value) => value <= 0)) {
    return "Not listed";
  }
  if (compensation.original) {
    return compensation.original;
  }
  const currency = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: compensation.currency ?? "USD",
    maximumFractionDigits: 0,
  });
  if (compensation.min !== null && compensation.max !== null) {
    return `${currency.format(compensation.min)}–${currency.format(compensation.max)} per ${compensation.period}`;
  }
  if (compensation.min !== null) {
    return `From ${currency.format(compensation.min)} per ${compensation.period}`;
  }
  if (compensation.max !== null) {
    return `Up to ${currency.format(compensation.max)} per ${compensation.period}`;
  }
  return "Not listed";
}
