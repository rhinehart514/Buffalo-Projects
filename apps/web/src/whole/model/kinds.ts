/**
 * One entry per kind of card. Adding one is the whole job of adding a capability: nothing else looks at a kind's id.
 * Each `fit` is the gate for its own records, so a wrong door (investors for a potter) is shut here and nowhere else.
 */
import type { Program, RecordKind } from "../contract";
import type { Card, Data, ISODate, Kind, Rule, Thing } from "../contract";

import {
  addDays,
  between,
  book,
  cap,
  clip,
  clock,
  esc,
  photo,
  say,
  siteOf,
} from "./data";
import { thingOf } from "./thing";
import { has, jobFits, wordAt } from "./you";

import type { JobRow, EventRow, PlaceRow } from "@/intent/rows";
import { normalize } from "@/intent/words";

const at = (d: Data, kind: RecordKind, id: string): number =>
  d.ix[kind].at.get(id) ?? -1;
const ids = (d: Data, kind: RecordKind): string[] => d.ix[kind].ids;
const best = (list: { id: string; s: number }[]): string[] =>
  list.sort((a, b) => b.s - a.s || (a.id < b.id ? -1 : 1)).map((x) => x.id);
const checked = (d: Data) => d.read;

/* ---------- jobs ---------- */
const TYPES = book({
  full_time: "Full time",
  part_time: "Part time",
  per_diem: "Per diem",
  temporary: "Temporary",
  internship: "Internship",
  seasonal: "Seasonal",
  contract: "Contract",
});
const DEGREE = book({
  required: "Asks for one",
  preferred: "Preferred, not required",
  not_required: "Not needed",
});
function jobCard(d: Data, id: string): Card | null {
  const i = at(d, "job", id),
    j = d.jobs[i]!;
  if (!j) {
    return null;
  }
  const pay = j[3] ? `${j[3][0]} ${j[3][1]}` : "";
  const why = [
    pay || "Pay not posted",
    j[6] === "not_required" ? "no degree asked" : "",
    j[12] ? `closes ${say(j[12])}` : j[11] ? `posted ${say(j[11])}` : "",
  ]
    .filter(Boolean)
    .join(", ");
  return {
    id: `job:${id}`,
    kind: "job",
    title: j[0],
    org: j[1],
    why: clip(why),
    town: j[2] || undefined,
    source: {
      by: "page",
      url: j[16] ? `https://buffaloprojects.com${j[16]}` : j[13],
      says: j[15]?.[0],
      checked: checked(d),
      name: siteOf(j[13]) || j[1],
    },
    when: j[12]
      ? { date: j[12], words: `Closes ${say(j[12])}`, is: "closes" }
      : {
          words: j[11] ? `Posted ${say(j[11])}` : TYPES.get(j[5]) || "Open",
          is: "any",
        },
    ready: { does: "open", label: "Apply", url: j[13] },
    big: j[3]?.[0],
    unit: j[3]?.[1],
    mark: d.marks[j[1]],
    photo: photo(j[2], j[1]),
    dot: { t: "j", i },
  };
}
const TRAINED =
  /librarian|teacher|psychiatr|psycholog|physician|registered nurse|\brn\b|therapist|patholog|attorney|lawyer|pharmacist|social worker|\bengineer|accountant|dentist|medical specialist|nurse practitioner|midwife|anesthetist|technologist|sonograph|hygienist|professor|counselor|architect/;
const ADVANCED = /midwife|anesthetist|practitioner|physician|director/;
function jobFit(d: Data, t: Thing, today: ISODate): string[] {
  if (t.track !== "work") {
    return [];
  }
  const y = t.you,
    out: { id: string; s: number }[] = [],
    lower: string[] = d["lower"],
    J = ids(d, "job"),
    goal = has(y, "goal:rn", "goal:lpn", "school");
  const same = new Set<string>();
  for (let i = 0; i < d.jobs.length; i++) {
    const j = d.jobs[i]!,
      w = wordAt(lower[i]!, y.words);
    if (w < 0 || !jobFits(j, y) || (j[12] && j[12] < today)) {
      continue;
    }
    // A posting that takes its own long training is never offered on the strength of one shared word.
    if (
      y.words?.length &&
      ADVANCED.test(lower[i]!) &&
      !ADVANCED.test(y.words.join(" "))
    ) {
      continue;
    }
    const twin = `${lower[i]}|${j[1]}`,
      again = same.has(twin) ? 300 : 0;
    same.add(twin);
    const big =
      y.years !== undefined
        ? 0
        : /engineer|supervisor|manager|director|\bsr\b|senior|professor/.test(
              lower[i]!,
            )
          ? 30
          : /\blead\b/.test(lower[i]!)
            ? 8
            : 0;
    // The posting does not mention a degree, but the trade has one. Kept, far down: we never say it is out of reach.
    const trained =
      !y.degree &&
      j[6] === "" &&
      !TRAINED.test((y.words || []).join(" ")) &&
      TRAINED.test(lower[i]!)
        ? 200
        : 0;
    const age = j[11]
      ? Math.min(120, Math.max(0, between(j[11].slice(0, 10), today)))
      : 120;
    out.push({
      id: J[i]!,
      s:
        (y.town && j[2] === y.town ? 100 : 0) +
        (goal && j[14]?.includes("tuition") ? 60 : 0) +
        (y.words?.length ? 40 - Math.min(20, w * 2) : 0) +
        (j[6] === "not_required" ? 5 : 0) +
        (j[10] === "entry" ? 8 : 0) +
        (y.years === undefined && j[8] <= 0 ? 6 : 0) +
        (j[4] ? 4 + Math.min(10, j[4] / 2e4) : 0) -
        big -
        trained -
        again -
        age / 10,
    });
  }
  return best(out);
}

/* ---------- events ---------- */
const NOT_FOR_GROWNUPS =
  /\b(kids?|teens?|tween|child|children|story ?time|toddler|family)\b/i;
function eventScore(e: EventRow, t: Thing): number {
  const y = t.you,
    title = String(e[0]),
    topics: string[] = e[5] || [],
    is = (x: string) => topics.includes(x);
  if (NOT_FOR_GROWNUPS.test(title)) {
    return 0;
  }
  if (t.track === "work") {
    if (
      /resume|applying for a job|job fair|career fair|hiring event|interview/i.test(
        title,
      )
    ) {
      return 9;
    }
    // A college's own careers calendar is for the people enrolled there.
    if (
      is("careers") &&
      (has(y, "school") || !/universit|college/i.test(String(e[1])))
    ) {
      return 6;
    }
    if (
      has(y, "goal:rn") &&
      /\bRN\b|registered nurs|pre-?nursing|BSN\b/.test(title) &&
      !/doctor|DNP/i.test(title)
    ) {
      return 5;
    }
  }
  if (
    has(y, "startup") &&
    (t.track === "make" || t.track === "idea") &&
    is("startups") &&
    !(t.track === "idea" && /\bAI\b/.test(title) && !has(y, "ai")) &&
    !/ski|après|apres|breakfast|happy hour|welcome week/i.test(title)
  ) {
    return /cofounder/i.test(title) && !has(y, "software")
      ? 3
      : /\bAI\b/.test(title) && !has(y, "software", "ai")
        ? 2
        : 6;
  }
  if (
    has(y, "startup", "hardware") &&
    /hackerspace|friday night hangout|open hack/i.test(`${title} ${e[1]}`)
  ) {
    return has(y, "hardware") ? 7 : 4;
  }
  if ((t.track === "sell" || has(y, "business")) && is("small-business")) {
    return /legal|law/i.test(title) ? 5 : 4;
  }
  if (t.track === "idea") {
    if (/is \d{4} your year to start|friday night hangout/i.test(title)) {
      return 6;
    }
    if (/small business legal clinic/i.test(title)) {
      return 3;
    }
  }
  if (
    t.track !== "work" &&
    has(y, "crafts", "art") &&
    is("maker") &&
    (y.makes || []).some((m) => new RegExp(`\\b${esc(m)}`, "i").test(title))
  ) {
    return 5;
  }
  return 0;
}
function eventCard(d: Data, id: string): Card | null {
  const i = at(d, "event", id),
    e = d.events[i]!;
  if (!e) {
    return null;
  }
  const where = e[2] || e[1];
  return {
    id: `event:${id}`,
    kind: "event",
    title: e[0],
    org: e[1],
    why: clip(`${say(e[3])}${e[4] ? " at " + clock(e[4]) : ""}, ${where}`),
    town: undefined,
    source: {
      by: "page",
      url: e[8] || e[7],
      says: e[6] || undefined,
      checked: checked(d),
      name: siteOf(e[8] || e[7]) || e[1],
    },
    when: { date: e[3], words: say(e[3]), is: "happens" },
    ready: { does: "open", label: "Go to the event page", url: e[8] || e[7] },
    big: say(e[3]),
    unit: clock(e[4]) || undefined,
    mark: d.marks[e[1]],
    dot: { t: "e", i },
  };
}
function eventFit(d: Data, t: Thing, today: ISODate): string[] {
  const out: { id: string; s: number; date: string }[] = [],
    E = ids(d, "event"),
    end = addDays(today, 366);
  for (let i = 0; i < d.events.length; i++) {
    const e = d.events[i]!;
    if (e[3] < today || e[3] > end) {
      continue;
    }
    const s = eventScore(e, t);
    if (s) {
      out.push({ id: E[i]!, s, date: e[3] + e[4] });
    }
  }
  // Soonest of each repeating event first; later ones stay behind so the calendar can collapse them.
  out.sort((a, b) => (a.date < b.date ? -1 : 1));
  const seen = new Set<string>(),
    first: typeof out = [];
  for (const x of out) {
    const k = d.events[at(d, "event", x.id)]![0].toLowerCase();
    if (!seen.has(k)) {
      seen.add(k);
      first.push(x);
    }
  }
  return first
    .sort((a, b) => b.s - a.s || (a.date < b.date ? -1 : 1))
    .map((x) => x.id);
}

/* ---------- funding ---------- */
/** Who each program is even worth showing to. A program not listed here is treated as an ordinary small business loan. */
const NIAGARA = [
    "Niagara Falls",
    "Lockport",
    "North Tonawanda",
    "Lewiston",
    "Wheatfield",
  ],
  CHAUTAUQUA = ["Jamestown", "Dunkirk", "Fredonia", "Westfield", "Bemus Point"];
const startup = (t: Thing) => t.track === "make" && has(t.you, "startup");
const trading = (t: Thing) => t.track === "sell" || has(t.you, "business");
const grown = (t: Thing) => trading(t) && has(t.you, "expand", "manufacturing");
export function programScore(f: Program, t: Thing): number {
  const y = t.you,
    id = String(f.id);
  if (t.track === "work" && !has(y, "business")) {
    return 0;
  }
  if (id.startsWith("luminate")) {
    return startup(t) && has(y, "optics") ? 10 : 0;
  }
  if (id.startsWith("reach-east")) {
    return trading(t) && has(y, "eastside") ? 8 : 0;
  }
  if (id.startsWith("ccida")) {
    return CHAUTAUQUA.includes(y.town || "") &&
      (grown(t) || has(y, "manufacturing"))
      ? 5
      : 0;
  }
  if (id.startsWith("niagara-county")) {
    return trading(t) && NIAGARA.includes(y.town || "") ? 7 : 0;
  }
  if (/bridge-to-success/.test(id)) {
    return trading(t) && has(y, "mwbe") && has(y, "contracts") ? 6 : 0;
  }
  if (
    /capital-project|main-street|regional-revolving|ecida|power-proceeds|small-business-revolving/.test(
      id,
    )
  ) {
    return grown(t) ? 3 : 0;
  }
  if (/fuzehub-manufacturing/.test(id)) {
    return t.track === "make" && has(y, "manufacturing") ? 3 : 0;
  }
  if (/eco-incubator/.test(id)) {
    return startup(t) && has(y, "clean") ? 9 : 0;
  }
  if (/founders-go-big/.test(id)) {
    return startup(t) ? 6 : t.track === "idea" ? 4 : 0;
  }
  if (/intersect/.test(id)) {
    return startup(t) || (t.track === "idea" && has(y, "business"))
      ? 2
      : id.endsWith("success") && trading(t)
        ? 2
        : 0;
  }
  if (/radial/.test(id)) {
    return startup(t) && has(y, "software") ? 6 : 0;
  }
  if (/launch-ny-mentorship/.test(id)) {
    return startup(t) ? 7 : 0;
  }
  if (
    /launch-ny-ssbci|wnyva|buffalo-angels|ny-ventures|innovation-venture/.test(
      id,
    )
  ) {
    return startup(t) ? (/angels/.test(id) ? 3 : /wnyva/.test(id) ? 4 : 2) : 0;
  }
  if (/bazaar-incubator/.test(id)) {
    return trading(t) && has(y, "food") ? 4 : 0;
  }
  if (/wedi-microloans/.test(id)) {
    return trading(t) ? 5 : 0;
  }
  if (/erie-county-microenterprise/.test(id)) {
    return trading(t) &&
      !NIAGARA.includes(y.town || "") &&
      !CHAUTAUQUA.includes(y.town || "")
      ? 4
      : 0;
  }
  return f.kind === "Investment" ||
    f.kind === "Accelerator" ||
    f.kind === "Incubator"
    ? 0
    : grown(t)
      ? 1
      : 0;
}
function programCard(d: Data, id: string): Card | null {
  const i = at(d, "program", id),
    f = d.funding[i]!;
  if (!f) {
    return null;
  }
  const opens = String(f.when).startsWith("opens");
  return {
    id: `program:${id}`,
    kind: "program",
    title: f.name,
    org: f.org === f.name ? f.kind : f.org,
    why: clip(
      `${f.kind}${f.short ? " with " + f.short + " on its page" : ""}, ${f.when}`,
    ),
    source: {
      by: "page",
      url: f.src || f.url,
      says: f.facts?.[0]?.[1],
      checked: f.checked || checked(d),
      name: siteOf(f.src || f.url) || f.org,
    },
    when: f.date
      ? { date: f.date, words: cap(f.when), is: opens ? "opens" : "closes" }
      : { words: cap(f.when), is: "any" },
    ready: {
      does: "open",
      label: "Open the application",
      url: f.apply || f.url,
    },
    big: f.short || undefined,
    unit: f.kind,
    mark: d.marks[f.org],
    dot: { t: "f", i },
  };
}
function programFit(d: Data, t: Thing, today: ISODate): string[] {
  return best(
    d.funding
      .filter(
        (f: Program) =>
          !(f.date && f.date < today && !String(f.when).startsWith("opens")),
      )
      .map((f: Program) => ({
        id: f.id,
        s: programScore(f, t) + (f.date ? 0.5 : 0),
      }))
      .filter((x: { s: number }) => x.s >= 1),
  );
}

/* ---------- places ---------- */
const STATUS = book<[rank: number, says: string]>({
  taking: [30, "Taking makers"],
  later: [20, "Opens later"],
  "doesnt-say": [10, "Ask them"],
  "not-now": [0, "Not now"],
});
function placeScore(p: PlaceRow, t: Thing): number {
  const y = t.you,
    makes: string[] = p.makes || [];
  if (
    t.track !== "sell" &&
    !(t.track === "make" && has(y, "crafts", "art", "food"))
  ) {
    return 0;
  }
  if (p.status === "not-now" || has(y, "service")) {
    return 0;
  }
  const food = has(y, "food"),
    craft = has(y, "crafts", "art"),
    farm = has(y, "farm"),
    cart = has(y, "cart");
  // A studio you work in is not a place to sell, unless its own page talks about selling or showing work.
  if (
    p.kind === "studio" &&
    !/\btour\b|\bsell|consign|vendor/i.test(
      [p.say, ...(p.facts || []).map((f: string[]) => f[2])].join(" "),
    )
  ) {
    return 0;
  }
  let s = 0;
  if (cart) {
    s =
      p.kind === "market" && (makes.includes("food") || !makes.length)
        ? makes.length
          ? 6
          : 2
        : 0;
  } else {
    if (
      food &&
      makes.includes("food") &&
      (p.kind !== "kitchen" || has(y, "packaged"))
    ) {
      s = p.kind === "kitchen" ? 7 : 6;
    }
    if (craft && (makes.includes("crafts") || makes.includes("art"))) {
      s = Math.max(
        s,
        p.kind === "studio"
          ? has(y, "art") || (/clay/i.test(p.name) && has(y, "clay"))
            ? 5
            : 3
          : 6,
      );
    }
    if (has(y, "clay") && /clay/i.test(p.name)) {
      s = 8;
    }
    if (farm && makes.includes("farm")) {
      s = Math.max(s, 6);
    }
    if (
      !makes.length &&
      p.kind !== "kitchen" &&
      (food || craft || farm || has(y, "goods"))
    ) {
      s = Math.max(s, 2);
    }
    if (
      has(y, "goods") &&
      !food &&
      !craft &&
      !farm &&
      p.kind !== "kitchen" &&
      p.kind !== "studio"
    ) {
      s = Math.max(s, 3);
    }
  }
  return s
    ? s * 10 +
        (STATUS.get(p.status)?.[0] ?? 0) +
        (y.town && p.towns.includes(y.town)
          ? 40
          : p.towns.includes("Buffalo")
            ? 3
            : 0)
    : 0;
}
const UNTIL =
  /until (January|February|March|April|May|June|July|August|September|October|November|December) (\d{1,2}), (\d{4})/;
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
function placeCard(d: Data, id: string): Card | null {
  const i = at(d, "place", id),
    p = d.places[i]!;
  if (!p) {
    return null;
  }
  const m = UNTIL.exec(p.say || ""),
    date = m
      ? `${m[3]}-${String(MONTHS.indexOf(m[1]!) + 1).padStart(2, "0")}-${m[2]!.padStart(2, "0")}`
      : "";
  const email: string | undefined = (p.ask || []).find((a: string) =>
    a.includes("@"),
  );
  return {
    id: `place:${id}`,
    kind: "place",
    title: p.name,
    org: cap(p.kind),
    why: clip(p.say),
    town: p.towns?.[0],
    source: {
      by: "page",
      url: p.url,
      says: p.facts?.[0]?.[2],
      checked: p.checked || checked(d),
      name: siteOf(p.apply || p.url) || p.name,
    },
    when: date
      ? { date, words: p.say, is: "closes" }
      : { words: STATUS.get(p.status)?.[1] || "Ask them", is: "any" },
    ready: p.apply
      ? { does: "open", label: "See how to get in", url: p.apply }
      : email
        ? { does: "send", label: "Write to them", to: email, url: p.url }
        : {
            does: "open",
            label: "See how to get in",
            url: p.url,
            to: p.ask?.[0],
          },
    mark: d.marks[p.name],
    photo: photo(p.towns[0] ?? "", p.name),
    dot: { t: "p", i },
  };
}

/* ---------- rules ---------- */
/** Words are word starts ("pickl", "nurs"); one written with a leading space is matched as it stands. */
const hits = (said: string, words: string[]) =>
  words.some((w) => {
    w = w.toLowerCase();
    return w.startsWith(" ")
      ? said.includes(w)
      : new RegExp(`[^a-z]${esc(w)}`).test(said);
  });
export function ruleFits(r: Rule, t: Thing): boolean {
  if (r.tracks.length && !r.tracks.includes(t.track)) {
    return false;
  }
  const said =
    ` ${normalize(t.said)} ${(t.you.makes || []).join(" ")} `.replace(
      /[.,;:!?]/g,
      " ",
    );
  // Steps numbered under 50 are for selling and starting. Someone after a job sees them only if they also run something.
  if (t.track === "work" && r.order < 50 && !has(t.you, "business")) {
    return false;
  }
  if (r.notTopics?.length && has(t.you, ...r.notTopics)) {
    return false;
  }
  if (r.notWords?.length && hits(said, r.notWords)) {
    return false;
  }
  return r.forWords.length ? hits(said, r.forWords) : r.tracks.length > 0;
}
function ruleCard(d: Data, id: string): Card | null {
  const i = at(d, "rule", id),
    r: Rule | undefined = d.rules[i];
  if (!r) {
    return null;
  }
  const closes = r.closes
    ? {
        date: r.closes,
        words: `Closes ${say(r.closes)}`,
        is: "closes" as const,
      }
    : undefined;
  const opens = r.opens
    ? { date: r.opens, words: `From ${say(r.opens)}`, is: "opens" as const }
    : undefined;
  const takes = r.takes ? { words: r.takes, is: "takes" as const } : undefined;
  return {
    id: `rule:${id}`,
    kind: "rule",
    title: r.title,
    org: r.org,
    why: clip(r.say),
    source: {
      by: "page",
      url: r.url,
      says: r.quote,
      checked: r.checked,
      name: r.org,
    },
    when: r.happens
      ? { date: r.happens, words: say(r.happens), is: "happens" }
      : closes || opens || takes,
    also: closes && opens ? [opens] : undefined,
    lead: r.takesDays,
    after: r.after?.map((a) => `rule:${a}`),
    ready: {
      does: r.ready.to ? "send" : r.ready.url ? "open" : "do",
      label: r.ready.label,
      url: r.ready.url || r.url,
      to: r.ready.to,
    },
    big: r.cost && r.cost.length <= 8 ? r.cost : undefined,
    dot: { t: "x", i },
  };
}
const ruleFit = (d: Data, t: Thing, today: ISODate): string[] =>
  d.rules
    .filter(
      (r) => !((r.closes || r.happens || today) < today) && ruleFits(r, t),
    )
    .sort((a, b) => a.order - b.order)
    .map((r) => r.id);

/* ---------- the person's own, and Claude's ---------- */
const mine = (kind: string) => (_: Data, t: Thing) =>
  t.own.filter((c) => c.kind === kind).map((c) => c.id.slice(kind.length + 1));

/* ---------- drafts with no AI ---------- */
const sign = "\n\nThank you,\n[your name]\n[your phone or email]";
const about = (t: Thing) => {
  const x = thingOf(t);
  return t.track === "make"
    ? `I am ${x ? `building ${x}` : "building [what it is, in one line]"}.`
    : t.track === "sell"
      ? has(t.you, "service")
        ? `I offer ${x || "[what you do]"}${t.you.town ? ` in ${t.you.town}` : ""}.`
        : `I make ${x || "[what you make]"}${t.you.town ? ` in ${t.you.town}` : ""}.`
      : t.track === "work"
        ? "I am looking for work as [the job you want]."
        : "I am thinking about [what you have in mind, in one line].";
};
const ownDraft = (t: Thing, c: Card) => {
  const x = thingOf(t),
    id = c.id.slice(4),
    hi = "Hey [name],\n\n";
  if (id === "good-at") {
    return `${hi}Odd question. When people ask me for help, what is it usually with? First thing that comes to mind is fine.\n\n[your name]`;
  }
  if (id === "again") {
    return `${hi}You bought ${x || "[what they bought]"} from me. Would you buy it again, and what would you change?\n\n[your name]`;
  }
  if (id === "vouch") {
    return `${hi}I am looking for work and need someone who can say what I am like to work with. Could I put your name down?\n\n[your name]`;
  }
  if (id === "price") {
    return `${hi}You have been using ${x || "[what you made]"}. Would you pay [your price] a month to keep it?\n\n[your name]`;
  }
  if (id === "tell") {
    return `${hi}I have been thinking about ${x || "[your idea, in one line]"}. Does that sound like something you would want, or not really?\n\n[your name]`;
  }
  if (id === "one-page") {
    return `What it does: ${x || "[in one line]"}\nWho it is for: [who]\nWhat they do now instead: [how they get by today]`;
  }
  if (id === "resume") {
    return "Where: [the place]\nWhat you did there: [one thing you were good at]\nWhat came of it: [a number if you have one]";
  }
  if (id === "show" && /how they do it now/.test(c.title)) {
    return `${hi}I am building ${x || "[what it is, in one line]"}. Before I go further, could you tell me how you do this today, and what is annoying about it?\n\n[your name]`;
  }
  if (id === "show") {
    return `${hi}I am building ${x || "[what it is, in one line]"}. Could I watch you try it for ten minutes this week? I want to see where it gets confusing.\n\n[your name]`;
  }
  return `${hi}[What you are asking them, in one line]\n\n[your name]`;
};
const notes = (lines: string[]) =>
  lines
    .filter(Boolean)
    .map((l) => `- ${l}`)
    .join("\n");

const none = {
  ids: (_: Data) => [] as string[],
  text: () => "",
  filters: [] as Kind["filters"],
  size: () => 0,
  card: () => null,
};
export const KINDS: Kind[] = [
  {
    facts: (d, id) => {
      const j = d.jobs[at(d, "job", id)]!;
      if (!j) {
        return [];
      }
      const L = (a: string[]) => cap(a.join(", ").replaceAll("_", " "));
      const facts: [label: string, text: string | undefined][] = [
        ["Hours", TYPES.get(j[5])],
        ["Shift", L(j[9])],
        ["Degree", DEGREE.get(j[6])],
        ["Experience", j[8] > 0 ? `${j[8]}+ years` : ""],
        ["Needs", L(j[7])],
        ["Benefits", L(j[14])],
      ];
      return [
        ...facts.flatMap(([label, text]) => (text ? [{ label, text }] : [])),
        ...(j[15] || []).slice(1).map((quote) => ({ label: "", quote })),
      ];
    },
    id: "job",
    one: "job",
    many: "jobs",
    color: [1, 1, 1],
    shape: "pay",
    size: (d) => d.jobs.length,
    card: jobCard,
    fit: jobFit,
    ids: (d) => ids(d, "job"),
    text: (d, id) => {
      const j = d.jobs[at(d, "job", id)]!;
      return j ? `${j[0]} ${j[1]} ${j[2]}` : "";
    },
    filters: (
      [
        ["No degree", (j: JobRow) => j[6] === "not_required"],
        ["$25+ an hour", (j: JobRow) => j[4] >= 52000],
        ["Part time", (j: JobRow) => j[5] === "part_time"],
        ["Nights", (j: JobRow) => j[9].includes("night")],
        [
          "New this week",
          (j: JobRow, now: ISODate) => j[11].slice(0, 10) >= addDays(now, -7),
        ],
      ] as const
    ).map(([label, f]) => ({
      label,
      is: (d: Data, id: string, now: ISODate) =>
        f(d.jobs[at(d, "job", id)]!, now),
    })),
    todo: (c) => `Look over ${c.title} at ${c.org}`,
    says: {
      out: "Applied",
      ask: "Did they reply?",
      yes: "They said yes",
      no: "They said no",
    },
    seen: (d, id) => d.jobs[at(d, "job", id)]?.[17],
    weight: { work: 0 },
    first: (d, t, id) => {
      const i = at(d, "job", id);
      return (
        !!t.you.words?.length &&
        wordAt(d["lower"][i] || "", t.you.words) === 0 &&
        !/supervisor|manager|director/.test(d["lower"][i] || "") &&
        !(
          TRAINED.test(d["lower"][i] || "") &&
          !t.you.degree &&
          !TRAINED.test(t.you.words.join(" "))
        )
      );
    },
    reach: { out: { work: 1 }, yes: { work: 2 } },
    draft: (_, _t, c) =>
      `Notes for applying to ${c.title} at ${c.org}\n${notes([c.source.by === "page" && c.source.says ? `The posting says: "${c.source.says}"` : "", "One job you have done that is like this one: [job and what you did]", "When you can start: [date]", "Someone who will vouch for you: [name]"])}`,
  },
  {
    id: "event",
    one: "event",
    many: "events",
    color: [1, 0.6, 0.46],
    shape: "days",
    size: (d) => d.events.length,
    card: eventCard,
    fit: eventFit,
    ids: (d) => ids(d, "event"),
    text: (d, id) => {
      const e = d.events[at(d, "event", id)]!;
      return e ? `${e[0]} ${e[1]} ${e[2]} ${e[5].join(" ")}` : "";
    },
    filters: (
      [
        ["Music", "music"],
        ["Family", "family"],
        ["Arts", "arts-culture"],
        ["Tech", "tech"],
        ["Startups", "startups"],
        ["Sports", "sports"],
      ] as const
    ).map(([label, topic]) => ({
      label,
      is: (d: Data, id: string) =>
        !!d.events[at(d, "event", id)]?.[5].includes(topic),
    })),
    todo: (c) => `Come to ${c.title}`,
    says: {
      out: "Signed up",
      ask: "Did you go?",
      yes: "Went, and it helped",
      no: "Not for me",
    },
    weight: { work: 2, idea: 1, sell: 3, make: 2 },
    draft: (_, t, c) =>
      `To bring to ${c.title}, ${c.when?.words}\n${notes([about(t), "One thing you want to find out: [your question]", "One person you want to meet: [kind of person]"])}`,
  },
  {
    facts: (d, id) =>
      (d.funding[at(d, "program", id)]?.facts || [])
        .slice(1)
        .map(([label, quote]) => ({ label, quote })),
    id: "program",
    one: "program",
    many: "programs",
    color: [1, 0.9, 0.5],
    shape: "money",
    size: (d) => d.funding.length,
    card: programCard,
    fit: programFit,
    ids: (d) => ids(d, "program"),
    text: (d, id) => {
      const f = d.funding[at(d, "program", id)]!;
      return f ? `${f.name} ${f.org} ${f.summary} ${f.kind}` : "";
    },
    filters: ["Grant", "Loan", "Investment", "Accelerator", "Program"].map(
      (k) => ({
        label: k + "s",
        is: (d: Data, id: string) =>
          d.funding[at(d, "program", id)]?.kind === k,
      }),
    ),
    todo: (c) => `Look into ${c.title}`,
    says: {
      out: "Applied",
      ask: "Did they reply?",
      yes: "They said yes",
      no: "They said no",
    },
    weight: { make: 1, sell: 3, idea: 2, work: 4 },
    later: { sell: 2, make: 1 },
    reach: { yes: { make: 1 } },
    draft: (_, t, c) =>
      `Hello,\n\n${about(t)} I am looking at ${c.title}.\n\nWhere things stand: [what you have made or sold so far]\n\nCan you tell me what you need from me to apply?${sign}`,
  },
  {
    facts: (d, id) => {
      const p = d.places[at(d, "place", id)]!;
      return p
        ? [
            { label: "About", text: p.summary },
            ...p.facts.map((f, i) => ({
              label: f[1],
              quote: i ? f[2] : undefined,
            })),
          ]
        : [];
    },
    id: "place",
    one: "place to sell",
    many: "places to sell",
    color: [0.6, 0.95, 0.83],
    shape: "places",
    size: (d) => d.places.length,
    card: placeCard,
    ids: (d) => ids(d, "place"),
    fit: (d, t) =>
      best(
        d.places
          .map((p: PlaceRow) => ({ id: p.id, s: placeScore(p, t) }))
          .filter((x: { s: number }) => x.s > 0),
      ),
    text: (d, id) => {
      const p = d.places[at(d, "place", id)]!;
      return p
        ? `${p.name} ${p.kind} ${p.towns.join(" ")} ${p.makes.join(" ")} ${p.summary}`
        : "";
    },
    filters: (
      [
        ["Taking makers now", (p: PlaceRow) => p.status === "taking"],
        ["Food", (p: PlaceRow) => p.makes.includes("food")],
        ["Crafts", (p: PlaceRow) => p.makes.includes("crafts")],
        ["Art", (p: PlaceRow) => p.makes.includes("art")],
      ] as const
    ).map(([label, f]) => ({
      label,
      is: (d: Data, id: string) => f(d.places[at(d, "place", id)]!),
    })),
    todo: (c) => `Ask ${c.title}`,
    says: {
      out: "Asked",
      ask: "Did they write back?",
      yes: "They said yes",
      no: "They said no",
    },
    weight: { sell: 1, make: 2 },
    later: { sell: 0 },
    reach: { yes: { sell: 1 } },
    from: (c) => c.title,
    draft: (_, t, c) =>
      `Hello,\n\n${about(t)} I would like to sell at ${c.title}.\n\nAre you taking new makers, and what do you need from me?${sign}`,
  },
  {
    facts: (d, id) => {
      const r = d.rules[at(d, "rule", id)];
      return [
        { label: "Costs", text: r?.cost },
        { label: "Takes", text: r?.takes },
      ].filter((x) => x.text);
    },
    id: "rule",
    open: false,
    one: "step",
    many: "steps",
    color: [0.78, 0.7, 1],
    shape: "grid",
    size: (d) => d.rules.length,
    card: ruleCard,
    fit: ruleFit,
    ids: (d) => ids(d, "rule"),
    text: (d, id) => {
      const r = d.rules[at(d, "rule", id)];
      return r ? `${r.title} ${r.org} ${r.say}` : "";
    },
    filters: [],
    says: {
      out: "Started",
      ask: "Is it done?",
      yes: "Yes, it’s done",
      no: "They said no",
    },
    waits: (c) =>
      (c.lead || 0) > 0 ||
      c.ready?.does === "send" ||
      /^(apply|ask|file|register|send|license|get (your|a (temporary|city)|certified))\b/i.test(
        c.title,
      ),
    weight: { sell: 0, make: 0.75, work: 1, idea: 0.75 },
    later: { sell: 1.25, make: 1 },
    draft: (_, t, c) =>
      `Hello,\n\n${t.track === "work" ? "" : about(t) + " "}${c.source.by === "page" && c.source.says ? `Your page says: "${c.source.says}"` : `I am asking about this: ${c.title}.`}\n\nWhat do you need from me, what does it cost, and how long does it take?${sign}`,
  },
  {
    ...none,
    id: "own",
    one: "your own move",
    many: "your own moves",
    color: [0.62, 0.85, 1],
    shape: "grid",
    fit: mine("own"),
    waits: (c) => c.ready?.does === "send",
    says: {
      out: "Sent",
      ask: "Hear anything back?",
      yes: "It went well",
      no: "It did not work",
    },
    weight: { make: 0, sell: 2.5, idea: 0, work: 1.5 },
    later: { sell: 0.5 },
    from: (c) => c.org || "",
    reach: { out: { make: 2, idea: 1 } },
    draft: (_, t, c) => `${ownDraft(t, c)}`,
  },
  {
    ...none,
    id: "claude",
    one: "from Claude",
    many: "from Claude",
    color: [0.85, 0.55, 0.4],
    shape: "grid",
    fit: mine("claude"),
    waits: () => false,
    says: {
      out: "Used it",
      ask: "Did it help?",
      yes: "It helped",
      no: "Not useful",
    },
    weight: { make: 2, sell: 2, work: 2, idea: 2 },
  },
];

export const todo = (c: Card): string => kindOf(c.kind)?.todo?.(c) ?? c.title;
export const kindOf = (id: string): Kind | undefined =>
  KINDS.find((k) => k.id === id);
/** A card by its id: the person's own first, then whatever its kind knows. */
export function resolve(d: Data, t: Thing, cardId: string): Card | null {
  const own = t.own.find((c) => c.id === cardId);
  if (own) {
    return own;
  }
  const i = cardId.indexOf(":");
  return kindOf(cardId.slice(0, i))?.card(d, cardId.slice(i + 1)) ?? null;
}
export { jobFits };
