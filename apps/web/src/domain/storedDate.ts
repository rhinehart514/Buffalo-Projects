import { z } from "zod";

function invalidStoredDate(): Date {
  return new Date(Number.NaN);
}

function normalizeStoredDate(value: unknown): Date | undefined {
  if (value === null || value === undefined) {
    return undefined;
  }
  if (value instanceof Date) {
    return value;
  }
  try {
    const timestampLike = value as { toDate?: () => Date };
    if (
      typeof value === "object" &&
      "toDate" in value &&
      typeof timestampLike.toDate === "function"
    ) {
      const converted = timestampLike.toDate();
      return converted instanceof Date ? converted : invalidStoredDate();
    }
  } catch {
    return invalidStoredDate();
  }
  if (typeof value === "string" || typeof value === "number") {
    return new Date(value);
  }
  return invalidStoredDate();
}

export const storedDateSchema = z.preprocess(
  normalizeStoredDate,
  z.date().optional(),
);
