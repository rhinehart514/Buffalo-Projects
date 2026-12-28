/** Plain words in, the screen out. Nothing here needs AI: it reads what you typed as you type it, says what it understood, and says what it didn't. Claude is only asked when these rules come up short. */
import type { Data } from "../contract";

import { addDays, book } from "./data";
import * as E from "./engine";
import type { Rec, State, Thing } from "./engine";
import * as L from "./lists";
import type { Fil } from "./lists";
import { LIC, skillName } from "./ready";

import { answerRequest, listsFor } from "@/intent/answer";
import type { Reading, Want } from "@/intent/contracts";
import { readRequest } from "@/intent/read";
import {
  amount,
  isCeiling,
  MAKES,
  NO_DEGREE,
  plainWords,
  shiftsIn,
  topicIn,
  townIn,
} from "@/intent/said";
import { readTime } from "@/intent/when";

export type Part = { kind: Rec; fil: Fil };
/** The filters that ask for something. */
const clean = (o: Fil): Fil => {
  const out = { ...o };
  for (const k of L.keysOf(out)) {
    const v = out[k];
    if (v === undefined || v === "" || (Array.isArray(v) && !v.length)) {
      delete out[k];
    }
  }
  return out;
};
const SHIFT_NAME = book({
  day: "days",
  evening: "evenings",
  night: "nights",
  weekend: "weekends",
});
const shiftName = (k: string) => SHIFT_NAME.get(k) ?? k;
const FILL =
  /\b(only|just|show|me|the|ones?|that|those|these|with|and|but|also|make|it|its|to|be|please|can|you|i|im|id|like|want|need|prefer|closer|close|near|nearer|in|around|at|on|for|of|a|an|is|are|or|so|now|then|instead|how|what|about|only|jobs?|work|working|places?|events?|things?|stuff|money|pay|pays|paying|least|over|more|than|above|under|below|less|up|from|hour|year|per|dollars|bucks|shifts?|time|should|must|get|give|something|anything|some|any|do|dont|no|not|have|without|there|this|next|week|day|days|going|happening|shows|which|narrow|switch|change|change|keep|let|lets|see|look|looking|filter|find|further|down|hr|minimum|min|even|theyre|theres|open|new|cant|cannot|wont|never|except|hate|avoid|skip|nothing|too|town|city|buffalo|area|my|commute|starting|start|first|second|third|last|really|actually|maybe|ok|okay|hey|sure|by|if|possible|k|grand|thousand)\b/g;

export type Steer = {
  fil: Fil;
  /** what it changed, in words */ did: string[];
  /** words it couldn't place */ miss: string;
};
/** A follow-up on what's already on screen: "closer to Lockport", "no nights", "at least 25", "drop the town". */
export function steer(
  said: string,
  kind: Rec,
  from: Fil,
  d: Data,
  day: string,
): Steer | null {
  let s = plainWords(said);
  const f: Fil = { ...from, no: [...(from.no || [])] },
    did: string[] = [],
    eat = (r: RegExp) => {
      s = s.replace(new RegExp(r.source, "g"), " ");
    },
    eatWord = (w: string) => {
      s = s.replace(w, " ");
    };
  if (
    /^ (start over|clear( it| that| everything| all)?|show (me )?everything|everything|reset|all of (it|them)) $/.test(
      s,
    )
  ) {
    return { fil: {}, did: ["everything"], miss: "" };
  }
  const drop = (what: string, act: () => void, say: string) => {
    const r = new RegExp(
      `\\b(?:any|forget|drop|remove|ignore|lose|clear|whatever|doesnt matter|dont care about)(?: about)?(?: the| my)? (?:${what})(?: thing| part| limit)?\\b|\\b(?:the )?(?:${what}) (?:doesnt|dont|does not) matter\\b`,
    );
    if (r.test(s)) {
      act();
      did.push(say);
      eat(r);
    }
  };
  if (/\banywhere\b/.test(s)) {
    f.town = undefined;
    did.push("any town");
    eat(/\banywhere\b/);
  }
  drop(
    "town|towns|place|location|city|where",
    () => {
      f.town = undefined;
    },
    "any town",
  );
  const town = townIn(s, d.towns);
  if (town && (kind === "job" || kind === "place")) {
    f.town = town;
    did.push(`in ${town}`);
    eatWord(town.toLowerCase());
  }
  if (kind === "job") {
    drop(
      "pay|money|wage|salary",
      () => {
        f.lo = f.hi = undefined;
      },
      "any pay",
    );
    drop(
      "degree|degrees|school|education",
      () => {
        f.nodeg = undefined;
      },
      "degree or not",
    );
    drop(
      "hours|shift|shifts|schedule",
      () => {
        f.shift = f.job = undefined;
        f.no = [];
      },
      "any hours",
    );
    const a = amount(s);
    if (a) {
      const hi = isCeiling(s),
        n = a.unit === "year" && a.n < 500 ? a.n * 1000 : a.n;
      if (f.unit && f.unit !== a.unit) {
        f.lo = f.hi = undefined;
      }
      f.unit = a.unit;
      if (hi) {
        f.hi = n;
      } else {
        f.lo = n;
      }
      if (f.lo && f.hi && f.lo > f.hi) {
        if (hi) {
          f.lo = undefined;
        } else {
          f.hi = undefined;
        }
      }
      did.push(
        `${hi ? "up to" : "from"} ${L.cash(n)} ${a.unit === "year" ? "a year" : "an hour"}`,
      );
      eatWord(a.at);
    }
    if (NO_DEGREE.test(s)) {
      f.nodeg = true;
      did.push("no degree");
      eat(NO_DEGREE);
    }
    const hours = shiftsIn(s);
    for (const k of hours.without) {
      f.no = [...new Set([...(f.no || []), k])];
      if (f.shift === k) {
        f.shift = undefined;
      }
      did.push(`no ${shiftName(k)}`);
    }
    if (hours.shift) {
      const k = hours.shift;
      f.shift = k;
      f.no = (f.no || []).filter((x) => x !== k);
      did.push(shiftName(k));
    }
    s = hours.rest;
    if (/\bpart.?time\b/.test(s)) {
      f.job = "part_time";
      did.push("part-time");
      eat(/\bpart.?time\b/);
    } else if (/\bfull.?time\b/.test(s)) {
      f.job = "full_time";
      did.push("full-time");
      eat(/\bfull.?time\b/);
    }
    const fit =
      /\b(?:i|that) (?:can|could) (?:get|do)\b|\bfits? (?:me|my answers)\b|\bmatch(?:es)? my answers\b/;
    if (fit.test(s)) {
      f.mine = true;
      did.push("fits your answers");
      eat(fit);
    }
    const nw =
      /\b(new|newest|fresh|just posted|since yesterday|posted today)\b/;
    if (nw.test(s)) {
      f.fresh = true;
      did.push("new");
      eat(nw);
    }
  }
  if (kind === "program") {
    drop(
      "amount|money",
      () => {
        f.need = undefined;
      },
      "any amount",
    );
    const a = amount(s);
    if (a) {
      f.need = a.n;
      did.push(L.cash(a.n));
      eatWord(a.at);
    }
    for (const [k, re] of [
      ["grant", /\bgrants?\b/],
      ["loan", /\b(loans?|borrow)\b/],
      ["investment", /\binvest(ment|ors?)\b/],
    ] as const) {
      if (re.test(s)) {
        f.kind = k;
        did.push(k + "s");
        eat(re);
      }
    }
  }
  if (kind === "place") {
    for (const [k, re] of MAKES) {
      if (re.test(s)) {
        f.makes = k;
        did.push(k === "farm" ? "farm goods" : k);
        eat(re);
        break;
      }
    }
    for (const k of ["market", "shop", "kitchen", "studio"]) {
      if (new RegExp(`\\b${k}s?\\b`).test(s)) {
        f.kind = k;
        did.push(k + "s");
        eat(new RegExp(`\\b${k}s?\\b`));
      }
    }
    if (/\b(taking|accepting|open now|open right now)\b/.test(s)) {
      f.taking = true;
      did.push("taking makers");
      eat(/\b(taking|accepting|open now|open right now|makers?|vendors?)\b/);
    }
  }
  if (kind === "event") {
    drop(
      "day|date|days|when",
      () => {
        f.from = f.to = undefined;
      },
      "any day",
    );
    const { window: w, rest } = readTime(s, day);
    if (w) {
      f.from = w.from;
      f.to = w.to;
      did.push(w.label);
      s = plainWords(rest);
    }
    const about = topicIn(s);
    if (about) {
      f.topic = L.topicName(about.topic);
      did.push(f.topic.toLowerCase());
      eat(about.re);
    }
  }
  const miss = s
    .replace(/\$?[\d,.]+/g, " ")
    .replace(FILL, " ")
    .replace(/[^a-z& -]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return did.length || miss ? { fil: clean(f), did, miss } : null;
}
/** What a sentence asks our own lists for. "I make hot sauce, need $5,000 and a kitchen in Lockport" is money and a kitchen. */
export function understand(said: string, d: Data, day: string): Part[] {
  return partsOf(readRequest(said, { today: day, towns: d.towns }));
}
/** What to say when nothing here is the work they asked for, and the jobs nearest it. Nothing when some is. */
export function noneSuch(
  d: Data,
  t: Thing,
  day: string,
): { say: string; near: number[] } | undefined {
  const reading = readRequest(t.said, { today: day, towns: d.towns });
  if (t.track !== "work" || reading.want !== "job") {
    return undefined;
  }
  const a = answerRequest(reading, d, day);
  return a.exact
    ? undefined
    : {
        say: a.say,
        near: a.close.flatMap((hit) => (hit.kind === "job" ? [hit.i] : [])),
      };
}
/** The lists behind the answer to a sentence: its own, or the nearest when nothing matches. */
export const nearest = (said: string, d: Data, day: string): Part[] =>
  answerRequest(
    readRequest(said, { today: day, towns: d.towns }),
    d,
    day,
  ).lists.map(({ kind, fil }) => ({ kind, fil }));
const partsOf = (reading: Reading): Part[] =>
  listsFor(reading).map(({ kind, fil }) => ({ kind, fil }));

/** Facts said out loud. "I've got 5 years of welding and a CDL, no degree" answers three questions at once. */
export function told(said: string): { key: string; v: string; name: string }[] {
  const s = plainWords(said),
    out: { key: string; v: string; name: string }[] = [],
    put = (key: string, v: string, name: string) => {
      if (!out.some((x) => x.key === key)) {
        out.push({ key, v, name });
      }
    };
  if (
    !/ (i|ive|im|we|weve|were|my|our|no|yes|got|have) /.test(s) ||
    /\b(looking for|find|show|jobs?|need|want|hiring)\b/.test(s)
  ) {
    return out;
  }
  const y =
      /\b(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|a) years?\b(?! old)/.exec(
        s,
      ),
    N = [
      "",
      "one",
      "two",
      "three",
      "four",
      "five",
      "six",
      "seven",
      "eight",
      "nine",
      "ten",
    ];
  if (y) {
    put(
      "years",
      String(y[1] === "a" ? 1 : Number(y[1]) || N.indexOf(y[1]!)),
      `${y[1] === "a" ? 1 : y[1]} years of this work`.replace(
        /^1 years/,
        "1 year",
      ),
    );
  }
  const no = (re: RegExp) =>
      new RegExp(
        `\\b(no|not|dont have|dont have a|dont have an|without|never got|havent got|cant|wont)\\b(?: \\w+){0,3}? ?${re.source}`,
      ).test(s),
    say = (key: string, name: string, re: RegExp) => {
      if (re.test(s)) {
        put(key, no(re) ? "no" : "yes", name);
      }
    };
  say("cdl", "CDL", /\bcdl\b/);
  say(
    "drivers_license",
    "Driver’s license",
    /\b(drivers license|i drive|can drive)\b/,
  );
  say("cpr", "CPR card", /\bcpr\b/);
  say("bls", "BLS card", /\bbls\b/);
  say("cna", "Nurse aide certificate", /\bcna\b/);
  say("lpn", "LPN license", /\blpn\b/);
  say("rn", "RN license", /\brn\b/);
  say("degree", "A degree", /\b(degree|bachelors|associates|masters)\b/);
  say("hs", "High school diploma or GED", /\b(ged|high school|diploma)\b/);
  say("car", "A car or a sure ride", /\b(a car|my car|a truck|a ride)\b/);
  say("s-night", "Nights", /\bnights\b/);
  say("s-weekend", "Weekends", /\bweekends\b/);
  say("ins", "Insurance", /\b(insurance|insured)\b/);
  say("tax", "Sales tax certificate", /\b(sales tax|tax certificate)\b/);
  say("food", "Food license", /\b(food license|20-?c|food permit)\b/);
  say(
    "biz",
    "A registered business",
    /\b(llc|dba|registered (?:the |my |our )?(?:business|company)|business is registered)\b/,
  );
  say("plan", "A written plan", /\b(business plan|written plan)\b/);
  say("k-forklift", skillName("forklift"), /\bforklifts?\b/);
  say("k-spanish", "Spanish", /\bspanish\b/);
  return out;
}
export const LICENSES = [...LIC.keys()];

/* ---------- what a sentence could mean right now, best guess first ---------- */
export type Act =
  | { do: "steer"; kind: Rec; r: Steer; n: number }
  | { do: "see"; p: Part; n: number }
  | { do: "mine"; said: string; parts: Part[] }
  | { do: "tell"; facts: { key: string; v: string; name: string }[] }
  | { do: "stuck"; what: string }
  | { do: "done"; what: string }
  | { do: "ready" }
  | {
      do: "ask";
      q: string;
      /** The answer already known, when it isn't a list to open. */ say?: string;
    };
const tail = (s: string, re: RegExp) => {
  const x = s
    .replace(re, "")
    .trim()
    .replace(/[.!]+$/, "");
  return x.charAt(0).toUpperCase() + x.slice(1);
};
const STUCK =
    /^(?:(?:i['’]?m|im|we['’]?re|i am|we are|still) )?(?:stuck|blocked|stumped)(?: (?:on|by|with|at|trying to))? |^(?:(?:i|we) )?(?:can['’]?t|cannot|cant) (?:figure out|get past|seem to|work out) |^(?:(?:i|we) )?need help (?:with|on|to|getting) /i,
  DONE =
    /^(?:(?:i|we|just|finally|today i|today we)(?:['’]ve)? )*(?:just |finally )?(?:finished|shipped|launched|released|built|sold|made my first|got my|passed|fixed|deployed|published|completed|done with|wrapped up) /i;
const MINE =
    /\b(?:i|we|i['’]?m|im|we['’]?re|i['’]d|my|our)\b[^?]*\b(?:make|making|sell|selling|build|building|run|open|opening|start|starting|look|looking|want|need|need|hire|hiring|bake|create|design|grow|teach|got laid off|lost my job|write|produce|roast|sew)\b|^(?:looking for|hiring|opening|starting|building|making|selling)\b|^an? (?:app|site|website|game|tool|podcast|newsletter|company|startup|business|shop|store|food truck|band|zine|robot|device|kit)\b|^(?:https?:\/\/)?(?:github\.com\/)?[\w.-]+\/[\w.-]+$|^https?:\/\//i,
  ASKS =
    /\?$|^(?:who|what|which|where|when|how|why|is|are|do|does|can|could|should|any)\b/i;
/** Wants no list of ours holds: the answer is said, with where to go. */
const TOLD = new Set<Want>([
  "steps",
  "records",
  "meet",
  "organization",
  "elsewhere",
]);
export function acts(
  said: string,
  at: { place?: { kind: Rec; fil: Fil }; things: Thing[]; wanted?: Part },
  d: Data,
  day: string,
): Act[] {
  const s = said.trim(),
    out: Act[] = [];
  if (s.length < 2) {
    return out;
  }
  const n = (p: Part) =>
      L.listIn(d, p.kind, { ...p.fil, mine: undefined }, day).length,
    own = at.things.length > 0,
    push = (...a: Act[]) => out.push(...a);
  if (
    own &&
    /^(anything|whats|what's|what is|show me what['’]?s?)? ?(ready|for me|new for me|waiting|need(s)? me)( for me| today)?\??$/i.test(
      s,
    )
  ) {
    return [{ do: "ready" }];
  }
  if (own && STUCK.test(s) && s.replace(STUCK, "").length > 2) {
    return [{ do: "stuck", what: tail(s, STUCK) }];
  }
  if (own && DONE.test(s) && s.split(/\s+/).length > 1) {
    push({ do: "done", what: tail(s, /^(?:(?:i|we)(?:['’]ve)? )/i) });
  }
  const facts = told(s);
  if (own && facts.length) {
    push({ do: "tell", facts });
  }
  const reading = readRequest(s, { today: day, towns: d.towns }),
    { want } = reading,
    parts = partsOf(reading);
  const w = s.split(/\s+/).length,
    mine =
      !TOLD.has(want) &&
      (want === "make" ||
        want === "hire" ||
        reading.also.includes("make") ||
        (MINE.test(s) && want !== "funding")) &&
      !ASKS.test(s) &&
      !facts.length;
  const p = at.place || at.wanted,
    about = facts.length > 0 && /\b(i|im|ive|my|me|we)\b/.test(plainWords(s));
  if (p && !mine && !out.some((x) => x.do === "done")) {
    const r = steer(s, p.kind, p.fil, d, day);
    if (r?.did.length) {
      if (r.miss && at.place) {
        const g = { ...r.fil, q: r.miss };
        if (n({ kind: p.kind, fil: g }) > 0) {
          r.fil = g;
          r.did.unshift(`“${r.miss}”`);
          r.miss = "";
        }
      }
      const other = parts[0],
        jump =
          other &&
          other.kind !== p.kind &&
          /\b(jobs?|events?|grants?|loans?|markets?|sell|kitchens?)\b/i.test(s);
      if (!jump) {
        out[about ? "push" : "unshift"]({
          do: "steer",
          kind: p.kind,
          r,
          n: n({ kind: p.kind, fil: r.fil }),
        });
      }
    }
  }
  if (mine) {
    push({
      do: "mine",
      said: s,
      parts: parts.filter((x) => x.kind !== "event"),
    });
  }
  if (!out.length && !facts.length && want !== "unclear") {
    const told_ = answerRequest(reading, d, day);
    if (TOLD.has(want) || (parts.length === 1 && !told_.lists.length)) {
      return [
        { do: "ask", q: s, say: told_.say },
        ...parts.flatMap((p_): Act[] => {
          const c = n(p_);
          return c ? [{ do: "see", p: p_, n: c }] : [];
        }),
      ];
    }
    if (!told_.exact && parts.length === 1) {
      push({ do: "ask", q: s, say: told_.say });
      for (const p_ of told_.lists) {
        push({ do: "see", p: p_, n: n(p_) });
      }
    }
  }
  if (!out.length && !facts.length && want === "unclear") {
    // Words the rules can't place are still looked up.
    for (const p_ of answerRequest(reading, d, day).lists) {
      push({ do: "see", p: p_, n: n(p_) });
    }
  }
  if (!out.some((x) => ["tell", "done", "ask"].includes(x.do))) {
    for (const x of parts.slice(0, 3)) {
      const c = n(x);
      if (c || (parts.length === 1 && !mine)) {
        push({ do: "see", p: x, n: c });
      }
    }
  }
  if (out.some((x) => x.do === "ask")) {
    return out.slice(0, 5);
  }
  if (ASKS.test(s) && w > 2) {
    out.splice(out[0]?.do === "steer" ? 1 : 0, 0, { do: "ask", q: s });
  } else if (w > 2) {
    push({ do: "ask", q: s });
  }
  if (!mine && !ASKS.test(s)) {
    const a: Act = {
        do: "mine",
        said: s,
        parts: parts.filter((x) => x.kind !== "event"),
      },
      dry =
        !at.place &&
        !facts.length &&
        !out.some(
          (x) =>
            x.do === "done" || x.do === "steer" || (x.do === "see" && x.n > 0),
        );
    if (dry) {
      out.unshift(a);
    } else {
      push(a);
    }
  }
  return out.slice(0, 5);
}

/* ---------- the sentence on the screen. Every bold word is a control ---------- */
export type Tok = { t: string } | { slot: Slot; t: string; on: boolean };
export type Slot =
  | "q"
  | "town"
  | "pay"
  | "hours"
  | "deg"
  | "mine"
  | "fresh"
  | "remote"
  | "entry"
  | "free"
  | "day"
  | "topic"
  | "makes"
  | "place"
  | "taking"
  | "need"
  | "deal";
const dm = (x: string) =>
  new Date(x + "T12:00").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
export function sentence(kind: Rec, f: Fil, thing?: boolean): Tok[] {
  const b = (slot: Slot, t: string | undefined, off: string): Tok => ({
      slot,
      t: t || off,
      on: !!t,
    }),
    pay =
      f.lo || f.hi
        ? `${f.lo && f.hi ? `${L.cash(f.lo)} to ${L.cash(f.hi)}` : f.lo ? `${L.cash(f.lo)} or more` : `up to ${L.cash(f.hi!)}`}${f.unit === "year" ? " a year" : " an hour"}`
        : undefined;
  if (kind === "job") {
    return [
      ...(thing
        ? [{ t: "Work in " }]
        : [b("q", f.q, "Any work"), { t: " in " }]),
      b("town", f.town, "any town"),
      { t: ", " },
      b("pay", pay, "any pay"),
      { t: ", " },
      b(
        "hours",
        [
          f.job && (f.job === "part_time" ? "part-time" : "full-time"),
          f.shift && shiftName(f.shift),
          ...(f.no || []).map((x) => "no " + shiftName(x)),
        ]
          .filter(Boolean)
          .join(", ") || undefined,
        "any hours",
      ),
      { t: ", " },
      b("deg", f.nodeg ? "no degree" : undefined, "degree or not"),
      ...(f.mine ? [{ t: ", " }, b("mine", "fits my answers", "")] : []),
      ...(f.remote ? [{ t: ", " }, b("remote", "from home", "")] : []),
      ...(f.entry ? [{ t: ", " }, b("entry", "no experience", "")] : []),
      ...(f.fresh ? [{ t: ", " }, b("fresh", "new", "")] : []),
    ];
  }
  if (kind === "event") {
    return [
      b("q", f.q, "Anything"),
      { t: " on " },
      b(
        "day",
        f.from
          ? f.to && f.to !== f.from
            ? `${dm(f.from)} to ${dm(f.to)}`
            : dm(f.from)
          : undefined,
        "any day",
      ),
      { t: ", " },
      b("topic", f.topic?.toLowerCase(), "about anything"),
      ...(f.free ? [{ t: ", " }, b("free", "free", "")] : []),
    ];
  }
  if (kind === "place") {
    return [
      b(
        "place",
        f.kind && f.kind.replace(/^./, (c) => c.toUpperCase()) + "s",
        "Places",
      ),
      { t: " that take " },
      b("makes", f.makes === "farm" ? "farm goods" : f.makes, "anything"),
      { t: " in " },
      b("town", f.town, "any town"),
      { t: ", " },
      b("taking", f.taking ? "taking makers now" : undefined, "open or not"),
    ];
  }
  return [
    b("need", f.need ? L.cash(f.need) : undefined, "Any amount"),
    { t: " as " },
    b(
      "deal",
      f.kind && (/^[aeio]/.test(f.kind) ? "an " : "a ") + f.kind,
      "anything",
    ),
    ...(f.q ? [{ t: " for " }, b("q", f.q, "")] : []),
  ];
}
export type Opt = { label: string; fil: Partial<Fil>; n: number; on: boolean };
/** Every choice for one word, each with how many it leaves given the rest of the sentence. */
export function options(
  d: Data,
  kind: Rec,
  f: Fil,
  slot: Slot,
  day: string,
  keep?: (i: number) => boolean,
): Opt[] {
  const count = (x: Partial<Fil>) => {
      const l = L.listIn(d, kind, { ...f, ...x, mine: undefined }, day);
      return keep ? l.filter(keep).length : l.length;
    },
    o = (label: string, fil: Partial<Fil>, on: boolean): Opt => ({
      label,
      fil,
      on,
      n: count(fil),
    }),
    D = (n: number) => addDays(day, n),
    dow = new Date(day + "T12:00").getDay(),
    sat = dow === 0 ? 0 : 6 - dow,
    u = f.unit || "hour";
  switch (slot) {
    case "town": {
      const base = L.listIn(
          d,
          kind,
          { ...f, town: undefined, mine: undefined },
          day,
        ).filter((i) => !keep || keep(i)),
        m = new Map<string, number>();
      for (const i of base) {
        for (const t of kind === "job" ? [d.jobs[i]![2]] : d.places[i]!.towns) {
          if (t) {
            m.set(t, (m.get(t) || 0) + 1);
          }
        }
      }
      return [
        {
          label: "Any town",
          fil: { town: undefined },
          n: base.length,
          on: !f.town,
        },
        ...[...m]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 24)
          .map(([t, n]) => ({
            label: t,
            fil: { town: t },
            n,
            on: f.town === t,
          })),
      ];
    }
    case "pay":
      return [
        o("Any pay", { lo: undefined, hi: undefined }, !f.lo && !f.hi),
        ...(u === "hour"
          ? [18, 20, 25, 30, 40, 50]
          : [40, 50, 60, 80, 100, 150].map((x) => x * 1e3)
        ).map((n) =>
          o(
            `${L.cash(n)} or more`,
            { unit: u, lo: n, hi: undefined },
            f.lo === n && !f.hi,
          ),
        ),
        o(
          u === "hour" ? "By the year" : "By the hour",
          {
            unit: u === "hour" ? "year" : "hour",
            lo: u === "hour" ? 40000 : 20,
            hi: undefined,
          },
          false,
        ),
      ];
    case "hours":
      return [
        o(
          "Any hours",
          { shift: undefined, job: undefined, no: undefined },
          !f.shift && !f.job && !f.no?.length,
        ),
        o("Full-time", { job: "full_time" }, f.job === "full_time"),
        o("Part-time", { job: "part_time" }, f.job === "part_time"),
        ...["day", "evening", "night", "weekend"].map((x) =>
          o(
            shiftName(x).replace(/^./, (c) => c.toUpperCase()),
            { shift: x, no: undefined },
            f.shift === x,
          ),
        ),
        o(
          "No nights",
          { no: ["night"], shift: f.shift === "night" ? undefined : f.shift },
          !!f.no?.includes("night"),
        ),
        o(
          "No weekends",
          {
            no: ["weekend"],
            shift: f.shift === "weekend" ? undefined : f.shift,
          },
          !!f.no?.includes("weekend"),
        ),
      ];
    case "deg":
      return [
        o("Degree or not", { nodeg: undefined }, !f.nodeg),
        o("They say no degree", { nodeg: true }, !!f.nodeg),
      ];
    case "mine":
      return [o("Whether it fits or not", { mine: undefined }, false)];
    case "fresh":
      return [o("New or not", { fresh: undefined }, false)];
    case "remote":
      return [o("Anywhere", { remote: undefined }, false)];
    case "entry":
      return [o("Any experience", { entry: undefined }, false)];
    case "free":
      return [o("Free or not", { free: undefined }, false)];
    case "day":
      return [
        o("Any day", { from: undefined, to: undefined }, !f.from),
        o("Today", { from: day, to: day }, f.from === day && f.to === day),
        o(
          "Tomorrow",
          { from: D(1), to: D(1) },
          f.from === D(1) && f.to === D(1),
        ),
        o(
          "This weekend",
          { from: dow === 0 ? day : D(sat), to: D(dow === 0 ? 0 : sat + 1) },
          false,
        ),
        o("The next 7 days", { from: day, to: D(6) }, f.to === D(6)),
        o("The next 30 days", { from: day, to: D(30) }, f.to === D(30)),
      ];
    case "topic":
      return [
        o("About anything", { topic: undefined }, !f.topic),
        ...[
          "startups",
          "small-business",
          "tech",
          "maker",
          "networking",
          "free",
          "music",
          "family",
          "arts-culture",
          "library",
        ].map((x) => {
          const n = L.topicName(x);
          return o(n, { topic: n }, f.topic === n);
        }),
      ];
    case "makes":
      return [
        o("Anything", { makes: undefined }, !f.makes),
        ...(
          [
            ["food", "Food"],
            ["farm", "Farm goods"],
            ["crafts", "Crafts"],
            ["art", "Art"],
          ] as const
        ).map(([k, l]) => o(l, { makes: k }, f.makes === k)),
      ];
    case "place":
      return [
        o("Every kind", { kind: undefined }, !f.kind),
        ...["market", "shop", "kitchen", "studio"].map((k) =>
          o(
            k.replace(/^./, (c) => c.toUpperCase()) + "s",
            { kind: k },
            f.kind === k,
          ),
        ),
      ];
    case "taking":
      return [
        o("Open or not", { taking: undefined }, !f.taking),
        o("Taking makers now", { taking: true }, !!f.taking),
      ];
    case "need":
      return [
        o("Any amount", { need: undefined }, !f.need),
        ...[1e3, 5e3, 1e4, 25e3, 1e5, 5e5].map((n) =>
          o(L.cash(n), { need: n }, f.need === n),
        ),
      ];
    case "deal":
      return [
        o("Anything", { kind: undefined }, !f.kind),
        ...["grant", "loan", "investment", "accelerator", "program"].map((k) =>
          o(
            k.replace(/^./, (c) => c.toUpperCase()) + "s",
            { kind: k },
            f.kind === k,
          ),
        ),
      ];
    case "q":
      return [o("Anything", { q: undefined }, !f.q)];
  }
}
/** What each thing is looking for, with what you changed. */
export const wantOf = (s: State, t: Thing): Part[] => s.want?.[t.id] || [];
/** Everything a thing could go after, held to the sentence at the top of its page. */
export function within(
  d: Data,
  t: Thing,
  s: State,
  day: string,
  l: E.Find[],
): E.Find[] {
  const w = wantOf(s, t);
  if (!w.length) {
    return l;
  }
  const ok = new Map<Rec, Set<number>>();
  for (const p of w) {
    const f = clean({ ...p.fil, q: undefined, mine: undefined });
    const some = Object.keys(f).some((k) => k !== "unit"),
      had = ok.get(p.kind);
    if (!some && !w.some((q) => q !== p && q.kind === p.kind)) {
      continue;
    }
    ok.set(p.kind, new Set([...(had || []), ...L.listIn(d, p.kind, f, day)]));
  }
  if (!ok.size) {
    return l;
  }
  return l.filter((f) => {
    const k = E.recOf(f),
      x = k && ok.get(k);
    return !x || x.has(f.dot!.i);
  });
}
