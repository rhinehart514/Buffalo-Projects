/** A question asked in plain words becomes the same calls an agent makes, and every call moves the page you're looking at. */
import { m } from "motion/react";

import type { Data } from "../contract";
import { cx } from "../cx";
import type { Rec } from "../model/engine";
import * as L from "../model/lists";
import { Tap } from "../Tap";

import { spring } from "./bits";
import { plural } from "./parts";
import { TileOf } from "./tiles";

import {
  Check,
  Bot as Robot,
  Stop,
} from "@/icons";
import { answerRequest } from "@/intent/answer";
import { readRequest } from "@/intent/read";

export type Step = { call: L.Call; kind: Rec; n: number };
type Link = { title: string; sub: string; url: string };
export type Run = {
  id: number;
  q: string;
  steps: Step[];
  text: string;
  picks: [Rec, number][];
  /** Pages of somebody else's the answer points to. */ links?: Link[];
  busy: boolean;
};
const WORD: Record<Rec, string> = {
    job: "Jobs",
    event: "Events",
    program: "Funding",
    place: "Places to sell",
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
  const reading = readRequest(q, { today: day, towns: d.towns }),
    a = answerRequest(reading, d, day),
    many = reading.also.length > 0,
    picks: [Rec, number][] = [],
    links: Link[] = [];
  for (const { kind, fil } of a.lists) {
    await new Promise((r) => setTimeout(r, 420));
    if (signal.aborted) {
      return;
    }
    const ids = L.listIn(d, kind, fil, day);
    up((r) => ({
      ...r,
      steps: [
        ...r.steps,
        { call: L.callFor(kind, fil, d), kind, n: ids.length },
      ],
    }));
    see(kind, fil);
  }
  for (const hit of a.found.length ? a.found : a.close) {
    if ("i" in hit) {
      picks.push([hit.kind, hit.i]);
    } else if (hit.kind === "step") {
      const { title, org, say, url } = hit.step;
      links.push({ title, sub: `${org}. ${say}`, url });
    } else if (hit.kind === "opening") {
      const { title, org, why, link } = hit.opening;
      links.push({ title, sub: `${org}. ${why}`, url: link });
    } else {
      links.push({ title: hit.title, sub: hit.detail, url: hit.url });
    }
  }
  // Somebody who asked for two things gets both, each with its own answer.
  const more = many
    ? reading.also
        .filter((want) => want !== "make")
        .map((want) => answerRequest({ ...reading, want, also: [] }, d, day))
    : [];
  for (const x of more) {
    for (const hit of (x.found.length ? x.found : x.close).slice(0, 3)) {
      if (
        "i" in hit &&
        !picks.some(([k, i]) => k === hit.kind && i === hit.i)
      ) {
        picks.push([hit.kind, hit.i]);
      }
    }
  }
  up((r) => ({
    ...r,
    picks,
    links,
    busy: false,
    text: [a.say, ...more.map((x) => x.say)].join(" "),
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
      {!!r.links?.length && (
        <ul className={cx("lines")}>
          {r.links.map((x) => (
            <li key={x.url + x.title}>
              <a href={x.url} target="_blank" rel="noreferrer">
                <b>{x.title}</b>
                <small>{x.sub}</small>
              </a>
            </li>
          ))}
        </ul>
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
