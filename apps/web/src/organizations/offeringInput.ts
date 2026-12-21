/**
 * Reading what someone types when they post a role or an event: a time said
 * the way people say it, pay as a figure and a unit, a link without its
 * scheme. Nothing here guesses a fact: an input that can't be read is null.
 */

export type ClockTime = { hour: number; minute: number };

/** "6", "6pm", "6:30 pm", "18:30" or "noon" as a time of day. */
export function parseTime(text: string): ClockTime | null {
  const said = text.trim().toLowerCase().replace(/\./g, "");
  if (said === "noon") {
    return { hour: 12, minute: 0 };
  }
  const match = /^(\d{1,2})(?::(\d{2}))?\s*(am|pm|a|p)?$/.exec(said);
  if (!match) {
    return null;
  }
  const raw = Number(match[1]);
  const minute = match[2] ? Number(match[2]) : 0;
  const half = match[3]?.[0];
  if (minute > 59 || raw > 23 || (half && (raw < 1 || raw > 12))) {
    return null;
  }
  let hour = raw;
  if (half === "p" && raw < 12) {
    hour = raw + 12;
  } else if (half === "a" && raw === 12) {
    hour = 0;
  } else if (!half && raw >= 1 && raw <= 7) {
    // Said bare, "6" is the evening: nobody posts an event for 6 in the morning.
    hour = raw + 12;
  }
  return { hour, minute };
}

/** A time of day as the product says it: "6:00 pm". */
export function timeLabel(time: ClockTime): string {
  const half = time.hour >= 12 ? "pm" : "am";
  const hour = time.hour % 12 === 0 ? 12 : time.hour % 12;
  return `${hour}:${String(time.minute).padStart(2, "0")} ${half}`;
}

/** A time of day as a datetime-local field holds it: "18:00". */
export function timeValue(time: ClockTime): string {
  return `${String(time.hour).padStart(2, "0")}:${String(time.minute).padStart(2, "0")}`;
}

export type DayChoice = {
  /** YYYY-MM-DD in the browser's own time. */
  value: string;
  weekday: string;
  day: number;
  /** Set on the first of a month, and on the first day offered. */
  month: string | null;
};

const WEEKDAY = new Intl.DateTimeFormat("en-US", { weekday: "short" });
const MONTH = new Intl.DateTimeFormat("en-US", { month: "short" });

/** The days from `from` on, one per choice, in the browser's own time. */
export function upcomingDays(from: Date, count: number): DayChoice[] {
  return Array.from({ length: count }, (_, index) => {
    const at = new Date(
      from.getFullYear(),
      from.getMonth(),
      from.getDate() + index,
    );
    const pad = (value: number) => String(value).padStart(2, "0");
    return {
      value: `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`,
      weekday: index === 0 ? "Today" : WEEKDAY.format(at),
      day: at.getDate(),
      month: index === 0 || at.getDate() === 1 ? MONTH.format(at) : null,
    };
  });
}

export type PayUnit = "hour" | "year";
export type PayParts = { low: string; high: string; unit: PayUnit };

function figure(text: string): number | null {
  const digits = text.replace(/[$,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(digits)) {
    return null;
  }
  const value = Number(digits);
  return value > 0 ? value : null;
}

function dollars(value: number): string {
  return `$${value.toLocaleString("en-US", {
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

/** Pay as the posting states it: "$19–$21 an hour". Empty when no figure is given. */
export function payText(parts: PayParts): string | null {
  const low = figure(parts.low);
  const high = figure(parts.high);
  const unit = parts.unit === "hour" ? "an hour" : "a year";
  if (low === null && high === null) {
    return parts.low.trim() || parts.high.trim() ? null : "";
  }
  if (low !== null && high !== null && high !== low) {
    return high > low ? `${dollars(low)}–${dollars(high)} ${unit}` : null;
  }
  return `${dollars(low ?? high ?? 0)} ${unit}`;
}

/** The figures and unit in pay this product wrote; null for any other wording. */
export function readPay(text: string): PayParts | null {
  const match = /^\$([\d,.]+)(?:[–-]\$([\d,.]+))? an? (hour|year)$/.exec(
    text.trim(),
  );
  if (!match?.[1] || !match[3]) {
    return null;
  }
  return {
    low: match[1],
    high: match[2] ?? "",
    unit: match[3] === "hour" ? "hour" : "year",
  };
}

/** Where a job's applications go: one of a page, an address or a number. */
export type ApplyTo = {
  readonly url: string | null;
  readonly applyEmail: string | null;
  readonly applyPhone: string | null;
};

/** A link, an email or a phone number, whichever was typed; null when none is. */
export function readApply(text: string): ApplyTo | null {
  const said = text.trim().replace(/^(?:mailto|tel):/iu, "");
  const nowhere = { url: null, applyEmail: null, applyPhone: null };
  if (/^[\w.+-]+@[\w-]+(?:\.[\w-]+)+$/u.test(said)) {
    return { ...nowhere, applyEmail: said.toLowerCase() };
  }
  if (/^[\d\s().+-]+$/u.test(said)) {
    const digits = said.replace(/\D/gu, "").replace(/^1(?=\d{10}$)/u, "");
    return digits.length === 10 ? { ...nowhere, applyPhone: said } : null;
  }
  const url = said.includes("@") ? null : tidyLink(said);
  return url ? { ...nowhere, url } : null;
}

/** A pasted or typed link with its scheme; null when it isn't one. */
export function tidyLink(text: string): string | null {
  const said = text.trim();
  if (!said) {
    return null;
  }
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(said)
    ? said
    : `https://${said}`;
  try {
    const link = new URL(withScheme);
    const web = link.protocol === "http:" || link.protocol === "https:";
    return web && link.hostname.includes(".") && !link.username
      ? link.toString()
      : null;
  } catch {
    return null;
  }
}
