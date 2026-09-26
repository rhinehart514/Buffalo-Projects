export const BUILD_TIME_ZONE = "America/New_York";

export function calendarDay(now: Date): string {
  if (!Number.isFinite(now.getTime())) {throw new RangeError("Invalid clock");}
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: BUILD_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (name: string) =>
    parts.find((value) => value.type === name)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function dayNumber(day: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(day)) {throw new RangeError("Use YYYY-MM-DD");}
  const date = new Date(`${day}T00:00:00.000Z`);
  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== day
  ) {
    throw new RangeError("Invalid calendar day");
  }
  return date.getTime() / 86_400_000;
}

export function addDays(day: string, count: number): string {
  if (!Number.isInteger(count)) {throw new RangeError("Days must be integers");}
  return new Date((dayNumber(day) + count) * 86_400_000)
    .toISOString()
    .slice(0, 10);
}

/** Monday through Sunday, in Buffalo. This is the displayed operating convention. */
export function weekStart(day: string): string {
  const date = new Date(dayNumber(day) * 86_400_000);
  return addDays(day, -((date.getUTCDay() + 6) % 7));
}
