/**
 * site/data.json plus site/rules.json, made ready to look things up in.
 * Field order. Jobs: 0 title, 1 employer, 2 city, 3 [pay, unit], 4 yearly minimum, 5 type, 6 degree, 7 licences, 8 years,
 * 9 shifts, 10 seniority, 11 posted, 12 deadline, 13 apply url, 14 benefits, 15 quotes, 16 page path, 17 first seen.
 * Events: 0 title, 1 organizer, 2 place, 3 date, 4 time, 5 topics, 6 text, 7 our page, 8 source page.
 * Arrays are never filtered or reordered, so a dot's index keeps meaning the same record.
 */
import type { Card, Data, ISODate, Rule } from "../contract";
import type { BuffaloRows, FundingRow } from "../rows";

const MON = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
/** The person's own calendar day. */
export const isoOf = (d: Date): ISODate =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const addDays = (d: ISODate, n: number): ISODate =>
  new Date(Date.parse(d + "T00:00Z") + n * 864e5).toISOString().slice(0, 10);
export const between = (from: ISODate, to: ISODate): number =>
  Math.round(
    (Date.parse(to + "T00:00Z") - Date.parse(from + "T00:00Z")) / 864e5,
  );
export const say = (d: ISODate): string =>
  `${MON[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8, 10))}`;
export const clock = (t: string): string => {
  if (!t) {
    return "";
  }
  const [h = 0, m = 0] = t.split(":").map(Number);
  return `${h % 12 || 12}${m ? ":" + String(m).padStart(2, "0") : ""} ${h < 12 ? "AM" : "PM"}`;
};
export const cap = (s: string): string =>
  s ? s[0]!.toUpperCase() + s.slice(1) : s;
export const clip = (s: string, n = 89): string => {
  s = String(s || "")
    .replace(/\s+/g, " ")
    .trim();
  if (s.length <= n) {
    return s;
  }
  const cut = s.slice(0, n - 1);
  return (
    cut
      .slice(0, cut.lastIndexOf(" ") > n / 2 ? cut.lastIndexOf(" ") : n - 1)
      .replace(/[ ,.;:]+$/, "") + "…"
  );
};
export const siteOf = (u: string): string => {
  try {
    return new URL(u).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
};
/** A list to look words up in. A Map, so a word like "constructor" finds nothing. */
export const book = <T>(entries: Readonly<Record<string, T>>) =>
  new Map<string, T>(Object.entries(entries));
export const esc = (s: string): string =>
  s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const PHOTO = book({
  Buffalo: "buffalo",
  "East Aurora": "east-aurora",
  Hamburg: "hamburg",
  Lackawanna: "lackawanna",
  Lockport: "lockport",
  "Niagara Falls": "niagara-falls",
  "Orchard Park": "orchard-park",
  Tonawanda: "tonawanda",
  "North Tonawanda": "tonawanda",
  "West Seneca": "west-seneca",
  Williamsville: "williamsville",
});
const CREDIT = book({
  buffalo: "Andre Carrotflower, CC BY-SA 4.0",
  "east-aurora": "Dougtone, CC BY-SA 2.0",
  hamburg: "Doug Kerr, CC BY-SA 2.0",
  lackawanna: "Jayu, CC BY-SA 2.0",
  lockport: "GullyWalker, CC BY-SA 4.0",
  "niagara-falls": "The Cosmonaut, edited by Wilfredor, CC BY-SA 2.5 CA",
  "orchard-park": "Andre Carrotflower, CC BY-SA 4.0",
  tonawanda: "Andre Carrotflower, CC BY-SA 4.0",
  "west-seneca": "Andre Carrotflower, CC BY-SA 4.0",
  williamsville: "Andre Carrotflower, CC BY-SA 4.0",
  "medical-campus": "Andre Carrotflower, CC BY-SA 4.0",
});
export const photo = (town: string, org?: string): Card["photo"] => {
  const k =
    town === "Buffalo" && org === "Kaleida Health"
      ? "medical-campus"
      : PHOTO.get(town);
  return k
    ? { src: `/places/${k}.jpg`, credit: CREDIT.get(k) ?? "" }
    : undefined;
};

/** Its $1 million is a chance at follow-on money, so the sure figure leads. */
const AMOUNT = new Map([["luminate-ny-cohort-10", 1e5]]);
function money(f: FundingRow): { amount: number; short: string } {
  const text = [
    ...(f.facts || [])
      .filter((x: string[]) => x[0] === "Award")
      .map((x: string[]) => x[1]),
    f.summary,
  ].join(" ");
  let top = 0;
  for (const m of text.matchAll(/\$\s?([\d,.]+)\s*(million|M\b|K\b)?/g)) {
    const v =
      parseFloat(m[1]!.replace(/,/g, "")) *
      (/^m/i.test(m[2] || "") ? 1e6 : m[2] ? 1e3 : 1);
    if (v > top) {
      top = v;
    }
  }
  const amount = AMOUNT.get(f.id) || (top >= 500 ? top : 0);
  return {
    amount,
    short:
      amount >= 1e6
        ? `$${+(amount / 1e6).toFixed(1)}M`
        : amount
          ? `$${Math.round(amount / 1e3)}K`
          : "",
  };
}

const slug = (u: string) =>
  String(u || "")
    .split(/[?#]/)[0]!
    .replace(/\/+$/, "")
    .split("/")
    .pop() || "";
function index(ids: string[]): { ids: string[]; at: Map<string, number> } {
  const at = new Map<string, number>();
  ids = ids.map((id, i) => {
    let k = id || `n${i}`;
    for (let n = 2; at.has(k); n++) {
      k = `${id}-${n}`;
    }
    at.set(k, i);
    return k;
  });
  return { ids, at };
}

export type Ix = { ids: string[]; at: Map<string, number> };
export function prepare(
  raw: BuffaloRows,
  rules: readonly Rule[] = [],
  openings: Data["openings"] = [],
): Data {
  const good = rules.filter((r) => r.id && r.title && r.url && r.quote);
  const { jobs, events, places } = raw;
  const funding = raw.funding.map((f) => ({ ...f, ...money(f) }));
  return {
    ...raw,
    funding,
    rules: good,
    openings,
    ix: {
      job: index(
        jobs.map((j) => j[16].replace(/^\/jobs\//, "") || slug(j[13])),
      ),
      event: index(events.map((e) => slug(e[7]))),
      program: index(funding.map((f) => f.id)),
      place: index(places.map((p) => p.id)),
      rule: index(good.map((r) => r.id)),
    },
    lower: jobs.map((j) => ` ${j[0].toLowerCase()}`),
    towns: [
      ...new Set(
        [...jobs.map((j) => j[2]), ...places.flatMap((p) => p.towns)].filter(
          (t) => t && !/County$/.test(t),
        ),
      ),
    ],
  };
}
