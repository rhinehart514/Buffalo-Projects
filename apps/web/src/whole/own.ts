import type { Data } from "./contract";
import type { Out, State, Thing } from "./model/engine";
import { empty, start } from "./model/engine";
import { KINDS, shape } from "./model/projectKinds";
import type { Seen } from "./model/yes";
import {
  savedStateSchema,
  THINGS_MOST,
  type OwnProject,
  type WholeMine,
} from "./savedContract";

/** What they kept, as the app holds it. */
export function kept(mine: WholeMine["state"]): State {
  // SAFETY: savedStateSchema checked every field the app reads; the looser
  // keys inside (filters, links) were written by this same app.
  return mine
    ? ({ ...empty(), ...mine } as State & Record<string, Out>)
    : empty();
}

const numberOf = (id: string) => Number(id.slice(1)) || 0;

/**
 * The next free number. What one they took off had sent and noted stays under
 * its number, so that number is never given to something else.
 */
export const nextId = (s: State, things: readonly Thing[]) =>
  1 +
  Math.max(
    0,
    ...things.map((x) => numberOf(x.id)),
    ...s.log.map((x) => numberOf(x.t)),
    ...Object.keys(s.out).map((key) => numberOf(key.split("/")[0] ?? "")),
  );

const takesRepo = (x: Thing) =>
  Boolean(x.kin && KINDS[x.kin]?.parts.some((part) => part.id === "repo"));

/** Something they are building or selling, rather than a job hunt or a hire. */
export const isBuild = (x: Thing) => x.track === "make" || x.track === "sell";

/**
 * Their projects and this list are one list. A project already on it takes
 * the project's own name; one that isn't joins, unless they took it off; one
 * deleted elsewhere leaves.
 */
export function withProjects(
  s: State,
  projects: readonly OwnProject[],
  d: Data,
  day: string,
): State {
  const byId = new Map(projects.map((p) => [p.id, p]));
  const things = s.things.flatMap((x) => {
    if (!x.project) {
      return [x];
    }
    const p = byId.get(x.project);
    return p ? [{ ...x, name: p.name }] : [];
  });
  const linked = new Set(things.map((x) => x.project));
  for (const p of projects) {
    if (!p.active || linked.has(p.id) || s.hid?.includes(p.id)) {
      continue;
    }
    const same = things.findIndex(
      (x) =>
        isBuild(x) &&
        !x.project &&
        x.name.toLowerCase() === p.name.toLowerCase(),
    );
    const held = things[same];
    if (held) {
      things[same] = { ...held, project: p.id };
      continue;
    }
    if (things.length >= THINGS_MOST) {
      break;
    }
    const read = start(d, p.line || p.name, day, nextId(s, things));
    // A line like "finds welding jobs" describes a product, not a job hunt.
    const build = isBuild(read) ? read : { ...read, track: "make" as const };
    const made = shape(build);
    things.push({
      ...made,
      name: p.name,
      project: p.id,
      have:
        p.repo && takesRepo(made)
          ? [...new Set([...made.have, "repo"])]
          : made.have,
    });
  }
  return {
    ...s,
    things,
    on: things.some((x) => x.id === s.on) ? s.on : (things[0]?.id ?? ""),
  };
}

/** What each thing's own tools reported, by the thing's id. */
export function seenBy(
  s: State,
  projects: readonly OwnProject[],
): Record<string, Seen[]> {
  const byId = new Map(projects.map((p) => [p.id, p.seen]));
  return Object.fromEntries(
    s.things.map((x) => [x.id, (x.project && byId.get(x.project)) || []]),
  );
}

/**
 * As it reads back once saved, so two copies compare by what they say and not
 * by which window wrote them.
 */
function settled(s: State): State {
  const read = savedStateSchema.safeParse(JSON.parse(JSON.stringify(s)));
  return read.success ? kept(read.data) : s;
}

const same = <T>(a: T, b: T) => JSON.stringify(a) === JSON.stringify(b);

/** Theirs, plus what only ours added and changed, less what ours took off. */
function mergeBook<T>(
  base: Readonly<Record<string, T>> = {},
  ours: Readonly<Record<string, T>> = {},
  theirs: Readonly<Record<string, T>> = {},
  both: (base: T, ours: T, theirs: T) => T = (_, __, newer) => newer,
): Record<string, T> {
  const was = new Map(Object.entries(base));
  const next = new Map(Object.entries(theirs));
  for (const [key, value] of Object.entries(ours)) {
    const before = was.get(key);
    const now = next.get(key);
    if (before === undefined) {
      next.set(key, now ?? value);
    } else if (now !== undefined && !same(before, value)) {
      next.set(key, same(before, now) ? value : both(before, value, now));
    }
  }
  for (const key of was.keys()) {
    if (!Object.hasOwn(ours, key)) {
      next.delete(key);
    }
  }
  return Object.fromEntries(next);
}

function mergeList<T>(
  base: readonly T[] = [],
  ours: readonly T[] = [],
  theirs: readonly T[] = [],
): T[] {
  const without = (list: readonly T[], less: readonly T[]) => {
    const gone = less.map((x) => JSON.stringify(x));
    return list.filter((x) => {
      const at = gone.indexOf(JSON.stringify(x));
      if (at >= 0) {
        gone.splice(at, 1);
      }
      return at < 0;
    });
  };
  const added = without(without(ours, base), without(theirs, base));
  return [...without(theirs, without(base, ours)), ...added];
}

/** One thing changed on both sides: each field takes whoever changed it, the newer save when both did. */
function mergeThing(base: Thing, ours: Thing, theirs: Thing): Thing {
  const next = { ...theirs };
  const take = <K extends keyof Thing>(field: K) => {
    if (!same(base[field], ours[field]) && same(base[field], theirs[field])) {
      next[field] = ours[field];
    }
  };
  take("name");
  take("icon");
  take("track");
  take("kin");
  take("told");
  take("off");
  take("project");
  next.have = mergeList(base.have, ours.have, theirs.have);
  return next;
}

/** The same list with some things under other numbers, everywhere they're named. */
function renumbered(s: State, ids: ReadonlyMap<string, string>): State {
  const id = (was: string) => ids.get(was) ?? was;
  const key = (was: string) =>
    was.replace(/^(=?)(t\d+)(?=[/:]|$)/u, (_, mark: string, held: string) =>
      [mark, id(held)].join(""),
    );
  const book = <T>(held: Readonly<Record<string, T>> = {}) =>
    Object.fromEntries(Object.entries(held).map(([k, v]) => [key(k), v]));
  return {
    ...s,
    things: s.things.map((x) => ({ ...x, id: id(x.id) })),
    on: id(s.on),
    log: s.log.map((x) => ({ ...x, t: id(x.t) })),
    links: s.links?.map((x) => ({ ...x, t: id(x.t) })),
    past: s.past.map(key),
    out: book(s.out),
    me: book(s.me),
    want: book(s.want),
    stuck: book(s.stuck),
  };
}

const booked = <T extends { id: string }>(list: readonly T[] = []) =>
  Object.fromEntries(list.map((x) => [x.id, x]));

/** Typed the same on the same day, or already one project: one thing, not two. */
const isTwin = (a: Thing, b: Thing) =>
  (a.project !== undefined && a.project === b.project) ||
  (a.made === b.made && a.said === b.said);

/**
 * Two windows changed one list. The newer save wins where both touched the
 * same thing, and nothing only this one added or typed is lost.
 */
export function mergeStates(before: State, here: State, there: State): State {
  const base = settled(before);
  const mine = settled(here);
  const theirs = settled(there);
  const known = new Set(base.things.map((x) => x.id));
  const theirNew = theirs.things.filter((x) => !known.has(x.id));
  let free = Math.max(nextId(theirs, theirs.things), nextId(mine, mine.things));
  const ids = new Map<string, string>();
  const taken = new Set<string>();
  for (const x of mine.things) {
    if (known.has(x.id)) {
      continue;
    }
    const twin = theirNew.find((y) => !taken.has(y.id) && isTwin(x, y));
    if (twin) {
      taken.add(twin.id);
      ids.set(x.id, twin.id);
    } else if (theirNew.some((y) => y.id === x.id)) {
      ids.set(x.id, `t${free}`);
      free += 1;
    }
  }
  const ours = renumbered(mine, ids);
  const ourThings = booked(ours.things);
  const things = Object.values(
    mergeBook(
      booked(base.things),
      ourThings,
      booked(theirs.things),
      mergeThing,
    ),
  ).map((x) => {
    const twin = taken.has(x.id) ? ourThings[x.id] : undefined;
    return twin
      ? {
          ...x,
          project: x.project ?? twin.project,
          have: [...new Set([...x.have, ...twin.have])],
        }
      : x;
  });
  const has = (id: string) => things.some((x) => x.id === id);
  return {
    ...theirs,
    things,
    on: has(ours.on) ? ours.on : has(theirs.on) ? theirs.on : "",
    log: mergeList(base.log, ours.log, theirs.log),
    watch: mergeList(base.watch, ours.watch, theirs.watch),
    past: mergeList(base.past, ours.past, theirs.past),
    hid: mergeList(base.hid, ours.hid, theirs.hid),
    out: mergeBook(base.out, ours.out, theirs.out),
    me: mergeBook(base.me, ours.me, theirs.me),
    cost: mergeBook(base.cost, ours.cost, theirs.cost),
    want: mergeBook(base.want, ours.want, theirs.want),
    stuck: mergeBook(base.stuck, ours.stuck, theirs.stuck),
    links: Object.values(
      mergeBook(booked(base.links), booked(ours.links), booked(theirs.links)),
    ),
    saw: same(base.saw, theirs.saw) ? ours.saw : theirs.saw,
  };
}
