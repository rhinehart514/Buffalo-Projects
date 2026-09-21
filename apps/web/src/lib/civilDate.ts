/** Calendar arithmetic, not elapsed milliseconds. This preserves weeks across DST. */
const DAY_MS = 86_400_000;
export const BUFFALO_TIME_ZONE = "America/New_York";

export function civilDay(value: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error("Expected a YYYY-MM-DD date");
  }
  const milliseconds = Date.parse(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(milliseconds) || new Date(milliseconds).toISOString().slice(0, 10) !== value) {
    throw new Error("Invalid calendar date");
  }
  return Math.floor(milliseconds / DAY_MS);
}

export function addCivilDays(value: string, days: number): string {
  if (!Number.isSafeInteger(days)) throw new Error("Days must be an integer");
  return new Date((civilDay(value) + days) * DAY_MS).toISOString().slice(0, 10);
}

export function localDate(now: Date, timeZone = BUFFALO_TIME_ZONE): string {
  if (!Number.isFinite(now.getTime())) throw new Error("Invalid time");
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(now);
  const part = (kind: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === kind)?.value;
  const result = `${part("year")}-${part("month")}-${part("day")}`;
  civilDay(result);
  return result;
}

export function weekStarting(date: string): string {
  const day = new Date(civilDay(date) * DAY_MS).getUTCDay();
  return addCivilDays(date, -((day + 6) % 7));
}

export function buildArcProgress(startedOn: string, today: string) {
  const elapsedDays = civilDay(today) - civilDay(startedOn);
  return {
    startedOn,
    endsOn: addCivilDays(startedOn, 84),
    week: elapsedDays < 0 ? 0 : Math.min(12, Math.floor(elapsedDays / 7) + 1),
    elapsedDays: Math.max(0, elapsedDays),
    daysRemaining: Math.max(0, 84 - Math.max(0, elapsedDays)),
    period: elapsedDays < 0 ? "upcoming" as const : elapsedDays >= 84 ? "complete" as const : "active" as const,
  };
}
