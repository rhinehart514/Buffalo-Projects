/** One list, however it was asked for: the new app's filters and a request in plain words find the same records here. */
import type { BuffaloRows, JobRow } from "./rows";
import { isWork, workSearched } from "./work";

import { listWnyMunicipalities } from "@/places/wnyMunicipalities";

/** What a request is matched against. */
export type Shelf = Pick<
  BuffaloRows,
  "jobs" | "events" | "funding" | "places" | "read"
>;
export type Rec = "job" | "event" | "program" | "place";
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
  /** done from home, as the posting says it */ remote?: boolean;
  /** asks for no experience */ entry?: boolean;
  /** events that say they are free */ free?: boolean;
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

/* ---------- the words on a record ---------- */
export const stem = (w: string) => w.replace(/^(.{4,}?)(ing|ers?|s)$/, "$1");
let bag: Record<Rec, string[]> | null = null,
  bagOf: Shelf | null = null;
const text = (d: Shelf) => {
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
  d: Shelf,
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
const TOPIC = new Map(
  Object.entries({
    "Making things": "maker",
    "At a library": "library",
    "Kids and family": "family",
    Arts: "arts-culture",
    Food: "food-drink",
    "Small business": "small-business",
  }),
);
export const topicId = (t: string) => TOPIC.get(t) || t.toLowerCase();
export const topicName = (id: string) =>
  [...TOPIC].find(([, v]) => v === id)?.[0] ||
  id.replace(/^\w/, (c) => c.toUpperCase());
const FROM_HOME = /\b(remote|work from home|telecommut\w*|virtual)\b/i;
const SENIOR = /senior|executive|lead|manager|director/;
export function jobsIn(d: Shelf, f: Fil, day: string): number[] {
  const u = f.unit || "hour",
    s = STEP[u],
    at = (n: number) =>
      Math.max(s.min, Math.min(s.max, Math.floor(n / s.by) * s.by));
  const named = f.q ? workSearched(f.q) : undefined;
  return search(d, "job", named ? named.rest : f.q || "", day, f.fresh).filter(
    (i) => {
      const j = d.jobs[i]!;
      if (named && !isWork(named.work, j[0])) {
        return false;
      }
      if (f.remote && !FROM_HOME.test([j[0], j[2], ...j[15]].join(" "))) {
        return false;
      }
      if (
        f.entry &&
        (j[8] > 0 || j[6] === "required" || j[7].length || SENIOR.test(j[10]))
      ) {
        return false;
      }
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
    },
  );
}
export const eventsIn = (d: Shelf, f: Fil, day: string): number[] =>
  search(d, "event", f.q || "", day)
    .filter(
      (i) =>
        (!f.free || d.events[i]![5].includes("free")) &&
        (!f.topic || d.events[i]![5].includes(topicId(f.topic))) &&
        (!f.free || d.events[i]![5].includes("free")) &&
        (!f.from || d.events[i]![3] >= f.from) &&
        (!f.to || d.events[i]![3] <= f.to),
    )
    .sort((a, b) =>
      (d.events[a]![3] + (d.events[a]![4] || "00")).localeCompare(
        d.events[b]![3] + (d.events[b]![4] || "00"),
      ),
    );
export const placesIn = (d: Shelf, f: Fil, day: string): number[] =>
  search(d, "place", f.q || "", day)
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
export const covers = (a: Amount | undefined, need: number) =>
  !!a && need >= a.lo && need <= a.hi;
export const moneyIn = (d: Shelf, f: Fil, day: string): number[] =>
  search(d, "program", f.q || "", day).filter((i) => {
    const p = d.funding[i]!;
    return (
      (!f.kind || p.kind.toLowerCase() === f.kind) &&
      (!f.need || covers(AMOUNTS[p.id], f.need))
    );
  });

export const listIn = (d: Shelf, k: Rec, f: Fil, day: string): number[] =>
  (k === "job"
    ? jobsIn
    : k === "event"
      ? eventsIn
      : k === "program"
        ? moneyIn
        : placesIn)(d, f, day);
/**
 * The towns a request can name: every one in Western New York, and any other
 * our jobs and places are in. One with nothing today is still a town.
 */
export const townsOf = ({ jobs, places }: Shelf): string[] => [
  ...new Set(
    [
      ...jobs.map((job) => job[2]),
      ...places.flatMap(({ towns }) => towns),
      ...listWnyMunicipalities().map(({ name }) => name),
    ].filter((town) => town && !/County$/u.test(town)),
  ),
];
