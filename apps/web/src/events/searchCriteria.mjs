import { EventSearchCriteriaSchema } from "./searchContract.ts";
const DAY = 86400000;
export const localDay = (date) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
export const addDays = (value, count) =>
  new Date(Date.parse(value + "T12:00:00Z") + count * DAY)
    .toISOString()
    .slice(0, 10);
const weekdays = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
];
const months = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];
const MONTH_WORDS =
  "(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept|sep|oct|nov|dec)";
const monthIndex = (word) =>
  [
    "jan",
    "feb",
    "mar",
    "apr",
    "may",
    "jun",
    "jul",
    "aug",
    "sep",
    "oct",
    "nov",
    "dec",
  ].indexOf(word.slice(0, 3));
const DAY_ABBREVIATIONS = {
  mon: "monday",
  tue: "tuesday",
  tues: "tuesday",
  wed: "wednesday",
  thu: "thursday",
  thur: "thursday",
  thurs: "thursday",
  fri: "friday",
  sat: "saturday",
  sun: "sunday",
};
/** Everyday spellings mapped to the forms the parser reads. */
function thanksgiving(year) {
  const first = new Date(Date.UTC(year, 10, 1)).getUTCDay();
  return 1 + ((4 - first + 7) % 7) + 21;
}
const MONTH_NAMES = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];
export function normalizeWording(clean, now = new Date()) {
  const [year, month, day] = localDay(now).split("-").map(Number);
  const tday = thanksgiving(year);
  return clean
    .replace(/\b(?:tmrw|tmr|tmw|tomm?orr?ow)\b/g, "tomorrow")
    .replace(/\b(?:nxt|nex)\b/g, "next")
    .replace(/\b(?:the )?week after(?: that| next)?\b/g, "next week")
    .replace(/\b(?:2nite|tonite)\b/g, "tonight")
    .replace(
      /\bthanksgiving week\b/g,
      `november ${tday - 3} to november ${tday + 3}`,
    )
    .replace(/\bthanksgiving\b/g, `november ${tday}`)
    .replace(/\b(?:christmas|xmas)(?: week)?\b/g, "december 21 to december 27")
    .replace(
      /\b(1[0-2]|0?[1-9])\/([12]\d|3[01]|0?[1-9])\b(?!\/)/g,
      (_, m, d) => `${MONTH_NAMES[Number(m) - 1]} ${Number(d)}`,
    )
    .replace(
      /\bthe (\d{1,2})(?:st|nd|rd|th)\b/g,
      (_, d) =>
        `${MONTH_NAMES[(Number(d) >= day ? month : (month % 12) + 1) - 1]} ${Number(d)}`,
    )
    .replace(/\bthrough|thru|until|till\b/g, "to")
    .replace(/\btonite\b/g, "tonight")
    .replace(
      /\b(mon|tues?|wed|thu(?:rs?)?|fri|sat|sun)\b\.?/g,
      (word) => DAY_ABBREVIATIONS[word.replace(".", "")],
    )
    .replace(
      /\b(?:max(?:imum)?|up to|at most|top|limit)\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b/g,
      "show $1",
    )
    .replace(/\bin person\b/g, "in-person")
    .replace(/\bnow\b/g, "today");
}
function validDate(value) {
  const parsed = new Date(value + "T12:00:00Z");
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(+parsed) &&
    parsed.toISOString().slice(0, 10) === value
  );
}
export const REQUEST_HELP =
  "Try “free tech events this Saturday”, “startup events next week”, “online networking events tomorrow”, or “events November 12”. Mention me again in the same thread with “only free ones” or “what about next week?” to refine a search. I use WNY Pulse first, then distinct Buffalo Projects listings.";

// Interpret only supported criteria. Unknown constraints must never silently broaden a search.
export function interpret(
  text,
  now = new Date(),
  previous,
  { followUp = false } = {},
) {
  if (
    !followUp &&
    !/^(?:ok(?:ay)?|so|then|and|but|also|actually|what about|how about|what if|only|just|instead|same|make it|change it|any)\b|\b(?:ones|those|them|that one|instead|then)\b/i.test(
      String(text)
        .replace(/<@[^>]+>/g, "")
        .trim(),
    )
  )
    previous = undefined;
  let clean = String(text)
    .replace(/<@[^>]+>/g, "")
    .toLowerCase()
    .replace(/[’]/g, "'")
    .trim();
  clean = normalizeWording(clean, now);
  if (!clean || /\b(help|what can you do)\b/.test(clean))
    return { help: REQUEST_HELP };
  if (clean.length > 1000)
    return {
      help: "Please shorten the request to a topic, date, price, and online or in-person preference.",
    };
  const blocked = clean.match(
    /\b(not|except|without|near|within|miles|after|before|evening|morning|afternoon|register|tickets?|book|jobs|music|sports|family|food|concerts?|art|arts|hybrid)\b|\$\d+/,
  );
  if (blocked) {
    const why = /^(not|except|without)$/.test(blocked[0])
      ? "leave things out"
      : /^(near|within|miles)$/.test(blocked[0])
        ? "search by distance"
        : /^(after|before|evening|morning|afternoon)$/.test(blocked[0])
          ? "search by time of day"
          : `search events by “${blocked[0]}”`;
    return {
      help: `I can't ${why} yet, so I didn't guess. I can use a topic (tech, startup, networking), a date, free or paid, and online or in-person. Try “tech events this week” or “free startup events Saturday”.`,
    };
  }
  const topics = [];
  if (
    /\b(tech(?:nology)?|coding|code|software|developers?|programming|ai|cybersecurity|robotics|hackathons?)\b/.test(
      clean,
    )
  )
    topics.push("tech");
  if (
    /\b(startups?|founders?|investors?|entrepreneurs?|entrepreneurship|pitch)\b/.test(
      clean,
    )
  )
    topics.push("startup");
  if (/\b(networking|network|meetups?|coffee)\b/.test(clean))
    topics.push("networking");
  const purpose = /\b(meet|connect|network)\b.*\bfounders?\b/.test(clean)
    ? "meet-founders"
    : /\b(meet|connect|network)\b.*\binvestors?\b/.test(clean)
      ? "meet-investors"
      : /\b(meet|connect|network)\b.*\bdevelopers?\b/.test(clean)
        ? "meet-developers"
        : /\b(learn|beginner|beginners)\b/.test(clean)
          ? "learn"
          : previous?.purpose;
  if (purpose && topics.includes("tech") && topics.includes("startup"))
    topics.splice(topics.indexOf("startup"), 1);
  // "tech meetups": a meetup is the format, the topic is tech.
  if (
    topics.length > 1 &&
    topics.includes("networking") &&
    !/\bnetwork(?:ing)?\b/.test(clean)
  )
    topics.splice(topics.indexOf("networking"), 1);
  if (topics.length > 1)
    return {
      help: "Please choose one topic per request: tech, startup, or networking.",
    };
  const free = /\b(free|no.cost|no charge)\b/.test(clean),
    paid = /\bpaid\b/.test(clean);
  const online = /\b(online|virtual|remote)\b/.test(clean),
    physical = /\b(in.person|in person|offline)\b/.test(clean);
  if ((free && paid) || (online && physical))
    return {
      help: "Choose one price filter and one format, or leave them out to include all.",
    };
  if (/\b(all|any) events\b/.test(clean) && /\bonly\b/.test(clean))
    return { help: "Please name the one filter you want to apply." };
  const today = localDay(now);
  const criteria = {
    topic: topics[0] || previous?.topic || "all",
    from: previous?.from || today,
    to: previous?.to || addDays(today, 6),
    admission: free ? "free" : paid ? "paid" : previous?.admission || null,
    format: online
      ? "online"
      : physical
        ? "in-person"
        : previous?.format || null,
  };
  const trailing = clean.match(/^(?![\s\S]*\d{4})([\s\S]*?)\s(\d{1,2})$/);
  if (trailing && !new RegExp(`\\b${MONTH_WORDS}\\.?$`).test(trailing[1]))
    clean = `${trailing[1]} show ${trailing[2]}`;
  const count = requestedCount(clean);
  if (count.help) return count;
  const limit = count.limit ?? previous?.limit;
  if (limit !== undefined) criteria.limit = limit;
  if (purpose) criteria.purpose = purpose;
  if (previous?.reference) criteria.reference = previous.reference;
  if (/\b(different|distinct|unique)\b/.test(clean) || previous?.distinct)
    criteria.distinct = true;
  if (/\b(any price|all prices)\b/.test(clean)) criteria.admission = null;
  if (/\b(any format|all formats)\b/.test(clean)) criteria.format = null;
  const window = dateWindow(clean, now);
  if (window.help) return window;
  const dateKinds = window.from ? 1 : 0;
  if (window.from) {
    criteria.from = window.from;
    criteria.to = window.to;
  }
  const leftover = clean
    .replace(/\d{4}-\d{2}-\d{2}/g, " ")
    .replace(/\b\d{1,2}(?:st|nd|rd|th)\b/g, " ")
    .replace(
      new RegExp(`\\b(${months.join("|")}|${weekdays.join("|")})\\b`, "g"),
      " ",
    );
  const residual = clean
    .replace(/\d{4}-\d{2}-\d{2}/g, "")
    .replace(/\b\d{1,2}(?:st|nd|rd|th)\b/g, "")
    .replace(
      new RegExp(`\\b(${months.join("|")}|${weekdays.join("|")})\\b`, "g"),
      "",
    )
    .replace(
      /\b(hey|hi|hello|please|can|could|would|should|you|i|we|whats|what's|going|anything|something|things|stuff|do|tonight|give|get|just|suggest|recommend|pick|best|worth|checking|out|go|visit|attend|different|distinct|unique|be|want|need|like|to|see|show|me|find|look|for|are|there|is|what|some|any|all|the|a|an|where|events?|results?|one|two|three|four|five|six|seven|eight|nine|ten|happening|coming|up|around|here|in|wny|buffalo|only|ones?|about|how|this|next|today|tomorrow|weekend|week|days?|on|between|and|or|from|through|until|of|with|tech(?:nology)?|coding|code|software|developers?|programming|ai|cybersecurity|robotics|hackathons?|startups?|founders?|investors?|meet|connect|learn|beginner|beginners|at|entrepreneurs?|entrepreneurship|pitch|networking|network|meetups?|coffee|free|paid|no|cost|charge|online|virtual|remote|person|offline|price|prices|format|formats|st|nd|rd|th|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)\b/g,
      "",
    )
    .replace(/[\d\s.,?!'":;–—-]/g, "");
  let ignored;
  if (residual) {
    const words = leftover
      .split(/[^a-z']+/)
      .filter((word) => word && residual.includes(word.replace(/'/g, "")));
    // With a real filter named, the rest is shown back as not used; with none, ask.
    const named =
      topics.length ||
      dateKinds ||
      free ||
      paid ||
      online ||
      physical ||
      limit !== undefined ||
      /\bevents?\b/.test(clean);
    if (!named || words.length > 8)
      return {
        help: `I can't search events by “${words.slice(0, 3).join(" ") || "that"}”, so I didn't guess. I can use a topic (tech, startup, networking), a date, free or paid, and online or in-person. Try “startup events this week” or “free tech events Saturday”.`,
      };
    ignored = [...new Set(words)].slice(0, 5);
  }
  if (
    !previous &&
    !topics.length &&
    !/\bevents?\b/.test(clean) &&
    limit === undefined &&
    !dateKinds &&
    !free &&
    !paid &&
    !online &&
    !physical
  )
    return { help: REQUEST_HELP };
  const validated = validateCriteria(criteria, now);
  return ignored?.length && validated.criteria
    ? { ...validated, ignored }
    : validated;
}

/** Window policy and schema shape, shared by every interpretation path. */
export function validateCriteria(criteria, now = new Date()) {
  const today = localDay(now);
  if (
    criteria.from < today ||
    criteria.to < criteria.from ||
    Date.parse(criteria.to) - Date.parse(criteria.from) > 27 * DAY ||
    Date.parse(criteria.to) - Date.parse(today) > 90 * DAY
  )
    return {
      help: `I can look up to 28 days at a time, from today through ${new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "short", day: "numeric" }).format(new Date(addDays(today, 27) + "T12:00:00Z"))}. Try “tech events next week” or “events November 20 to December 1”.`,
    };
  const validated = EventSearchCriteriaSchema.safeParse(criteria);
  return validated.success
    ? { criteria: validated.data }
    : { help: "Please use a supported topic, date window and result count." };
}

const COUNTS = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
};
const COUNT_WORDS = "(\\d+|one|two|three|four|five|six|seven|eight|nine|ten)";

/** An explicit result count in lowercased request text: `{}`, `{limit}` or `{help}`. */
export function requestedCount(clean) {
  const count =
    clean.match(
      new RegExp(
        "\\b" +
          COUNT_WORDS +
          "\\s+(?:(?:free|paid|tech|technology|startup|networking|online|virtual|in-person|upcoming|different|distinct|unique)\\s+)*(?:events?|ones?|results?)\\b",
      ),
    ) ||
    clean.match(
      new RegExp(
        "\\b(?:give|show|find|get|want|need|only|just|suggest|recommend|pick)\\s+(?:me\\s+)?" +
          COUNT_WORDS +
          "\\b",
      ),
    );
  if (!count) return {};
  const limit = COUNTS[count[1]] || Number(count[1]);
  return Number.isInteger(limit) && limit >= 1 && limit <= 10
    ? { limit }
    : { help: "Please request between 1 and 10 events." };
}

/**
 * The calendar window a request's date phrase names, in New York days:
 * `{}` when it names none, `{from, to}`, or `{help}` when it is ambiguous.
 */
export function dateWindow(clean, now = new Date()) {
  const today = localDay(now),
    dow = new Date(today + "T12:00:00Z").getUTCDay();
  clean = clean.replace(/\btonight\b/g, "today");
  const iso = clean.match(/\b\d{4}-\d{2}-\d{2}\b/g);
  const monthPattern = new RegExp(
    `\\b${MONTH_WORDS}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(20\\d{2}))?\\b`,
    "g",
  );
  const monthDates = [...clean.matchAll(monthPattern)];
  const month = monthDates[0];
  // "wed nov 11" names the same day twice; the explicit date wins once it agrees.
  let namedDay = weekdays.find((value) =>
    new RegExp(`\\b${value}\\b`).test(clean),
  );
  const toIso = (match) =>
    `${match[3] || today.slice(0, 4)}-${String(monthIndex(match[1]) + 1).padStart(2, "0")}-${match[2].padStart(2, "0")}`;
  if (month && namedDay) {
    if (
      monthDates.length === 1 &&
      validDate(toIso(month)) &&
      new Date(toIso(month) + "T12:00:00Z").getUTCDay() !==
        weekdays.indexOf(namedDay)
    )
      return {
        help: `${month[1]} ${month[2]} isn't a ${namedDay}. Which day did you mean?`,
      };
    namedDay = undefined;
  }
  if (
    monthDates.length === 2 ||
    (month &&
      /\b(?:until|through|thru|to)\b/.test(clean) &&
      /\btoday\b/.test(clean))
  ) {
    const from = monthDates.length === 2 ? toIso(monthDates[0]) : today;
    const to = toIso(monthDates.at(-1));
    if (!validDate(from) || !validDate(to))
      return {
        help: "That date does not exist. Please check the day and month.",
      };
    return { from, to };
  }
  const bareMonth = clean.match(
    new RegExp(`\\b(?:in |during |for )?${MONTH_WORDS}\\b(?!\\.?\\s+\\d)`),
  );
  if (bareMonth && !month)
    return {
      help: "Which days? I can look up to 28 days at a time. Try “events December 1 to December 14”.",
    };
  if (monthDates.length > 2)
    return {
      help: "Please give one date, or a range like “November 16 to November 30”.",
    };
  const dateKinds = [
    !!iso,
    !!month,
    !!namedDay,
    /\bweekend\b/.test(clean),
    /\b(next|this) week\b/.test(clean),
    /\b(today|tomorrow)\b/.test(clean),
    /\bnext \d+ days?\b/.test(clean),
  ].filter(Boolean).length;
  if (dateKinds > 1)
    return {
      help: "Please use one date phrase, or a range of two ISO dates such as “2026-11-12 to 2026-11-15”.",
    };
  if (iso) {
    if (iso.length > 2 || iso.some((value) => !validDate(value)))
      return { help: "Please use real dates in YYYY-MM-DD format." };
    return { from: iso[0], to: iso[1] || iso[0] };
  }
  if (month) {
    const value = toIso(month);
    if (!validDate(value))
      return {
        help: "That date does not exist. Please check the day and month.",
      };
    return { from: value, to: value };
  }
  if (namedDay) {
    let delta = (weekdays.indexOf(namedDay) - dow + 7) % 7;
    if (/\bnext\b/.test(clean) && delta === 0) delta = 7;
    const value = addDays(today, delta);
    return { from: value, to: value };
  }
  if (/\btomorrow\b/.test(clean)) {
    const value = addDays(today, 1);
    return { from: value, to: value };
  }
  if (/\btoday\b/.test(clean)) return { from: today, to: today };
  if (/\bweekend\b/.test(clean)) {
    const offset = /\bnext weekend\b/.test(clean)
      ? (6 - dow + 7) % 7 || 7
      : dow === 0
        ? 0
        : Math.max(0, 6 - dow);
    const from = addDays(today, offset);
    return {
      from,
      to: dow === 0 && !/\bnext\b/.test(clean) ? today : addDays(from, 1),
    };
  }
  if (/\bnext week\b/.test(clean)) {
    const from = addDays(today, 8 - (dow || 7));
    return { from, to: addDays(from, 6) };
  }
  if (/\bthis week\b/.test(clean))
    return { from: today, to: addDays(today, 7 - (dow || 7)) };
  if (/\bnext (\d+) days?\b/.test(clean)) {
    const count = Number(clean.match(/\bnext (\d+) days?\b/)[1]);
    return { from: today, to: addDays(today, count - 1) };
  }
  if (/\b(month|year|week|weekends|\d{1,2}[/:]\d{1,2})\b/.test(clean))
    return {
      help: "Use today, tomorrow, a weekday, this/next week, this/next weekend, or an explicit month and day.",
    };
  return {};
}

export function matchesFilters(event, criteria) {
  if (criteria.ours && !event.own) return false;
  if (criteria.admission && event.admission !== criteria.admission)
    return false;
  if (criteria.format && event.format !== criteria.format) return false;
  return true;
}
