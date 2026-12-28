/** What the pages know, with no screen in it: pay, amounts, filters, the call an agent would make for the same list. */
import type { CallArgs, Data, Fil, Program, Unit } from "../contract";

import { book, clock } from "./data";
import type { Rec } from "./engine";

import { payOf, STEP, topicId, topicName, type Amount } from "@/intent/match";
import type { JobRow } from "@/intent/rows";

export type { Amount, Fil, Unit };
export {
  AMOUNTS,
  covers,
  eventsIn,
  jobsIn,
  listIn,
  moneyIn,
  payOf,
  placesIn,
  STEP,
  topicId,
  topicName,
  type Pay,
} from "@/intent/match";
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
