/**
 * Strict, shared read-time gate for publishing a job as active.
 *
 * A missing deadline means the source did not expose a closing date. Known
 * rolling/ongoing wording is also accepted because it is affirmative source
 * evidence that the opening remains available. Every fixed deadline must be
 * either an exact UTC calendar date or an ISO datetime with an explicit
 * timezone.
 */

export interface ActiveEvidencePosting {
  freshness?: unknown;
  deadline?: unknown;
}

export interface ParsedActiveDeadline {
  dateOnly: boolean;
  timestamp: number;
  year: number;
  month: number;
  day: number;
}

export const MAX_JOB_EVIDENCE_AGE_MS = 14 * 24 * 60 * 60 * 1_000;

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_DATETIME_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?(Z|[+-]\d{2}:?\d{2})$/;
const ROLLING_DEADLINE_PATTERN =
  /\b(?:open|rolling|until\s+filled|ongoing|continuous|standing\s+pool|none)\b/i;

function isValidCalendarDate(
  year: number,
  month: number,
  day: number,
): boolean {
  if (!Number.isInteger(year) || month < 1 || month > 12 || day < 1) {
    return false;
  }

  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [
    31,
    leapYear ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ][month - 1];
  return daysInMonth !== undefined && day <= daysInMonth;
}

function timestampForUtcFields(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  millisecond: number,
): number | null {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(hour, minute, second, millisecond);
  const timestamp = date.getTime();
  return Number.isFinite(timestamp) ? timestamp : null;
}

function dateOnlyTimestamp(
  year: number,
  month: number,
  day: number,
): number | null {
  const timestamp = timestampForUtcFields(year, month, day, 23, 59, 59, 999);
  return timestamp;
}

function fractionalMilliseconds(fraction: string | undefined): number {
  if (!fraction) {
    return 0;
  }
  return Number(`${fraction.slice(0, 3)}`.padEnd(3, "0"));
}

function timezoneOffsetMinutes(value: string): number | null {
  if (value === "Z") {
    return 0;
  }

  const sign = value.startsWith("-") ? -1 : 1;
  const offset = value.slice(1).replace(":", "");
  const hours = Number(offset.slice(0, 2));
  const minutes = Number(offset.slice(2, 4));
  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes) ||
    hours > 23 ||
    minutes > 59
  ) {
    return null;
  }
  return sign * (hours * 60 + minutes);
}

function dateKey(timestamp: number): string {
  return new Date(timestamp).toISOString().slice(0, 10);
}

/** Parse only supported fixed deadlines; rolling wording returns null. */
export function parseActiveDeadline(
  value: unknown,
): ParsedActiveDeadline | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value !== "string") {
    return null;
  }

  const deadline = value.trim();
  if (!deadline || ROLLING_DEADLINE_PATTERN.test(deadline)) {
    return null;
  }

  const dateOnly = DATE_ONLY_PATTERN.exec(deadline);
  if (dateOnly) {
    const year = Number(dateOnly[1]);
    const month = Number(dateOnly[2]);
    const day = Number(dateOnly[3]);
    if (!isValidCalendarDate(year, month, day)) {
      return null;
    }
    const timestamp = dateOnlyTimestamp(year, month, day);
    return timestamp === null
      ? null
      : { dateOnly: true, timestamp, year, month, day };
  }

  const iso = ISO_DATETIME_PATTERN.exec(deadline);
  if (!iso) {
    return null;
  }

  const year = Number(iso[1]);
  const month = Number(iso[2]);
  const day = Number(iso[3]);
  const hour = Number(iso[4]);
  const minute = Number(iso[5]);
  const second = Number(iso[6] ?? 0);
  const timezone = timezoneOffsetMinutes(iso[8] ?? "");
  if (
    !isValidCalendarDate(year, month, day) ||
    hour > 23 ||
    minute > 59 ||
    second > 59 ||
    timezone === null
  ) {
    return null;
  }

  const localTimestamp = timestampForUtcFields(
    year,
    month,
    day,
    hour,
    minute,
    second,
    fractionalMilliseconds(iso[7]),
  );
  if (localTimestamp === null) {
    return null;
  }

  const timestamp = localTimestamp - timezone * 60_000;
  return Number.isFinite(timestamp)
    ? { dateOnly: false, timestamp, year, month, day }
    : null;
}

/** Return true only when freshness and deadline evidence are publishable. */
export function isPostingActiveAtRead(
  posting: ActiveEvidencePosting,
  now: Date | string = new Date(),
): boolean {
  if (posting.freshness !== "current") {
    return false;
  }

  const readAt = now instanceof Date ? now : new Date(now);
  if (Number.isNaN(readAt.getTime())) {
    return false;
  }

  const deadline = posting.deadline;
  if (deadline === null || deadline === undefined) {
    return true;
  }
  if (typeof deadline === "string" && ROLLING_DEADLINE_PATTERN.test(deadline)) {
    return true;
  }

  const parsed = parseActiveDeadline(deadline);
  if (!parsed) {
    return false;
  }

  return parsed.dateOnly
    ? dateKey(parsed.timestamp) >= dateKey(readAt.getTime())
    : parsed.timestamp > readAt.getTime();
}

/**
 * A published observation remains usable only for the same bounded window used
 * when a failed refresh retains its previous source inventory.
 */
export function isJobEvidenceCurrent(
  checkedAt: unknown,
  now: Date | string = new Date(),
): boolean {
  if (typeof checkedAt !== "string") {
    return false;
  }
  const checkedTimestamp = new Date(checkedAt).getTime();
  const dateOnlyNow = typeof now === "string" ? parseActiveDeadline(now) : null;
  const readTimestamp =
    dateOnlyNow?.dateOnly === true
      ? dateOnlyNow.timestamp
      : (now instanceof Date ? now : new Date(now)).getTime();
  if (
    Number.isNaN(checkedTimestamp) ||
    Number.isNaN(readTimestamp) ||
    checkedTimestamp > readTimestamp
  ) {
    return false;
  }
  return readTimestamp - checkedTimestamp <= MAX_JOB_EVIDENCE_AGE_MS;
}
