/** What is true about the person right now (their words, then their answers), and whether a job agrees with it. */
import type { Data, Entry, Thing, Track, You } from "../contract";

import type { JobRow } from "@/intent/rows";

export const has = (y: You, ...topics: string[]): boolean =>
  topics.some((t) => y.topics?.includes(t));
const set = <T>(a: T[] | undefined, v: T, on: boolean): T[] =>
  on ? [...new Set([...(a || []), v])] : (a || []).filter((x) => x !== v);

/* The entries this file acts on. Everything else in a log passes through untouched. */
type Undo = { at: string; do: "undo"; card?: string; of?: string };
type Answered = { at: string; do: "answer"; q: string; a: string };
type Added = { at: string; do: "add"; card: string };
const isUndo = (e: Entry): e is Undo => e.do === "undo";
const isAnswer = (e: Entry): e is Answered => e.do === "answer";
const isAdded = (e: Entry): e is Added => e.do === "add";
const isTrack = (a: string): a is Track =>
  ["make", "sell", "work", "idea"].includes(a);

/** The log with undone entries taken out. An undo removes the latest undoable entry, for one card if it names one. */
export function effective(log: Entry[]): Entry[] {
  const out: Entry[] = [];
  for (const e of log) {
    if (!isUndo(e)) {
      out.push(e);
      continue;
    }
    if (e.of) {
      for (let i = out.length - 1; i >= 0; i--) {
        if (out[i]!.at === e.of && out[i]!.do !== "saw") {
          out.splice(i, 1);
        }
      }
      continue;
    }
    for (let i = out.length - 1; i >= 0; i--) {
      const x = out[i]!;
      if (x.do !== "saw" && (!e.card || ("card" in x && x.card === e.card))) {
        out.splice(i, 1);
        break;
      }
    }
  }
  return out;
}

function apply(y: You, q: string, a: string): You {
  const yes = a === "yes" || a === "true";
  if (q === "town") {
    return { ...y, town: a || undefined };
  }
  if (q === "min") {
    return { ...y, min: Number(a) > 0 ? Number(a) : undefined };
  }
  if (q === "years") {
    return { ...y, years: a === "" ? undefined : Number(a) || 0 };
  }
  if (q === "degree") {
    return { ...y, degree: yes };
  }
  if (q === "night") {
    return { ...y, night: yes };
  }
  if (q === "type") {
    return { ...y, type: a || undefined };
  }
  if (q === "lic") {
    return a.startsWith("no:")
      ? { ...y, lic: set(y.lic, a.slice(3), false) }
      : { ...y, lic: set(y.lic, a, true) };
  }
  if (q === "car") {
    return { ...y, topics: set(y.topics, "nocar", !yes) };
  }
  if (q === "topic") {
    return a.startsWith("no:")
      ? { ...y, topics: set(y.topics, a.slice(3), false) }
      : { ...y, topics: set(y.topics, a, true) };
  }
  return y;
}
export function youOf(t: Thing): You {
  let y = t.you;
  for (const e of effective(t.log)) {
    if (isAnswer(e)) {
      y = apply(y, e.q, e.a);
    }
  }
  return y;
}
/** The Thing as it stands: answered facts folded into `you`, an answered track, and no card whose adding was undone. */
export function now_(t: Thing): Thing {
  const log = effective(t.log);
  let track: Track = t.track;
  for (const e of log) {
    if (isAnswer(e) && e.q === "track" && isTrack(e.a)) {
      track = e.a;
    }
  }
  const more = log
    .filter(isAnswer)
    .filter((e) => e.q === "said")
    .map((e) => e.a);
  const added = new Set(log.filter(isAdded).map((e) => e.card));
  const undone = new Set(
    t.log
      .filter(isAdded)
      .map((e) => e.card)
      .filter((card) => !added.has(card)),
  );
  return {
    ...t,
    said: more.length ? [t.said, ...more].filter(Boolean).join(". ") : t.said,
    track,
    you: youOf(t),
    log,
    own: undone.size ? t.own.filter((c) => !undone.has(c.id)) : t.own,
  };
}

/** No pay, licence, degree or town is assumed. What was not said does not filter. */
export function jobFits(j: JobRow, y: You): boolean {
  if (y.min && (!j[4] || j[4] < y.min * 2080 - 1)) {
    return false;
  }
  if (j[6] === "required" && !y.degree) {
    return false;
  }
  if (y.years !== undefined && j[8] > y.years) {
    return false;
  }
  if (y.years === undefined && (j[10] === "senior" || j[10] === "executive")) {
    return false;
  }
  for (const l of j[7]) {
    if (!y.lic?.includes(l)) {
      return false;
    }
  }
  if (y.type && j[5] !== y.type) {
    return false;
  }
  if (y.night && !j[9].some((s: string) => s === "night" || s === "evening")) {
    return false;
  }
  if (y.town && has(y, "nocar") && j[2] !== y.town) {
    return false;
  }
  return true;
}
/** Which of their job words the title has: 0 is the one they named, later ones are neighbouring trades. -1 is none. */
export function wordAt(lower: string, words: string[] | undefined): number {
  if (!words?.length) {
    return 0;
  }
  for (let i = 0; i < words.length; i++) {
    if (lower.includes(" " + words[i])) {
      return i;
    }
  }
  return -1;
}
export function countJobs(d: Data, y: You, today: string): number {
  let n = 0;
  const lower: string[] = d["lower"];
  for (let i = 0; i < d.jobs.length; i++) {
    const j = d.jobs[i]!;
    if (
      wordAt(lower[i]!, y.words) >= 0 &&
      jobFits(j, y) &&
      !(j[12] && j[12] < today)
    ) {
      n++;
    }
  }
  return n;
}
