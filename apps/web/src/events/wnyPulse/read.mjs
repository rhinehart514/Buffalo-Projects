import { z } from "zod";
import { Buffer } from "node:buffer";
import { URL, URLSearchParams } from "node:url";
const { fetch, AbortSignal } = globalThis;
import ICAL from "ical.js";

export const SOURCE = "https://www.wnypulse.com/calendar";
/** Text fields Pulse publishes; anything else is treated as missing. */
const PublicText = z.string().max(3000);
const ORIGIN = "https://www.wnypulse.com";

async function get(url, headers = {}, fetcher = fetch) {
  const response = await fetcher(url, {
    headers,
    redirect: "error",
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok)
    throw new Error(`Pulse read failed: HTTP ${response.status}`);
  return response;
}

// This is the public calendar's current read interface, not an official partner API.
// Discover only its public anon configuration; never use a signed-in session.
export async function readApproved(fetcher = fetch) {
  const html = await (await get(SOURCE, {}, fetcher)).text();
  const asset = html.match(/src="(\/assets\/index-[^"/]+\.js)"/)?.[1];
  if (!asset)
    throw new Error("Pulse calendar interface changed: review integration");
  const js = await (await get(ORIGIN + asset, {}, fetcher)).text();
  const backend = js.match(/https:\/\/[a-z]+\.supabase\.co/)?.[0];
  const key = js
    .match(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g)
    ?.find((value) => {
      try {
        return (
          JSON.parse(Buffer.from(value.split(".")[1], "base64url")).role ===
          "anon"
        );
      } catch {
        return false;
      }
    });
  if (!backend || !key)
    throw new Error("Public calendar configuration changed");
  // Explicit projection excludes submitter IDs and other account metadata.
  const fields =
    "id,title,description,tags,event_url,start_datetime,end_datetime,location,is_virtual,is_free,image_url,organizer_name,status,recurrence_rule,event_exceptions(original_date,exception_type,title_override,location_override,is_virtual_override,new_start_datetime)";
  const rows = [];
  for (let offset = 0; offset < 10000; offset += 500) {
    const url = new URL("/rest/v1/events", backend);
    url.search = new URLSearchParams({
      select: fields,
      status: "eq.approved",
      order: "start_datetime.asc,id.asc",
      limit: "500",
      offset: String(offset),
    });
    const page = await (await get(url, { apikey: key }, fetcher)).json();
    if (!Array.isArray(page))
      throw new Error("Invalid Pulse calendar response");
    rows.push(...page);
    if (page.length < 500) return rows;
  }
  throw new Error("Calendar exceeded safety limit; refusing a partial digest");
}

export function occurrences(rows, from, to) {
  if (
    !(from instanceof Date) ||
    !(to instanceof Date) ||
    !Number.isFinite(+from) ||
    !Number.isFinite(+to) ||
    +to <= +from ||
    +to - +from > 31 * 86400000
  )
    throw new Error("Invalid digest window");
  const found = new Map();
  for (const row of rows) {
    if (row.status !== "approved") continue;
    if (
      !/^[a-f0-9-]{36}$/i.test(row.id) ||
      !PublicText.safeParse(row.title).success ||
      !row.title.trim() ||
      !Number.isFinite(Date.parse(row.start_datetime))
    )
      throw new Error("Invalid approved event");
    const exceptions = row.event_exceptions ?? [];
    const starts = new Map([
      [+new Date(row.start_datetime), row.start_datetime],
    ]);
    if (row.recurrence_rule) {
      starts.clear();
      const rule = ICAL.Recur.fromString(row.recurrence_rule);
      const iterator = rule.iterator(
        ICAL.Time.fromJSDate(new Date(row.start_datetime), true),
      );
      let completed = false;
      for (let index = 0; index < 20000; index++) {
        const next = iterator.next();
        if (!next || +next.toJSDate() >= +to) {
          completed = true;
          break;
        }
        const date = next.toJSDate();
        if (+date >= +from) starts.set(+date, date.toISOString());
      }
      if (!completed) throw new Error("Recurrence exceeded safety limit");
    }
    // Include exceptions moved into the window from outside it.
    for (const exception of exceptions) {
      if (
        exception.new_start_datetime &&
        +new Date(exception.new_start_datetime) >= +from &&
        +new Date(exception.new_start_datetime) < +to
      )
        starts.set(+new Date(exception.original_date), exception.original_date);
    }
    for (const original of starts.values()) {
      const exception = exceptions.find(
        (item) => +new Date(item.original_date) === +new Date(original),
      );
      if (exception?.exception_type === "deleted") continue;
      const start = exception?.new_start_datetime || original;
      if (!Number.isFinite(Date.parse(start)))
        throw new Error("Invalid occurrence date");
      if (+new Date(start) < +from || +new Date(start) >= +to) continue;
      const id = `${row.id}:${new Date(original).toISOString()}`;
      found.set(id, {
        id,
        title: exception?.title_override || row.title,
        start,
        location: exception?.location_override ?? row.location,
        virtual: exception?.is_virtual_override ?? row.is_virtual,
        format:
          (exception?.is_virtual_override ?? row.is_virtual) === true
            ? "online"
            : (exception?.is_virtual_override ?? row.is_virtual) === false
              ? "in-person"
              : null,
        admission:
          row.is_free === true ? "free" : row.is_free === false ? "paid" : null,
        organizer: row.organizer_name,
        description: row.description,
        tags: row.tags,
        registration: row.event_url,
        image: publicImage(row.image_url),
        url: `${ORIGIN}/events/${row.id}?date=${encodeURIComponent(original)}`,
      });
    }
  }
  return [...found.values()].sort(
    (a, b) =>
      Date.parse(a.start) - Date.parse(b.start) || a.id.localeCompare(b.id),
  );
}

// Source images remain optional. Never turn private, local, or non-HTTPS URLs into Slack fetches.
function publicImage(value) {
  if (!PublicText.safeParse(value).success) return undefined;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password)
      return undefined;
    const sourceHosts = new Set([
      "716coffee.club",
      "images.lumacdn.com",
      "lifesciencesny.org",
      "thewitnetwork.com",
      "secure.meetupstatic.com",
    ]);
    const uploaded =
      url.hostname === "spxflisnzphjmnuccfuw.supabase.co" &&
      url.pathname.startsWith("/storage/v1/object/public/");
    if (!uploaded && !sourceHosts.has(url.hostname)) return undefined;
    return url.href;
  } catch {
    return undefined;
  }
}
