import { formatPay } from "./listingTrust";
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
  const { min, max, period, currency } = compensation;
  if (min !== null && max !== null) {
    return formatPay({ min, max, period, currency });
  }
  if (min !== null) {
    return `From ${formatPay({ min, max, period, currency })}`;
  }
  if (max !== null) {
    return `Up to ${formatPay({ min, max, period, currency })}`;
  }
  return "Not listed";
}
