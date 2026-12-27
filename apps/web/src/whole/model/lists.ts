/** What the pages know, with no screen in it: pay, amounts, filters, the call an agent would make for the same list, and how plain words become calls. */
import type { Program, CallArgs } from "../contract";
import type { Data } from "../contract";
import type { JobRow } from "../rows";

import { addDays, book, clock } from "./data";
import * as E from "./engine";
import type { Rec } from "./engine";

export type Unit = "hour" | "year";
/** One set of filters for every page. A person drags them, an agent passes them, and both land on the same list. */
export type Fil = {
  /** only what your own answers cover */ mine?: boolean;
  q?: string;
  town?: string;
  unit?: Unit;
  lo?: number;
  hi?: number;
  nodeg?: boolean;
  fresh?: boolean;
  topic?: string;
  from?: string;
  to?: string;
  need?: number;
  kind?: string;
  makes?: string;
  taking?: boolean;
  /** the shift they want */ shift?: string;
  /** shifts they can’t do */ no?: string[];
  /** full-time or part-time */ job?: string;
};
export type Pay = { lo: number; hi: number; unit: string };
export function payOf(j: JobRow): Pay | null {
  if (!j[3]) {
    return null;
  }
  const n = [...String(j[3][0]).matchAll(/([\d,.]+)\s*(K|M)?/g)]
    .map((m) => ({ v: parseFloat(m[1]!.replace(/,/g, "")), k: m[2] }))
    .filter((x) => x.v > 0);
  if (!n.length) {
    return null;
  }
  const up = (x: { v: number; k?: string }) =>
    x.v * (x.k === "K" ? 1e3 : x.k === "M" ? 1e6 : 1);
  return {
    lo: up(n[0]!),
    hi: up(n.at(-1)!),
    unit: String(j[3][1]).replace(/^an? /, ""),
  };
}
export const STEP: Record<Unit, { by: number; min: number; max: number }> = {
  hour: { by: 1, min: 15, max: 70 },
  year: { by: 5000, min: 30000, max: 200000 },
};
export const cash = (n: number) =>
  n >= 1e6
    ? `$${+(n / 1e6).toFixed(1)}M`
    : n >= 1e4
      ? `$${Math.round(n / 1e3)}K`
      : `$${n.toLocaleString("en-US")}`;
/** Jobs by the least they pay, in steps. Only what the employer posted. */
export function payCols(
  d: Data,
  ids: number[],
  unit: Unit,
): { key: string; ids: number[] }[] {
  const s = STEP[unit],
    n = Math.round((s.max - s.min) / s.by) + 1,
    out = Array.from({ length: n }, (_, i) => ({
      key: String(s.min + i * s.by),
      ids: [] as number[],
    }));
  for (const i of ids) {
    const p = payOf(d.jobs[i]!);
    if (p?.unit === unit) {
      out[
        Math.max(0, Math.min(n - 1, Math.floor((p.lo - s.min) / s.by)))
      ]!.ids.push(i);
    }
  }
  return out;
}
export function jobsIn(d: Data, f: Fil, day: string): number[] {
  const u = f.unit || "hour",
    s = STEP[u],
    at = (n: number) =>
      Math.max(s.min, Math.min(s.max, Math.floor(n / s.by) * s.by));
  return E.search(d, "job", f.q || "", day, f.fresh).filter((i) => {
    const j = d.jobs[i]!;
    if (f.town && j[2] !== f.town) {
      return false;
    }
    if (f.nodeg && j[6] !== "not_required") {
      return false;
    }
    if (f.shift && !(j[9] || []).includes(f.shift)) {
      return false;
    }
    if (f.no?.some((x) => (j[9] || []).includes(x))) {
      return false;
    }
    if (f.job && j[5] !== f.job) {
      return false;
    }
    if (f.lo !== undefined || f.hi !== undefined) {
      const p = payOf(j);
      if (!p || p.unit !== u) {
        return false;
      }
      if (f.lo !== undefined && p.lo < f.lo && !(f.lo <= s.min)) {
        return false;
      }
      if (f.hi !== undefined && f.hi < s.max && at(p.lo) > f.hi) {
        return false;
      }
    }
    return true;
  });
}
const TOPIC = book({
  "Making things": "maker",
  "At a library": "library",
  "Kids and family": "family",
  Arts: "arts-culture",
  Food: "food-drink",
  "Small business": "small-business",
});
export const topicId = (t: string) => TOPIC.get(t) || t.toLowerCase();
export const topicName = (id: string) =>
  [...TOPIC].find(([, v]) => v === id)?.[0] ||
  id.replace(/^\w/, (c) => c.toUpperCase());
export const eventsIn = (d: Data, f: Fil, day: string): number[] =>
  E.search(d, "event", f.q || "", day)
    .filter(
      (i) =>
        (!f.topic || E.tags(d, "event", i).includes(f.topic)) &&
        (!f.from || d.events[i]![3] >= f.from) &&
        (!f.to || d.events[i]![3] <= f.to),
    )
    .sort((a, b) =>
      (d.events[a]![3] + (d.events[a]![4] || "00")).localeCompare(
        d.events[b]![3] + (d.events[b]![4] || "00"),
      ),
    );
export const placesIn = (d: Data, f: Fil, day: string): number[] =>
  E.search(d, "place", f.q || "", day)
    .filter((i) => {
      const p = d.places[i]!;
      return (
        (!f.town || p.towns.includes(f.town)) &&
        (!f.makes || p.makes.includes(f.makes)) &&
        (!f.taking || p.status === "taking") &&
        (!f.kind || p.kind === f.kind)
      );
    })
    .sort((a, b) => rank(d.places[a]!.status) - rank(d.places[b]!.status));
const rank = (s: string) =>
  ["taking", "later", "doesnt-say", "not-now"].indexOf(s);

/* ---------- money: what each page says it gives. A test checks every figure against the page's own sentence ---------- */
export type Amount = { lo: number; hi: number; open?: boolean };
export const AMOUNTS = Object.fromEntries<Amount>(
  Object.entries({
    "luminate-ny-cohort-10": { lo: 1e5, hi: 1e6 },
    "reach-east-marketing-accelerator-spring-2027": { lo: 0, hi: 5e3 },
    "ccida-al-tech-revolving-loan-fund": { lo: 0, hi: 1e6 },
    "nys-bridge-to-success-loan-program": { lo: 75e3, hi: 2e5 },
    "ccida-chautauqua-revolving-loan-fund": { lo: 0, hi: 75e3 },
    "nys-main-street-capital-loan-fund": { lo: 0, hi: 1e5 },
    "wedi-microloans": { lo: 500, hi: 2e4 },
    "nys-small-business-revolving-loan-fund-round-2": { lo: 500, hi: 25e3 },
    "niagara-county-microenterprise-grant": { lo: 0, hi: 25e3 },
    "niagara-county-revolving-loan-fund": { lo: 0, hi: 2e5 },
    "ny-ventures-pre-seed-seed-matching-fund": { lo: 5e4, hi: 25e4 },
    "ecida-rdc-business-expansion-loans": { lo: 0, hi: 3e6 },
    "ecida-rdc-small-business-line-of-credit": { lo: 0, hi: 1e5 },
    "nys-regional-revolving-loan-trust-fund-wny": { lo: 0, hi: 1e5 },
    "fuzehub-manufacturing-grants-2027-round-1": { lo: 0, hi: 7e4 },
  }),
);
export type Deal = "keep" | "back" | "share" | "help";
export const DEAL: Record<Deal, { name: string; color: string }> = {
  keep: { name: "Yours to keep", color: "var(--sky-mint-73)" },
  back: { name: "Pay it back", color: "var(--sky-blue-70)" },
  share: { name: "They own a share", color: "var(--sky-coral-79)" },
  help: { name: "Comes with a program", color: "var(--sky-violet-77)" },
};
export const dealOf = (f: Program): Deal =>
  f.kind === "Grant"
    ? "keep"
    : f.kind === "Loan"
      ? "back"
      : f.kind === "Investment"
        ? "share"
        : "help";
const L0 = Math.log(500),
  L1 = Math.log(3e6);
/** Where an amount sits on the line, 0 to 1. Each step right is the same number of times bigger. */
export const spot = (n: number) =>
  Math.max(0, Math.min(1, (Math.log(Math.max(500, n)) - L0) / (L1 - L0)));
export const unspot = (u: number) => {
  const n = Math.exp(L0 + Math.max(0, Math.min(1, u)) * (L1 - L0)),
    p = 10 ** Math.floor(Math.log10(n)),
    s = n / p < 2 ? p / 10 : n / p < 5 ? p / 4 : p / 2;
  return Math.round(n / s) * s;
};
export const covers = (a: Amount | undefined, need: number) =>
  !!a && need >= a.lo && need <= a.hi;
export const moneyIn = (d: Data, f: Fil, day: string): number[] =>
  E.search(d, "program", f.q || "", day).filter((i) => {
    const p = d.funding[i]!;
    return (
      (!f.kind || p.kind.toLowerCase() === f.kind) &&
      (!f.need || covers(AMOUNTS[p.id], f.need))
    );
  });

export const listIn = (d: Data, k: Rec, f: Fil, day: string): number[] =>
  (k === "job"
    ? jobsIn
    : k === "event"
      ? eventsIn
      : k === "program"
        ? moneyIn
        : placesIn)(d, f, day);

/* ---------- the same list, as the call an agent makes. Names and arguments are the live server's own ---------- */
export type Call = {
  tool: string;
  args: CallArgs;
  /** what the call can't say */ not?: string;
};
export function callFor(k: Rec, f: Fil, d: Data): Call {
  const a: CallArgs = {};
  let not: string | undefined;
  if (f.q) {
    a["query"] = f.q;
  }
  if (k === "job") {
    if (f.town) {
      a["location"] = f.town;
    }
    if (f.lo !== undefined) {
      a["minPay"] = f.lo;
    }
    if (f.lo !== undefined || f.hi !== undefined) {
      a["compensationPeriod"] = f.unit || "hour";
    }
    if (f.nodeg) {
      a["noDegreeRequired"] = true;
    }
    if (f.fresh) {
      a["newSince"] = d.read;
    }
    if (f.shift) {
      a["shift"] = f.shift;
    }
    if (f.job) {
      a["employmentType"] = f.job;
    }
    if (f.no?.length) {
      not = "It can’t leave a shift out yet";
    }
    if (f.hi !== undefined && f.hi < STEP[f.unit || "hour"].max) {
      not = "It has no top end for pay yet";
    }
    return { tool: "search_jobs", args: a, not };
  }
  if (k === "event") {
    if (f.topic) {
      a["topic"] = [topicId(f.topic)];
    }
    if (f.from) {
      a["from"] = f.from;
    }
    if (f.to) {
      a["to"] = f.to;
    }
    return { tool: "search_events", args: a };
  }
  if (k === "program") {
    if (f.kind) {
      a["kind"] = f.kind;
    }
    if (f.need) {
      not = "It can’t ask by amount yet";
    }
    return { tool: "search_funding", args: a, not };
  }
  if (f.makes) {
    a["makes"] = f.makes;
  }
  if (f.town) {
    a["town"] = f.town;
  }
  if (f.taking) {
    a["status"] = "taking";
  }
  if (f.kind) {
    a["kind"] = f.kind;
  }
  return { tool: "find_places_to_sell", args: a };
}
const ofTool = book<Rec>({
  search_jobs: "job",
  search_events: "event",
  search_funding: "program",
  find_places_to_sell: "place",
});
export const kindOfTool = (t: string): Rec | undefined => ofTool.get(t);
type Arg = CallArgs[string];
const isText = (x: Arg): x is string => typeof x === "string";
const isCount = (x: Arg): x is number =>
  typeof x === "number" && Number.isFinite(x) && x >= 0;
// SAFETY: a Fil is only ever built from its own named keys.
export const keysOf = (f: Fil) => Object.keys(f) as (keyof Fil)[];
/** A call without the words nobody gave it. */
const given = (a: CallArgs): CallArgs =>
  Object.fromEntries(Object.entries(a).filter(([, v]) => v !== undefined));
/** The filters that say something. */
function stated(f: Fil): Fil {
  const out = { ...f };
  for (const k of keysOf(out)) {
    if (out[k] === undefined) {
      delete out[k];
    }
  }
  return out;
}
/** The word, when it is one of these. */
const oneOf = <T extends string>(x: Arg, of: readonly T[]) =>
  of.find((word) => word === x);
const str = (x: Arg) =>
    isText(x) && x.trim() ? x.trim().slice(0, 120) : undefined,
  num = (x: Arg) => (isCount(x) ? x : undefined),
  iso = (x: Arg) => (isText(x) && /^\d{4}-\d\d-\d\d$/.test(x) ? x : undefined),
  /** The first of a list, or the one thing given. */
  first = (x: Arg) => str(isText(x) ? x : [x].flat()[0]);
/** An agent's arguments, checked, as the page's own filters. Anything it made up is dropped. */
export function filFrom(tool: string, a: CallArgs, d: Data): Fil {
  const f: Fil = { q: str(a?.["query"]) };
  const town = (x: Arg) => {
    const w = str(x)?.replace(/,.*$/, "").toLowerCase();
    return w ? d.towns.find((t) => t.toLowerCase() === w) : undefined;
  };
  if (tool === "search_jobs") {
    f.town = town(a["location"]);
    f.unit =
      a["compensationPeriod"] === "year"
        ? "year"
        : (num(a["minPay"]) ?? 0) > 500
          ? "year"
          : "hour";
    f.lo = num(a["minPay"]);
    f.nodeg = a["noDegreeRequired"] === true || undefined;
    f.fresh = !!str(a["newSince"]) || undefined;
    f.shift = oneOf(a["shift"], ["day", "evening", "night", "weekend"]);
    f.job = oneOf(a["employmentType"], ["full_time", "part_time"]);
    if (str(a["employer"])) {
      f.q = [f.q, str(a["employer"])].filter(Boolean).join(" ");
    }
    if (
      a["location"] &&
      !f.town &&
      !/buffalo|western new york|wny/i.test(String(a["location"]))
    ) {
      f.q = [f.q, str(a["location"])].filter(Boolean).join(" ");
    }
  }
  if (tool === "search_events") {
    const t = first(a["topic"]);
    f.topic = t && topicName(t);
    f.from = iso(a["from"]);
    f.to = iso(a["to"]);
  }
  if (tool === "search_funding") {
    f.kind = str(a["kind"])?.toLowerCase();
  }
  if (tool === "find_places_to_sell") {
    f.makes = oneOf(a["makes"], ["food", "farm", "crafts", "art"]);
    f.town = town(a["town"]);
    f.taking = a["status"] === "taking" || undefined;
    f.kind = oneOf(a["kind"], ["market", "shop", "kitchen", "studio"]);
  }
  return stated(f);
}
/** What a call hands back: a few records, short, with the total. */
export function answer(d: Data, k: Rec, ids: number[], n = 8) {
  return {
    total: ids.length,
    checked: d.read,
    results: ids.slice(0, n).map((i) => {
      const id = `${k}:${i}`;
      if (k === "job") {
        const j = d.jobs[i]!,
          p = j[3];
        return {
          id,
          title: j[0],
          employer: j[1],
          location: j[2] || null,
          pay: p ? `${p[0]} ${p[1]} (posted by the employer)` : null,
          degree: j[6] || null,
          closes: j[12] || null,
        };
      }
      if (k === "event") {
        const e = d.events[i]!;
        return {
          id,
          name: e[0],
          host: e[1],
          venue: e[2] || null,
          date: e[3],
          time: e[4] ? clock(e[4]) : null,
        };
      }
      if (k === "program") {
        const f = d.funding[i]!;
        return {
          id,
          name: f.name,
          organizer: f.org,
          kind: f.kind,
          when: f.when,
          award:
            f.facts
              .filter((x: string[]) => x[0] === "Award")
              .map((x: string[]) => x[1])
              .join(" ") || null,
          whoCanApply: f.facts
            .filter((x: string[]) => x[0] === "Who can apply")
            .map((x: string[]) => x[1])
            .slice(0, 3),
        };
      }
      const p = d.places[i]!;
      return {
        id,
        name: p.name,
        kind: p.kind,
        town: p.towns[0],
        status: p.status,
        says: p.say,
      };
    }),
  };
}

/* ---------- plain words, no AI: which calls they ask for ---------- */
const DROP =
  /\b(who|what|which|where|when|how|is|are|was|do|does|did|can|could|should|would|will|i|me|my|we|us|our|you|the|a|an|any|some|there|that|this|these|for|to|of|in|on|at|near|around|here|with|from|by|and|or|about|please|find|show|get|give|gives|giving|need|want|looking|look|pay|pays|paying|paid|hiring|hire|hires|open|right|now|today|tonight|tomorrow|week|weekend|month|next|going|happening|things?|stuff|jobs?|work|working|openings?|positions?|events?|meetups?|money|grants?|loans?|funding|fund|places?|sell|selling|sold|make|making|made|taking|makers?|vendors?|least|over|above|more|than|up|hour|hourly|hr|year|yearly|salary|no|without|degree|college|new|latest|free|up|start|starting|started|startups?|business|people|someone|somebody|markets?|shops?|online|be|if|it|im|ill|whats|whos|wheres|its|hey|ok|just|good|best|city|buffalo|wny|dollars?|bucks|k|an?|as|per|hours?|shifts?|part|full|time|really|also|want|have|has|got|go|am|not|dont|part-time|full-time)\b/g;
export function hear(said: string, d: Data, day: string): Call[] {
  const s =
      " " + said.toLowerCase().replace(/[’']/g, "").replace(/[?!]/g, " ") + " ",
    out: Call[] = [],
    dow = new Date(day + "T12:00").getDay();
  const town = d.towns
    .filter(
      (t) =>
        (t.length > 3 && s.includes(` ${t.toLowerCase()} `)) ||
        s.includes(` ${t.toLowerCase()},`),
    )
    .sort((a, b) => b.length - a.length)[0];
  const money =
      /\$\s?([\d,.]+)\s?(k)?|\b([\d,.]+)\s?(k|dollars|bucks|an hour|\/ ?h|per hour|hourly)\b/.exec(
        s,
      ),
    n = money
      ? parseFloat((money[1] || money[3])!.replace(/,/g, "")) *
        (money[2] || money[4] === "k" ? 1000 : 1)
      : 0;
  const words = s
    .replace(/\$?[\d,.]+k?\b/g, " ")
    .replace(town ? new RegExp(town.toLowerCase(), "g") : /$^/, " ")
    .replace(DROP, " ")
    .replace(/[^a-z& ]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 1)
    .slice(0, 4)
    .join(" ");
  const sell =
      /\b(sell|selling|consign|vendors?|farmers market|booth|stall|shared kitchen|commercial kitchen|where can i cook)\b/.test(
        s,
      ),
    fund =
      /\b(grants?|loans?|fund(ing|s|ed)?|invest(or|ors|ment)?|borrow|capital|accelerator|incubator|raise|money for|money to)\b/.test(
        s,
      ),
    ev =
      /\b(events?|meetups?|tonight|weekend|happening|going on|whats on|classes|class|workshops?|concerts?|tomorrow|this week|networking|music|festival)\b/.test(
        s,
      ),
    work =
      /\b(jobs?|hiring|hire|hires|work|openings?|salary|an hour|per hour|hourly|part.?time|full.?time|positions?|careers?|employ\w*|shifts?|internships?)\b/.test(
        s,
      );
  if (sell) {
    const makes =
      /\b(food|sauce|salsa|bak(e|ed|ing|ery)|bread|cookies?|cakes?|jam|coffee|snacks?|pickles?|honey|cook)\b/.test(
        s,
      )
        ? "food"
        : /\b(vegetables?|eggs|produce|flowers|meat|plants)\b/.test(s)
          ? "farm"
          : /\b(art|paintings?|prints?|photos?|photographs?)\b/.test(s)
            ? "art"
            : /\b(crafts?|candles?|soaps?|jewelry|pottery|ceramics|knit\w*|quilts?|wood\w*|mugs?|handmade)\b/.test(
                  s,
                )
              ? "crafts"
              : undefined;
    out.push({
      tool: "find_places_to_sell",
      args: given({
        makes,
        town,
        kind: /kitchen|cook/.test(s) ? "kitchen" : undefined,
        status: /\b(now|taking|open)\b/.test(s) ? "taking" : undefined,
      }),
    });
  }
  if (fund) {
    const kind = /\bgrants?\b/.test(s)
      ? "grant"
      : /\b(loans?|borrow)\b/.test(s)
        ? "loan"
        : /\binvest/.test(s)
          ? "investment"
          : /accelerator/.test(s)
            ? "accelerator"
            : /incubator/.test(s)
              ? "incubator"
              : undefined;
    out.push({ tool: "search_funding", args: given({ kind }) });
  }
  if (ev) {
    const topic = /\b(music|concerts?|band)\b/.test(s)
      ? "music"
      : /\b(startups?|founders?)\b/.test(s)
        ? "startups"
        : /\b(tech|coding|software|developers?|ai)\b/.test(s)
          ? "tech"
          : /\b(kids?|family|children)\b/.test(s)
            ? "family"
            : /\bnetworking\b/.test(s)
              ? "networking"
              : /\bfree\b/.test(s)
                ? "free"
                : /\b(business)\b/.test(s)
                  ? "small-business"
                  : /\bart|gallery\b/.test(s)
                    ? "arts-culture"
                    : undefined;
    const w: CallArgs = topic
      ? { topic: [topic] }
      : words
        ? { query: words }
        : {};
    if (/\b(today|tonight)\b/.test(s)) {
      w["from"] = day;
      w["to"] = day;
    } else if (/\btomorrow\b/.test(s)) {
      w["from"] = w["to"] = addDays(day, 1);
    } else if (/\bweekend\b/.test(s)) {
      const sat = dow === 0 ? 0 : 6 - dow;
      w["from"] = dow === 0 ? day : addDays(day, sat);
      w["to"] = addDays(day, dow === 0 ? 0 : sat + 1);
    } else if (/\bthis week\b/.test(s)) {
      w["from"] = day;
      w["to"] = addDays(day, 6);
    }
    out.push({ tool: "search_events", args: w });
  }
  if (work || !out.length) {
    out.push({
      tool: "search_jobs",
      args: given({
        query: words || undefined,
        location: town || (/\bin buffalo\b/.test(s) ? "Buffalo" : undefined),
        minPay: n || undefined,
        compensationPeriod: n ? (n > 500 ? "year" : "hour") : undefined,
        noDegreeRequired:
          /\b(no|without( a)?|dont have a|dont need a) (college )?degree\b/.test(
            s,
          ) || undefined,
      }),
    });
  }
  return out.slice(0, 3);
}

/* ---------- what a source did and didn't say ---------- */
export type Said = {
  label: string;
  text: string;
  quote?: string;
  by: "them" | "read";
};
const SHIFT = book({
    day: "Days",
    evening: "Evenings",
    night: "Nights",
    weekend: "Weekends",
    rotating: "Rotating",
  }),
  TYPE = book({
    full_time: "Full-time",
    part_time: "Part-time",
    per_diem: "Per diem",
    temporary: "Temporary",
    seasonal: "Seasonal",
    contract: "Contract",
    internship: "Internship",
    civil_service: "Civil service",
    fellowship: "Fellowship",
  });
export const hoursOf = (j: JobRow) =>
  [
    TYPE.get(j[5]),
    (j[9] || [])
      .slice(0, 2)
      .map((x: string) => SHIFT.get(x) || words(x))
      .join(", "),
  ]
    .filter(Boolean)
    .join(", ");
export function record(
  d: Data,
  k: Rec,
  i: number,
  dates: (x: string) => string,
): { said: Said[]; silent: string[]; seen?: string; call: Call } {
  const said: Said[] = [],
    silent: string[] = [],
    put = (
      label: string,
      text: string | undefined | null,
      by: Said["by"],
      miss?: string,
      quote?: string,
    ) => {
      if (text) {
        said.push({ label, text, by, quote });
      } else if (miss) {
        silent.push(miss);
      }
    };
  if (k === "job") {
    const j = d.jobs[i]!;
    put("Pay", j[3] && `${j[3][0]} ${j[3][1]}`, "them", "What it pays");
    put("Where", j[2], "them", "Which town");
    put("Hours", hoursOf(j), "read", "Which hours");
    put(
      "Degree",
      j[6] === "required"
        ? "Asks for one"
        : j[6] === "not_required"
          ? "Not asked for"
          : j[6] === "preferred"
            ? "Nice to have"
            : "",
      "read",
      "Whether you need a degree",
    );
    put("Closes", j[12] && dates(j[12]), "them", "When it closes");
    return {
      said,
      silent,
      seen: j[17],
      call: { tool: "search_jobs", args: { query: j[0], employer: j[1] } },
    };
  }
  if (k === "event") {
    const e = d.events[i]!;
    put("When", dates(e[3]) + (e[4] ? `, ${clock(e[4])}` : ""), "them");
    if (!e[4]) {
      silent.push("What time it starts");
    }
    put("Where", e[2], "them", "Where it is");
    put("Who runs it", e[1], "them");
    if (!(e[5] || []).includes("free")) {
      silent.push("What it costs");
    }
    return {
      said,
      silent,
      call: { tool: "get_event", args: { id: d.ix.event.ids[i] } },
    };
  }
  if (k === "program") {
    const f = d.funding[i]!;
    for (const [l, q] of f.facts) {
      put(l, q, "them");
    }
    if (!f.facts.some((x: string[]) => x[0] === "Award")) {
      silent.push("How much it gives");
    }
    return {
      said,
      silent,
      call: { tool: "search_funding", args: { programId: f.id } },
    };
  }
  const p = d.places[i]!,
    N = book({
      takes: "Takes",
      who: "Who gets in",
      cost: "Cost",
      how: "How to ask",
      when: "When",
    });
  for (const [l, t, q] of p.facts) {
    put(
      N.get(l) || l.replace(/^\w/, (c: string) => c.toUpperCase()),
      t,
      "them",
      undefined,
      q,
    );
  }
  if (p.status === "doesnt-say") {
    silent.push("Whether it’s taking new makers");
  }
  if (!p.facts.some((x: string[]) => x[0] === "cost")) {
    silent.push("What a spot costs");
  }
  return {
    said,
    silent,
    call: { tool: "find_places_to_sell", args: { placeId: p.id } },
  };
}
export const ink = (c: Call) =>
  `${c.tool}(${Object.entries(c.args)
    .map(([k, v]) => `${k}: ${JSON.stringify(v)}`)
    .join(", ")})`;
export const paste = (c: Call) =>
  `Use the Buffalo Projects MCP (https://buffaloprojects.com/mcp) and call ${ink(c)}. Tell me what you find, with each one’s own link, and say what the listing leaves out.`;

/** The same filters, said the way a person would. */
export function plain(args: CallArgs): string {
  const a = Object.fromEntries(
    Object.entries(args).flatMap(([key, v]) =>
      v === undefined || v === false ? [] : [[key, [v].flat().join(", ")]],
    ),
  );
  const cash_ = (n: number) => "$" + n.toLocaleString("en-US"),
    out: string[] = [],
    per =
      a["compensationPeriod"] === "year"
        ? " a year"
        : a["compensationPeriod"]
          ? " an hour"
          : "";
  if (a["query"]) {
    out.push(`“${a["query"]}”`);
  }
  if (a["employer"]) {
    out.push(a["employer"]);
  }
  if (a["minPay"]) {
    out.push(`from ${cash_(Number(a["minPay"]))}${per}`);
  }
  if (a["noDegreeRequired"]) {
    out.push("no degree");
  }
  if (a["location"] || a["town"]) {
    out.push(`in ${a["location"] || a["town"]}`);
  }
  if (a["topic"]) {
    out.push(a["topic"].replace(/-/g, " "));
  }
  if (a["makes"]) {
    out.push(a["makes"] === "farm" ? "farm goods" : a["makes"]);
  }
  if (a["kind"]) {
    out.push(a["kind"]);
  }
  if (a["status"]) {
    out.push("taking makers");
  }
  const dm = (x: string) =>
    new Date(x + "T12:00").toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
  if (a["from"]) {
    out.push(
      a["to"] && a["to"] !== a["from"]
        ? `${dm(a["from"])} to ${dm(a["to"])}`
        : a["to"]
          ? dm(a["from"])
          : `from ${dm(a["from"])}`,
    );
  } else if (a["to"]) {
    out.push(`until ${dm(a["to"])}`);
  }
  if (a["newSince"]) {
    out.push(`new since ${dm(a["newSince"])}`);
  }
  return out.join(", ");
}
/** Cents as cents, words as words. The number itself is never changed. */
export const cents = (s: string) => s.replace(/\.(\d)(?![\dKM])/g, ".$10");
export const words = (s: string) => s.replace(/_/g, "-");
