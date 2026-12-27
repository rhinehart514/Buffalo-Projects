/** Claude inside the page. It gets the live server's own tools, by name, and every call moves the page you're looking at. Without Claude, plain words still become the same calls. */
import { m } from "motion/react";
import { useState, type ReactNode } from "react";

import type { CallArgs } from "../contract";
import type { Data } from "../contract";
import { cx } from "../cx";
import type { Rec } from "../model/engine";
import * as L from "../model/lists";
import { Tap } from "../Tap";

import { spring } from "./bits";
import { plural } from "./parts";
import { TileOf } from "./tiles";

import {
  ArrowUpRight,
  Check,
  CopySimple,
  HandPalm,
  Lock,
  Bot as Robot,
  Stop,
} from "@/icons";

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
    program: "Money",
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

/* ---------- the agent page ---------- */
const APPS: { id: string; name: string; steps: string; text: string }[] = [
  {
    id: "claude",
    name: "Claude",
    steps: "Settings, Connectors, Add custom connector. Paste this.",
    text: "https://buffaloprojects.com/mcp",
  },
  {
    id: "code",
    name: "Claude Code",
    steps: "Paste this in your terminal.",
    text: "claude mcp add --transport http buffalo https://buffaloprojects.com/mcp",
  },
  {
    id: "cursor",
    name: "Cursor",
    steps: "Put this in your MCP settings.",
    text: '{ "mcpServers": { "buffalo": { "url": "https://buffaloprojects.com/mcp" } } }',
  },
  {
    id: "any",
    name: "Anything else",
    steps: "Any app that takes an MCP address.",
    text: "https://buffaloprojects.com/mcp",
  },
];
const TRY = [
  "Who’s hiring welders around Buffalo, and what do they pay?",
  "What grants could a food business in Erie County ask about?",
  "Which markets are taking new makers right now?",
  "What should I do next on my project?",
];
export function AgentPage({
  copy,
  mid,
  top,
}: {
  mid?: ReactNode;
  top?: ReactNode;
  copy: (t: string, then?: string) => void;
}) {
  const [app, setApp] = useState("claude"),
    a = APPS.find((x) => x.id === app)!;
  return (
    <div className={cx("agentp")}>
      {top}
      {mid}
      <section className={cx("plug")}>
        <h3>Use it from your own AI</h3>
        <div className={cx("tw")} role="group">
          {APPS.map((x) => (
            <Tap
              key={x.id}
              aria-pressed={app === x.id}
              onClick={() => setApp(x.id)}
            >
              {x.name}
            </Tap>
          ))}
        </div>
        <p>{a.steps}</p>
        <div className={cx("addr")}>
          <code>{a.text}</code>
          <Tap look="btn" onClick={() => copy(a.text, "Copied")}>
            <CopySimple size={19} weight="bold" />
            Copy
          </Tap>
        </div>
        <a
          className={cx("lnk")}
          href="https://buffaloprojects.com/developers"
          target="_blank"
          rel="noreferrer"
        >
          Every tool, on the live site
          <ArrowUpRight size={15} weight="bold" />
        </a>
      </section>
      <section className={cx("can")}>
        <h3>Then ask it</h3>
        <ul className={cx("try_")}>
          {TRY.map((q) => (
            <li key={q}>
              <Tap
                onClick={() =>
                  copy(
                    `Using Buffalo Projects: ${q}`,
                    "Copied. Paste it to your AI",
                  )
                }
              >
                <span>{q}</span>
                <CopySimple size={18} weight="bold" />
              </Tap>
            </li>
          ))}
        </ul>
      </section>
      <section className={cx("line3")}>
        <h3>What it can do, and what only you can</h3>
        <div className={cx("zones")}>
          <article>
            <Check size={24} weight="bold" />
            <b>Reads on its own</b>
            <p>
              Jobs, events, money and places to sell. No account, and it can’t
              change anything.
            </p>
          </article>
          <article>
            <Lock size={24} weight="fill" />
            <b>Keeps your work, once you sign in</b>
            <p>
              Your projects and what’s been done. Anything it adds carries its
              name.
            </p>
          </article>
          <article className={cx("you")}>
            <HandPalm size={24} weight="fill" />
            <b>Only you</b>
            <p>
              Publish. Send an application. Say yes to a step. Change who’s on a
              team.
            </p>
          </article>
        </div>
      </section>
    </div>
  );
}
export const count = plural;
