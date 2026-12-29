/**
 * The answer to a reading: what matches it, or a plain "nothing here" with
 * the closest things beside it. A list that only half fits is never passed
 * off as the answer.
 */
import type { Filters, Reading } from "./contracts";
import { guess } from "./making";
import {
  jobsIn,
  listIn,
  placesIn,
  search,
  topicName,
  type Fil,
  type Rec,
  type Shelf,
} from "./match";
import { OPENINGS, STEPS, type Opening, type Step } from "./officialPages";
import { occupation } from "./work";

import { counted, listOf } from "@/lib/counted";
import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";

export interface List {
  readonly kind: Rec;
  readonly fil: Fil;
}
/** One thing the answer points at. A record of ours, an office's page, or a page to go to. */
export type Hit =
  | { readonly kind: Rec; readonly i: number }
  | { readonly kind: "step"; readonly step: Step }
  | { readonly kind: "opening"; readonly opening: Opening }
  | {
      readonly kind: "page";
      readonly title: string;
      readonly detail: string;
      readonly url: string;
    };
export interface Answer {
  /** One or two plain sentences: what was found, or that it isn't here. */
  readonly say: string;
  /** False when nothing matches all of it. */
  readonly exact: boolean;
  /** How many match all of it. */
  readonly total: number;
  readonly found: readonly Hit[];
  /** What is near it, once `say` has said nothing matches. */
  readonly close: readonly Hit[];
  /** The lists behind these, with the filters that made them. */
  readonly lists: readonly List[];
}

const clean = (fil: Fil): Fil =>
  // SAFETY: the same keys, without the ones nobody set.
  Object.fromEntries(
    Object.entries(fil).filter(
      ([, value]) =>
        value !== undefined &&
        value !== "" &&
        !(Array.isArray(value) && !value.length),
    ),
  ) as Fil;

function jobList(f: Filters): List {
  const label = occupation(f.work)?.label ?? f.about;
  return {
    kind: "job",
    fil: clean({
      q: [label, f.employer].filter(Boolean).join(" "),
      town: f.town,
      unit: f.least !== undefined || f.most !== undefined ? f.per : undefined,
      lo: f.least,
      hi: f.most,
      nodeg: f.noDegree,
      shift: f.shift,
      no: f.without ? [...f.without] : undefined,
      job: f.hours,
      remote: f.remote,
      entry: f.newToIt,
    }),
  };
}
/** What a reading asks our own lists for. The new app sets its filters from these. */
export function listsFor({ want, also, filters: f }: Reading): List[] {
  return [want, ...also].flatMap((one): List[] => {
    if (one === "job") {
      return [jobList(f)];
    }
    if (one === "event" || one === "meet") {
      const topic = f.topic ?? (one === "meet" ? "networking" : undefined);
      const onlyFree = f.free && !topic;
      return [
        {
          kind: "event",
          fil: clean({
            q: f.about,
            topic: onlyFree ? "Free" : topic && topicName(topic),
            free: onlyFree ? undefined : f.free,
            from: f.from,
            to: f.to,
          }),
        },
      ];
    }
    if (one === "funding") {
      return [
        {
          kind: "program",
          fil: clean({ q: f.about, kind: f.money, need: f.amount }),
        },
      ];
    }
    if (one === "sell") {
      return [
        {
          kind: "place",
          fil: clean({
            makes: f.place === "kitchen" ? undefined : f.makes,
            town: f.town,
            kind: f.place,
            taking: f.taking,
          }),
        },
      ];
    }
    return [];
  });
}

const SHOWN = 6;
const hits = (kind: Rec, ids: readonly number[]): Hit[] =>
  ids.slice(0, SHOWN).map((i) => ({ kind, i }));
const page = (path: string, title: string, detail: string): Hit => ({
  kind: "page",
  title,
  detail,
  url: `${PUBLIC_SITE_URL}${path}`,
});
/** Said when some of their words changed nothing, so silence is never taken for a yes. */
const unusedSay = ({ unused }: Reading): string =>
  unused.length
    ? ` We couldn’t check ${listOf(unused.slice(0, 4).map((word) => `“${word}”`))}.`
    : "";

/* ---------- jobs ---------- */
const SHIFT = {
  day: "day-shift",
  evening: "evening",
  night: "night",
  weekend: "weekend",
} as const;
const SHIFTS = {
  day: "days",
  evening: "evenings",
  night: "nights",
  weekend: "weekends",
} as const;
const dollars = (n: number, per: Filters["per"]) =>
  `$${n.toLocaleString("en-US")} ${per === "year" ? "a year" : "an hour"}`;
function jobWords(f: Filters, many: boolean): string {
  const label = occupation(f.work)?.label;
  return [
    f.shift && SHIFT[f.shift],
    f.hours && (f.hours === "part_time" ? "part-time" : "full-time"),
    label,
    many ? "jobs" : "job",
    !label && f.about && `for “${f.about}”`,
    f.remote && "done from home",
    f.employer && `at “${f.employer}”`,
    f.town && `in ${f.town}`,
    f.away && `in ${f.away.replace(/\b\w/g, (c) => c.toUpperCase())}`,
    f.least !== undefined && `paying ${dollars(f.least, f.per)} or more`,
    f.most !== undefined && `paying up to ${dollars(f.most, f.per)}`,
    f.noDegree && "that says no degree is needed",
    f.newToIt && "asking for no experience",
    f.without?.length &&
      `with no ${listOf(f.without.map((shift) => SHIFTS[shift]))}`,
  ]
    .filter(Boolean)
    .join(" ")
    .replace(
      many ? "that says no degree is needed" : "\u0000",
      "that say no degree is needed",
    );
}
const omit = (f: Filters, ...keys: (keyof Filters)[]): Filters =>
  // SAFETY: the same filters with some keys gone, and every key is optional.
  Object.fromEntries(
    Object.entries(f).filter(([key]) => !keys.some((gone) => gone === key)),
  ) as Filters;
/** What is let go first when nothing matches it all. The work and the shifts they can't do stay. */
const LET_GO: readonly (keyof Filters)[][] = [
  ["away"],
  ["newToIt"],
  ["hours"],
  ["shift"],
  ["least", "most", "per"],
  ["town"],
  ["remote"],
  ["noDegree"],
];
/** Titles with more of the words we had no filter for come first. */
function byUnused(
  shelf: Shelf,
  ids: readonly number[],
  unused: readonly string[],
): number[] {
  const said = (i: number) => {
    const title = shelf.jobs[i]?.[0].toLowerCase() ?? "";
    return unused.filter((word) => title.includes(word)).length;
  };
  return unused.length ? [...ids].sort((a, b) => said(b) - said(a)) : [...ids];
}
function answerJobs(reading: Reading, shelf: Shelf, today: string): Answer {
  const { filters: f, unused } = reading;
  if (!shelf.jobs.length) {
    // An empty list means it couldn't be read, not that nobody is hiring.
    return {
      say: "We can’t read the job list right now, so we can’t say what’s open.",
      exact: false,
      total: 0,
      found: [],
      close: [],
      lists: [],
    };
  }
  const find = (filters: Filters) =>
    filters.away
      ? []
      : byUnused(shelf, jobsIn(shelf, jobList(filters).fil, today), unused);
  const all = find(f);
  if (all.length) {
    const quiet = f.without?.length
      ? all.filter((i) => !shelf.jobs[i]?.[9].length).length
      : 0;
    return {
      say: `${counted(all.length, jobWords(f, false), jobWords(f, true))}.${
        quiet
          ? ` ${quiet === all.length ? (quiet === 1 ? "It doesn’t" : "None of them") : `${quiet} of them don’t`} say what hours they are, so ask.`
          : ""
      }${unusedSay(reading)}`,
      exact: true,
      total: all.length,
      found: hits("job", all),
      close: [],
      lists: [jobList(f)],
    };
  }
  const none = `No ${jobWords(f, true)} on the record right now.`;
  let easier = f;
  for (const keys of LET_GO) {
    if (!keys.some((key) => key in easier)) {
      continue;
    }
    // One thing at a time first, then together.
    for (const tried of [omit(f, ...keys), omit(easier, ...keys)]) {
      const some = f.work || f.employer || f.about ? find(tried) : [];
      if (some.length) {
        return {
          say: `${none} Closest: ${counted(some.length, jobWords(tried, false), jobWords(tried, true))}.${unusedSay(reading)}`,
          exact: false,
          total: 0,
          found: [],
          close: hits("job", some),
          lists: [jobList(tried)],
        };
      }
    }
    easier = omit(easier, ...keys);
  }
  // The same kind of work under a neighbouring name.
  const work = occupation(f.work);
  const out = new Set(f.without ?? []);
  const near = work
    ? work.words
        .flatMap((word) => search(shelf, "job", word, today))
        .filter((i, at, list) => list.indexOf(i) === at)
        .filter((i) =>
          shelf.jobs[i]?.[9].every(
            (shift) => ![...out].some((x) => x === shift),
          ),
        )
    : [];
  return {
    say: near.length
      ? `${none} These are nearby kinds of work.`
      : f.about || f.away || f.employer
        ? `${none}${f.away ? " Everything here is around Buffalo." : ""}`
        : none,
    exact: false,
    total: 0,
    found: [],
    close: hits("job", near),
    lists: near.length
      ? [{ kind: "job", fil: { q: work?.words[0] ?? "" } }]
      : [],
  };
}

/* ---------- events and people ---------- */
const whenSaid = (when: string) =>
  (/^(?:in|on|next|this|the|to)/.test(when) ? when : `on ${when}`).replace(
    /\b(?:mon|tues|wednes|thurs|fri|satur|sun)day\b/g,
    (day) => day.replace(/^./, (c) => c.toUpperCase()),
  );
/** A topic said in front of "events". The rest are said by their own names. */
const TOPIC_WORDS = new Map(
  Object.entries({
    startups: "startup",
    careers: "career",
    festivals: "festival",
    "arts-culture": "arts",
  }),
);
const eventWords = (f: Filters, many = true): string =>
  [
    f.free && "free",
    f.topic &&
      f.topic !== "free" &&
      (TOPIC_WORDS.get(f.topic) ?? topicName(f.topic).toLowerCase()),
    many ? "events" : "event",
    f.about && `about “${f.about}”`,
    f.town && `in ${f.town}`,
    f.when && whenSaid(f.when),
  ]
    .filter(Boolean)
    .join(" ");
function answerEvents(reading: Reading, shelf: Shelf, today: string): Answer {
  const meet = reading.want === "meet";
  const f: Filters = meet
    ? { ...reading.filters, topic: reading.filters.topic ?? "networking" }
    : reading.filters;
  const list = (filters: Filters) =>
    listsFor({ ...reading, want: "event", also: [], filters });
  const find = (filters: Filters) => {
    const fil = list(filters)[0]!.fil;
    // One row per event, on its first day that fits.
    const seen = new Set<string>();
    return listIn(shelf, "event", fil, today).filter((i) => {
      const row = shelf.events[i]!;
      const key = `${row[0]}|${row[1]}`;
      return !seen.has(key) && seen.add(key);
    });
  };
  const aside = meet
    ? "We don’t introduce people to each other. "
    : f.town
      ? "Check each one for the town. "
      : "";
  const all = f.away ? [] : find(f);
  if (all.length) {
    return {
      say: `${aside}${counted(all.length, eventWords(f, false), eventWords(f))}${meet ? ", where you could meet them" : ""}.${unusedSay(reading)}`,
      exact: !meet,
      total: meet ? 0 : all.length,
      found: meet ? [] : hits("event", all),
      close: meet ? hits("event", all) : [],
      lists: list(f),
    };
  }
  const none = `${aside}No ${eventWords(f)} on the record.`;
  const tries: [Filters, string][] = [
    [omit(f, "free"), "None says it’s free"],
    [omit(f, "from", "to", "when"), "On other days"],
    ...(f.topic && f.topic !== "networking" && meet
      ? ([[{ ...omit(f, "topic"), topic: "networking" }, "Closest"]] as [
          Filters,
          string,
        ][])
      : []),
  ];
  for (const [tried, why] of tries) {
    const some =
      (tried.topic || tried.about) && !f.away
        ? find(tried)
        : f.from && !f.about && !f.away
          ? find(tried)
          : [];
    if (some.length) {
      return {
        say: `${none} ${why}: ${counted(some.length, eventWords(tried, false), eventWords(tried))}.${unusedSay(reading)}`,
        exact: false,
        total: 0,
        found: [],
        close: hits("event", some),
        lists: list(tried),
      };
    }
  }
  return { say: none, exact: false, total: 0, found: [], close: [], lists: [] };
}

/* ---------- money ---------- */
/** Words too common on these pages to say what the money is for. */
const LOOSE = new Set([
  "community",
  "local",
  "nonprofit",
  "owned",
  "business",
  "group",
  "fix",
  "new",
  "run",
  "program",
  "startup",
]);
const root = (word: string) =>
  word
    .replace(/^wom[ae]n$/, "wom")
    .replace(/ies$/, "y")
    .replace(/(?<=.{3})(?:ing|ers?|s)$/, "");
const says = (text: string, word: string) =>
  new RegExp(`(?:^|[^a-z])${root(word).replace(/[^a-z0-9]/g, "")}`).test(
    text
      .toLowerCase()
      .replace(/not-for-profit|non-profit|charit\w+/g, "nonprofit"),
  );
function named(text: string, about: string): boolean {
  const words = about.split(" ");
  const tight = words.filter((word) => !LOOSE.has(word));
  return (tight.length ? tight : words).every((word) => says(text, word));
}
const open = ({ due }: { due: string | null }, today: string) =>
  !due || due >= today;
const isKind = (text: string, kind: Filters["money"]): boolean =>
  kind === undefined ||
  (kind === "grant"
    ? !/\b(?:accelerator|residency|loan)\b/i.test(text)
    : new RegExp(kind, "i").test(text));
/** What `thing` this money would go to, when the words name one. */
const KIN = new Map(
  Object.entries({
    show: "podcasts and newsletters",
    film: "films",
    game: "games",
    open: "open source",
    group: "groups and nonprofits",
    music: "music",
    writing: "writing",
    app: "apps",
    device: "devices",
    food: "food makers",
    shop: "shops",
    grow: "growers",
    service: "services",
    craft: "craft makers",
    art: "artists",
  }),
);
function moneyWords(f: Filters): string {
  const kind = f.money
    ? f.money === "investment"
      ? "investment"
      : `${f.money}s`
    : "money";
  return `${kind}${f.amount ? ` for $${f.amount.toLocaleString("en-US")}` : ""}${f.about ? ` for “${f.about}”` : ""}`;
}
function answerMoney(reading: Reading, shelf: Shelf, today: string): Answer {
  const { filters: f, request } = reading;
  const base = clean({ kind: f.money, need: f.amount });
  const programs = listIn(shelf, "program", base, today);
  const list = (fil: Fil): List[] => [{ kind: "program", fil }];
  if (!f.about) {
    if (programs.length) {
      return {
        say: `${counted(programs.length, "program")} on the record: ${moneyWords(f)}. Each one says who can apply on its own page.`,
        exact: true,
        total: programs.length,
        found: hits("program", programs),
        close: [],
        lists: list(base),
      };
    }
    const any = listIn(shelf, "program", clean({ kind: f.money }), today);
    return {
      say: `No page here names ${moneyWords(f)}.${any.length ? ` These are the ${f.money ?? "programs"}${f.money ? "s" : ""} on the record.` : ""}`,
      exact: false,
      total: 0,
      found: [],
      close: hits("program", any),
      lists: any.length ? list(clean({ kind: f.money })) : [],
    };
  }
  const { about } = f;
  const mine = programs.filter((i) => {
    const row = shelf.funding[i]!;
    return named(
      [row.name, row.org, row.summary, ...row.facts.map(([, t]) => t)].join(
        " ",
      ),
      about,
    );
  });
  const money = OPENINGS.filter(
    (one) =>
      one.k === "money" && open(one, today) && isKind(one.title, f.money),
  );
  const saidBy = (one: Opening) =>
    [one.title, one.org, one.why, one.only ?? ""].join(" ");
  const kin = guess(about) ?? guess(request);
  // A contest for artists about gardens is not money for a garden.
  const others = money.filter(
    (one) =>
      named(saidBy(one), about) &&
      (!kin || one.kinds.includes(kin) || !guess(about)),
  );
  const kinds = money.filter((one) => kin && one.kinds.includes(kin));
  const opening = (list_: readonly Opening[]): Hit[] =>
    list_.slice(0, SHOWN).map((one) => ({ kind: "opening", opening: one }));
  const total = mine.length + others.length;
  if (total) {
    return {
      say: `${counted(total, "page names", "pages name")} ${moneyWords(f)}. Each one says who can apply.`,
      exact: true,
      total,
      found: [...opening(others), ...hits("program", mine)].slice(0, SHOWN),
      close: opening(kinds.filter((one) => !others.includes(one))),
      lists: mine.length ? list(base) : [],
    };
  }
  const sameKind =
    f.money && f.money !== "investment"
      ? listIn(shelf, "program", { kind: f.money }, today)
      : [];
  const study = /\b(?:school|college|tuition|degree|training)\b/.test(about)
    ? STEPS.filter((step) => /tuition|free tuition/i.test(step.title))
    : [];
  return {
    say: `Nothing here names ${moneyWords(f)}.${
      study.length
        ? " These pages are about paying for school."
        : kinds.length
          ? ` Closest: money for ${(kin && KIN.get(kin)) || "the same kind of thing"}.`
          : sameKind.length
            ? ` These are the ${f.money}s on the record, whatever they are for.`
            : ""
    }`,
    exact: false,
    total: 0,
    found: [],
    close: study.length
      ? study.map((step) => ({ kind: "step", step }))
      : kinds.length
        ? opening(kinds)
        : hits("program", sameKind),
    lists:
      sameKind.length && !study.length && !kinds.length
        ? list(clean({ kind: f.money }))
        : [],
  };
}

/* ---------- places to sell ---------- */
function answerPlaces(reading: Reading, shelf: Shelf, today: string): Answer {
  const { filters: f } = reading;
  const words = (x: Filters, many = true) =>
    `${x.place ?? "place"}${many ? "s" : ""}${x.makes ? ` that ${many ? "take" : "takes"} ${x.makes === "farm" ? "farm goods" : x.makes}` : ""}${x.town ? ` in ${x.town}` : ""}${x.taking ? " taking makers now" : ""}`;
  const list = (x: Filters) =>
    listsFor({ ...reading, want: "sell", also: [], filters: x });
  const find = (x: Filters) => placesIn(shelf, list(x)[0]!.fil, today);
  if (f.about) {
    return {
      say: `Nothing here takes “${f.about}”. The places we list take food, farm goods, crafts and art.`,
      exact: false,
      total: 0,
      found: [],
      close: [],
      lists: [],
    };
  }
  const all = find(f);
  if (all.length) {
    return {
      say: `${counted(all.length, words(f, false), words(f))}.${unusedSay(reading)}`,
      exact: true,
      total: all.length,
      found: hits("place", all),
      close: [],
      lists: list(f),
    };
  }
  for (const tried of [
    omit(f, "taking"),
    omit(f, "town"),
    omit(f, "town", "taking"),
    omit(f, "place"),
    omit(f, "place", "town", "taking"),
  ]) {
    const some = find(tried);
    if (some.length) {
      return {
        say: `No ${words(f)}. Closest: ${counted(some.length, words(tried, false), words(tried))}.`,
        exact: false,
        total: 0,
        found: [],
        close: hits("place", some),
        lists: list(tried),
      };
    }
  }
  return {
    say: `No ${words(f)} on the record.`,
    exact: false,
    total: 0,
    found: [],
    close: [],
    lists: [],
  };
}

/* ---------- permits, licences and the rest an office asks for ---------- */
/** Words on a step that fit nearly anybody, so they never find one on their own. */
const ANYBODY =
  /^(?:business|sell|shop|store|start a|company|side hustle|freelanc|open a|idea|invent|thinking about|not sure|someday|dream|want to make|licens|insurance|start a business|school|college|union|grant|research|studio|food|market|retail|vendor|craft|pop up)$/;
function stepsFor(request: string, about: string, today: string): Step[] {
  const said = ` ${request
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/[.,;:!?]/g, " ")} ${about} `;
  const has = (word: string) =>
    word.startsWith(" ")
      ? said.includes(word)
      : new RegExp(`[^a-z]${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(
          said,
        );
  const words = about.split(" ").filter((word) => !LOOSE.has(word));
  return STEPS.filter(
    (step) =>
      !((step.closes ?? step.happens ?? today) < today) &&
      !step.notWords?.some((word) => has(word.toLowerCase())) &&
      (step.forWords.some((word) => !ANYBODY.test(word) && has(word)) ||
        (words.length > 0 && words.every((word) => says(step.title, word)))),
  ).sort((a, b) => a.order - b.order);
}
function answerSteps(reading: Reading, today: string): Answer {
  const about = reading.filters.about ?? "";
  const steps = stepsFor(reading.request, about, today);
  const found: Hit[] = steps
    .slice(0, SHOWN)
    .map((step) => ({ kind: "step", step }));
  const orgs = [...new Set(steps.slice(0, SHOWN).map((step) => step.org))];
  return {
    say: steps.length
      ? `${counted(steps.length, "step")} for this, from the pages of ${listOf(orgs.length > 3 ? [...orgs.slice(0, 3), "others"] : orgs)}. Check with them before you pay for anything.`
      : `We don’t have the steps${about ? ` for “${about}”` : " for that"}. The city, county or state office that gives it out will.`,
    exact: steps.length > 0,
    total: steps.length,
    found,
    close: [],
    lists: [],
  };
}

/* ---------- everything else ---------- */
function answerOrganization(reading: Reading, shelf: Shelf): Answer {
  const about = reading.filters.about ?? "";
  const words = about.split(" ").filter((word) => word.length > 1);
  const names = new Map<
    string,
    { jobs: number; events: number; money: number }
  >();
  const add = (name: string, what: "jobs" | "events" | "money") => {
    const text = name.toLowerCase();
    if (words.length && words.every((word) => says(text, word))) {
      const had = names.get(name) ?? { jobs: 0, events: 0, money: 0 };
      had[what] += 1;
      names.set(name, had);
    }
  };
  shelf.jobs.forEach((row) => add(row[1], "jobs"));
  shelf.events.forEach((row) => add(row[1], "events"));
  shelf.funding.forEach((row) => add(row.org, "money"));
  const query = new URLSearchParams({ q: about }).toString();
  const directory = page(
    `/organizations?${query}`,
    about ? `Organizations: ${about}` : "Every organization",
    "Search everyone on the record",
  );
  const found = [...names]
    .slice(0, SHOWN)
    .map(([name, n]) =>
      page(
        `/organizations?${new URLSearchParams({ q: name }).toString()}`,
        name,
        [
          n.jobs && counted(n.jobs, "open job"),
          n.events && counted(n.events, "event"),
          n.money && counted(n.money, "funding program"),
        ]
          .filter(Boolean)
          .join(", "),
      ),
    );
  return {
    say: found.length
      ? `${listOf(found.slice(0, 3).map((hit) => ("title" in hit ? hit.title : "")))} ${found.length === 1 ? "is" : "are"} on the record.`
      : `No name on our lists says “${about}”. Look through every organization.`,
    exact: found.length > 0,
    total: found.length,
    found,
    close: found.length ? [] : [directory],
    lists: [],
  };
}
function answerRecords({ filters: f }: Reading): Answer {
  const query = f.about
    ? `?${new URLSearchParams({ address: f.about }).toString()}`
    : "";
  return {
    say: f.about
      ? `The City of Buffalo’s own records for ${f.about.replace(/\b[a-z]/g, (c) => c.toUpperCase())} are one page away: permits, violations and owners as the city lists them.`
      : "The City of Buffalo keeps these by address and by trade. Look one up.",
    exact: false,
    total: 0,
    found: [],
    close: [
      page(
        `/data/address${query}`,
        f.about ? "Look up this address" : "Look up an address or a trade",
        "City of Buffalo records",
      ),
    ],
    lists: [],
  };
}
function answerMaking(reading: Reading, shelf: Shelf, today: string): Answer {
  const kin = guess(reading.request);
  const some = OPENINGS.filter(
    (one) => kin && one.kinds.includes(kin) && open(one, today),
  );
  const lists = listsFor(reading);
  const asked = lists.flatMap(({ kind, fil }) =>
    hits(kind, listIn(shelf, kind, fil, today)).slice(0, 2),
  );
  return {
    say: some.length
      ? `Something to make. ${counted(some.length, "page is", "pages are")} open to ${(kin && KIN.get(kin)) || "it"}: money, rooms and buyers.`
      : "Something to make. Say what kind of thing it is and we can look for money, rooms and buyers.",
    exact: some.length > 0 || asked.length > 0,
    total: some.length,
    found: [
      ...asked,
      ...some
        .slice(0, SHOWN)
        .map((one): Hit => ({ kind: "opening", opening: one })),
    ].slice(0, SHOWN),
    close: [],
    lists,
  };
}

/** Words we can't place are looked up as they are, and called that. */
function answerLooked(
  { unused }: Reading,
  shelf: Shelf,
  today: string,
): Answer {
  const q = unused.join(" ");
  const nothing = {
    exact: false,
    total: 0,
    found: [],
    close: [],
    lists: [],
  };
  if (!q) {
    return {
      ...nothing,
      say: "Say a little more: the work you want, what you make, or what you need.",
    };
  }
  const lists = (["job", "event"] as const).flatMap((kind) => {
    const ids = search(shelf, kind, q, today);
    return ids.length ? [{ kind, fil: { q }, ids }] : [];
  });
  const words = listOf(lists.map(({ kind, ids }) => counted(ids.length, kind)));
  return {
    ...nothing,
    say: lists.length
      ? `We aren’t sure what you’re after. “${q}” is in ${words}. Say whether you want work, something to go to, or something else.`
      : `Nothing here says “${q}”. Say a little more: the work you want, what you make, or what you need.`,
    close: lists.flatMap(({ kind, ids }) => hits(kind, ids).slice(0, 3)),
    lists: lists.map(({ kind, fil }) => ({ kind, fil })),
  };
}

/** What we have for this reading. */
export function answerRequest(
  reading: Reading,
  shelf: Shelf,
  today: string,
): Answer {
  const none = (say: string): Answer => ({
    say,
    exact: false,
    total: 0,
    found: [],
    close: [],
    lists: [],
  });
  switch (reading.want) {
    case "job":
      return answerJobs(reading, shelf, today);
    case "event":
    case "meet":
      return answerEvents(reading, shelf, today);
    case "funding":
      return answerMoney(reading, shelf, today);
    case "sell":
      return answerPlaces(reading, shelf, today);
    case "steps":
      return answerSteps(reading, today);
    case "organization":
      return answerOrganization(reading, shelf);
    case "records":
      return answerRecords(reading);
    case "make":
      return answerMaking(reading, shelf, today);
    case "hire":
      return {
        ...none("You want to take somebody on. Posting the job is free."),
        close: [
          page("/employers", "Post the job", "Free, and yours to take down"),
        ],
      };
    case "elsewhere":
      return none(
        `We don’t have ${reading.filters.about}. Here it’s jobs, events, money, places to sell, permits and city records.`,
      );
    case "unclear":
      return answerLooked(reading, shelf, today);
  }
}
