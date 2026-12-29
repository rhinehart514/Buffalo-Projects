import { AnimatePresence, m } from "motion/react";
import { useMemo, useState, type ReactNode } from "react";

import type { Data } from "../contract";
import { cx } from "../cx";
import * as E from "../model/engine";
import type { Find, Kind, State, Thing } from "../model/engine";
import { Tap } from "../Tap";

import { Num, spring } from "./bits";
import { dayOf, Dates } from "./Dates";
import { FindTile } from "./tiles";

/** What somebody with a thing on the go asks next, in the order they ask it. */
const QUESTIONS: [Kind, string][] = [
  ["post", "Where do I post it?"],
  ["step", "What papers do I need?"],
  ["buyer", "Who might want one?"],
  ["sell", "Where can I sell it?"],
  ["job", "Who’s hiring?"],
  ["money", "Who’d fund it?"],
  ["room", "Who can I meet?"],
  ["tech", "What’s new to use?"],
  ["price", "What’s it worth?"],
];
const BECAME = {
  yes: "Yes",
  no: "Not now",
  given: "Handed over",
  sent: "Sent",
};
/** How many dated ones, and how many without a day, before anybody asks. */
const SOON = 6,
  ANY_DAY = 6,
  FIRST = 12;

/**
 * What’s open for one thing. Unasked, it is the days ahead in order, then
 * what takes people any day. Asking a question answers it in the same place;
 * the last one says what isn’t open yet and what stands in the way.
 */
export function Openings({
  d,
  t,
  s,
  day,
  open,
  on,
  without = [],
  narrow,
}: {
  d: Data;
  t: Thing;
  s: State;
  day: string;
  open: (f: Find) => void;
  /** The one that's open beside the list. */
  on?: string;
  /** Kinds the page already shows another way. */
  without?: Kind[];
  /** Their own words for which ones, to change in place. */
  narrow?: ReactNode;
}) {
  const [all, can] = useMemo(() => {
      const shown = (f: Find) => !without.includes(f.kind);
      return [E.all(d, t, day).filter(shown), E.open(d, t, day).filter(shown)];
    }, [d, t, day, without]),
    ids = new Set(can.map((f) => f.id)),
    shut = all.filter((f) => E.missing(t, f).length && !ids.has(f.id)),
    asks = QUESTIONS.flatMap(([k, q]) => {
      const n = can.filter((f) => f.kind === k).length;
      const said = k === "sell" && t.kin === "music" ? "Where can we play?" : q;
      return n ? [{ k, n, q: said }] : [];
    }),
    [picked, setPicked] = useState<Kind | "shut" | null>(null),
    [many, setMany] = useState(FIRST),
    // A kind can empty out while it's picked.
    k = picked === "shut" || asks.some((x) => x.k === picked) ? picked : null,
    ahead = can
      .filter((f) => dayOf(f) >= day)
      .sort((a, b) => dayOf(a).localeCompare(dayOf(b))),
    soon = ahead.slice(0, SOON),
    anyDay = can
      .filter((f) => !dayOf(f))
      .sort(
        (a, b) =>
          Number(!!b.src.claude) - Number(!!a.src.claude) ||
          Number(!!b.near) - Number(!!a.near) ||
          Number(!!a.far) - Number(!!b.far),
      ),
    list = k === "shut" ? shut : can.filter((f) => f.kind === k),
    pick = (x: Kind | "shut") => {
      setPicked(k === x ? null : x);
      setMany(FIRST);
    },
    tile = (f: Find, undated = false) => {
      const o = s.out[E.key(t, f)];
      return (
        <FindTile
          undated={undated}
          d={d}
          f={f}
          on={on === f.id}
          open={() => open(f)}
          tag={
            k === "shut" ? (
              <em className={cx("tag lock")}>
                Needs {E.needNames(d, t, f).join(" and ").toLowerCase()}
              </em>
            ) : o ? (
              <em className={cx("tag")}>{BECAME[o.st]}</em>
            ) : undefined
          }
        />
      );
    };
  if (!can.length && !shut.length) {
    return null;
  }
  return (
    <section className={cx("ops")}>
      <h3>
        Open to you now{" "}
        <em className={cx("big_")}>
          <Num value={can.length} />
        </em>
      </h3>
      {narrow && <div className={cx("narrow_")}>{narrow}</div>}
      <div className={cx("asks_")} role="group" aria-label="Ask about it">
        {asks.length > 1 &&
          asks.map((x) => (
            <Tap key={x.k} aria-pressed={k === x.k} onClick={() => pick(x.k)}>
              {x.q}
              <em>{x.n}</em>
            </Tap>
          ))}
        {!!shut.length && (
          <Tap aria-pressed={k === "shut"} onClick={() => pick("shut")}>
            What’s not open to me yet?
            <em>{shut.length}</em>
          </Tap>
        )}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <m.div
          key={k ?? "ahead"}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, transition: { duration: 0.08 } }}
          transition={spring}
        >
          {k ? (
            <>
              <div className={cx("grid")}>
                {list.slice(0, many).map((f) => (
                  <div key={f.id}>{tile(f)}</div>
                ))}
              </div>
              {list.length > many && (
                <Tap look="moreb" onClick={() => setMany(many + 24)}>
                  {list.length - many} more
                </Tap>
              )}
            </>
          ) : (
            <>
              {!!soon.length && (
                <Dates
                  day={day}
                  list={soon.map((f) => ({
                    key: f.id,
                    at: dayOf(f),
                    tile: tile(f, true),
                  }))}
                />
              )}
              {!!anyDay.length && (
                <>
                  {!!soon.length && <h4>Any day</h4>}
                  <div className={cx("grid")}>
                    {anyDay.slice(0, ANY_DAY).map((f) => (
                      <div key={f.id}>{tile(f)}</div>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
        </m.div>
      </AnimatePresence>
    </section>
  );
}
