const DAY = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "America/New_York",
});

/** "Nov 13": one space, whatever spacing the locale data carries. */
export function sentOn(iso: string): string {
  return DAY.format(new Date(iso)).replace(/\s+/g, " ").trim();
}

/** An address as a person says it: no scheme, no "www.", no trailing slash. */
export function addressLabel(url: string): string {
  return url
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .replace(/[?#].*$/, "")
    .replace(/\/+$/, "");
}

/** The first word of whoever it goes to, as the send button says it. */
export function firstOf(to: string): string {
  return to.trim().replace(/^@/, "").split(/\s+/)[0] ?? "";
}
