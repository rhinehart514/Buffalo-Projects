import { readFile, writeFile, rename } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";

import {
  RequestReadingSchema,
  readingInstructions,
  readingMessage,
} from "../../queries/requestReading.ts";
import {
  addDays,
  localDay,
  validateCriteria,
} from "../../events/searchCriteria.mjs";
import {
  referenceCriteria,
  referenceTopic,
  resolvePublicReference,
} from "../../events/searchReference.mjs";
import { alternatives, jobPhrase } from "../../jobs/searchRequests.mjs";
import { ASK_HELP, continuesThread } from "./route.mjs";
import { windowLabel } from "./presentation.mjs";

/**
 * A model reads each addressed message once into typed filters; this module
 * turns that reading into a request the runtime can run. Code keeps the rules:
 * date windows and counts, refusals for what can't be applied, and the nearest
 * search we can offer instead. The model never supplies a listing or a fact.
 */

const Configuration = z
  .object({
    enabled: z.boolean(),
    model: z.string().min(1),
    /** Persisted ceiling on model calls per UTC day; past it the local parser answers. */
    dailyCalls: z.number().int().min(0).max(5000),
    keyFile: z.string().min(1),
  })
  .strict();

const WHY = {
  exclusion: "leave things out of a search",
  two_choices: "search two choices at once",
  distance: "search by distance",
  time_of_day: "search by time of day",
  part_or_full_time: "filter by part-time or full-time",
  season: "filter by season",
  programming_language: "filter by programming language",
  two_towns_or_two_choices: "search two towns or two choices at once",
  other: "apply that",
};

const PROGRAMS =
  "I can't search programs and funding from Slack yet. Buffalo Projects lists source-checked starting points at <https://buffaloprojects.com/start|buffaloprojects.com/start>.";

const DIRECT = {
  help: ASK_HELP,
  about_bot:
    "I'm a bot run by Buffalo Projects. I look up Buffalo events and jobs from public listings. A person reads any feedback you send.",
  thanks: "You're welcome.",
  off_topic:
    "I only know Buffalo events and jobs. Try “tech events this week” or “remote software jobs”.",
  unclear:
    "Are you looking for events or jobs? For example: “tech events this week” or “remote software jobs”.",
  events_and_jobs:
    "I can do one at a time. Ask “events this week” or “jobs in Buffalo” and I'll search that.",
  one_listing:
    "I can't open one listing from here. Its link has the details; or ask a new search, like “remote software jobs”.",
  post_a_job:
    "I can't post openings. Buffalo Projects lists jobs from public careers pages and job boards, so a role on your own careers page may already be indexed. Check <https://buffaloprojects.com/jobs|buffaloprojects.com/jobs>.",
};

/**
 * Only these would make a search wrong if run without them; everything else is
 * searched and named. Leaving something out of an events list (“not a bar”) is
 * low-risk and searched with a note; leaving something out of jobs is refused.
 */
const BLOCKING = {
  jobs: new Set(["exclusion", "two_towns_or_two_choices"]),
  events: new Set(["two_towns_or_two_choices"]),
};
/** Filler a person would never expect to be a filter; never shown as “not used”. */
const FILLER =
  /^(?:any(?:thing)?|some(?:thing)?|stuff|things?|what'?s (?:going on|on|happening)|whats (?:going on|on)|going on|happening|pls|please|plz|events?\W*|jobs?\W*|hey|hi|hello|thanks?|lol|ok(?:ay)?|so|just|like|the|a|an)$/i;
const SHORT = {
  distance: "distance",
  time_of_day: "time of day",
  part_or_full_time: "part-time or full-time",
  season: "season",
  programming_language: "programming language",
};

const title = (value) =>
  value.replace(/\b\w/g, (letter) => letter.toUpperCase());
const isoDay = (value) => /^\d{4}-\d{2}-\d{2}$/.test(String(value ?? ""));

/** An event search written back as something a person could type. */
export function eventPhrase(criteria) {
  const words = [
    criteria.admission,
    criteria.format,
    criteria.topic === "all" ? null : criteria.topic,
    "events",
  ];
  const when =
    criteria.from && criteria.to
      ? windowLabel(criteria.from, criteria.to)
      : "this week";
  return `${words.filter(Boolean).join(" ")} ${when}`;
}

/** “west seneca or lancaster” → one search per choice, built from everything else asked. */
function eachChoice(kind, phrase, criteria) {
  const parts = phrase
    .toLowerCase()
    .split(/\s*(?:,|\bor\b|\band\b|\/)\s*/)
    .map((part) => part.replace(/^(?:in|at|near)\s+/, "").trim())
    .filter((part) => part && part.length < 40);
  if (parts.length < 2) return [];
  if (kind === "jobs")
    return parts
      .slice(0, 2)
      .map((part) => jobPhrase({ ...criteria, location: title(part) }));
  const topics = parts.filter((part) =>
    ["tech", "startup", "networking"].includes(part),
  );
  return topics.slice(0, 2).map((topic) => eventPhrase({ ...criteria, topic }));
}

function refusal(kind, cannot, criteria) {
  const first = cannot[0];
  const choices =
    first.reason === "two_towns_or_two_choices"
      ? eachChoice(kind, first.phrase, criteria)
      : [];
  const options = choices.length
    ? choices
    : kind === "jobs"
      ? [...new Set(alternatives(first.phrase.toLowerCase(), criteria))]
          .map((option) =>
            option === "jobs" ? "remote software jobs" : option,
          )
          .slice(0, 2)
      : [eventPhrase(criteria)];
  if (choices.length)
    return {
      help: `I can search one ${kind === "jobs" ? "town" : "topic"} at a time (“${first.phrase}”). Try “${options.join("”, then “")}”.`,
    };
  const offer = options.join("” or “");
  return {
    help: `I can't ${WHY[first.reason] || WHY.other} yet (“${first.phrase}”), so I didn't search rather than risk showing the wrong ${kind}. Try “${offer}”, or ask without that part.`,
  };
}

function jobCriteria(reading, base) {
  const read = reading.jobs;
  const criteria = { ...base };
  const set = (key, value) => {
    if (value !== null && value !== undefined && value !== false)
      criteria[key] = value;
  };
  set("workMode", read.workMode);
  set("seniority", read.seniority);
  set("opportunityKind", read.opportunityKind);
  set("sector", read.sector);
  set("techOnly", read.techOnly || undefined);
  set("noDegreeRequired", read.noDegreeRequired || undefined);
  // “In Buffalo” is a real filter (it leaves out Amherst); only the region names mean “anywhere”.
  if (
    read.town &&
    !/^(?:wny|western new york|buffalo area|buffalo region)$/i.test(
      read.town.trim(),
    )
  )
    criteria.location = title(read.town.trim()).slice(0, 60);
  if (read.employer) {
    // “43North companies” or “the 43North portfolio” name the same filter as “43North”.
    const employer = read.employer
      .trim()
      .replace(/^the\s+/i, "")
      .replace(
        /(?:'s)?\s+(?:portfolio\s+)?(?:companies|company|startups|portfolio|firms)$/i,
        "",
      )
      .trim();
    criteria.employer = (
      /^43\s?north$/i.test(employer) ? "43North" : employer
    ).slice(0, 60);
  }
  if (read.roleWords)
    criteria.role = read.roleWords
      .trim()
      .toLowerCase()
      .replace(/\bnursing\b/g, "nurse")
      .slice(0, 40);
  if (read.minAnnualPay !== null) {
    const annual = Math.round(read.minAnnualPay);
    if (!(annual >= 10_000 && annual <= 1_000_000))
      return {
        help: "Please ask for a minimum pay between $10k and $1M a year.",
      };
    criteria.minAnnualPay = annual;
    const written = read.payAsWritten?.trim().replace(/\+$/, "").slice(0, 20);
    // The label is computed from the number; the wording only says whether they meant hourly.
    const hourly = written && /\b(?:h(?:ou)?r|hourly)\b/i.test(written);
    const perHour = Math.round((annual / 2080) * 100) / 100;
    criteria.payLabel = hourly
      ? `$${perHour}/hour+`
      : `$${Math.round(annual / 1000)}k+`;
  }
  if (read.count !== null) {
    if (!(Number.isInteger(read.count) && read.count >= 1 && read.count <= 10))
      return { help: "Please ask for between 1 and 10 jobs." };
    criteria.limit = read.count;
  }
  return { criteria };
}

async function eventCriteria(reading, base, now, pulseRows) {
  const read = reading.events;
  const today = localDay(now);
  const criteria = {
    topic: read.topic !== "all" ? read.topic : (base?.topic ?? "all"),
    from: isoDay(read.from) ? read.from : (base?.from ?? today),
    to: isoDay(read.to)
      ? read.to
      : isoDay(read.from)
        ? read.from
        : (base?.to ?? addDays(today, 6)),
    admission: read.admission ?? base?.admission ?? null,
    format: read.format ?? base?.format ?? null,
  };
  if (read.count !== null) {
    if (!(Number.isInteger(read.count) && read.count >= 1 && read.count <= 10))
      return { help: "Please request between 1 and 10 events." };
    criteria.limit = read.count;
  } else if (base?.limit) criteria.limit = base.limit;
  if (read.distinct || base?.distinct) criteria.distinct = true;
  if (read.similarTo) {
    let rows;
    try {
      rows = await pulseRows();
    } catch {
      return {
        help: "I could not check the public event names. Please try again shortly or name a topic such as networking.",
      };
    }
    const reference = resolvePublicReference(read.similarTo, rows);
    if (!reference)
      return {
        help: `I couldn't find “${read.similarTo}” in the public event listings. Try its fuller name, or a topic such as networking.`,
      };
    criteria.reference = referenceCriteria(reference);
    criteria.distinct = true;
    if (criteria.topic === "all")
      criteria.topic = referenceTopic(criteria.reference);
  } else if (base?.reference) criteria.reference = base.reference;
  return validateCriteria(criteria, now);
}

/** Whether the reading names any filter we can apply, beyond what it can't. */
function asksForAnything(kind, reading) {
  if (kind === "jobs") {
    const read = reading.jobs;
    return Boolean(
      read.workMode ||
      read.seniority ||
      read.opportunityKind ||
      read.sector ||
      read.techOnly ||
      read.town ||
      read.minAnnualPay ||
      read.roleWords ||
      read.employer ||
      read.noDegreeRequired,
    );
  }
  const read = reading.events;
  return Boolean(
    read.topic !== "all" ||
    read.from ||
    read.admission ||
    read.format ||
    read.similarTo,
  );
}

function wholeQuestion(kind, item) {
  const example =
    kind === "jobs"
      ? "“remote software jobs” or “jobs in Amherst”"
      : "“tech events this week” or “free events Saturday”";
  return {
    help: `I can't ${WHY[item.reason] || WHY.other} yet (“${item.phrase}”), and that's the whole question, so I didn't guess. I can search ${kind} by ${kind === "jobs" ? "role, town, pay, level and remote or on-site" : "topic, date, free or paid, and online or in-person"}. Try ${example}.`,
  };
}

/**
 * The model's reading → `{kind, parsed}` in the runtime's own shape:
 * `parsed` is `{criteria, ignored?}` for a search or `{help}` for an answer.
 */
export async function requestFromReading(
  reading,
  { now, previous, pulseRows, continues = false },
) {
  const reading_ = RequestReadingSchema.parse(reading);
  const { kind } = reading_;
  if (kind === "programs") return { kind: "help", parsed: { help: PROGRAMS } };
  if (DIRECT[kind]) return { kind: "help", parsed: { help: DIRECT[kind] } };
  // A short reply in the thread keeps the earlier filters even if the model missed it.
  const base =
    (reading_.followUp || continues) && previous?.kind === kind
      ? previous.criteria
      : undefined;
  const built =
    kind === "jobs"
      ? jobCriteria(reading_, base ?? {})
      : await eventCriteria(reading_, base, now, pulseRows);
  if (!built.criteria) return { kind, parsed: built };
  // “Remote or onsite” is no preference, not two places: search without a work mode and say so.
  const eitherMode = (item) =>
    item.reason === "two_towns_or_two_choices" &&
    /\b(?:remote|hybrid|on-?site|in[- ]person)\b/i.test(item.phrase);
  if (kind === "jobs" && reading_.cannotApply.some(eitherMode)) {
    delete built.criteria.workMode;
    reading_.cannotApply = reading_.cannotApply.map((item) =>
      eitherMode(item)
        ? { phrase: `${item.phrase} (either)`, reason: "other" }
        : item,
    );
  }
  const blocking = reading_.cannotApply.filter((item) =>
    BLOCKING[kind]?.has(item.reason),
  );
  if (blocking.length)
    return { kind, parsed: refusal(kind, blocking, built.criteria) };
  // When the part we can't apply is the whole question (“events after 6pm”), say so instead of listing everything.
  if (reading_.cannotApply.length && !base && !asksForAnything(kind, reading_))
    return { kind, parsed: wholeQuestion(kind, reading_.cannotApply[0]) };
  // Searched without: shown under the heading so the person can check each listing.
  const couldNot = reading_.cannotApply.map((item) =>
    item.reason === "exclusion"
      ? `${item.phrase} (I can't leave things out)`
      : SHORT[item.reason]
        ? `${item.phrase} (${SHORT[item.reason]})`
        : item.phrase,
  );
  if (
    kind === "jobs" &&
    !Object.keys(built.criteria).some(
      (key) => !["limit", "payLabel"].includes(key),
    ) &&
    reading_.notUsed.length
  )
    return { kind, parsed: { help: DIRECT.unclear } };
  const ignored = [
    ...couldNot,
    ...reading_.notUsed
      .map((word) => word.trim())
      .filter((word) => word && !FILLER.test(word)),
  ].slice(0, 5);
  return { kind, parsed: ignored.length ? { ...built, ignored } : built };
}

/** A persisted daily ceiling; a reservation is taken before every model call. */
function dailyBudget(directory, limit) {
  let queue = Promise.resolve();
  return () => {
    const reservation = queue.then(async () => {
      const date = new Date().toISOString().slice(0, 10);
      const path = join(directory, "model-usage.json");
      let usage = { date, calls: 0 };
      try {
        const value = JSON.parse(await readFile(path, "utf8"));
        if (value.date === date && Number.isInteger(value.calls)) usage = value;
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
      }
      if (usage.calls >= limit) throw new Error("Daily model call cap reached");
      await writeFile(
        path + ".tmp",
        JSON.stringify({ date, calls: usage.calls + 1 }),
        { mode: 0o600 },
      );
      await rename(path + ".tmp", path);
    });
    queue = reservation.catch(() => {});
    return reservation;
  };
}

/**
 * `understand(text, now, previous)` → `{kind, parsed}`, or undefined when the
 * configuration is missing or off. Fresh installations stay off.
 */
export async function createUnderstanding(
  configurationPath,
  directory,
  { read: injected, pulseRows } = {},
) {
  const configuration = Configuration.parse(
    JSON.parse(await readFile(configurationPath, "utf8")),
  );
  if (!configuration.enabled || !configuration.dailyCalls) return undefined;
  let read = injected;
  if (!read) {
    const apiKey = (await readFile(configuration.keyFile, "utf8")).trim();
    if (!apiKey) return undefined;
    const { claudeReader } = await import("../../services/claude.ts");
    read = claudeReader({ apiKey, model: configuration.model });
  }
  const reserve = dailyBudget(directory, configuration.dailyCalls);
  return {
    model: configuration.model,
    async understand(text, now, previous) {
      await reserve();
      const reading = await read({
        system: readingInstructions(localDay(now)),
        message: readingMessage(
          String(text)
            .replace(/<@[^>]+>/g, " ")
            .trim(),
          previous,
        ),
        schema: RequestReadingSchema,
      });
      return requestFromReading(reading, {
        now,
        previous,
        pulseRows,
        continues: continuesThread(text, previous?.kind),
      });
    },
  };
}
