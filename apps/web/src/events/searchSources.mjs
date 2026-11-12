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

/**
 * Buffalo Projects' own weekly build nights. They live on the cohort page, not
 * in the events index, so they are read from the public vision tool, which
 * already skips holiday weeks and one-off cancellations.
 */
export async function readBuildNights(criteria, fetcher = fetch) {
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
      params: { name: "get_buffalo_projects_vision", arguments: {} },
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
  const nights = JSON.parse(body).result?.structuredContent?.weeklyNights;
  if (!nights || !Array.isArray(nights.nextNights))
    throw new Error("Buffalo Projects build nights changed");
  const url = new URL(nights.url);
  if (url.protocol !== "https:" || url.hostname !== "buffaloprojects.com")
    throw new Error("Unexpected build night link");
  const checkedAt = new Date().toISOString();
  return nights.nextNights
    .filter(
      (date) =>
        /^\d{4}-\d{2}-\d{2}$/.test(date) &&
        date >= criteria.from &&
        date <= criteria.to,
    )
    .map((date) => ({
      sourceId: "buffalo-projects-build-nights",
      description: nights.summary,
      title: "Buffalo Projects build night",
      date,
      dateLabel: `${new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" }).format(new Date(date + "T12:00:00Z"))}, ${nights.hours.replace(/\s*pm$/i, " PM")}`,
      organizer: "Buffalo Projects",
      location: nights.address,
      format: "in-person",
      admission: /free/i.test(nights.cost) ? "free" : null,
      url: url.href,
      registration: url.href,
      checkedAt,
      origin: "Buffalo Projects",
      own: true,
      // Matches the tech, startup and networking topics: it is all three.
      search:
        "build night builder startup founder tech networking side project",
    }));
}
