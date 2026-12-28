import { AnimatePresence, m } from "motion/react";
import { useMemo, useState } from "react";

import type { Data } from "../contract";
import { cx } from "../cx";
import * as E from "../model/engine";
import type { Find, Kind, State, Thing } from "../model/engine";
import { Tap } from "../Tap";

import { Num, spring } from "./bits";
import { FindTile } from "./tiles";

const HEADS: [Kind, string][] = [
  ["post", "Hiring"],
  ["step", "To do"],
  ["buyer", "Might want one"],
  ["sell", "Places to sell"],
  ["job", "Jobs"],
  ["money", "Funding"],
  ["room", "Meet people"],
  ["tech", "New this month"],
  ["price", "What it’s worth"],
];
const FIRST = 12;
/** Everything open for one thing, and behind the last button, what isn't yet and what stands in the way. */
export function Openings({
  d,
  t,
  s,
  day,
  open,
  on,
  without = [],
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
}) {
  const [all, can] = useMemo(() => {
      const shown = (f: Find) => !without.includes(f.kind);
      return [E.all(d, t, day).filter(shown), E.open(d, t, day).filter(shown)];
    }, [d, t, day, without]),
    ids = new Set(can.map((f) => f.id)),
    shut = all.filter((f) => E.missing(t, f).length && !ids.has(f.id)),
    kinds = HEADS.filter(([k]) => can.some((f) => f.kind === k)),
    [picked, setPicked] = useState<Kind | "all" | "shut">("all"),
    [many, setMany] = useState(FIRST),
    // A kind can empty out while it's picked.
    k = picked === "shut" || kinds.some(([x]) => x === picked) ? picked : "all",
    list =
      k === "shut"
        ? shut
        : k === "all"
          ? [...can].sort(
              (a, b) =>
                Number(!!b.src.claude) - Number(!!a.src.claude) ||
                Number(!!b.near) - Number(!!a.near) ||
                Number(!!a.far) - Number(!!b.far),
            )
          : can.filter((f) => f.kind === k),
    pick = (x: typeof picked) => {
      setPicked(x);
      setMany(FIRST);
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
      {(kinds.length > 1 || !!shut.length) && (
        <div className={cx("tw")} role="group" aria-label="Show">
          <Tap aria-pressed={k === "all"} onClick={() => pick("all")}>
            All
          </Tap>
          {kinds.length > 1 &&
            kinds.map(([x, l]) => (
              <Tap key={x} aria-pressed={k === x} onClick={() => pick(x)}>
                {l}
              </Tap>
            ))}
          {!!shut.length && (
            <Tap aria-pressed={k === "shut"} onClick={() => pick("shut")}>
              Not yet<em>{shut.length}</em>
            </Tap>
          )}
        </div>
      )}
      <div className={cx("grid")}>
        <AnimatePresence mode="popLayout">
          {list.slice(0, many).map((f, i) => {
            const o = s.out[E.key(t, f)];
            return (
              <m.div
                key={f.id}
                layout="position"
                initial={{ opacity: 0, y: 14 }}
                animate={{
                  opacity: 1,
                  y: 0,
                  transition: { ...spring, delay: Math.min(i, 8) * 0.035 },
                }}
                exit={{ opacity: 0, transition: { duration: 0.1 } }}
                transition={spring}
              >
                <FindTile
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
                      <em className={cx("tag")}>
                        {o.st === "yes"
                          ? "Yes"
                          : o.st === "no"
                            ? "Not now"
                            : o.st === "given"
                              ? "Handed over"
                              : "Out there"}
                      </em>
                    ) : undefined
                  }
                />
              </m.div>
            );
          })}
        </AnimatePresence>
      </div>
      {list.length > many && (
        <Tap look="moreb" onClick={() => setMany(many + 24)}>
          {list.length - many} more
        </Tap>
      )}
    </section>
  );
}
