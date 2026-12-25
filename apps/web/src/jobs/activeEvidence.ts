import { BUFFALO_TIME_ZONE, todayIso } from "@/time/buffaloDate";

/**
 * Strict, shared read-time gate for publishing a job as active.
 *
 * A missing deadline means the source did not expose a closing date. Known
 * rolling/ongoing wording is also accepted because it is affirmative source
 * evidence that the opening remains available. Every fixed deadline must be
 * an exact calendar date, a Buffalo-local date/time, or a zoned ISO datetime.
 */

interface ActiveEvidencePosting {
  freshness?: unknown;
  deadline?: string | null;
  /** A published job's deadline fact, which may come from the description. */
  facts?: { deadline?: { value: string } | null } | null;
}

interface ParsedActiveDeadline {
  dateOnly: boolean;
  timestamp: number;
  localDateTime?: string;
  year: number;
  month: number;
  day: number;
}

/** Source observations older than this are withheld from public reads. */
export const MAX_JOB_EVIDENCE_AGE_MS = 14 * 24 * 60 * 60 * 1_000;

/**
 * A calendar date, optionally with the zone XML Schema dates may carry
 * (`2027-02-09-08:00`, as TalentBrew's validThrough states it). The zone
 * names where the date was written, not a time, so the date is what counts.
 */
const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})(?:Z|[+-]\d{2}:\d{2})?$/;

/** `2027-02-09-08:00` to `2027-02-09`; any other value as given. */
export function withoutDateZone(value: string | null): string | null {
  const zoned =
    value === null
      ? null
      : /^(\d{4}-\d{2}-\d{2})(?:Z|[+-]\d{2}:\d{2})$/.exec(value);
  return zoned?.[1] ?? value;
}
const ISO_DATETIME_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?(Z|[+-]\d{2}:?\d{2})?$/;
const WRITTEN_DATE_PATTERN =
  /^(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),?\s+(\d{4})$/i;
const ROLLING_DEADLINE_PATTERN =
  /\b(?:open|rolling|until\s+filled|ongoing|continuous|standing\s+pool|none)\b/i;

export function hasUnparsedDeadline(value: string | null | undefined): boolean {
  return (
    value !== null &&
    value !== undefined &&
    String(value).trim() !== "" &&
    !ROLLING_DEADLINE_PATTERN.test(String(value)) &&
    parseActiveDeadline(value) === null
  );
}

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

const buffaloWall = new Intl.DateTimeFormat("en-CA", {
  timeZone: BUFFALO_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

function localDateTime(now: Date): string {
  const parts = buffaloWall.formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}:${part("second")}`;
}

/**
 * Keep the wording of the last instant asked for: one read of the list checks
 * a thousand deadlines against the same moment.
 */
function forInstant(say: (now: Date) => string): (now: Date) => string {
  let last: { readonly at: number; readonly said: string } | null = null;
  return (now) => {
    const at = now.getTime();
    if (last?.at !== at) {
      last = { at, said: say(now) };
    }
    return last.said;
  };
}

const buffaloDayAt = forInstant(todayIso);
const buffaloWallAt = forInstant(localDateTime);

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

  const written = WRITTEN_DATE_PATTERN.exec(deadline);
  const writtenMonth = written
    ? [
        "january",
        "february",
        "march",
        "april",
        "may",
        "june",
        "july",
        "august",
        "september",
        "october",
        "november",
        "december",
      ].indexOf(written[1]!.toLowerCase()) + 1
    : 0;
  const dateOnly = DATE_ONLY_PATTERN.exec(deadline);
  if (dateOnly || written) {
    const year = Number(dateOnly?.[1] ?? written?.[3]);
    const month = dateOnly ? Number(dateOnly[2]) : writtenMonth;
    const day = Number(dateOnly?.[3] ?? written?.[2]);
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
  const timezone = iso[8] ? timezoneOffsetMinutes(iso[8]) : null;
  if (
    !isValidCalendarDate(year, month, day) ||
    hour > 23 ||
    minute > 59 ||
    second > 59 ||
    (iso[8] && timezone === null)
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

  const timestamp = localTimestamp - (timezone ?? 0) * 60_000;
  if (!iso[8]) {
    return {
      dateOnly: false,
      timestamp: localTimestamp,
      localDateTime: `${iso[1]}-${iso[2]}-${iso[3]}T${iso[4]}:${iso[5]}:${iso[6] ?? "00"}`,
      year,
      month,
      day,
    };
  }
  return Number.isFinite(timestamp)
    ? { dateOnly: false, timestamp, year, month, day }
    : null;
}

function deadlineOpen(
  deadline: string | null | undefined,
  readAt: Date,
): boolean {
  if (deadline === null || deadline === undefined) {
    return true;
  }
  if (ROLLING_DEADLINE_PATTERN.test(deadline)) {
    return true;
  }

  const parsed = parseActiveDeadline(deadline);
  if (!parsed) {
    return false;
  }

  return parsed.dateOnly
    ? `${parsed.year}-${String(parsed.month).padStart(2, "0")}-${String(parsed.day).padStart(2, "0")}` >=
        buffaloDayAt(readAt)
    : parsed.localDateTime
      ? parsed.localDateTime > buffaloWallAt(readAt)
      : parsed.timestamp > readAt.getTime();
}

/**
 * Return true only when freshness and deadline evidence are publishable. The
 * hiring system's deadline and the deadline fact (the one structured data
 * publishes as validThrough) must both still be open.
 */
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

  return (
    deadlineOpen(posting.deadline, readAt) &&
    deadlineOpen(posting.facts?.deadline?.value, readAt)
  );
}

function readTimestamp(now: Date | string): number {
  if (now instanceof Date) {
    return now.getTime();
  }
  const parsed = parseActiveDeadline(now);
  return parsed?.dateOnly ? parsed.timestamp : new Date(now).getTime();
}

/**
 * A published observation remains usable only for a bounded window; a failed
 * refresh retains a source's previous inventory for less
 * (`MAX_RETAINED_SOURCE_AGE_DAYS` in refresh.ts). A calendar-date read counts
 * as the end of that UTC day.
 */
export function isJobEvidenceCurrent(
  checkedAt: string | null | undefined,
  now: Date | string = new Date(),
): boolean {
  if (!checkedAt) {
    return false;
  }
  const checkedTimestamp = new Date(checkedAt).getTime();
  const readAt = readTimestamp(now);
  if (
    Number.isNaN(checkedTimestamp) ||
    Number.isNaN(readAt) ||
    checkedTimestamp > readAt
  ) {
    return false;
  }
  return readAt - checkedTimestamp <= MAX_JOB_EVIDENCE_AGE_MS;
}
