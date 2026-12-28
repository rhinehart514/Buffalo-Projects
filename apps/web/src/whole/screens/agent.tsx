/** A question asked in plain words becomes the same calls an agent makes, and every call moves the page you're looking at. */
import { m } from "motion/react";

import type { CallArgs } from "../contract";
import type { Data } from "../contract";
import { cx } from "../cx";
import type { Rec } from "../model/engine";
import * as L from "../model/lists";
import { Tap } from "../Tap";

import { spring } from "./bits";
import { plural } from "./parts";
import { TileOf } from "./tiles";

import { Check, Bot as Robot, Stop } from "@/icons";

export type Step = { call: L.Call; kind: Rec; n: number };
export type Run = {
  id: number;
  q: string;
  steps: Step[];
  text: string;
  picks: [Rec, number][];
  busy: boolean;
};
const WORD: Record<Rec, string> = {
    job: "Jobs",
    event: "Events",
    program: "Funding",
    place: "Places to sell",
  },
  ONE: Record<Rec, string> = {
    job: "job",
    event: "event",
    program: "program",
    place: "place",
  };
/** Runs one question. `see` is told about each call as it happens, so the page can follow. */
export async function ask(
  d: Data,
  day: string,
  q: string,
  up: (f: (r: Run) => Run) => void,
  see: (k: Rec, f: L.Fil) => void,
  signal: AbortSignal,
): Promise<void> {
  const run = (tool: string, args: CallArgs) => {
    const kind = L.kindOfTool(tool)!,
      f = L.filFrom(tool, args || {}, d),
      ids = L.listIn(d, kind, f, day);
    if (signal.aborted) {
      throw new Error("stopped");
    }
    up((r) => ({
      ...r,
      steps: [...r.steps, { call: L.callFor(kind, f, d), kind, n: ids.length }],
    }));
    see(kind, f);
    return { ids, kind };
  };
  const calls = L.hear(q, d, day),
    picks: [Rec, number][] = [],
    bits: string[] = [];
  for (const c of calls) {
    await new Promise((r) => setTimeout(r, 420));
    let x = run(c.tool, c.args);
    if (!x.ids.length && c.args["query"] && Object.keys(c.args).length > 1) {
      const { query, ...rest } = c.args;
      void rest;
      x = run(c.tool, { query: String(query) });
    }
    bits.push(
      `${x.ids.length.toLocaleString("en-US")} ${x.ids.length === 1 ? ONE[x.kind] : ONE[x.kind] + "s"}`,
    );
    picks.push(
      ...x.ids
        .slice(0, calls.length > 1 ? 3 : 6)
        .map((i): [Rec, number] => [x.kind, i]),
    );
  }
  up((r) => ({
    ...r,
    picks,
    busy: false,
    text: picks.length
      ? `${bits.join(" and ")} ${bits.length === 1 && bits[0]!.startsWith("1 ") ? "matches" : "match"}.`
      : "Nothing on the record matches that right now.",
  }));
}

/** The question, each call it made, what came back. */
export function RunView({
  r,
  d,
  open,
  go,
  stop,
}: {
  r: Run;
  d: Data;
  open: (k: Rec, i: number) => void;
  go: (s: Step) => void;
  stop: () => void;
}) {
  return (
    <div className={cx("run")}>
      <h2>{r.q}</h2>
      <ol>
        {r.steps.map((s, i) => (
          <m.li
            key={i}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={spring}
          >
            <Tap onClick={() => go(s)}>
              <span className={cx("ck")}>
                {i < r.steps.length - 1 || !r.busy ? (
                  <Check size={15} weight="bold" />
                ) : (
                  <i className={cx("pulse")} />
                )}
              </span>
              <span>
                <b>{WORD[s.kind]}</b>
                <code>{L.plain(s.call.args) || "everything"}</code>
              </span>
              <em>{s.n.toLocaleString("en-US")}</em>
            </Tap>
          </m.li>
        ))}
      </ol>
      {r.busy && !r.text && (
        <p className={cx("think")}>
          <i className={cx("pulse")} />
          {r.steps.length
            ? "Reading what came back"
            : "Working out where to look"}
          <Tap look="tool" onClick={stop}>
            <Stop size={15} weight="fill" />
            Stop
          </Tap>
        </p>
      )}
      {r.text && <p className={cx("ans")}>{r.text}</p>}
      {!!r.picks.length && (
        <div className={cx("grid")}>
          {r.picks.map(([k, i], n) => (
            <m.div
              key={k + i}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...spring, delay: n * 0.05 }}
            >
              <TileOf k={k} d={d} i={i} open={() => open(k, i)} />
            </m.div>
          ))}
        </div>
      )}
      {!r.busy && (
        <p className={cx("who_")}>
          <Robot size={18} weight="fill" />A plain search of the record.
        </p>
      )}
    </div>
  );
}

export const count = plural;
