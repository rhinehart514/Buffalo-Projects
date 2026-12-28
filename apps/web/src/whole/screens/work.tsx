/** Getting it done: one question at a time, what they ask beside what you have, and the application written from your own answers. */
import { AnimatePresence, LayoutGroup, m } from "motion/react";
import type { ReactNode } from "react";
import { createContext, useContext, useMemo, useRef, useState } from "react";

import type { Data } from "../contract";
import { cx } from "../cx";
import * as E from "../model/engine";
import type { Find, State, Thing } from "../model/engine";
import * as R from "../model/ready";
import type { Ans, Ask } from "../model/ready";
import { noneSuch, within } from "../model/want";
import { vars } from "../paint";
import { Blank, Tap } from "../Tap";

import { Num, spring } from "./bits";

import {
  ArrowUpRight,
  Check,
  CopySimple,
  Minus,
  PencilSimpleLine,
  Plus,
  X,
} from "@/icons";

/** What a thing could go after that asks for something: jobs for work, places and money for anything else. */
const narrow = (d: Data, t: Thing, s: State, day: string, all: Find[]) =>
  within(d, t, s, day, all).filter((f) =>
    t.track === "work"
      ? f.kind === "job"
      : f.kind === "sell" || f.kind === "money",
  );
export const after = (d: Data, t: Thing, s: State, day: string): Find[] =>
  narrow(d, t, s, day, E.all(d, t, day));
/** The same list, reading the records again only when the thing changes. */
const useAfter = (d: Data, t: Thing, s: State, day: string): Find[] => {
  const all = useMemo(() => E.all(d, t, day), [d, t, day]);
  return useMemo(() => narrow(d, t, s, day, all), [d, t, s, day, all]);
};

type Set_ = (a: Ask, v: string) => void;
/** Who is looking, so any tile anywhere can show how it stands. */
export const Mine = createContext<{
  t: Thing;
  me: R.Me;
  /** jobs in your own line of work, where your years count */ field: Set<number>;
} | null>(null);
/** One dot for each thing they ask: filled when you've said yes, a ring while it's unanswered, a dash when it's a no. */
export function Pips({ l }: { l: { a: Ask; is: Ans }[] }) {
  const h = l.filter((x) => !x.a.soft);
  if (!h.length) {
    return null;
  }
  const yes = h.filter((x) => x.is === "yes").length,
    no = h.some((x) => x.is === "no" || x.is === "short");
  return (
    <span
      className={cx("pips" + (yes === h.length ? " all" : no ? " miss" : ""))}
      aria-label={`${yes} of ${h.length} they ask for`}
    >
      {h.slice(0, 8).map((x) => (
        <i key={x.a.key} className={cx(x.is || "un")} />
      ))}
      {yes === h.length
        ? `Yes to ${h.length === 1 ? "the one ask" : `all ${h.length}`}`
        : `${yes} of ${h.length}`}
    </span>
  );
}
export function JobPips({ d, i }: { d: Data; i: number }) {
  const c = useContext(Mine),
    j = d.jobs[i]!;
  const l = useMemo(
    () =>
      c
        ? R.jobAsks(j).map((a) => ({
            a,
            is:
              a.key === "years" && !c.field.has(i)
                ? ("" as const)
                : R.answer(c.me, c.t, a),
          }))
        : [],
    [c, j, i],
  );
  return l.some((x) => x.is) &&
    (c!.field.has(i) || l.filter((x) => !x.a.soft).length > 1) ? (
    <Pips l={l} />
  ) : null;
}

/** Yes or no, or how many years. */
export function Say({
  a,
  v,
  set,
  big,
}: {
  a: Ask;
  v: string;
  set: (v: string) => void;
  big?: boolean;
}) {
  if (a.key === "years") {
    const n = v === "" ? null : Number(v);
    return (
      <div
        className={cx("yrs" + (big ? " big" : ""))}
        role="group"
        aria-label={a.q}
      >
        {big && n === null ? (
          [0, 1, 2, 3, 5, 8, 12].map((x) => (
            <Tap key={x} onClick={() => set(String(x))}>
              {x === 0 ? "New to it" : x === 12 ? "12+" : x}
            </Tap>
          ))
        ) : (
          <>
            <Tap
              aria-label="One year fewer"
              disabled={!n}
              onClick={() => set(String(Math.max(0, (n || 0) - 1)))}
            >
              <Minus size={16} weight="bold" />
            </Tap>
            <b>
              {n === null ? "?" : <Num value={n} />}
              <small>{n === 1 ? "year" : "years"}</small>
            </b>
            <Tap
              aria-label="One year more"
              onClick={() => set(String(Math.min(50, (n ?? 0) + 1)))}
            >
              <Plus size={16} weight="bold" />
            </Tap>
          </>
        )}
      </div>
    );
  }
  return (
    <div
      className={cx("yn2" + (big ? " big" : ""))}
      role="group"
      aria-label={a.q}
    >
      <Tap
        aria-pressed={v === "yes"}
        onClick={() => set(v === "yes" && !big ? "" : "yes")}
      >
        <Check size={big ? 20 : 16} weight="bold" />
        Yes
      </Tap>
      <Tap
        aria-pressed={v === "no"}
        onClick={() => set(v === "no" && !big ? "" : "no")}
      >
        No
      </Tap>
    </div>
  );
}
const val = (me: R.Me, t: Thing, a: Ask) =>
  a.key === "years" ? me[R.slot(t, "years")] || "" : R.answer(me, t, a);

/* ---------- a search for work, as one conversation ---------- */
export function Fit({
  d,
  t,
  s,
  day,
  set,
  tile,
  more: foot,
  also,
}: {
  d: Data;
  t: Thing;
  s: State;
  day: string;
  set: Set_;
  tile: (f: Find) => ReactNode;
  more?: ReactNode;
  /** What else is open that asks for nothing. */
  also?: ReactNode;
}) {
  const work = t.track === "work",
    one_ = work ? "job" : "opening",
    jobs = useAfter(d, t, s, day),
    all = useMemo(
      () => jobs.map((f) => ({ f, s: R.stand(d, f, t, s.me) })),
      [d, jobs, t, s.me],
    ),
    tally = useMemo(() => R.tally(d, jobs, t, s.me), [d, jobs, t, s.me]),
    [skip, setSkip] = useState<string[]>([]),
    q = R.question(tally.filter((x) => !skip.includes(x.a.key))),
    [more, setMore] = useState<Record<string, number>>({}),
    [every, setEvery] = useState(false),
    none_ = useMemo(() => noneSuch(d, t, day), [d, t, day]),
    // With nothing left to show, the nearest ones stand in, under a line that says so.
    near = jobs.length
      ? []
      : (none_?.near ?? [])
          .map((i) => E.record(d, t, "job", i, day))
          .filter((f) => f !== null && f !== undefined),
    [told, ...rest] = none_?.say.split(/(?<=\.) /) ?? [];
  const g = (k: R.Group) =>
      all
        .filter((x) => R.groupOf(x.s) === k)
        .sort(
          (a, b) => a.s.no - b.s.no || a.s.open - b.s.open || b.s.yes - a.s.yes,
        ),
    said = tally.filter((x) => x.is).length,
    have = g("all"),
    left = g("ask"),
    short = g("short"),
    mute = g("silent"),
    settled = have.length + short.length,
    asked = all.length - mute.length;
  const Sec = ({
    k,
    head,
    l,
    none,
  }: {
    k: string;
    head: string;
    l: typeof all;
    none?: string;
  }) => {
    const n = more[k] || (k === "all" ? 9 : 4);
    return l.length || none ? (
      <section key={k}>
        <h3>
          {head}
          <em>{l.length}</em>
        </h3>
        {l.length ? (
          <div className={cx("grid")}>
            {l.slice(0, n).map((x) => (
              <m.div
                layout="position"
                layoutId={"f" + x.f.id}
                key={x.f.id}
                transition={spring}
              >
                {tile(x.f)}
              </m.div>
            ))}
          </div>
        ) : (
          <p className={cx("none")}>{none}</p>
        )}
        {l.length > n && (
          <Tap look="moreb" onClick={() => setMore({ ...more, [k]: n + 12 })}>
            {l.length - n} more
          </Tap>
        )}
      </section>
    ) : null;
  };
  return (
    <div className={cx("two fit")}>
      <div className={cx("talk")}>
        {(!!told || !jobs.length) && (
          <section className={cx("qcard end")}>
            <h2>{told ?? `No ${one_}s fit all of that right now.`}</h2>
            {!!rest.length && <p>{rest.join(" ")}</p>}
          </section>
        )}
        <AnimatePresence mode="popLayout" initial={false}>
          {q ? (
            <m.section
              className={cx("qcard")}
              key={q.a.key}
              initial={{ opacity: 0, y: 26, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: -40, transition: { duration: 0.16 } }}
              transition={spring}
            >
              <h2>{q.a.q}</h2>
              {q.a.key[0] === "q" && (
                <q className={cx("theirs")}>{q.a.quote}</q>
              )}
              <p>
                {q.n === 1
                  ? `One of these ${one_}s asks`
                  : `${q.n} of these ${one_}s ask`}
                {q.ends ? `. It’s the last thing to know for ${q.ends}` : ""}
              </p>
              {q.spread && <Spread l={q.spread} />}
              <Say a={q.a} v="" big set={(v) => set(q.a, v)} />
              <Tap look="lnk" onClick={() => setSkip([...skip, q.a.key])}>
                Skip
              </Tap>
            </m.section>
          ) : tally.length ? (
            <m.section
              className={cx("qcard end")}
              key="end"
              initial={{ opacity: 0, y: 26 }}
              animate={{ opacity: 1, y: 0 }}
              transition={spring}
            >
              <h2>
                {have.length ? (
                  <>
                    You said yes to all that <b>{have.length}</b> of them ask
                  </>
                ) : (
                  "That’s every question"
                )}
              </h2>
              {!!skip.length && (
                <Tap look="btn soft" onClick={() => setSkip([])}>
                  Back to the ones you skipped
                </Tap>
              )}
            </m.section>
          ) : null}
        </AnimatePresence>
        {!!asked && (
          <div
            className={cx("meter")}
            aria-label={`${settled} of ${asked} settled`}
          >
            <span>
              <i className={cx("a")} style={{ flexGrow: have.length }} />
              <i className={cx("b")} style={{ flexGrow: short.length }} />
              <i style={{ flexGrow: left.length }} />
            </span>
            <p>
              <b>
                <Num value={settled} />
              </b>{" "}
              of {asked} settled
              {said ? ` with ${said} ${said === 1 ? "answer" : "answers"}` : ""}
              {!!have.length && (
                <Tap
                  look="lnk"
                  onClick={() =>
                    document
                      .getElementById("fits")
                      ?.scrollIntoView({ behavior: "smooth", block: "start" })
                  }
                >
                  See the {have.length}
                </Tap>
              )}
            </p>
          </div>
        )}
        {!!tally.length && <h3>What they ask for</h3>}
        <ul className={cx("ledger")}>
          {tally.slice(0, every ? 60 : 8).map((x) => (
            <m.li layout="position" key={x.a.key} transition={spring}>
              <span
                className={cx("cnt")}
                style={vars({
                  "--w": `${Math.max(6, (x.n / Math.max(1, tally[0]!.n)) * 100)}%`,
                })}
              >
                <b>{x.a.name}</b>
                <em>{x.n}</em>
              </span>
              <Say a={x.a} v={val(s.me, t, x.a)} set={(v) => set(x.a, v)} />
            </m.li>
          ))}
        </ul>
        {tally.length > 8 && (
          <Tap look="moreb" onClick={() => setEvery(!every)}>
            {every ? "Fewer" : `${tally.length - 8} more`}
          </Tap>
        )}
        {foot}
      </div>
      <LayoutGroup>
        <div className={cx("lists")} id="fits">
          {!!near.length && (
            <section>
              <h3>Closest</h3>
              <div className={cx("grid")}>
                {near.map((f) => (
                  <div key={f.id}>{tile(f)}</div>
                ))}
              </div>
            </section>
          )}
          {Sec({
            k: "all",
            head: "Yes to everything we found",
            l: have,
          })}
          {Sec({ k: "ask", head: "Still a question or two", l: left })}
          {Sec({
            k: "short",
            head: work
              ? "They ask for more"
              : "They ask for something you don’t have",
            l: short,
          })}
          {Sec({ k: "silent", head: "They don’t say what they need", l: mute })}
          {also}
        </div>
      </LayoutGroup>
    </div>
  );
}
/** How many years each one wants, as they wrote it. One mark a job. */
const Spread = ({ l }: { l: number[] }) => {
  const ks = [...new Set(l)];
  return (
    <div className={cx("spread")} aria-hidden>
      {ks.map((k) => (
        <span key={k}>
          <i>
            {l
              .filter((x) => x === k)
              .map((_, i) => (
                <u key={i} />
              ))}
          </i>
          <b>{k}</b>
        </span>
      ))}
    </div>
  );
};

/* ---------- one opening: what they ask, beside what you have ---------- */
export function Asked({
  d,
  f,
  t,
  s,
  set,
  me,
  lit,
  light,
}: {
  d: Data;
  f: Find;
  t: Thing;
  s: State;
  set: Set_;
  me: (k: string, v: string) => void;
  lit: string;
  light: (k: string) => void;
}) {
  const st = R.stand(d, f, t, s.me),
    first = useRef(st.asks.filter((x) => x.is).map((x) => x.a.key)).current,
    [edit, setEdit] = useState(""),
    order = [
      ...st.asks.filter((x) => !x.a.soft),
      ...st.asks.filter((x) => x.a.soft),
    ];
  if (!st.asks.length) {
    return null;
  }
  return (
    <section className={cx("asked")}>
      <header>
        <h3>What they ask</h3>
        <Pips l={st.asks} />
      </header>
      {!!first.length && (
        <p className={cx("known")}>
          You’d already answered {first.length} of {st.asks.length}
        </p>
      )}
      <ul>
        {order.map(({ a, is }) => {
          const pk = R.proofKey(t, a.key),
            pv = s.me[pk] || "",
            can =
              is === "yes" &&
              (a.key === "years" ||
                a.key.startsWith("k-") ||
                a.key[0] === "q" ||
                (!a.key.startsWith("s-") &&
                  !["screen", "car", "hs"].includes(a.key))) &&
              f.kind === "job";
          return (
            <li
              key={a.key}
              className={cx((is || "un") + (lit === a.key ? " lit_" : ""))}
              onPointerEnter={() => light(a.key)}
              onPointerLeave={() => light("")}
            >
              <span className={cx("mk")}>
                {is === "yes" ? (
                  <Check size={15} weight="bold" />
                ) : is === "no" ? (
                  <X size={14} weight="bold" />
                ) : is === "short" ? (
                  <Minus size={14} weight="bold" />
                ) : null}
              </span>
              <div>
                {a.key[0] === "q" ? (
                  <q>{a.quote}</q>
                ) : (
                  <>
                    <b>
                      {a.name}
                      {a.soft && <small>nice to have</small>}
                    </b>
                    {a.quote ? (
                      <q>{a.quote}</q>
                    ) : (
                      <small className={cx("rd_")}>
                        {a.by === "them"
                          ? "Named in the posting"
                          : f.kind === "job"
                            ? "Our reading of the posting"
                            : "From their page"}
                      </small>
                    )}
                  </>
                )}
                {can &&
                  (edit === a.key ? (
                    <Blank
                      look="proof"
                      autoFocus
                      defaultValue={pv}
                      placeholder={
                        a.key === "years"
                          ? "Where, and doing what?"
                          : "Where did you do it?"
                      }
                      aria-label={`About ${a.name}`}
                      maxLength={160}
                      onBlur={(e) => {
                        me(pk, e.target.value.trim());
                        setEdit("");
                      }}
                      onKeyDown={(e) =>
                        e.key === "Enter" && e.currentTarget.blur()
                      }
                    />
                  ) : (
                    <Tap look="lnk pr" onClick={() => setEdit(a.key)}>
                      <PencilSimpleLine size={15} weight="bold" />
                      {pv || "Add a line about it"}
                    </Tap>
                  ))}
              </div>
              <Say a={a} v={val(s.me, t, a)} set={(v) => set(a, v)} />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** The application. It grows as you answer, and every part of it points back at what they asked. */
export function Draft({
  d,
  f,
  t,
  s,
  me,
  lit,
  light,
  copy,
  sent,
  later,
}: {
  d: Data;
  f: Find;
  t: Thing;
  s: State;
  me: (k: string, v: string) => void;
  lit: string;
  light: (k: string) => void;
  copy: (t: string, then?: string) => void;
  sent: () => void;
  later: ReactNode;
}) {
  const x = R.draft(d, f, t, s.me),
    ours = R.letter(x.bits),
    holes = ["your name", "your phone or email"].filter(
      (k) => !s.me[k]?.trim(),
    ),
    body = x.bits.slice(0, -1).filter((b) => b.key).length;
  return (
    <section className={cx("draft")}>
      <header>
        <h3>Your note to them</h3>
      </header>
      <div className={cx("paper")}>
        <p>
          {x.bits.slice(0, -1).map((b, i) => (
            <m.span
              key={(b.key || "") + i}
              className={cx(b.key ? "k" + (lit === b.key ? " lit_" : "") : "")}
              initial={
                b.key
                  ? { opacity: 0, backgroundColor: "var(--sky-blue-89)" }
                  : false
              }
              animate={{ opacity: 1, backgroundColor: "var(--sky-clear)" }}
              transition={{ duration: 0.9 }}
              onMouseEnter={() => b.key && light(b.key)}
              onMouseLeave={() => light("")}
            >
              {b.text}
            </m.span>
          ))}
          {"\n\nWhen could we talk?\n\n"}
        </p>
        <div className={cx("sig")}>
          {["your name", "your phone or email"].map((k) => (
            <Blank
              key={k}
              value={s.me[k] || ""}
              onChange={(e) => me(k, e.target.value)}
              placeholder={k[0]!.toUpperCase() + k.slice(1)}
              aria-label={k}
              maxLength={90}
              autoComplete="off"
            />
          ))}
        </div>
      </div>
      {!body && (
        <p className={cx("hint_")}>
          Say yes to something above and it goes in here.
        </p>
      )}
      {!!x.out.length && (
        <p className={cx("hint_")}>
          Left out:{" "}
          {x.out
            .map((a) =>
              a.key === "years"
                ? `they ask for ${a.name.replace(" of this work", "")}`
                : a.name.toLowerCase(),
            )
            .join(", ")}
          .
        </p>
      )}
      <div className={cx("acts")}>
        <a
          className={cx("btn")}
          href={f.link}
          target="_blank"
          rel="noreferrer"
          onClick={() => {
            if (body && !holes.length) {
              copy(ours, "Copied. Paste it into their form");
            }
            sent();
          }}
        >
          {body && !holes.length ? (
            <>
              <CopySimple size={20} weight="bold" />
              Copy and open their site
            </>
          ) : (
            <>
              Open their site
              <ArrowUpRight size={20} weight="bold" />
            </>
          )}
        </a>
        {later}
      </div>
    </section>
  );
}

/* ---------- what you've said, to carry anywhere ---------- */
export function Known({
  t,
  me,
  copy,
  go,
}: {
  t: Thing;
  me: R.Me;
  copy: (t: string, then?: string) => void;
  go: () => void;
}) {
  const l = R.known(me, t);
  if (!l.length) {
    return null;
  }
  return (
    <section className={cx("knownb")}>
      <h3>What it knows about you</h3>
      <ul>
        {l.map((x) => (
          <li key={x.key} className={cx(x.v)}>
            {x.v === "yes" ? (
              <Check size={15} weight="bold" />
            ) : (
              <X size={14} weight="bold" />
            )}
            <b>{x.name}</b>
            {x.line && <span>{x.line}</span>}
          </li>
        ))}
      </ul>
      <div className={cx("acts")}>
        <Tap
          look="btn"
          onClick={() => copy(R.profile(me, t), "Copied. Paste it to your AI")}
        >
          <CopySimple size={20} weight="bold" />
          Copy for your AI
        </Tap>
        <Tap look="btn soft" onClick={go}>
          Change an answer
        </Tap>
      </div>
      <p className={cx("hint_")}>
        It stays in this browser until you paste it.
      </p>
    </section>
  );
}
/** The one question worth asking today. */
export function One({
  d,
  t,
  s,
  day,
  set,
  go,
}: {
  d: Data;
  t: Thing;
  s: State;
  day: string;
  set: Set_;
  go: () => void;
}) {
  const one_ = t.track === "work" ? "job" : "opening",
    jobs = useAfter(d, t, s, day),
    l = useMemo(() => R.tally(d, jobs, t, s.me), [d, jobs, t, s.me]),
    q = R.question(l),
    fit = useMemo(
      () =>
        jobs.filter((f) => R.groupOf(R.stand(d, f, t, s.me)) === "all").length,
      [d, jobs, t, s.me],
    );
  if (!jobs.length) {
    return null;
  }
  return (
    <section className={cx("one")}>
      {q ? (
        <m.div
          className={cx("qcard")}
          key={q.a.key}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={spring}
        >
          <h2>{q.a.q}</h2>
          {q.a.key[0] === "q" && <q className={cx("theirs")}>{q.a.quote}</q>}
          <p>
            {q.n === 1
              ? `One of these ${one_}s asks`
              : `${q.n} of these ${one_}s ask`}
          </p>
          <Say a={q.a} v="" big set={(v) => set(q.a, v)} />
        </m.div>
      ) : null}
      {!!fit && (
        <Tap look="wlink" onClick={go}>
          <Check size={19} weight="bold" />
          <b>Yes to everything we found</b>
          <em>{fit}</em>
        </Tap>
      )}
    </section>
  );
}
