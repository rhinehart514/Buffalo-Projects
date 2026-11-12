import { readApproved, occurrences } from "./wnyPulse/read.mjs";
import { interpret, matchesFilters } from "./searchCriteria.mjs";
import { SourceCache } from "./searchCache.mjs";
import { readBuffalo, readBuildNights } from "./searchSources.mjs";
import { mergeEvents, distinctEvents } from "./searchIdentity.mjs";
import { localDay as day, addDays as add } from "./searchCriteria.mjs";
import { EventSearchCriteriaSchema } from "./searchContract.ts";
const cache = new SourceCache();

export async function searchEvents(
  text,
  now = new Date(),
  previous,
  options = {},
) {
  const parsed =
    text instanceof Object
      ? { criteria: text }
      : interpret(text, now, previous);
  const validation = EventSearchCriteriaSchema.safeParse(parsed.criteria);
  const criteria = validation.success ? validation.data : undefined;
  if (!criteria)
    return { help: parsed.help || "Please use supported event filters." };
  const sourceCache = options.cache || cache;
  // A build-nights question reads only our nights; the other sources stay unread.
  const skip = async () => ({ rows: [], at: Date.now() });
  const reads = await Promise.allSettled([
    criteria.ours
      ? skip()
      : sourceCache.get("pulse-v2", options.pulse || readApproved),
    criteria.ours
      ? skip()
      : sourceCache.get(`buffalo-v4:${criteria.from}:${criteria.to}`, () =>
          (options.buffalo || readBuffalo)(criteria),
        ),
    sourceCache.get(`nights-v1:${criteria.from}:${criteria.to}`, () =>
      (options.nights || readBuildNights)(criteria),
    ),
  ]);
  const notes = [];
  let pulse = [],
    buffalo = [];
  if (reads[0].status === "fulfilled") {
    try {
      // Broader UTC read, followed by an exact New York calendar-date filter.
      pulse = occurrences(
        reads[0].value.rows,
        new Date(criteria.from + "T00:00:00Z"),
        new Date(add(criteria.to, 2) + "T00:00:00Z"),
      )
        .filter(
          (event) =>
            day(new Date(event.start)) >= criteria.from &&
            day(new Date(event.start)) <= criteria.to &&
            +new Date(event.start) >= +now,
        )
        .map((event) => ({
          ...event,
          sourceId: "wny-pulse",
          date: day(new Date(event.start)),
          dateLabel: new Intl.DateTimeFormat("en-US", {
            timeZone: "America/New_York",
            weekday: "short",
            month: "short",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit",
            timeZoneName: "short",
          }).format(new Date(event.start)),
          origin: "WNY Pulse",
          checkedAt: new Date(reads[0].value.at).toISOString(),
          search: [event.title, ...(event.tags ?? [])].join(" "),
        }));
      if (reads[0].value.stale)
        notes.push(
          "WNY Pulse refresh failed. Using cached listings checked " +
            new Date(reads[0].value.at).toISOString() +
            ".",
        );
    } catch {
      notes.push(
        "WNY Pulse could not be read; these results may be incomplete.",
      );
    }
  } else
    notes.push("WNY Pulse is unavailable; these results may be incomplete.");
  if (reads[1].status === "fulfilled") {
    buffalo = reads[1].value.rows;
    if (reads[1].value.stale)
      notes.push(
        "Buffalo Projects refresh failed. Using cached listings checked " +
          new Date(reads[1].value.at).toISOString() +
          ".",
      );
  } else
    notes.push(
      "Buffalo Projects is unavailable; these results may be incomplete.",
    );
  // Our own nights are listed with Buffalo Projects' events; a failed read only loses them.
  if (reads[2].status === "fulfilled") {
    // Tonight's night drops off once it ends at 9 PM New York time.
    const hour = Number(
      new Intl.DateTimeFormat("en-US", {
        timeZone: "America/New_York",
        hour: "numeric",
        hourCycle: "h23",
      }).format(now),
    );
    const over = (row) =>
      row.date < criteria.from ||
      row.date > criteria.to ||
      row.date < day(now) ||
      (row.date === day(now) && hour >= 21);
    buffalo = [...reads[2].value.rows.filter((row) => !over(row)), ...buffalo];
  }
  const matches = mergeEvents(pulse, buffalo, criteria.topic).filter(
    (event) =>
      matchesFilters(event, criteria) &&
      !isReference(event, criteria.reference),
  );
  let selected = matches;
  if (options.judge) {
    try {
      const eligible = mergeEvents(pulse, buffalo, "all").filter(
        (event) =>
          matchesFilters(event, criteria) &&
          !isReference(event, criteria.reference),
      );
      const preciseKeys = new Set(
        matches.map((event) => event.url + ":" + event.date),
      );
      const pool = [
        ...matches,
        ...eligible.filter(
          (event) => !preciseKeys.has(event.url + ":" + event.date),
        ),
      ].slice(0, 40);
      const order = await options.judge(criteria, pool, options.request);
      if (order) {
        const byKey = new Map(
          eligible.map((event) => [event.url + ":" + event.date, event]),
        );
        const judged = [...new Set(order)]
          .map((key) => byKey.get(key))
          .filter(Boolean);
        const keys = new Set(
          judged.map((event) => event.url + ":" + event.date),
        );
        selected = criteria.reference
          ? judged
          : [
              ...judged,
              ...matches.filter(
                (event) => !keys.has(event.url + ":" + event.date),
              ),
            ];
        // Source priority is authority policy and cannot be overruled by a model.
        selected.sort(
          (a, b) =>
            Number(b.origin === "WNY Pulse") - Number(a.origin === "WNY Pulse"),
        );
      } else if (criteria.purpose || criteria.reference)
        notes.push(
          "Semantic matching is unavailable; showing topic matches rather than judging the requested fit.",
        );
    } catch {
      notes.push(
        "Semantic matching failed; showing source-backed topic matches.",
      );
    }
  } else if (criteria.purpose || criteria.reference)
    notes.push(
      "Semantic matching is unavailable; showing topic matches rather than judging the requested fit.",
    );
  // Buffalo Projects' own build nights lead any list they match.
  selected = [
    ...selected.filter((event) => event.own),
    ...selected.filter((event) => !event.own),
  ];
  return {
    criteria,
    matches: criteria.distinct ? distinctEvents(selected) : selected,
    notes,
  };
}

function isReference(event, reference) {
  if (!reference) return false;
  if (event.id?.startsWith(reference.id + ":")) return true;
  const normalize = (value) =>
    String(value || "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
  const host = normalize(event.organizer),
    owner = normalize(reference.organizer);
  const compatibleHost =
    host === owner || (owner.length >= 10 && host.includes(owner));
  return (
    normalize(event.title) === normalize(reference.title) && compatibleHost
  );
}
