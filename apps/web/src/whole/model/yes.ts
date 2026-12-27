/** When something is really ready for a yes. It stays quiet until every hard thing they ask has your answer, or only one is left. It never says you qualify: it puts your words beside theirs. */
import type { Data } from "../contract";

import { addDays } from "./data";
import * as E from "./engine";
import type { Find, State, Thing } from "./engine";
import * as K from "./projectKinds";
import * as R from "./ready";
import type { Ask } from "./ready";
import { within } from "./want";

export type Seen = {
  id: string;
  at: string;
  kind: "push" | "live";
  what: string;
  raw: string;
  files?: number;
  url: string;
};
let connected: Record<string, Seen[]> = {};
/** What the connected tools have reported, by project. The page hands it over when it loads. */
export const hear = (by: Record<string, Seen[]>) => {
  connected = by;
};
/** What a connected tool saw happen. Never typed by anybody. */
export const seen = (t: Thing | undefined): Seen[] =>
  (t && connected[t.id]) || [];
export type Pair = { key: string; you: string; them: string; quote: boolean };
export type Yes = {
  t: Thing;
  f: Find;
  st: R.Stand;
  pairs: Pair[];
  left?: Ask;
  full: boolean;
  build?: Build;
};
/** What a thing you are building has ready: a part that exists on one side, the opening on the other. */
export type Build = {
  them: string;
  /** their own page in a line, when nothing of yours answers it word for word */ why?: string;
  rows: { you: string; them: string }[];
  todo: string[];
};
const NONE: R.Stand = { asks: [], yes: 0, open: 0, no: 0, hard: 0 };
const yrs = (s: State, t: Thing) => {
  const n = Number(s.me[R.slot(t, "years")] || 0);
  return n === 1 ? "A year of this work" : `${n} years of this work`;
};
export function pairs(st: R.Stand, t: Thing, s: State): Pair[] {
  return st.asks
    .filter((x) => x.is === "yes")
    .sort((a, b) => Number(!!b.a.quote) - Number(!!a.a.quote))
    .map(({ a }) => {
      const line = s.me[R.proofKey(t, a.key)];
      return {
        key: a.key,
        you:
          (a.key === "years"
            ? yrs(s, t)
            : a.key[0] === "q"
              ? "You said that’s you"
              : a.name) + (line ? `, ${line}` : ""),
        them: a.quote || a.name,
        quote: !!a.quote,
      };
    });
}

/** One prize, one person to ask and one room. Never three of the same, and nothing whose first part doesn't exist yet. */
export function builds(d: Data, t: Thing, s: State, day: string): Yes[] {
  const ps = K.partsOf(t),
    mine = ps.filter((p) => t.have.includes(p.id)),
    month = addDays(day, 45);
  const l = within(d, t, s, day, E.all(d, t, day))
    .filter((f) => f.link !== undefined || f.go === "room")
    .filter(
      (f) =>
        !f.far &&
        !E.missing(t, f).length &&
        !s.out[E.key(t, f)] &&
        !s.past.includes(E.key(t, f)) &&
        !(f.due && f.due < day),
    );
  const ok = (x: NonNullable<Find["steps"]>[number]) =>
      x.needs ? t.have.includes(x.needs) : !!x.have,
    rows = (f: Find) => (f.steps || []).filter(ok),
    todo = (f: Find) => (f.steps || []).filter((x) => !ok(x)).map((x) => x.ask);
  const by = (a: Find, b: Find) =>
    Number(!!a.only) - Number(!!b.only) ||
    Number(!!b.near) - Number(!!a.near) ||
    (a.due || "9").localeCompare(b.due || "9") ||
    rows(b).length - rows(a).length ||
    todo(a).length - todo(b).length;
  const money = l
      .filter((f) => f.kind === "money" && f.go === "steps" && !!t.told)
      .sort(
        (a, b) =>
          Number(!!a.only) - Number(!!b.only) ||
          Number(!rows(a).length) - Number(!rows(b).length) ||
          by(a, b),
      )[0],
    buyer = l
      .filter(
        (f) =>
          f.go === "ask" &&
          (f.kind === "buyer" || f.kind === "sell") &&
          mine.length > 0,
      )
      .sort(
        (a, b) =>
          Number(b.kind === "buyer") - Number(a.kind === "buyer") ||
          Number(!!a.only) - Number(!!b.only) ||
          Number(!!b.near) - Number(!!a.near) ||
          rows(b).length - rows(a).length,
      )[0],
    room = l
      .filter(
        (f) =>
          f.kind === "room" &&
          (f.go === "room"
            ? (f.when?.date || "") <= month
            : !!f.due && f.due <= addDays(day, 60) && rows(f).length > 0) &&
          t.told,
      )
      .sort(
        (a, b) =>
          Number(b.id.startsWith("o:")) - Number(a.id.startsWith("o:")) ||
          by(a, b),
      )[0];
  return [money, buyer, room]
    .filter((f): f is Find => !!f)
    .map((f) => {
      const r = rows(f).filter(
          (x, i, l) => l.findIndex((y) => y.have === x.have) === i,
        ),
        paired = r.map((x) => ({ you: x.have || "Done", them: x.ask }));
      return {
        t,
        f,
        st: NONE,
        pairs: [],
        full: true,
        build: {
          them: f.go === "room" ? "The room" : "They ask for",
          rows: f.go === "room" ? [] : paired,
          why: f.why,
          todo: f.go === "room" ? [] : todo(f),
        },
      };
    });
}
export const HOLD = 3;
export function ready(d: Data, s: State, day: string): Yes[] {
  const per = s.things.map((t) => {
    if (K.isBuild(t)) {
      return builds(d, t, s, day);
    }
    const l: Yes[] = [];
    for (const f of within(d, t, s, day, E.all(d, t, day))) {
      if (
        !["job", "money", "sell"].includes(f.kind) ||
        !f.link ||
        s.out[E.key(t, f)] ||
        s.past.includes(E.key(t, f)) ||
        (f.due && f.due < day)
      ) {
        continue;
      }
      const st = R.stand(d, f, t, s.me);
      if (st.no || !st.hard || (!st.yes && st.hard > 0) || st.open > 1) {
        continue;
      }
      const left = st.asks.find((x) => !x.a.soft && !x.is)?.a;
      l.push({ t, f, st, pairs: pairs(st, t, s), left, full: !st.open });
    }
    const org = new Set<string>();
    return l
      .sort(
        (a, b) =>
          Number(b.full) - Number(a.full) ||
          (a.f.due || "9").localeCompare(b.f.due || "9") ||
          b.st.yes - a.st.yes ||
          Number(!!b.pairs[0]?.quote) - Number(!!a.pairs[0]?.quote),
      )
      .filter((x) => {
        const k = x.f.org || x.f.title;
        if (org.has(k)) {
          return false;
        }
        org.add(k);
        return true;
      });
  });
  const out: Yes[] = [];
  for (let i = 0; i < 6; i++) {
    out.push(
      ...per
        .flatMap((l) => (l[i] ? [l[i]!] : []))
        .sort((a, b) => (a.f.due || "9").localeCompare(b.f.due || "9")),
    );
  }
  return out.sort((a, b) => Number(b.full) - Number(a.full)).slice(0, HOLD);
}
/** What it went through to stay quiet. */
export const looked = (d: Data, day: string) => ({
  jobs: E.search(d, "job", "", day).length,
  programs: E.search(d, "program", "", day).length,
  places: d.places.length,
});

/** Two facts for the room: what happened since last time, and the one thing you want help with. */
export function room(
  s: State,
  t: Thing,
  day: string,
): {
  since: string;
  did: { id: string; what: string; saw: boolean }[];
  stuck: string;
} {
  const last = seen(t)[0]?.at,
    week = addDays(day, -7),
    since =
      last &&
      last < week &&
      !s.log.some((x) => x.t === t.id && x.you && x.at >= week)
        ? last
        : week,
    did = [
      ...seen(t)
        .filter((x) => x.at >= since)
        .map((x) => ({ id: x.id, what: x.what, saw: true, at: x.at })),
      ...s.log
        .map((x, i) => ({ x, i }))
        .filter(({ x }) => x.t === t.id && x.you && x.at >= since)
        .map(({ x, i }) => ({
          id: "l" + i,
          what: x.what,
          saw: false,
          at: x.at,
        })),
    ].sort((a, b) => b.at.localeCompare(a.at));
  return { since, did, stuck: s.stuck?.[t.id] || "" };
}
