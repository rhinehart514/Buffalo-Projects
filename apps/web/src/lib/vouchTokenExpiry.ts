interface TimestampLike {
  toDate: () => Date;
}

function isTimestampLike(value: unknown): value is TimestampLike {
  return (
    typeof value === "object" &&
    value !== null &&
    "toDate" in value &&
    typeof value.toDate === "function"
  );
}

/**
 * Vouch tokens created by the current service always have a Firestore expiry.
 * Missing, malformed, throwing, or invalid legacy values are not credentials.
 */
export function parseVouchTokenExpiry(value: unknown): Date | null {
  try {
    const date =
      value instanceof Date
        ? value
        : isTimestampLike(value)
          ? value.toDate()
          : null;
    return date && Number.isFinite(date.getTime()) ? date : null;
  } catch {
    return null;
  }
}
