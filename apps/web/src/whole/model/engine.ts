/** One engine for everything somebody is doing: a thing they make, sell, look for or hire for. Pure: no screen, no network. */
import type { Card, Data, Thing as Read, You } from "../contract";
import type { JobRow, EventRow } from "../rows";

import type { Step } from "./blanks";
import { template } from "./claude";
import { addDays, book, cap, clip, clock, siteOf } from "./data";
import { KINDS, kindOf } from "./kinds";
import type { Fil } from "./lists";
import { reached, read } from "./read";

export type Track = "make" | "sell" | "work" | "idea" | "hire";
export type Kind =
  | "job"
  | "sell"
  | "buyer"
  | "money"
  | "room"
  | "step"
  | "tech"
  | "price"
  | "post";
export type Go =
  | "ask"
  | "apply"
  | "room"
  | "read"
  | "steps"
  | "agent"
  | "sum"
  | "post";
export type Fact = { label: string; quote?: string };
export type Find = {
  only?: string;
  /** it is about something else than what you said */ far?: boolean;
  near?: boolean;
  id: string;
  kind: Kind;
  title: string;
  org: string;
  big?: string;
  why: string;
  src: { url: string; name: string; checked: string; claude?: boolean };
  part: string;
  seen: string;
  needs: string[];
  due?: string;
  go: Go;
  link?: string;
  words?: string;
  steps?: Step[];
  facts?: Fact[];
  mark?: string;
  gives?: string;
  when?: { date: string; start: string; end?: string; place: string };
  dot?: { t: string; i: number };
};
export type Move = {
  id: string;
  name: string;
  said: string;
  get?: { title: string; url: string; quote?: string };
};
export type Thing = {
  /** set when the job on screen is outside this search: years don’t carry over to it */ off?: string;
  id: string;
  said: string;
  name: string;
  icon: string;
  track: Track;
  have: string[];
  made: string;
  /** the project of theirs this is, once it is kept */ project?: string;
  /** the kind of thing, when its parts come from a list and not a repo */ kin?: string;
  /** its parts have been looked over */ told?: boolean;
  finds?: Find[];
  moves?: Move[];
};
/** A later version can add its own openings and parts without this file knowing. */
type Hook = {
  finds?: (d: Data, t: Thing, today: string) => Find[];
  keeps?: (t: Thing, f: Find) => boolean;
  moves?: (t: Thing, base: Move[]) => Move[];
};
export const HOOK: Hook = {};
export type Out = {
  st: "sent" | "yes" | "no" | "given";
  /** the day it went out */ at: string;
  /** the day they answered */ back?: string;
  to?: string;
  title: string;
  org: string;
  kind: Kind;
};
export type Note = {
  t: string;
  at: string;
  what: string;
  kind?: Kind;
  you?: boolean;
};
export type Watch = { kind: Rec; q: string; org?: boolean; at: string };
export type State = {
  log: Note[];
  watch: Watch[];
  things: Thing[];
  on: string;
  out: Record<string, Out>;
  past: string[];
  me: Record<string, string>;
  cost: Record<string, string>;
  saw: string;
  /** what each thing is looking for, as filters a person can change */ want?: Record<
    string,
    { kind: Rec; fil: Fil }[]
  >;
  /** what each thing is stuck on */ stuck?: Record<string, string>;
  /** private links, and what each one shows */ links?: {
    id: string;
    t: string;
    to: string;
    show: string[];
    until: string;
    stuck: boolean;
    off?: boolean;
    url?: string;
  }[];
  /** projects they took off this list; the projects themselves stay */ hid?: string[];
};
export const empty = (): State => ({
  log: [],
  watch: [],
  things: [],
  on: "",
  out: {},
  past: [],
  me: {},
  cost: {},
  saw: "",
});
export const key = (t: Thing, f: { id: string }) => `${t.id}/${f.id}`;

/* ---------- what somebody typed ---------- */
const ICONS: [RegExp, string][] = [
  [/hot ?sauce|salsa|pepper|chil[il]/, "Pepper"],
  [/food truck|cart\b/, "Van"],
  [/truck|cdl|driver|driving|delivery/, "Truck"],
  [/bak(e|ing|er|ery)|bread|pastr/, "Bread"],
  [/cookie|cake|candy|chocolate/, "Cookie"],
  [/coffee|cafe|café|\bmugs?\b|tea\b/, "Coffee"],
  [/composter|garden|plant|lawn|landscap|flower/, "Plant"],
  [/farm|vegetable|eggs|honey|jam\b/, "Carrot"],
  [/video ?game|game/, "GameController"],
  [/podcast|radio/, "Microphone"],
  [/newsletter|magazine|zine|blog|news/, "Newspaper"],
  [/book\b|novel|writ/, "BookOpen"],
  [/song|music|band|guitar|album/, "Guitar"],
  [/video|film|movie|youtube/, "FilmSlate"],
  [/photo|camera/, "Camera"],
  [/cloth|shirt|\bsew|knit|crochet|fashion|quilt/, "TShirt"],
  [/candle/, "Flame"],
  [/jewel|earring|ring\b/, "Diamond"],
  [/potter|ceramic|clay|vase/, "Coffee"],
  [/paint|\bart\b|\bdraw|illustrat|print/, "PaintBrush"],
  [/furniture|wood|chair/, "Armchair"],
  [/toy/, "PuzzlePiece"],
  [/bike|bicycle/, "Bicycle"],
  [/\bcars?\b|mechanic|auto\b/, "Car"],
  [/weld|fabricat|machinist|cnc/, "Hammer"],
  [/electric/, "Lightning"],
  [/plumb|pipe/, "Wrench"],
  [/construction|carpent|contractor|roof/, "HardHat"],
  [/nurs|cna|lpn|\brn\b|medical|health|patient/, "Heartbeat"],
  [/teach|tutor|school|student/, "GraduationCap"],
  [/cook|chef|kitchen|food|restaurant|cater/, "CookingPot"],
  [/warehouse|forklift|packag/, "Package"],
  [/clean|janitor/, "Broom"],
  [/dog|cat|pet/, "PawPrint"],
  [/hair|barber|salon|nails/, "Scissors"],
  [/robot|\bai\b|agent/, "Robot"],
  [/sensor|device|hardware|board|chip|gadget/, "Cpu"],
  [/phone app|ios|android|\bapp\b/, "DeviceMobile"],
  [/software|website|site\b|saas|platform|code|tool/, "Code"],
  [/shop|store/, "Storefront"],
  [/office|admin|account|bank/, "Briefcase"],
];
const icon = (t: string, track: Track) =>
  track === "hire"
    ? "UsersThree"
    : ICONS.map(([re, n]) => ({ n, at: t.search(re) }))
        .filter((x) => x.at >= 0)
        .sort((a, b) => a.at - b.at)[0]?.n ||
      (track === "work" ? "HardHat" : "Lightbulb");
const FILL =
  /^(hi|hey|so|um|well)[, ]+|^(i|we)('m| am|'re| are)? (also )?(trying to |want to |would like to |hoping to |going to )?((?:start(?:ing)? (?:up )?|making|make|selling|sell|building|build|creating|create|running|run|doing|do|work(?:ing)? on|need|looking for|look for|find|get|open(?:ing)?|launch(?:ing)?|become|be|writing|write|record(?:ing)?)\b)? ?(a |an |some |my |our |the )?|^(looking for|find me|need|make|sell|build|start|open) (a |an |some |my |our )?|^(a|an|my|our|some) /i;
export function nameOf(said: string): string {
  let s = said.trim().replace(/[.!?]+$/, "");
  for (let i = 0; i < 3; i++) {
    const n = s.replace(FILL, "").trim();
    if (n.length < 3) {
      break;
    }
    if (n === s) {
      break;
    }
    s = n;
  }
  return cap(clip(s.split(/[,.;]| and i | but /i)[0]!, 30));
}
const HIRE =
  /\b(?:i|we)?\s*(?:need|hiring|hire|looking to hire|want to hire|looking for)\s+(?:a|an|another|two|three|some|my first)?\s*([a-z][a-z -]{2,30}?)\b(?: for my| at my| in my| to help|[.,]|$)/i;
const ROLE =
  /\b(baker|cook|chef|cashier|driver|welder|machinist|developer|designer|engineer|electrician|plumber|mechanic|server|bartender|barista|manager|assistant|helper|teacher|tutor|nurse|cleaner|sales ?person|bookkeeper|technician|intern|carpenter|employee|worker|staff)s?\b/i;
export function hires(said: string): string {
  if (/\b(jobs?|work)\b/i.test(said) && !/\bhir(e|ing)\b/i.test(said)) {
    return "";
  }
  const boss =
    /\b(hiring|hire)\b/i.test(said) ||
    /\b(run|own|have) (a|an|my)\b/i.test(said) ||
    /\bmy (shop|business|company|bakery|restaurant|crew)\b/i.test(said);
  const m = HIRE.exec(said);
  return boss && m && ROLE.test(m[1]!)
    ? ROLE.exec(m[1]!)![1]!.toLowerCase()
    : "";
}
/** The words, put the way the reader knows them. "I want to be a truck driver" is a job hunt. */
function plain(said: string): string {
  const be =
    /\b(?:want|like|hope|trying|going) to (?:be|become) (?:a |an )?([a-z ]{3,30})/i.exec(
      said,
    );
  if (be && !/founder|artist|author|owner|entrepreneur/i.test(be[1]!)) {
    return `looking for a ${be[1]!.trim()} job`;
  }
  return said;
}
export function start(d: Data, said: string, today: string, n = 0): Thing {
  const role = hires(said);
  if (role) {
    return {
      id: `t${n}`,
      said,
      name: cap(role),
      icon: "UsersThree",
      track: "hire",
      have: [],
      made: today,
    };
  }
  const r = read(d, plain(said), new Date(today + "T12:00")),
    low = said.toLowerCase(),
    vague = /\b(don'?t know|no idea|not sure|something)\b/.test(low),
    track: Track =
      r.track === "idea" && !vague && low.split(/\s+/).length > 1
        ? "make"
        : (r.track as Track),
    at = reached(r.track, said),
    have: string[] = [];
  if (track === "sell" && at >= 2) {
    have.push("food", "tax", "sales");
  }
  if (track === "make" && at >= 1) {
    have.push("proto");
  }
  if (track === "make" && at >= 3) {
    have.push("sales");
  }
  if (
    /\b(i|we) (run|own) (a|an|my|our)\b|\bmy (company|business|shop)\b|\bllc\b/.test(
      low,
    )
  ) {
    have.push("biz");
  }
  if (/\b(we|co-?founder|my partner|team)\b/.test(low) && track === "make") {
    have.push("team");
  }
  return {
    id: `t${n}`,
    said,
    name: vague && track === "idea" ? "Not sure yet" : nameOf(said),
    icon: icon(low, track),
    track,
    have,
    made: today,
  };
}
/* ---------- what each opening asks for first, read from its own page ---------- */
const ASKS = book<string[]>({
  "lewiston-artisan-farmers-market": ["biz", "ins"],
  "ava-collective": ["tax"],
  "jamestown-farmers-market": ["ins"],
  "west-side-bazaar": ["biz"], // "must have a DBA or EIN", "valid tax ID number", "Certificate of Insurance", "any legally formed business"
  "luminate-ny-cohort-10": ["proto", "team"],
  "reach-east-marketing-accelerator-spring-2027": ["sales"],
  "wnyva-venture-forum": ["plan"],
  "buffalo-angels": ["plan"],
  "launch-ny-eco-incubator": ["proto"],
  "nys-main-street-capital-loan-fund": ["biz"],
  "erie-county-microenterprise-loan-grant": ["biz"],
  "nys-small-business-revolving-loan-fund-round-2": ["biz"],
  "ecida-rdc-business-expansion-loans": ["biz"],
  "ecida-rdc-small-business-line-of-credit": ["biz"],
  "niagara-county-microenterprise-grant": ["biz"],
  "intersect-buffalo-ic-growth": ["sales"],
  "wedi-west-side-bazaar-incubator": ["biz"],
  "ny-ventures-pre-seed-seed-matching-fund": ["proto"],
  "nys-innovation-venture-capital-fund": ["proto"],
});
const GIVES = book({
  "ny-20c-license": "food",
  "ny-home-processor": "food",
  "erie-mobile-food-permit": "food",
  "ny-sales-tax-certificate": "tax",
  "ny-show-vendor-certificate": "tax",
  "erie-dba": "biz",
  "ny-llc-articles": "biz",
  "ny-cdl-permit": "cdl",
  "ny-cdl-eldt": "cdl",
  "erie1-boces-lpn-teas": "lpn",
  "chs-cna-training": "cna",
});
/** Reading that is only worth it before the thing it leads to. */
const BEFORE = book({
  "ny-home-food-check": "food",
  "ny-home-food-list": "food",
  "ny-home-processor-training": "food",
  "ny-sales-tax-certificate": "tax",
});
const LIC = book<[name: string, said: string, rule?: string]>({
  drivers_license: ["Driver’s license", "The posting asks for one"],
  cdl: ["CDL", "To drive a truck or a bus", "ny-cdl-permit"],
  bls: ["BLS card", "Basic life support"],
  cpr: ["CPR card", "A short course"],
  cna: ["Nurse aide certificate", "Become a CNA", "chs-cna-training"],
  lpn: ["LPN license", "Practical nurse", "erie1-boces-lpn-teas"],
  rn: ["RN license", "Registered nurse", "suny-erie-rn-deadline"],
  teaching_certification: [
    "Teaching certificate",
    "To teach in a public school",
  ],
  security_guard: ["Guard license", "To work security"],
  hha: ["Home health certificate", "To care for people at home"],
  pharmacy_technician: ["Pharmacy tech license", "To work behind the counter"],
  insurance_license: ["Insurance license", "To sell policies"],
  emt: ["EMT card", "To ride in an ambulance"],
});
const rule = (d: Data, id?: string): Move["get"] => {
  const r = id && d.rules.find((x) => x.id === id);
  return r ? { title: r.title, url: r.url, quote: r.quote } : undefined;
};

const reader = (d: Data, t: Thing, today: string): Read => {
  const r = read(
    d,
    t.track === "hire" ? "a business" : plain(t.said),
    new Date(today + "T12:00"),
  );
  if (t.track === "make" && r.track === "idea") {
    r.track = "make";
    r.you.topics = [
      ...new Set([
        ...(r.you.topics || []),
        "startup",
        ...(/game|podcast|newsletter|site|online/.test(t.said)
          ? ["software"]
          : ["hardware"]),
      ]),
    ];
  }
  r.you = you(t, r.you);
  return r;
};
const you = (t: Thing, y: You): You => {
  const lic = new Set(y.lic || []);
  for (const h of t.have) {
    if (LIC.has(h)) {
      lic.add(h);
      if (h === "cdl") {
        lic.add("drivers_license");
      }
    }
  }
  const w = new Set(y.words || []),
    anyhours = t.have.includes("anyhours");
  if (t.have.includes("lpn")) {
    w.add("lpn");
    w.add("licensed practical");
  }
  if (t.have.includes("rn")) {
    w.add("registered nurse");
    w.add("rn ");
  }
  return {
    ...y,
    lic: [...lic],
    words: y.words ? [...w] : undefined,
    degree: t.have.includes("degree") || y.degree,
    type: anyhours ? undefined : y.type,
    night: anyhours ? undefined : y.night,
    years: t.have.includes("year") ? Math.max(1, y.years || 0) : y.years,
  };
};

const asFind = (d: Data, r: Read, t: Thing, c: Card): Find | null => {
  const raw = c.id.slice(c.id.indexOf(":") + 1),
    pg = c.source.by === "page" ? c.source : null;
  if (!pg) {
    return null;
  }
  const base = {
    id: c.id,
    title: c.title,
    org: c.org || "",
    why: c.why,
    src: { url: pg.url, name: pg.name || siteOf(pg.url), checked: pg.checked },
    part: "*",
    needs: ASKS.get(raw) || [],
    mark: c.mark,
    dot: c.dot,
    link: c.ready?.url || pg.url,
    due: c.when?.is === "closes" ? c.when.date : undefined,
  };
  const facts = (kindOf(c.kind)?.facts?.(d, raw) || [])
      .filter((f) => f.label !== "About" && (f.quote || f.text))
      .slice(0, 5)
      .map((f) => ({
        label: f.quote ? f.label : `${f.label}: ${f.text}`,
        quote: f.quote,
      })),
    said = t.name;
  if (c.kind === "job") {
    return {
      ...base,
      kind: "job",
      go: "apply",
      facts,
      seen: said,
      src: {
        ...base.src,
        name: `${clip(c.org || "The employer", 30)}’s own posting`,
      },
    };
  }
  if (c.kind === "place") {
    const kit =
        /kitchen|studio/i.test(c.org || "") && raw !== "west-side-bazaar",
      food = !!r.you.topics?.some((x: string) => x === "food" || x === "cart");
    return {
      ...base,
      kind: "sell",
      go: "ask",
      words: kit
        ? template(d, r, c).words?.replace("sell at", "make it at")
        : template(d, r, c).words,
      facts,
      seen: said,
      needs: [
        ...new Set([...(kit ? [] : [food ? "food" : "tax"]), ...base.needs]),
      ],
    };
  }
  if (c.kind === "program") {
    const f = d.funding.find((x) => x.id === raw);
    return {
      ...base,
      kind: "money",
      go: "apply",
      facts,
      big: f?.short || undefined,
      seen: said,
    };
  }
  if (c.kind === "event") {
    const e = d.events[d.ix.event.at.get(raw) ?? -1];
    if (!e) {
      return null;
    }
    return {
      ...base,
      kind: "room",
      go: "room",
      due: e[3],
      when: { date: e[3], start: e[4] || "", place: e[2] || e[1] },
      why: clip(e[6] || c.why, 170),
      seen: said,
    };
  }
  if (c.kind === "rule") {
    return {
      ...base,
      kind: "step",
      go: "read",
      facts: pg.says ? [{ label: "In their words", quote: pg.says }] : [],
      gives: GIVES.get(raw),
      seen: said,
    };
  }
  return null;
};
/** Everything that fits this thing, whether or not it can be reached yet. */
export function all(d: Data, t: Thing, today: string): Find[] {
  const r = reader(d, t, today),
    out: Find[] = [];
  if (t.track === "hire") {
    const lower: string[] = d.lower,
      w = t.name.toLowerCase(),
      same = d.jobs
        .map((j: JobRow, i: number) => ({ j, i }))
        .filter((x) => lower[x.i]!.includes(" " + w)),
      who = [...new Set(same.map((x) => x.j[1]))];
    out.push({
      id: "post",
      kind: "post",
      title: `Write the ${w} job`,
      org: "Four blanks",
      why: same.length
        ? `${same.length} ${same.length === 1 ? "job like it is" : "jobs like it are"} open around here now, at ${who.slice(0, 3).join(", ")}${who.length > 3 ? " and others" : ""}.`
        : "Nobody on the record is hiring for this title right now.",
      src: {
        url: "https://buffaloprojects.com/jobs",
        name: "Buffalo Projects",
        checked: d.read,
      },
      part: "*",
      seen: t.name,
      needs: [],
      go: "post",
      words: `${cap(w)}\n\n[your business], [town]\n\n[pay] an hour, [days and hours].\n\nWhat you’ll do: [the work, in one line].\n\nCall or stop in: [your phone or email]`,
    });
    d.events.forEach((e: EventRow, i: number) => {
      if (e[3] >= today && /job fair|career|hiring/i.test(e[0])) {
        const c = kindOf("event")!.card(d, d.ix.event.ids[i]!);
        const f = c && asFind(d, r, t, c);
        if (f) {
          out.push({ ...f, why: "People who want work will be in the room." });
        }
      }
    });
    return [...out, ...(t.finds || [])];
  }
  for (const k of KINDS) {
    if (!["job", "place", "program", "event", "rule"].includes(k.id)) {
      continue;
    }
    for (const id of k.fit(d, r, today).slice(0, k.id === "job" ? 200 : 80)) {
      if (
        id === "coppa-parent-consent" &&
        !/app\b|apps\b|software|site|game|online/i.test(t.said)
      ) {
        continue;
      }
      const c = k.card(d, id),
        f = c && asFind(d, r, t, c);
      if (f && (!HOOK.keeps || HOOK.keeps(t, f))) {
        out.push(f);
      }
    }
  }
  return [
    ...(HOOK.finds?.(d, t, today) || []),
    ...out,
    ...(t.finds || []),
  ].filter((f, i, l) => l.findIndex((x) => x.id === f.id) === i);
}
export const missing = (t: Thing, f: Find): string[] =>
  f.needs.filter((n) => !t.have.includes(n));
export const open = (d: Data, t: Thing, today: string): Find[] =>
  all(d, t, today).filter(
    (f) =>
      !missing(t, f).length &&
      !(f.gives && t.have.includes(f.gives)) &&
      !t.have.includes(BEFORE.get(f.id.replace("rule:", "")) || "-"),
  );

/* ---------- the next thing to do, and what it opens ---------- */
const MOVES = (_t: Thing, d: Data, topics: string[]): Move[] => {
  const cart = topics.includes("cart"),
    sauce = topics.includes("sauce");
  return [
    {
      id: "food",
      name: cart
        ? "County food permit"
        : sauce
          ? "Food license"
          : "Home kitchen registration",
      said: cart
        ? "To serve food from a cart"
        : sauce
          ? "Sauces can’t be made at home to sell"
          : "Free, for food made at home",
      get: rule(
        d,
        cart
          ? "erie-mobile-food-permit"
          : sauce
            ? "ny-20c-license"
            : "ny-home-processor",
      ),
    },
    {
      id: "tax",
      name: "Sales tax certificate",
      said: "New York wants it before your first sale",
      get: rule(d, "ny-sales-tax-certificate"),
    },
    {
      id: "proto",
      name: "Something to try",
      said: "One version a person can use",
    },
    { id: "sales", name: "First sale", said: "Somebody who isn’t family pays" },
    {
      id: "biz",
      name: "Register the business",
      said: "A name on file with the county",
      get: rule(d, "erie-dba"),
    },
    {
      id: "plan",
      name: "A written plan",
      said: "Investors here ask for one first",
      get: rule(d, "buffalo-sbdc-counseling"),
    },
    { id: "team", name: "A second person", said: "Working on it full-time" },
    { id: "ins", name: "Insurance", said: "Two markets ask for a certificate" },
  ];
};
export type Next = Move & { gains: Find[] };
export function next(d: Data, t: Thing, today: string): Next[] {
  if (t.track === "hire") {
    return [];
  }
  if (t.track === "work") {
    const had = new Set(open(d, t, today).map((f) => f.id)),
      r = read(d, plain(t.said)),
      ids = [
        ...LIC.keys(),
        "degree",
        ...(r.you.type || r.you.night ? ["anyhours"] : []),
        ...(r.you.years === 0 ? ["year"] : []),
      ],
      career = /\bcna|nurs/i.test(t.said) ? [] : ["lpn", "rn", "cna", "hha"];
    return ids
      .filter(
        (i) =>
          !t.have.includes(i) && !r.you.lic?.includes(i) && !career.includes(i),
      )
      .map((id): Next => {
        const g = LIC.get(id),
          m: Move = g
            ? { id, name: g[0], said: g[1], get: rule(d, g[2]) }
            : id === "degree"
              ? {
                  id,
                  name: "A degree",
                  said: "These postings say it’s required",
                  get: rule(d, "suny-reconnect"),
                }
              : id === "year"
                ? {
                    id,
                    name: "A year of experience",
                    said: "The first one is the hard one",
                  }
                : { id, name: "Any hours", said: "Days, nights or weekends" };
        return {
          ...m,
          gains: jobsOnly(d, { ...t, have: [...t.have, id] }, today).filter(
            (f) => !had.has(f.id),
          ),
        };
      })
      .filter((m) => m.gains.length)
      .sort((a, b) => b.gains.length - a.gains.length)
      .slice(0, 5);
  }
  const a = all(d, t, today),
    topics: string[] = reader(d, t, today).you.topics || [];
  const kin = !!t.kin && !!HOOK.moves,
    base = kin ? HOOK.moves!(t, MOVES(t, d, topics)) : MOVES(t, d, topics),
    own = kin
      ? new Set(HOOK.moves!(t, []).map((m) => m.id))
      : new Set<string>();
  return [...(t.moves || []), ...base]
    .filter((m) => !t.have.includes(m.id))
    .map((m) => ({ ...m, gains: gained(t, m.id, a) }))
    .filter(
      (m) =>
        m.gains.length || own.has(m.id) || t.moves?.some((x) => x.id === m.id),
    )
    .sort((x, y) => y.gains.length - x.gains.length)
    .slice(0, kin ? 7 : 5);
}
const gained = (t: Thing, id: string, a: Find[]) =>
  a.filter(
    (f) =>
      f.needs.includes(id) &&
      !missing({ ...t, have: [...t.have, id] }, f).length,
  );
function jobsOnly(d: Data, t: Thing, today: string): Find[] {
  const r = reader(d, t, today),
    k = kindOf("job")!;
  return k
    .fit(d, r, today)
    .slice(0, 200)
    .map((id) => k.card(d, id))
    .map((c) => c && asFind(d, r, t, c))
    .filter((f): f is Find => !!f);
}

/* ---------- today ---------- */
const BASE: Record<Kind, number> = {
  post: 9,
  step: 5,
  buyer: 4.4,
  sell: 4.2,
  job: 4,
  money: 3,
  tech: 2.4,
  price: 2.2,
  room: 2,
};
const soon = (today: string, f: Find, n: number) =>
  !!f.due && f.due <= addDays(today, n);
/** One thing's openings, best first, never two of a kind in a row while something else waits. */
export function deckOf(d: Data, t: Thing, s: State, today: string): Find[] {
  const seen: Record<string, number> = {},
    o = open(d, t, today).filter((f) => {
      const k = key(t, f),
        dealt = !!s.out[k] || s.past.includes(k);
      if (dealt) {
        seen[f.kind] = (seen[f.kind] || 0) + 1;
      }
      return !dealt;
    }),
    hot = new Set(o.filter((f) => soon(today, f, 21)).map((f) => f.id));
  return o
    .map((f, i) => ({
      f,
      i,
      v:
        BASE[f.kind] +
        (hot.has(f.id) && f.kind !== "room" ? 3 : 0) +
        (f.gives ? 0.6 : 0),
    }))
    .sort((a, b) => b.v - a.v || a.i - b.i)
    .map(({ f }) => ({ f, k: (seen[f.kind] = (seen[f.kind] || 0) + 1) }))
    .sort((a, b) => a.k - b.k)
    .map((x) => x.f);
}
export type Dealt = { t: Thing; f: Find };
/** Every thing takes a turn. What you are looking at goes first. A day is short on purpose. */
export const HAND = 5;
export function today(
  d: Data,
  s: State,
  day: string,
): { cards: Dealt[]; total: number } {
  const ts = [...s.things].sort(
      (a, b) => Number(b.id === s.on) - Number(a.id === s.on),
    ),
    decks = ts.map((t) => ({ t, l: deckOf(d, t, s, day) })),
    cards: Dealt[] = [],
    ids = new Set<string>();
  for (let i = 0; i < 40; i++) {
    for (const { t, l } of decks) {
      if (l[i] && !ids.has(l[i]!.id)) {
        ids.add(l[i]!.id);
        cards.push({ t, f: l[i]! });
      }
    }
  }
  return { cards, total: decks.reduce((n, x) => n + x.l.length, 0) };
}
/** A yes changes what the thing has. A place that takes it, or a buyer who wants one, is a sale to point at. */
export const yes = (t: Thing, k: Kind): string[] =>
  k !== "sell" && k !== "buyer" ? [] : t.kin === "device" ? ["yes"] : ["sales"];
export function ics(f: Find): string {
  const w = f.when!,
    day = w.date.replaceAll("-", ""),
    z = (h: string) => `${day}T${h.replace(":", "")}00`,
    e = (x: string) => x.replace(/([\\;,])/g, "\\$1");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Buffalo Projects//EN",
    "BEGIN:VEVENT",
    `UID:${f.id.replace(/\W/g, "-")}@buffaloprojects.com`,
    `DTSTAMP:${day}T000000Z`,
    w.start
      ? `DTSTART;TZID=America/New_York:${z(w.start)}`
      : `DTSTART;VALUE=DATE:${day}`,
    ...(w.end ? [`DTEND;TZID=America/New_York:${z(w.end)}`] : []),
    `SUMMARY:${e(f.title)}`,
    `LOCATION:${e(w.place)}`,
    `URL:${f.src.url}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}
export const hour = (t: string) => clock(t);
/** What another agent needs to do this one, in one paste. */
export const brief = (t: Thing, f: Find): string =>
  [
    `Get this ready for me, and stop before anything is sent: ${f.title}${f.org ? ` (${f.org})` : ""}.`,
    `What I’m doing: ${t.said}`,
    `Why: ${f.why}`,
    `Their page: ${f.link || f.src.url}`,
    f.words ? `A start:\n${f.words}` : "",
    "Read their page first. Tell me what they ask for, what I still need, and the deadline in their words. The rest of Buffalo’s record is at https://buffaloprojects.com/mcp.",
  ]
    .filter(Boolean)
    .join("\n\n");

/* ---------- all of Buffalo ---------- */
export type Rec = "job" | "event" | "program" | "place";
const stem = (w: string) => w.replace(/^(.{4,}?)(ing|ers?|s)$/, "$1");
export const nobody: Thing = {
  id: "me",
  said: "",
  name: "",
  icon: "Lightbulb",
  track: "idea",
  have: [],
  made: "",
};
export function record(
  d: Data,
  t: Thing | undefined,
  kind: Rec,
  i: number,
  today: string,
): Find | null {
  const id = d.ix[kind].ids[i],
    c = id && kindOf(kind)!.card(d, id),
    th = t || nobody,
    f =
      c &&
      asFind(
        d,
        th.said
          ? reader(d, th, today)
          : read(d, "", new Date(today + "T12:00")),
        th,
        c,
      );
  return f ? { ...f, needs: [], seen: "" } : null;
}
let bag: Record<Rec, string[]> | null = null,
  bagOf: Data | null = null;
const text = (d: Data) => {
  if (bag && bagOf === d) {
    return bag;
  }
  bagOf = d;
  const j = (x: readonly (string | string[])[]) =>
    " " + JSON.stringify(x).toLowerCase();
  return (bag = {
    job: d.jobs.map((x) => j([x[0], x[1], x[2]])),
    event: d.events.map((x) => j([x[0], x[1], x[2], x[5]])),
    program: d.funding.map((x) => j([x.name, x.org, x.kind, x.summary])),
    place: d.places.map((x) =>
      j([x.name, x.kind, x.towns, x.makes, x.summary]),
    ),
  });
};
export function search(
  d: Data,
  kind: Rec,
  q: string,
  today: string,
  fresh = false,
): number[] {
  const ws = q
      .toLowerCase()
      .split(/[^a-z0-9&]+/)
      .filter(
        (w) =>
          w && !/^(a|an|the|in|for|near|jobs?|events?|me|find|and|of)$/.test(w),
      )
      .map(stem),
    b = text(d)[kind],
    out: number[] = [];
  b.forEach((s, i) => {
    if (kind === "event" && d.events[i]![3] < today) {
      return;
    }
    if (
      kind === "job" &&
      ((d.jobs[i]![12] && d.jobs[i]![12] < today) ||
        (fresh && d.jobs[i]![17] < d.read))
    ) {
      return;
    }
    if (
      ws.every((w) => new RegExp(`[^a-z0-9]${w.replace(/&/g, "\\&")}`).test(s))
    ) {
      out.push(i);
    }
  });
  return out;
}
export const groupKey = (d: Data, kind: Rec, i: number): string =>
  kind === "job"
    ? d.jobs[i]![1]
    : kind === "event"
      ? d.events[i]![3]
      : kind === "program"
        ? d.funding[i]!.kind
        : cap(d.places[i]!.kind);
export function groups(
  d: Data,
  kind: Rec,
  ids: number[],
): { key: string; ids: number[] }[] {
  const m = new Map<string, number[]>();
  for (const i of ids) {
    const k = groupKey(d, kind, i),
      a = m.get(k);
    if (a) {
      a.push(i);
    } else {
      m.set(k, [i]);
    }
  }
  return [...m].map(([key, x]) => ({ key, ids: x }));
}
export const line = (
  d: Data,
  kind: Rec,
  i: number,
): { title: string; sub: string } => {
  if (kind === "job") {
    const j = d.jobs[i]!;
    return {
      title: j[0],
      sub: [j[1], j[2], j[3] ? `${j[3][0]} ${j[3][1]}` : ""]
        .filter(Boolean)
        .join(", "),
    };
  }
  if (kind === "event") {
    const e = d.events[i]!;
    return {
      title: e[0],
      sub: [e[4] ? clock(e[4]) : "", e[2] || e[1]].filter(Boolean).join(", "),
    };
  }
  if (kind === "program") {
    const f = d.funding[i]!;
    return { title: f.name, sub: [f.short, f.when].filter(Boolean).join(", ") };
  }
  const p = d.places[i]!;
  return {
    title: p.name,
    sub: [
      p.towns[0],
      p.status === "taking"
        ? "taking makers"
        : p.status === "later"
          ? "opens later"
          : p.status === "not-now"
            ? "full now"
            : "ask them",
    ]
      .filter(Boolean)
      .join(", "),
  };
};

/* ---------- one company, everything we know ---------- */
export type Org = {
  name: string;
  mark?: string;
  jobs: number[];
  events: number[];
  weeks: { from: string; n: number }[];
  towns: [string, number][];
  asks: [string, number][];
  noDegree: number;
  pay: number;
};
export function org(d: Data, name: string, today: string): Org {
  const jobs = d.jobs.flatMap((j: JobRow, i: number) =>
      j[1] === name && !(j[12] && j[12] < today) ? [i] : [],
    ),
    n = name.toLowerCase(),
    events = d.events.flatMap((e: EventRow, i: number) =>
      e[1]?.toLowerCase() === n && e[3] >= today ? [i] : [],
    ),
    tally = (l: string[]) => {
      const m = new Map<string, number>();
      for (const x of l) {
        if (x) {
          m.set(x, (m.get(x) || 0) + 1);
        }
      }
      return [...m].sort((a, b) => b[1] - a[1]);
    };
  const weeks = Array.from({ length: 12 }, (_, k) => {
    const from = addDays(d.read, -7 * (12 - k) + 1),
      to = addDays(from, 6);
    return {
      from,
      n: jobs.filter(
        (i: number) => d.jobs[i]![17] >= from && d.jobs[i]![17] <= to,
      ).length,
    };
  });
  const first = weeks.findIndex(
    (w) => w.n,
  ); /* the first week holds everything already up when we began reading them */
  return {
    name,
    mark: d.marks[name],
    jobs,
    events,
    weeks: first < 0 ? [] : weeks.slice(first + 1),
    towns: tally(jobs.map((i: number) => d.jobs[i]![2])).slice(0, 4),
    asks: tally(jobs.flatMap((i: number) => d.jobs[i]![7]))
      .filter(([l]) => LIC.has(l))
      .slice(0, 3)
      .map(([l, c]) => [LIC.get(l)![0], c]),
    noDegree: jobs.filter((i: number) => d.jobs[i]![6] === "not_required")
      .length,
    pay: jobs.filter((i: number) => d.jobs[i]![3]).length,
  };
}
export const orgs = (d: Data, q: string): { name: string; n: number }[] => {
  const w = q.toLowerCase().trim();
  if (w.length < 2) {
    return [];
  }
  const m = new Map<string, number>();
  for (const j of d.jobs) {
    if (j[1].toLowerCase().includes(w)) {
      m.set(j[1], (m.get(j[1]) || 0) + 1);
    }
  }
  return [...m]
    .map(([name, n]) => ({ name, n }))
    .sort(
      (a, b) =>
        Number(b.name.toLowerCase().startsWith(w)) -
          Number(a.name.toLowerCase().startsWith(w)) || b.n - a.n,
    )
    .slice(0, 4);
};
/** What a watch has brought in: first seen in the last seven days of reading, or still to come. */
export function news(
  d: Data,
  w: Watch,
  today: string,
): { all: number[]; fresh: number[] } {
  const all = search(d, w.kind, w.org ? "" : w.q, today).filter(
    (i) => !w.org || d.jobs[i]?.[1] === w.q,
  );
  return {
    all,
    fresh:
      w.kind === "job"
        ? all.filter((i) => d.jobs[i]![17] > addDays(d.read, -7))
        : w.kind === "event"
          ? all.filter((i) => d.events[i]![3] <= addDays(today, 7))
          : [],
  };
}
/** What stands between somebody and an opening, by name. */
export const needNames = (d: Data, t: Thing, f: Find): string[] => {
  const topics = reader(d, t, d.read).you.topics || [],
    base = MOVES(t, d, topics),
    ms = [
      ...(t.moves || []),
      ...(t.kin && HOOK.moves ? HOOK.moves(t, base) : base),
    ];
  return missing(t, f)
    .map((n) => ms.find((m) => m.id === n)?.name || "")
    .filter(Boolean);
};
const EV = book({
  community: "Community",
  library: "At a library",
  talks: "Talks",
  music: "Music",
  "arts-culture": "Arts",
  family: "Kids and family",
  maker: "Making things",
  meetups: "Meetups",
  free: "Free",
  workshops: "Workshops",
  sports: "Sports",
  tech: "Tech",
  startups: "Startups",
  "food-drink": "Food",
  festivals: "Festivals",
  networking: "Networking",
  careers: "Careers",
  "small-business": "Small business",
});
/** The plain words a list can be narrowed by. */
export const tags = (d: Data, k: Rec, i: number): string[] =>
  k === "event"
    ? d.events[i]![5].map((x) => EV.get(x) || "").filter(Boolean)
    : k === "job"
      ? [d.jobs[i]![2]].filter(Boolean)
      : [groupKey(d, k, i)];
export function chips(d: Data, k: Rec, ids: number[]): string[] {
  const m = new Map<string, number>();
  for (const i of ids) {
    for (const x of tags(d, k, i)) {
      m.set(x, (m.get(x) || 0) + 1);
    }
  }
  const l = [...m]
    .sort((a, b) => b[1] - a[1])
    .slice(0, k === "event" ? 14 : 8)
    .map(([x]) => x);
  if (k !== "event") {
    return l.length > 1 ? l : [];
  }
  const lead = [
    "Free",
    "Small business",
    "Startups",
    "Tech",
    "Making things",
    "Networking",
  ].filter((x) => l.includes(x) || m.has(x));
  return [...lead, ...l.filter((x) => !lead.includes(x))];
}
const PLAIN =
  /^(and|the|for|with|full|part|time|shift|first|second|third|days?|nights?|evenings?|buffalo|york|senior|junior|per|diem|level|entry|position|positions|open|house|event|class|program)$/;
/** Others of the same kind: the same work somewhere else, the same sort of evening, the same sort of money. */
export function like(d: Data, k: Rec, i: number, today: string): number[] {
  if (k === "program" || k === "place") {
    const g = groupKey(d, k, i),
      l = k === "program" ? d.funding : d.places;
    return l
      .map((_, n) => n)
      .filter((n) => n !== i && groupKey(d, k, n) === g)
      .slice(0, 3);
  }
  const L: { text: [string, string, string]; over: string }[] =
      k === "job"
        ? d.jobs.map((j) => ({ text: [j[0], j[1], j[2]], over: j[12] }))
        : d.events.map((e) => ({ text: [e[0], e[1], e[2]], over: e[3] })),
    me = L[i]!.text,
    w = new Set(words(me[0])),
    town = me[2],
    out: [number, number][] = [],
    seen = new Set([me[0] + me[1]]);
  if (!w.size) {
    return [];
  }
  L.forEach(({ text: x, over }, n) => {
    if (n === i || (over && over < today)) {
      return;
    }
    const same = words(x[0]).filter((y) => w.has(y)).length;
    if (!same) {
      return;
    }
    const size = same / Math.max(w.size, words(x[0]).length);
    if (size < 0.4) {
      return;
    }
    out.push([
      n,
      size + (x[2] === town ? 0.12 : 0) + (x[1] !== me[1] ? 0.15 : 0),
    ]);
  });
  return out
    .sort((a, b) => b[1] - a[1])
    .filter(([n]) => {
      const key = L[n]!.text.slice(0, 2).join("");
      return !seen.has(key) && seen.add(key);
    })
    .slice(0, 3)
    .map(([n]) => n);
}
const words = (x: string) => [
  ...new Set(
    x
      .toLowerCase()
      .split(/[^a-z]+/)
      .filter((y) => y.length > 2 && !PLAIN.test(y))
      .map(stem),
  ),
];
/** The record marks two "NON CDL" jobs as needing a CDL. The title wins. */
export const fix = <T extends { jobs: JobRow[] }>(raw: T): T => {
  for (const j of raw.jobs) {
    if (/\bnon[- ]?cdl\b/i.test(j[0])) {
      j[7] = j[7].filter((x: string) => x !== "cdl");
    }
  }
  return raw;
};
const DOTS = book<Rec>({ j: "job", e: "event", f: "program", p: "place" });
export const recOf = (f: Find): Rec | null =>
  (f.dot && DOTS.get(f.dot.t)) || null;
