import { URL } from "node:url";
import { callPublicTool, publicToolInputs } from "../lib/publicMcp.mjs";

/**
 * Job questions asked in plain language (Slack, for now). The text is parsed
 * here, locally, into the typed filters of the public read-only `search_jobs`
 * tool. Only those typed filters and role words from a fixed vocabulary leave
 * the process; never the message itself. Unknown constraints ask for
 * clarification instead of silently widening the search.
 */

export const JOB_HELP =
  "Try “remote software jobs”, “jobs paying over 60k in Buffalo”, “entry-level healthcare jobs” or “tech internships”. I can filter by role, remote/hybrid/on-site, minimum posted pay, town, level, internships and apprenticeships, and openings that don't need a degree.";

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
const COUNT = "(\\d+|one|two|three|four|five|six|seven|eight|nine|ten)";

const PLACES = [
  "niagara falls",
  "orchard park",
  "west seneca",
  "grand island",
  "east aurora",
  "north tonawanda",
  "tonawanda",
  "buffalo",
  "amherst",
  "cheektowaga",
  "williamsville",
  "getzville",
  "lockport",
  "hamburg",
  "lackawanna",
  "kenmore",
  "depew",
  "lancaster",
  "clarence",
  "batavia",
  "olean",
  "jamestown",
  "dunkirk",
  "blasdell",
  "springville",
];

const SECTORS = [
  [/\b(?:health ?care|healthcare|hospitals?|medical|clinical)\b/, "healthcare"],
  [
    /\b(?:education|schools?|teaching|universit(?:y|ies)|college)\b/,
    "education",
  ],
  [/\b(?:manufacturing|factory|plant)\b/, "manufacturing"],
  [/\b(?:construction|trades?|skilled trades)\b/, "construction_trades"],
  [/\b(?:finance|banking|banks?|insurance)\b/, "finance_insurance"],
  [/\b(?:non-?profits?|community)\b/, "nonprofit_community"],
  [
    /\b(?:government|public sector|public service|city|county|state)\b/,
    "public_service",
  ],
  [
    /\b(?:retail|restaurants?|hospitality|food service)\b/,
    "retail_hospitality_food",
  ],
  [/\b(?:logistics|transportation|warehouse)\b/, "logistics_transportation"],
  [/\b(?:media|journalism)\b/, "media"],
  [/\b(?:arts?|culture|museums?)\b/, "arts_culture"],
  [/\b(?:energy|utilit(?:y|ies))\b/, "energy_utilities"],
];

/** Role words that may be sent as the tool's `query`. Longest first. */
const ROLES = [
  "software engineer",
  "software developer",
  "data scientist",
  "data analyst",
  "project manager",
  "product manager",
  "product designer",
  "graphic designer",
  "customer service",
  "machine learning",
  "web developer",
  "registered nurse",
  "nurse practitioner",
  "data entry",
  "qa",
  "tester",
  "social worker",
  "case manager",
  "medical assistant",
  "truck driver",
  "ux",
  "ui",
  "design",
  "designer",
  "product",
  "marketing",
  "sales",
  "engineer",
  "engineering",
  "software",
  "developer",
  "programmer",
  "data",
  "analyst",
  "nurse",
  "accountant",
  "accounting",
  "teacher",
  "manager",
  "writer",
  "editor",
  "administrative",
  "admin",
  "assistant",
  "recruiter",
  "hr",
  "legal",
  "paralegal",
  "attorney",
  "electrician",
  "plumber",
  "mechanic",
  "technician",
  "driver",
  "cdl",
  "welder",
  "machinist",
  "chef",
  "cook",
  "cashier",
  "operations",
  "research",
  "scientist",
  "therapist",
  "pharmacist",
  "security",
  "cybersecurity",
  "devops",
  "frontend",
  "backend",
  "fullstack",
  "communications",
  "fundraising",
  "finance",
];

const wordPattern = (word) => [word, new RegExp(`\\b${word}\\b`)];
const PLACE_PATTERNS = PLACES.map(wordPattern);
const ROLE_PATTERNS = ROLES.map(wordPattern);
const COUNT_BEFORE_NOUN = new RegExp(
  `\\b${COUNT}\\s+(?:[a-z-]+\\s+){0,3}?(?:jobs?|roles?|openings?|positions?|results?|internships?|apprenticeships?|ones?)\\b`,
);
const COUNT_AFTER_VERB = new RegExp(
  `\\b(?:give|show|find|get|want|need|list)\\s+(?:me\\s+)?${COUNT}\\b`,
);

const UNSUPPORTED =
  /\b(?:part[- ]?time|full[- ]?time|night shifts?|weekends? only|benefits|visa|sponsorship|near me|within \d+ ?(?:miles|mi|minutes)|\d+ ?miles|commute|bus line|best|top rated|highest paying|summer|winter|spring|fall)\b/;

const STOP = new Set(
  "a an and any are around at be can do for find from get give good got have hello help hey hi i i'm im in is it's jobs job looking me more my need new near of on open openings opening or please positions position roles role show some that the there these this those to want what whats what's where which who with would you your hiring paying pays pay salary salaries over above least than minimum min starting per an hour hr year yr annual annually plus k career careers work working employer employers gigs gig wny area region western ny new york ones only just instead about how but then also sector field industry that dont don't require requires any".split(
    " ",
  ),
);

const clean = (text) =>
  String(text)
    .replace(/<@[^>]+>/g, " ")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

const LEVEL_WORDS = {
  entry: "entry-level",
  mid: "mid-level",
  senior: "senior",
  lead: "lead",
  executive: "executive",
};
const MODE_WORDS = { remote: "remote", hybrid: "hybrid", onsite: "on-site" };

/** A job search written back as something a person could type, e.g. “remote senior tech jobs paying over $90k”. */
export function jobPhrase(criteria = {}) {
  const head = [
    MODE_WORDS[criteria.workMode],
    LEVEL_WORDS[criteria.seniority],
    criteria.techOnly && "tech",
    criteria.sector && criteria.sector.split("_")[0],
    criteria.role,
  ].filter(Boolean);
  const noun =
    {
      internship: "internships",
      apprenticeship: "apprenticeships",
      contract: "contract jobs",
      temporary: "temporary jobs",
    }[criteria.opportunityKind] || "jobs";
  return [
    ...head,
    noun,
    criteria.employer && `at ${criteria.employer}`,
    criteria.location && `in ${criteria.location}`,
    criteria.payLabel && `paying over ${criteria.payLabel.replace("+", "")}`,
    criteria.noDegreeRequired && "with no degree required",
  ]
    .filter(Boolean)
    .join(" ");
}

/** What to offer instead when a request excludes something: the closest searches we can run. */
export function alternatives(clause, criteria) {
  const swap = (key, values) =>
    values.map((value) => jobPhrase({ ...criteria, [key]: value }));
  if (/\b(?:entry|junior|intern|beginner|new grad)/.test(clause))
    return swap("seniority", ["mid", "senior"]);
  if (/\b(?:senior|lead|executive|manager)/.test(clause))
    return swap("seniority", ["entry", "mid"]);
  if (/\bremote\b/.test(clause)) return swap("workMode", ["hybrid", "onsite"]);
  if (/\bhybrid\b/.test(clause)) return swap("workMode", ["remote", "onsite"]);
  if (/\b(?:on[- ]?site|in[- ]office|in[- ]person)\b/.test(clause))
    return swap("workMode", ["remote", "hybrid"]);
  return [jobPhrase(criteria)];
}

/** Recognizes a job-search message: `{criteria}` or `{help}`. */
export function interpretJobRequest(
  text,
  previous,
  { followUp: continued = false } = {},
) {
  let rest = clean(text);
  const followUp =
    continued ||
    /^(?:ok(?:ay)?|so|then|and|but|also|actually|what about|how about|what if|only|just|instead|same|make it|change it|any)\b|\b(?:ones|those|them|that one|instead|then)\b/.test(
      rest,
    );
  const criteria = followUp && previous ? { ...previous } : {};
  const take = (pattern) => {
    const match = rest.match(pattern);
    if (match) rest = rest.replace(match[0], " ");
    return match;
  };
  rest = rest
    .replace(
      /\b(?:top|max(?:imum)?|up to|at most)\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b/g,
      "show $1",
    )
    .replace(/\bsr\.?\b/g, "senior")
    .replace(/\bjr\.?\b/g, "junior")
    .replace(/\b(?:devs?|developers?|programmers?|coders?)\b/g, "tech")
    .replace(
      /\b(?:remote|hybrid|on[- ]?site)\s+or\s+(?:remote|hybrid|on[- ]?site)\b/g,
      " ",
    );
  rest = rest
    .replace(/\bnursing\b/g, "nurse")
    .replace(/\bwelding\b/g, "welder")
    .replace(/\bmachining\b/g, "machinist")
    .replace(/\bdriving\b/g, "driver")
    .replace(/\btesters?\b/g, "tester")
    .replace(/\bsix figures?\b/g, "over 100k")
    .replace(/\b(?:from home|wfh)\b/g, "remote")
    .replace(/\bjs\b/g, "javascript");
  // “Not entry level”, “except M&T”: a search can't leave things out, and reading
  // the words after “not” as a filter would return the opposite. Offer the nearest
  // searches we can run, built from everything else they asked.
  rest = rest.replace(/\b(?:no|not) less than\b/g, "at least");
  const allowed =
    /\b(?:no|without(?: a)?|(?:don'?t|doesn'?t|do not|does not) (?:need|require)s?(?: a)?|not requiring(?: a)?)\s+(?:college\s+|4[- ]year\s+)?degree\b|\bno-degree\b|\bno experience\b|\bnon-?profits?\b/g;
  const negated = rest
    .replace(allowed, " ")
    .match(
      /\b(?:not|non|no|without|except|excluding|other than|anything but|isn'?t|aren'?t|never)\b(?:\s+(?!and\b|or\b|but\b)[a-z$&-][a-z0-9$&,-]*){0,3}/,
    );
  if (negated) {
    const clause = negated[0]
      .trim()
      .replace(/(?:\s+(?:in|at|for|the|a|an|of|on|with|jobs?|roles?))+$/, "");
    const remainder = interpretJobRequest(
      clean(text)
        .replace(clause, " ")
        .replace(/\b(?:that|which|who)\s+(?:are|is)\s*$/, " "),
      previous,
      { followUp: continued },
    );
    const base = remainder.criteria || (followUp && previous) || {};
    const options = [...new Set(alternatives(clause, base))]
      .map((option) => (option === "jobs" ? "remote software jobs" : option))
      .slice(0, 2);
    return {
      help: `I can't leave things out of a search (“${clause}”), so I didn't search rather than risk showing the opposite. Try ${options.map((option) => `“${option}”`).join(" or ")}.`,
    };
  }
  const language = rest.match(
    /\b(?:python|javascript|typescript|java|react|ruby|golang|rust|c\+\+|c#|php|swift|kotlin|sql)\b/,
  );
  if (language) {
    const remainder = interpretJobRequest(
      clean(text).replace(
        new RegExp(
          `\\b${language[0].replace(/[+#]/g, "\\$&")}\\b|\\bjs\\b`,
          "g",
        ),
        " ",
      ),
      previous,
      { followUp: continued },
    );
    const nearest = remainder.criteria
      ? jobPhrase({ ...remainder.criteria, techOnly: true })
      : "remote tech jobs";
    return {
      help: `I can't filter jobs by programming language (“${language[0]}”) yet. Try “${nearest}” and check each posting for the language.`,
    };
  }
  // Exclusions would invert the search if their words were read as filters.
  const exclusion = rest.match(
    /\b(?:not (?:at|in|from|with|for|a|an)|except|excluding|other than|anything but|but not)\b/,
  );
  if (exclusion)
    return {
      help: `I can't leave things out of a job search yet, so I didn't search. Ask for what you want instead, like “remote marketing jobs”. ${JOB_HELP}`,
    };
  const unsupported = rest.match(UNSUPPORTED);
  if (unsupported)
    return {
      help: `I can't filter jobs by “${unsupported[0]}” yet, so I didn't search rather than show the wrong openings. ${JOB_HELP}`,
    };

  // "60,000 minimum" and "80k or more" put the qualifier after the amount.
  rest = rest.replace(
    /(\$?\d{1,3}(?:,\d{3})+|\$?\d+(?:\.\d+)?\s*k\b)\s*(?:minimum|min|or more|and up|\+|plus)/g,
    "at least $1",
  );
  // Pay first, so its digits are not read as a count.
  const pay = [
    ...rest.matchAll(
      /(?:(over|above|at least|more than|minimum(?: of)?|min|starting at|paying|pays|pay|salary(?: of)?)\s+)?(\$)?\s?(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*(k\b|thousand\b)?\+?\s*(?:(?:\/|an?|per)\s*(hour|hr|year|yr)\b|(hourly|annually))?/g,
    ),
  ].find((match) => match[1] || match[2] || match[4] || match[5] || match[6]);
  if (pay) {
    rest = rest.replace(pay[0], " ");
    let amount = Number(pay[3].replaceAll(",", ""));
    if (pay[4]) amount *= 1000;
    const hourly = /^(?:hour|hr|hourly)$/.test(pay[5] || pay[6] || "");
    if (!hourly && amount < 1000)
      return {
        help: `Is that ${amount} an hour or ${amount}k a year? Try “jobs paying over $${amount}/hour” or “jobs paying over ${amount}k”.`,
      };
    const annual = hourly ? Math.round(amount * 2080) : amount;
    if (!(annual >= 10000 && annual <= 1000000))
      return {
        help: "Please ask for a minimum pay between $10k and $1M a year.",
      };
    criteria.minAnnualPay = annual;
    criteria.payLabel = hourly
      ? `$${amount}/hour+`
      : `$${Math.round(annual / 1000)}k+`;
  }

  const trailing = rest.match(/[\s,]+(\d{1,2})\s*$/);
  if (trailing && !/\$|k\b/.test(rest.slice(-6)))
    rest = rest.replace(trailing[0], ` show ${trailing[1]}`);
  const count = rest.match(COUNT_BEFORE_NOUN) || rest.match(COUNT_AFTER_VERB);
  if (count) {
    const limit = COUNTS[count[1]] || Number(count[1]);
    if (!(Number.isInteger(limit) && limit >= 1 && limit <= 10))
      return { help: "Please ask for between 1 and 10 jobs." };
    criteria.limit = limit;
    // Remove only the number; the words around it are still criteria.
    rest = rest.replace(new RegExp(`\\b${count[1]}\\b`), " ");
  }

  if (take(/\b(?:remote(?:ly)?|work from home|wfh)\b/))
    criteria.workMode = "remote";
  else if (take(/\bhybrid\b/)) criteria.workMode = "hybrid";
  else if (take(/\b(?:on[- ]?site|in[- ]person|in office)\b/))
    criteria.workMode = "onsite";

  if (
    take(
      /\b(?:entry[- ]level|junior|no experience|first job|new grads?|recent grads?)\b/,
    )
  )
    criteria.seniority = "entry";
  else if (take(/\bmid[- ]level\b/)) criteria.seniority = "mid";
  else if (take(/\bsenior\b/)) criteria.seniority = "senior";
  else if (take(/\b(?:lead|principal)\b/)) criteria.seniority = "lead";
  else if (take(/\bexecutive\b/)) criteria.seniority = "executive";

  if (take(/\b(?:internships?|interns?|co-?ops?)\b/))
    criteria.opportunityKind = "internship";
  else if (take(/\bapprenticeships?\b/))
    criteria.opportunityKind = "apprenticeship";
  else if (take(/\b(?:contract|freelance)\b/))
    criteria.opportunityKind = "contract";
  else if (take(/\b(?:temp|temporary|seasonal)\b/))
    criteria.opportunityKind = "temporary";
  else if (take(/\bcivil service\b/))
    criteria.opportunityKind = "civil_service_job";

  if (
    take(
      /\b(?:no|without(?: a)?|(?:don'?t|doesn'?t|do not|does not) (?:need|require)s?(?: a)?|not requiring(?: a)?)\s+(?:college\s+|4[- ]year\s+)?degree\b|\bno-degree\b/,
    )
  )
    criteria.noDegreeRequired = true;

  // Job boards people name, mapped to the organization that lists them.
  if (take(/\b43 ?north\b/)) criteria.employer = "43North";
  if (take(/\b(?:tech|technology)\b/)) criteria.techOnly = true;
  for (const [pattern, sector] of SECTORS)
    if (take(pattern)) {
      if (criteria.sector && criteria.sector !== sector)
        return { help: `Please pick one field at a time. ${JOB_HELP}` };
      criteria.sector = sector;
    }

  const named = PLACE_PATTERNS.filter(
    ([place, pattern]) => pattern.test(rest) && place !== "buffalo",
  ).map(([place]) => place);
  if (
    named.length > 1 &&
    !named.some((place) =>
      named.some((other) => other !== place && other.includes(place)),
    )
  )
    return {
      help: "I can search one town at a time. Ask for each, like “marketing jobs in West Seneca”.",
    };
  for (const [place, pattern] of PLACE_PATTERNS)
    if (take(pattern)) {
      // "Buffalo" alone means the region; a different named town is a filter.
      if (place !== "buffalo" || /\bin buffalo\b/.test(clean(text)))
        criteria.location = place.replace(/\b\w/g, (letter) =>
          letter.toUpperCase(),
        );
    }

  const roles = [];
  for (const [role, pattern] of ROLE_PATTERNS)
    if (take(pattern)) roles.push(role);
  if (roles.length) criteria.role = roles.slice(0, 3).join(" ");

  const stray = rest.match(/\$?\b\d{1,3}(?:,\d{3})+\b|\$\d+/);
  if (stray)
    return {
      help: `Is “${stray[0]}” a minimum pay? Try “jobs paying at least ${stray[0]}” or “jobs paying over $25/hour”.`,
    };
  const unknown = rest
    .replace(/[^a-z0-9' -]/g, " ")
    .split(/\s+/)
    .filter((word) => word && !STOP.has(word) && !/^\d{1,2}$/.test(word));
  // Words that are not filters are shown back to the person, never silently dropped.
  const filters = Object.keys(criteria).filter(
    (key) => key !== "payLabel" && key !== "limit",
  );
  if (unknown.length && !filters.length)
    return {
      help: `I didn't recognize “${unknown.slice(0, 3).join(" ")}” as something I can filter jobs by. ${JOB_HELP}`,
    };
  return unknown.length
    ? { criteria, ignored: unknown.slice(0, 5) }
    : { criteria };
}

const https = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
};

/** Pay only when the posting itself stated it. Estimates are never shown. */
export function postedPay(job) {
  const stated = job.facts?.pay?.value;
  if (stated && (stated.min ?? stated.max) != null) return stated;
  const comp = job.compensation;
  if (comp?.provenance === "disclosed" && (comp.min ?? comp.max) != null)
    return {
      min: comp.min,
      max: comp.max,
      period: comp.period,
      currency: comp.currency,
    };
  return null;
}

/** Typed tool arguments only; nothing from the message beyond these fields. */
export function jobArguments(criteria, limit = 20) {
  const args = { sort: "newest", limit };
  for (const key of [
    "employer",
    "workMode",
    "minAnnualPay",
    "location",
    "sector",
    "techOnly",
    "seniority",
    "opportunityKind",
    "noDegreeRequired",
  ])
    if (criteria[key] !== undefined) args[key] = criteria[key];
  if (criteria.minAnnualPay) args.payDisclosed = true;
  if (criteria.role) args.query = criteria.role;
  return args;
}

export async function readJobs(criteria, { fetcher, limit = 20 } = {}) {
  const data = await callPublicTool(
    "search_jobs",
    jobArguments(criteria, limit),
    {
      fetcher,
    },
  );
  if (
    !Array.isArray(data.jobs) ||
    !Number.isInteger(data.pagination?.totalMatching)
  )
    throw new Error("Buffalo Projects jobs response changed");
  const rows = [];
  for (const job of data.jobs) {
    const url = https(job.applicationUrl);
    if (!job.title || !url) continue;
    const pay = postedPay(job);
    // A pay filter can only be satisfied by pay the employer posted.
    if (criteria.minAnnualPay && !pay) continue;
    rows.push({
      id: job.id,
      title: job.title,
      employer: job.employer || job.source?.organization || null,
      location: job.location?.display || null,
      workMode: job.workMode || job.location?.workMode || "unknown",
      kind: job.opportunityKind,
      pay,
      url,
      postedAt: job.postedAt || null,
      firstSeenAt: job.firstSeenAt || null,
      checkedAt: job.checkedAt || data.coverage?.checkedAt || null,
      source: job.source?.organization || null,
    });
  }
  return {
    rows,
    meta: {
      total: data.pagination.totalMatching,
      checkedAt: data.coverage?.checkedAt || null,
      interpreted: data.interpreted?.interpretation || null,
    },
  };
}

const RELAX_ORDER = [
  "seniority",
  "minAnnualPay",
  "role",
  "workMode",
  "techOnly",
  "location",
  "sector",
  "opportunityKind",
  "noDegreeRequired",
  "employer",
];
const RELAX_LABEL = {
  seniority: "the level",
  minAnnualPay: "the pay minimum",
  role: "the role words",
  workMode: "the work mode",
  techOnly: "“tech”",
  location: "the town",
  sector: "the field",
  opportunityKind: "the job type",
  noDegreeRequired: "“no degree”",
  employer: "the employer",
};

/**
 * When nothing matches, the nearest search that does: drop one filter at a time
 * (most restrictive first) and report the first that has openings.
 */
export async function widerJobSearch(criteria, { fetcher } = {}) {
  const tries = RELAX_ORDER.filter((key) => criteria[key] !== undefined).slice(
    0,
    5,
  );
  const counts = await Promise.all(
    tries.map(async (key) => {
      const looser = { ...criteria };
      delete looser[key];
      if (key === "minAnnualPay") delete looser.payLabel;
      try {
        const { meta } = await readJobs(looser, { fetcher, limit: 1 });
        return { key, looser, total: meta.total };
      } catch {
        return { key, looser, total: 0 };
      }
    }),
  );
  const found = counts.find((entry) => entry.total > 0);
  return found
    ? {
        without: RELAX_LABEL[found.key],
        total: found.total,
        phrase: jobPhrase(found.looser),
      }
    : null;
}

let employerSupport = { at: 0, value: false };
/** Whether the live public tool accepts `employer` yet (checked at most every ten minutes). */
async function employerFilterLive(fetcher) {
  if (Date.now() - employerSupport.at < 600_000) return employerSupport.value;
  const value = (await publicToolInputs("search_jobs", { fetcher })).includes(
    "employer",
  );
  employerSupport = { at: Date.now(), value };
  return value;
}

/** Cached, source-backed job results for one set of typed criteria. */
export async function searchJobs(criteria, { cache, fetcher } = {}) {
  if (
    criteria.employer &&
    !(await employerFilterLive(fetcher).catch(() => false))
  ) {
    // Never drop the employer silently: say the filter isn't live and offer the rest.
    const rest = { ...criteria };
    delete rest.employer;
    return {
      criteria,
      matches: [],
      total: 0,
      notes: [],
      unavailable: { filter: criteria.employer, phrase: jobPhrase(rest) },
    };
  }
  const key = "jobs-v1:" + JSON.stringify(jobArguments(criteria));
  const load = () => readJobs(criteria, { fetcher });
  const value = cache
    ? await cache.get(key, load)
    : { ...(await load()), at: Date.now() };
  const notes = [];
  if (value.stale)
    notes.push(
      `Buffalo Projects jobs refresh failed. Using cached openings checked ${new Date(value.at).toISOString()}.`,
    );
  // The same opening is often posted more than once; show it once.
  const seen = new Set();
  const rows = value.rows.filter((row) => {
    const key = [row.title, row.employer, row.location, JSON.stringify(row.pay)]
      .map((part) =>
        String(part ?? "")
          .toLowerCase()
          .replace(/\s+/g, " ")
          .trim(),
      )
      .join("|");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return {
    criteria,
    matches: rows,
    total: value.meta?.total ?? value.rows.length,
    checkedAt: value.meta?.checkedAt ?? new Date(value.at).toISOString(),
    notes,
  };
}
