export function icsDateTime(date: string, time: string) {
  return `${date.replaceAll("-", "")}T${time.replace(":", "")}00`;
}

/** The America/New_York VTIMEZONE every Buffalo Projects calendar file carries. */
export function buffaloTimeZone(timeZone: string, includeLocation = false) {
  return [
    "BEGIN:VTIMEZONE",
    `TZID:${timeZone}`,
    ...(includeLocation ? [`X-LIC-LOCATION:${timeZone}`] : []),
    "BEGIN:DAYLIGHT",
    "TZOFFSETFROM:-0500",
    "TZOFFSETTO:-0400",
    "TZNAME:EDT",
    "DTSTART:19700308T020000",
    "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU",
    "END:DAYLIGHT",
    "BEGIN:STANDARD",
    "TZOFFSETFROM:-0400",
    "TZOFFSETTO:-0500",
    "TZNAME:EST",
    "DTSTART:19701101T020000",
    "RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU",
    "END:STANDARD",
    "END:VTIMEZONE",
  ];
}

export function escapeCalendarText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

export function foldCalendarLine(line: string): string[] {
  const encoder = new TextEncoder();
  const folded: string[] = [];
  let current = "";
  // ICS folds at 75 UTF-8 octets; code-point iteration keeps multibyte characters intact.
  for (const character of line) {
    const candidate = `${current}${character}`;
    if (encoder.encode(candidate).length <= 75) {
      current = candidate;
      continue;
    }
    folded.push(current);
    current = ` ${character}`;
  }
  folded.push(current);
  return folded;
}

/** Existing private subscription feeds use this folding width; changing it changes their bytes. */
export function foldPresenceCalendarLine(line: string): string {
  const parts: string[] = [];
  let rest = line;
  while (rest.length > 74) {
    parts.push(rest.slice(0, 74));
    rest = ` ${rest.slice(74)}`;
  }
  parts.push(rest);
  return parts.join("\r\n");
}
