import { URL } from "node:url";
const { fetch, AbortSignal } = globalThis;

export async function readBuffalo(criteria, fetcher = fetch) {
  async function page(offset) {
    const response = await fetcher("https://buffaloprojects.com/mcp", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: {
          name: "search_events",
          arguments: {
            from: criteria.from,
            to: criteria.to,
            offset,
            limit: 50,
          },
        },
      }),
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) throw new Error("Buffalo Projects unavailable");
    const raw = await response.text();
    const body =
      raw.startsWith("data:") || raw.startsWith("event:")
        ? raw
            .split("\n")
            .filter((line) => line.startsWith("data:"))
            .map((line) => line.slice(5).trim())
            .join("\n")
        : raw;
    const envelope = JSON.parse(body);
    if (envelope.error || envelope.result?.isError)
      throw new Error("Buffalo Projects search failed");
    const data = envelope.result?.structuredContent;
    if (!Array.isArray(data?.events) || !data.pagination)
      throw new Error("Buffalo Projects response changed");
    return data;
  }
  const first = await page(0),
    events = [...first.events];
  if (first.pagination.totalMatching > 1050)
    throw new Error("Choose a shorter date window for Buffalo Projects");
  if (first.pagination.nextOffset !== null) {
    const offsets = [];
    for (let offset = 50; offset < first.pagination.totalMatching; offset += 50)
      offsets.push(offset);
    for (let index = 0; index < offsets.length; index += 4) {
      const pages = await Promise.all(
        offsets.slice(index, index + 4).map(page),
      );
      for (const result of pages) events.push(...result.events);
    }
    if (events.length < first.pagination.totalMatching)
      throw new Error("Incomplete Buffalo Projects inventory");
  }
  const rows = [];
  for (const event of events) {
    for (const date of event.occurrenceDates ?? [event.nextDate]) {
      if (date < criteria.from || date > criteria.to) continue;
      const url = new URL(event.sourceUrl);
      if (url.protocol !== "https:" || url.username || url.password) continue;
      const venue = event.venue || "";
      const online = /\b(online|virtual|zoom|webinar|remote)\b/i.test(venue);
      const unknown = !venue || /\b(tba|tbd|unknown|hybrid)\b/i.test(venue);
      rows.push({
        sourceId: event.feedId || event.source?.id || null,
        description: event.description,
        title: event.name,
        date,
        dateLabel: event.dateOrCadence,
        organizer: event.host,
        location: venue,
        format: unknown ? null : online ? "online" : "in-person",
        admission: event.admission || null,
        url: url.href,
        registration: url.href,
        checkedAt: event.sourceCheckedAt || event.checkedAt,
        origin: "Buffalo Projects",
        search: [event.name, event.type].join(" "),
      });
    }
  }
  return rows;
}

/** One property's value from an unfolded iCalendar body, unescaped. */
function icsValue(body, name) {
  const line = body
    .split(/\r?\n/)
    .find((row) => row.startsWith(`${name}:`) || row.startsWith(`${name};`));
  return line
    ? line
        .slice(line.indexOf(":") + 1)
        .replace(/\\([,;\\])/g, "$1")
        .replace(/\\n/gi, " ")
        .trim()
    : null;
}

const icsDay = (value) =>
  `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`;

const clock = (value) => {
  const hour = Number(value.slice(9, 11));
  return `${hour % 12 || 12}${value.slice(11, 13) === "00" ? "" : `:${value.slice(11, 13)}`}`;
};

/**
 * Buffalo Projects' own weekly build nights. They live on the Tuesday nights
 * page, not in the events index, so they are read from its calendar, whose
 * EXDATEs already skip holiday weeks and one-off cancellations.
 */
export async function readBuildNights(criteria, fetcher = fetch) {
  const response = await fetcher(
    "https://buffaloprojects.com/tuesdays/calendar.ics",
    { signal: AbortSignal.timeout(12000) },
  );
  if (!response.ok) throw new Error("Buffalo Projects unavailable");
  const text = (await response.text()).replace(/\r?\n[ \t]/g, "");
  // The night itself; the time zone block above it has DTSTARTs of its own.
  const body = text.slice(text.indexOf("BEGIN:VEVENT"));
  const start = icsValue(body, "DTSTART");
  const end = icsValue(body, "DTEND");
  const rule = icsValue(body, "RRULE");
  const address = icsValue(body, "LOCATION");
  const summary = icsValue(body, "DESCRIPTION");
  const link = icsValue(body, "URL");
  if (
    !start ||
    !/^\d{8}T\d{6}$/.test(start) ||
    !end ||
    !/^\d{8}T\d{6}$/.test(end) ||
    !rule?.includes("FREQ=WEEKLY") ||
    !link
  )
    throw new Error("Buffalo Projects build nights changed");
  const url = new URL(link);
  if (url.protocol !== "https:" || url.hostname !== "buffaloprojects.com")
    throw new Error("Unexpected build night link");
  const skipped = new Set(
    [...body.matchAll(/^EXDATE[^:]*:(.+)$/gm)].flatMap((match) =>
      match[1].split(",").map((value) => icsDay(value.trim())),
    ),
  );
  const hours = `${clock(start)}–${clock(end)} ${Number(end.slice(9, 11)) < 12 ? "AM" : "PM"}`;
  const checkedAt = new Date().toISOString();
  const nights = [];
  const first = Date.parse(`${icsDay(start)}T12:00:00Z`);
  const from = Math.max(first, Date.parse(`${criteria.from}T12:00:00Z`));
  // The first night on or after `from` that falls on the series' weekday.
  const offset = ((((from - first) / 86400000) % 7) + 7) % 7;
  for (
    let day = from + (offset ? 7 - offset : 0) * 86400000;
    day <= Date.parse(`${criteria.to}T12:00:00Z`);
    day += 7 * 86400000
  ) {
    const date = new Date(day).toISOString().slice(0, 10);
    if (!skipped.has(date)) nights.push(date);
  }
  return nights.map((date) => ({
    sourceId: "buffalo-projects-build-nights",
    description: summary,
    title: "Buffalo Projects build night",
    date,
    dateLabel: `${new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" }).format(new Date(date + "T12:00:00Z"))}, ${hours}`,
    organizer: "Buffalo Projects",
    location: address,
    format: "in-person",
    admission: /free/i.test(summary ?? "") ? "free" : null,
    url: url.href,
    registration: url.href,
    checkedAt,
    origin: "Buffalo Projects",
    own: true,
    // Matches the tech, startup and networking topics: it is all three.
    search: "build night builder startup founder tech networking side project",
  }));
}
