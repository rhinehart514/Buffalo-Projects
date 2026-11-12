import { URL } from "node:url";
import { localDay, addDays } from "../../../events/searchCriteria.mjs";
import { draft, needsEyes } from "./drafts.mjs";

const SITE = "https://buffaloprojects.com";
const TOPICS = ["tech", "startup", "networking"];
const escape = (value) =>
  String(value ?? "")
    .replace(/[*_~`|]/g, "")
    .replace(/\s+/g, " ")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .trim();
const clock = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  hour: "numeric",
  minute: "2-digit",
});
const dayName = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  weekday: "long",
  month: "short",
  day: "numeric",
});
export const dayLabel = (date) => dayName.format(new Date(date + "T12:00:00Z"));

export function tracked(path, campaign) {
  const url = new URL(path, SITE);
  url.searchParams.set("utm_source", "wny-slack");
  url.searchParams.set("utm_medium", "digest");
  url.searchParams.set("utm_campaign", campaign);
  return url.href;
}

/**
 * Everything on WNY Pulse plus Buffalo Projects events that match a builder
 * topic, de-duplicated by the Events search. Pulse stays first within a day.
 */
export async function gatherEvents(search, from, to, now) {
  const everything = await search({ topic: "all", from, to }, now);
  if (!everything.matches) throw new Error("Event search rejected the window");
  const topical = await Promise.all(
    TOPICS.map((topic) => search({ topic, from, to }, now)),
  );
  const wanted = new Set(
    topical.flatMap((result) =>
      (result.matches ?? []).map((event) => event.url + ":" + event.date),
    ),
  );
  const events = everything.matches.filter(
    (event) =>
      event.origin === "WNY Pulse" || wanted.has(event.url + ":" + event.date),
  );
  return { events, notes: everything.notes ?? [] };
}

function eventLine(event) {
  const when =
    event.origin === "WNY Pulse" && event.start
      ? clock.format(new Date(event.start))
      : null;
  const where = event.virtual ? "Online" : event.location;
  const detail = [when, where, event.organizer].filter(Boolean).map(escape);
  return `• <${event.url}|${escape(event.title)}>${detail.length ? " — " + detail.join(" · ") : ""}`;
}

function eventSections(events, days, cap, headings = {}) {
  const priority = [...events].sort(
    (a, b) =>
      Number(b.origin === "WNY Pulse") - Number(a.origin === "WNY Pulse") ||
      a.date.localeCompare(b.date),
  );
  const shown = new Set(priority.slice(0, cap));
  const sections = [];
  for (const date of days) {
    const today = events
      .filter((event) => event.date === date && shown.has(event))
      .sort(
        (a, b) =>
          Number(b.origin === "WNY Pulse") - Number(a.origin === "WNY Pulse") ||
          String(a.start ?? "").localeCompare(String(b.start ?? "")) ||
          a.title.localeCompare(b.title),
      );
    if (today.length)
      sections.push(
        `*${headings[date] || dayLabel(date)}*\n${today.map(eventLine).join("\n")}`,
      );
  }
  return { sections, hidden: events.length - shown.size };
}

function jobLine(job) {
  const detail = [job.employer, job.location, job.workMode, job.pay]
    .filter(Boolean)
    .map(escape);
  return `• <${job.url}|${escape(job.title)}> — ${detail.join(" · ")}`;
}

const section = (text) => ({
  type: "section",
  text: { type: "mrkdwn", text, verbatim: true },
});
const context = (text) => ({
  type: "context",
  elements: [{ type: "mrkdwn", text }],
});
const EVENTS_CREDIT =
  "Events from <https://www.wnypulse.com/calendar|WNY Pulse> and Buffalo Projects. Confirm details before you go.";

function assemble(title, destination, parts, extra = {}) {
  for (const part of parts)
    if (part.length > 2900) throw new Error("Draft section too long for Slack");
  const blocks = [
    { type: "header", text: { type: "plain_text", text: title, emoji: false } },
    ...parts.map((part) =>
      part.startsWith("_") ? context(part.slice(1, -1)) : section(part),
    ),
  ];
  return {
    ...draft([`*${title}*`, ...parts].join("\n\n"), destination, blocks),
    ...extra,
  };
}

export function thisWeek(
  { events, jobs, jobTotal, waiting = [], notes = [] },
  now,
) {
  const from = localDay(now);
  const days = Array.from({ length: 7 }, (_, index) => addDays(from, index));
  const campaign = "this-week";
  const parts = [];
  const listed = eventSections(events, days, 12);
  if (listed.sections.length) {
    parts.push(...listed.sections);
    if (listed.hidden > 0)
      parts.push(
        `<${tracked("/events", campaign)}|And ${listed.hidden} more events this week>`,
      );
    parts.push(`_${EVENTS_CREDIT}_`);
  }
  if (jobs.length) {
    const more = jobTotal - jobs.length;
    parts.push(
      `*New jobs this week*\n${jobs.map(jobLine).join("\n")}` +
        (more > 0
          ? `\n<${tracked("/jobs", campaign)}|And ${more} more new openings>`
          : ""),
      "_Pay is shown only when the employer posted it._",
    );
  }
  const unanswered = needsEyes(waiting, +now);
  if (unanswered.length)
    parts.push(
      `*Still needs eyes*\n${unanswered.length} Ship Friday ${unanswered.length === 1 ? "post has" : "posts have"} no reply yet. Take a look in #ship-friday.`,
    );
  if (!parts.length) return null;
  for (const note of notes) parts.push(`_${escape(note)}_`);
  parts.push(
    "_Looking for something specific? Mention @Buffalo and ask, for example “free tech events this weekend”._",
  );
  return assemble("This Week in Buffalo", "#general", parts, {
    eventCount: events.length,
    jobCount: jobs.length,
  });
}

export function eventsToday({ events, notes = [] }, now) {
  const today = localDay(now);
  const tomorrow = addDays(today, 1);
  const listed = eventSections(events, [today, tomorrow], 15, {
    [today]: "Today",
    [tomorrow]: "Tomorrow",
  });
  if (!listed.sections.length) return null;
  const parts = [...listed.sections];
  if (listed.hidden > 0)
    parts.push(
      `<${tracked("/events", "events-today")}|And ${listed.hidden} more>`,
    );
  for (const note of notes) parts.push(`_${escape(note)}_`);
  parts.push(`_${EVENTS_CREDIT}_`);
  return assemble("Today and tomorrow in Buffalo", "events channel", parts, {
    eventCount: events.length,
  });
}

export function jobsToday({ jobs, total, checkedAt }, state) {
  const posted = new Set(state.ids);
  const unposted = jobs.filter((job) => !posted.has(job.id));
  const fresh = unposted.slice(0, 12);
  if (!fresh.length) return null;
  const more = total - (jobs.length - unposted.length) - fresh.length;
  const parts = [fresh.map(jobLine).join("\n")];
  if (more > 0)
    parts.push(
      `<${tracked("/jobs", "jobs-today")}|And ${more} more new openings>`,
    );
  parts.push("_Pay is shown only when the employer posted it._");
  return assemble("New jobs in Buffalo", "jobs channel", parts, {
    jobCount: fresh.length,
    advance: { since: checkedAt, ids: fresh.map((job) => job.id) },
  });
}
