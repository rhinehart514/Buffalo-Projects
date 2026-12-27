import { useMemo, useState } from "react";

import type { Data } from "../contract";
import { cx } from "../cx";
import * as E from "../model/engine";
import type { Find, Kind, State, Thing } from "../model/engine";
import { Tap } from "../Tap";

import { FindTile } from "./tiles";

const HEADS: [Kind, string][] = [
  ["post", "Hiring"],
  ["step", "Do first"],
  ["buyer", "Might want one"],
  ["sell", "Places to sell"],
  ["job", "Jobs"],
  ["money", "Money"],
  ["room", "Rooms to be in"],
  ["tech", "New this month"],
  ["price", "What it’s worth"],
];
/** Everything open for one thing, then everything that isn't yet and what stands in the way. */
export function Openings({
  d,
  t,
  s,
  day,
  open,
}: {
  d: Data;
  t: Thing;
  s: State;
  day: string;
  open: (f: Find) => void;
}) {
  const all = useMemo(() => E.all(d, t, day), [d, t, day]),
    can = useMemo(() => E.open(d, t, day), [d, t, day]),
    ids = new Set(can.map((f) => f.id)),
    shut = all.filter((f) => E.missing(t, f).length && !ids.has(f.id)),
    kinds = HEADS.filter(([k]) => can.some((f) => f.kind === k)),
    [k, setK] = useState<Kind | "shut">(kinds[0]?.[0] || "shut"),
    list = k === "shut" ? shut : can.filter((f) => f.kind === k);
  if (!can.length && !shut.length) {
    return (
      <div className={cx("ops")}>
        <p className={cx("none_")}>
          {t.kin
            ? "Nothing open for this right now. It keeps looking."
            : "Pick the closest kind under Next, and what’s open for it shows up here."}
        </p>
      </div>
    );
  }
  return (
    <div className={cx("ops")}>
      <div className={cx("tw")} role="group">
        {kinds.map(([x, l]) => (
          <Tap key={x} aria-pressed={k === x} onClick={() => setK(x)}>
            {l}
            <em>{can.filter((f) => f.kind === x).length}</em>
          </Tap>
        ))}
        {!!shut.length && (
          <Tap aria-pressed={k === "shut"} onClick={() => setK("shut")}>
            Not yet<em>{shut.length}</em>
          </Tap>
        )}
      </div>
      <div className={cx("grid")}>
        {list.map((f) => {
          const o = s.out[E.key(t, f)];
          return (
            <FindTile
              key={f.id}
              d={d}
              f={f}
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
          );
        })}
      </div>
    </div>
  );
}
