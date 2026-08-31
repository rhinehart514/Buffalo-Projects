type TimestampLike = { toDate: () => Date };

function isTimestampLike(value: unknown): value is TimestampLike {
  if (!value || typeof value !== "object") {
    return false;
  }
  return typeof (value as { toDate?: unknown }).toDate === "function";
}

/** Serialize supported stored date shapes without leaking provider internals. */
export function toIsoDate(value: unknown): string | null {
  try {
    const converted: unknown =
      value instanceof Date
        ? value
        : isTimestampLike(value)
          ? value.toDate()
          : typeof value === "string" || typeof value === "number"
            ? new Date(value)
            : null;
    return converted instanceof Date && !Number.isNaN(converted.getTime())
      ? converted.toISOString()
      : null;
  } catch {
    return null;
  }
}
