/** Four pages, four shapes. Jobs are places on a pay line, events are a week, money is "how much do you need", places to sell are a map. */
import { m } from "motion/react";
import type { KeyboardEvent, PointerEvent } from "react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import type { Data } from "../contract";
import { cx } from "../cx";
import { clock } from "../model/data";
import * as E from "../model/engine";
import type { Rec, Thing } from "../model/engine";
import * as L from "../model/lists";
import type { Fil } from "../model/lists";
import { vars } from "../paint";
import type { Tower } from "../sky/world";
import { Blank, Tap } from "../Tap";

import { Num, spring } from "./bits";
import { useLand } from "./land";
import { Glyph, say } from "./parts";
import {
  EventTile,
  Ink,
  JobTile,
  CREDITS,
  MoneyTile,
  PlaceTile,
  photoOf,
} from "./tiles";

import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  CaretRight,
  CopySimple,
  MapPin,
  Bot as Robot,
  X,
} from "@/icons";
import type { JobRow } from "@/intent/rows";

type P = {
  d: Data;
  ids: number[];
  fil: Fil;
  set: (f: Partial<Fil>) => void;
  on?: number;
  open: (i: number) => void;
  day: string;
  sm: boolean;
};

/* ---------- jobs ---------- */
/** Drag across the pay line. The buildings are the jobs, so what you light is what you get. */
export function Brush({
  towers,
  mid,
  ground,
  H,
  fil,
  set,
  unit,
  n,
}: {
  towers: Tower[];
  mid: number;
  ground: number;
  H: number;
  fil: Fil;
  set: (f: Partial<Fil>) => void;
  unit: L.Unit;
  n: number;
}) {
  const s = L.STEP[unit],
    from = useRef<number | null>(null),
    moved = useRef(false),
    ref = useRef<HTMLDivElement>(null);
  if (!towers.length || Number.isNaN(Number(towers[0]!.key))) {
    return null;
  }
  const X = (v: number) => {
      const k = Math.max(
          0,
          Math.min(towers.length - 1, Math.round((v - s.min) / s.by)),
        ),
        t = towers[k]!;
      return mid + t.x - t.w / 2;
    },
    right = mid + towers.at(-1)!.x + towers.at(-1)!.w / 2,
    left = X(s.min),
    on = fil.lo !== undefined || fil.hi !== undefined,
    lo = fil.lo ?? s.min,
    hi = fil.hi ?? s.max,
    x0 = X(lo),
    x1 = hi >= s.max ? right : X(hi) + towers[0]!.w;
  const at = (e: PointerEvent) => {
    const r = ref.current!.getBoundingClientRect(),
      k = Math.max(
        0,
        Math.min(
          towers.length - 1,
          Math.floor((e.clientX - r.left - left) / towers[0]!.w),
        ),
      );
    return s.min + k * s.by;
  };
  const put = (a: number, b: number) =>
    set({
      unit,
      lo: Math.min(a, b) <= s.min ? undefined : Math.min(a, b),
      hi: Math.max(a, b) >= s.max ? undefined : Math.max(a, b),
    });
  const grab = (which: "lo" | "hi") => ({
    onPointerDown: (e: PointerEvent) => {
      e.stopPropagation();
      from.current = which === "lo" ? hi : lo;
      moved.current = true;
      ref.current!.setPointerCapture(e.pointerId);
    },
    onKeyDown: (e: KeyboardEvent) => {
      const m =
        e.key === "ArrowRight" ? s.by : e.key === "ArrowLeft" ? -s.by : 0;
      if (m) {
        e.preventDefault();
        if (which === "lo") {
          put(Math.max(s.min, Math.min(hi, lo + m)), hi);
        } else {
          put(lo, Math.max(lo, Math.min(s.max, hi + m)));
        }
      }
    },
  });
  const money = (v: number) => (unit === "hour" ? `$${v}` : `$${v / 1000}K`),
    ticks =
      unit === "hour"
        ? [20, 30, 40, 50, 60, 70]
        : [50, 75, 100, 125, 150, 175, 200].map((x) => x * 1000);
  return (
    <div
      className={cx("brush")}
      ref={ref}
      onPointerDown={(e) => {
        from.current = at(e);
        moved.current = false;
        ref.current!.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (from.current === null) {
          return;
        }
        const v = at(e);
        if (v !== from.current) {
          moved.current = true;
        }
        if (moved.current) {
          put(from.current, v);
        }
      }}
      onPointerUp={(e) => {
        if (from.current !== null && !moved.current) {
          const v = at(e);
          put(v, s.max);
        }
        from.current = null;
      }}
      onPointerCancel={() => {
        from.current = null;
      }}
    >
      {on && (
        <m.i
          className={cx("lit")}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          style={{
            left: x0,
            width: Math.max(4, x1 - x0),
            top: 14,
            height: ground - 14,
          }}
        />
      )}
      {(["lo", "hi"] as const).map((w) => (
        <Tap
          key={w}
          look={"grip " + w}
          style={{ left: w === "lo" ? x0 : x1, top: 14, height: ground - 14 }}
          role="slider"
          aria-label={w === "lo" ? "Least pay" : "Most pay"}
          aria-valuemin={s.min}
          aria-valuemax={s.max}
          aria-valuenow={w === "lo" ? lo : hi}
          aria-valuetext={money(w === "lo" ? lo : hi)}
          {...grab(w)}
        >
          <i />
        </Tap>
      ))}
      {on && (
        <span
          className={cx("tagr")}
          style={{
            left: Math.max(90, Math.min(right - 90, (x0 + x1) / 2)),
            top: 78,
          }}
        >
          <b>
            {hi >= s.max
              ? `${money(lo)} and up`
              : lo <= s.min
                ? `Up to ${money(hi)}`
                : `${money(lo)} to ${money(hi)}`}
          </b>
          <em>{n.toLocaleString("en-US")}</em>
        </span>
      )}
      {ticks.map((v) => (
        <span
          key={v}
          className={cx("tick")}
          style={{
            left: X(v) + towers[0]!.w / 2,
            top: Math.min(H - 22, ground + 5),
          }}
        >
          {money(v)}
          {v === s.max ? "+" : ""}
        </span>
      ))}
    </div>
  );
}
/** One from each employer before a second from any, newest first. */
const spread = (d: Data, ids: number[]) => {
  const m = new Map<string, number>();
  return [...ids]
    .sort((a, b) => d.jobs[b]![17].localeCompare(d.jobs[a]![17]))
    .map((i) => {
      const k = (m.get(d.jobs[i]![1]) || 0) + 1;
      m.set(d.jobs[i]![1], k);
      return { i, k };
    })
    .sort((a, b) => a.k - b.k)
    .map((x) => x.i);
};
const More = ({ hit }: { hit: () => void }) => {
  const r = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = r.current;
    if (!el) {
      return;
    }
    const o = new IntersectionObserver(
      (x) => x.some((y) => y.isIntersecting) && hit(),
      { rootMargin: "700px" },
    );
    o.observe(el);
    return () => o.disconnect();
  }, [hit]);
  return <div ref={r} className={cx("more")} aria-hidden />;
};
export function Jobs({
  d,
  ids,
  fil,
  set,
  on,
  open,
  sm,
  mine,
}: P & { mine: { t: Thing; ids: number[] }[] }) {
  const towns = useMemo(() => {
      const m = new Map<string, number[]>();
      for (const i of ids) {
        const k = d.jobs[i]![2] || "Around here";
        const a = m.get(k);
        if (a) {
          a.push(i);
        } else {
          m.set(k, [i]);
        }
      }
      return [...m]
        .map(([town, x]) => ({ town, ids: spread(d, x) }))
        .sort((a, b) => b.ids.length - a.ids.length);
    }, [d, ids]),
    [n, setN] = useState(8),
    [many, setMany] = useState(48),
    few = sm ? 8 : 6,
    shelf = (l: number[], k = few) =>
      l
        .slice(0, k)
        .map((i) => (
          <JobTile key={i} d={d} i={i} on={on === i} open={() => open(i)} />
        ));
  const grow = useMemo(
    () => () => {
      setN((x) => x + 6);
      setMany((x) => x + 48);
    },
    [],
  );
  const one = towns.length === 1 || !!fil.town;
  if (one && towns[0]) {
    return (
      <div className={cx("city solo")}>
        <div className={cx("tpic")}>
          <Ink town={towns[0].town} />
          <h2>
            {towns[0].town}
            <small>{towns[0].ids.length.toLocaleString("en-US")}</small>
          </h2>
          {fil.town && (
            <Tap look="tback" onClick={() => set({ town: undefined })}>
              <ArrowLeft size={17} weight="bold" />
              Every town
            </Tap>
          )}
          {photoOf(towns[0].town) && <em>{photoOf(towns[0].town)!.by}</em>}
        </div>
        <div className={cx("grid")}>{shelf(towns[0].ids, many)}</div>
        {towns[0].ids.length > many && <More hit={grow} />}
      </div>
    );
  }
  return (
    <>
      {mine.map(({ t, ids: l }) => (
        <section className={cx("city yours")} key={t.id}>
          <div className={cx("tpic mineb")}>
            <Glyph t={t} s={54} />
            <h2>
              {t.name}
              <small>{l.length} fit</small>
            </h2>
          </div>
          <div className={cx("grid shelf")}>
            {l.slice(0, few).map((i) => (
              <JobTile
                key={i}
                d={d}
                i={i}
                on={on === i}
                open={() => open(i)}
                town
              />
            ))}
          </div>
        </section>
      ))}
      {towns.slice(0, n).map((x) => (
        <section className={cx("city")} key={x.town}>
          <Tap
            look="tpic"
            onClick={() =>
              set({ town: x.town === "Around here" ? undefined : x.town })
            }
          >
            <Ink town={x.town} />
            <h2>
              {x.town}
              <small>{x.ids.length.toLocaleString("en-US")}</small>
            </h2>
            {x.ids.length > few && x.town !== "Around here" && (
              <span className={cx("go")}>
                <ArrowRight size={19} weight="bold" />
              </span>
            )}
          </Tap>
          <div className={cx("grid shelf")}>{shelf(x.ids)}</div>
        </section>
      ))}
      {towns.length > n && <More hit={grow} />}
    </>
  );
}

/* ---------- events: the next seven days that have something ---------- */
export function Week({ d, ids, on, open, day, sm, fil, set }: P) {
  const byDay = useMemo(() => {
      const m = new Map<string, number[]>();
      for (const i of ids) {
        const k = d.events[i]![3],
          a = m.get(k);
        if (a) {
          a.push(i);
        } else {
          m.set(k, [i]);
        }
      }
      return [...m];
    }, [d, ids]),
    [at, setAt] = useState(0),
    [pick, setPick] = useState(0),
    [all, setAll] = useState<Record<string, boolean>>({});
  useEffect(() => {
    setAt(0);
    setPick(0);
  }, [ids]);
  const wk = byDay.slice(at, at + 7),
    dow = (x: string) =>
      x === day
        ? "Today"
        : new Date(x + "T12:00").toLocaleDateString("en-US", {
            weekday: sm ? "short" : "long",
          });
  const col = (x: string, l0: number[]) => {
    const l = [...l0].sort(
      (a, b) => Number(!d.events[a]![4]) - Number(!d.events[b]![4]),
    );
    const cap = sm ? 40 : 9,
      s = all[x] ? l : l.length > cap + 2 ? pickDay(d, l, cap) : l;
    return (
      <>
        <div className={cx("stack")}>
          {s.map((i) => (
            <EventTile key={i} d={d} i={i} on={on === i} open={() => open(i)} />
          ))}
        </div>
        {l.length > s.length && (
          <Tap look="moreb" onClick={() => setAll({ ...all, [x]: true })}>
            <ArrowDown size={16} weight="bold" />
            {l.length - s.length} more
          </Tap>
        )}
      </>
    );
  };
  if (!byDay.length) {
    return null;
  }
  return (
    <div className={cx("week")}>
      <div className={cx("wnav")}>
        <h3>
          {say(wk[0]![0])}
          {wk.length > 1 && ` to ${say(wk.at(-1)![0])}`}
        </h3>
        {(fil.from || fil.to) && (
          <Tap
            look="tool"
            onClick={() => set({ from: undefined, to: undefined })}
          >
            <X size={15} weight="bold" />
            Any day
          </Tap>
        )}
        <span className={cx("gap")} />
        <Tap
          look="tool ic"
          aria-label="Earlier"
          disabled={!at}
          onClick={() => {
            setAt(Math.max(0, at - 7));
            setPick(0);
          }}
        >
          <ArrowLeft size={19} weight="bold" />
        </Tap>
        <Tap
          look="tool ic"
          aria-label="Later"
          disabled={at + 7 >= byDay.length}
          onClick={() => {
            setAt(at + 7);
            setPick(0);
          }}
        >
          <ArrowRight size={19} weight="bold" />
        </Tap>
      </div>
      {sm ? (
        <>
          <div className={cx("dstrip")} role="group">
            {wk.map(([x, l], k) => (
              <Tap key={x} aria-pressed={pick === k} onClick={() => setPick(k)}>
                <small>{dow(x).slice(0, 5)}</small>
                <b>{Number(x.slice(8))}</b>
                <i style={{ opacity: Math.min(1, 0.25 + l.length / 30) }} />
              </Tap>
            ))}
          </div>
          {wk[pick] && (
            <m.div
              key={wk[pick][0]}
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              transition={spring}
            >
              {col(...wk[pick])}
            </m.div>
          )}
        </>
      ) : (
        <m.div
          className={cx("cols")}
          key={at}
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={spring}
        >
          {wk.map(([x, l], n) => (
            <section
              key={x}
              style={vars({ "--i": String(n) })}
              id={"d" + x}
              className={cx(x === day ? "now" : "")}
            >
              <header>
                <small>{dow(x)}</small>
                <b>{say(x).split(" ")[1]}</b>
                <em>{l.length}</em>
              </header>
              {col(x, l)}
            </section>
          ))}
        </m.div>
      )}
    </div>
  );
}
/** A full day, cut down: what happens once comes before what a library does every week. Still in order of the clock. */
const pickDay = (d: Data, l: number[], n: number) => {
  const seen = new Map<string, number>();
  return l
    .map((i) => {
      const h = d.events[i]![1],
        k = (seen.get(h) || 0) + 1;
      seen.set(h, k);
      return {
        i,
        v:
          k * 2 +
          ((d.events[i]![5] || []).includes("library") ? 5 : 0) +
          (d.events[i]![4] ? 0 : 2),
      };
    })
    .sort((a, b) => a.v - b.v)
    .slice(0, n)
    .map((x) => x.i)
    .sort((a, b) =>
      (d.events[a]![4] || "00").localeCompare(d.events[b]![4] || "00"),
    );
};

/* ---------- money: say what you need, see who goes that far ---------- */
export function Money({ d, ids, fil, set, on, open }: P) {
  const all = useMemo(
      () =>
        E.search(d, "program", fil.q || "", "2026-01-01").filter(
          (i) => ids.includes(i) || fil.need,
        ),
      [d, fil.q, fil.need, ids],
    ),
    said = useMemo(
      () => all.filter((i) => L.AMOUNTS[d.funding[i]!.id]),
      [all, d],
    ),
    mute = all.filter((i) => !L.AMOUNTS[d.funding[i]!.id]),
    need = fil.need,
    ref = useRef<HTMLDivElement>(null),
    drag = useRef(false);
  const list = useMemo(
      () =>
        [...said].sort((a, b) => {
          const x = L.AMOUNTS[d.funding[a]!.id]!,
            y = L.AMOUNTS[d.funding[b]!.id]!;
          return x.hi - y.hi || x.lo - y.lo;
        }),
      [said, d],
    ),
    move = (e: PointerEvent) => {
      const r = ref.current!.getBoundingClientRect();
      set({ need: L.unspot((e.clientX - r.left) / r.width) });
    },
    u = L.spot(need ?? 0) * 100;
  return (
    <div className={cx("money")}>
      <div className={cx("legend")}>
        {(Object.keys(L.DEAL) as L.Deal[]).map((k) => (
          <span key={k}>
            <i style={{ background: L.DEAL[k].color }} />
            {L.DEAL[k].name}
          </span>
        ))}
      </div>
      <div className={cx("reach")}>
        <div
          className={cx("axis")}
          ref={ref}
          onPointerDown={(e) => {
            drag.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            move(e);
          }}
          onPointerMove={(e) => drag.current && move(e)}
          onPointerUp={() => {
            drag.current = false;
          }}
          onPointerCancel={() => {
            drag.current = false;
          }}
        >
          {[1e3, 1e4, 1e5, 1e6].map((n) => (
            <span key={n} style={{ left: `${L.spot(n) * 100}%` }}>
              {L.cash(n)}
            </span>
          ))}
          <Tap
            look="knob"
            style={{ left: `${need ? u : 0}%` }}
            role="slider"
            aria-label="How much you need"
            aria-valuemin={500}
            aria-valuemax={3000000}
            aria-valuenow={need ?? 500}
            onKeyDown={(e) => {
              const s =
                e.key === "ArrowRight"
                  ? 0.02
                  : e.key === "ArrowLeft"
                    ? -0.02
                    : 0;
              if (s) {
                e.preventDefault();
                set({ need: L.unspot(L.spot(need ?? 500) + s) });
              }
            }}
          >
            <i />
          </Tap>
        </div>
        {need && <i className={cx("needle")} style={{ left: `${u}%` }} />}
        <ul>
          {list.map((i, at) => {
            const f = d.funding[i]!,
              a = L.AMOUNTS[f.id]!,
              x0 = L.spot(a.lo) * 100,
              x1 = L.spot(a.hi) * 100,
              ok = !need || L.covers(a, need);
            return (
              <li key={f.id} className={cx(ok ? "" : "far")}>
                <Tap
                  aria-pressed={on === i}
                  onClick={() => open(i)}
                  style={vars({
                    "--k": L.DEAL[L.dealOf(f)].color,
                    "--i": String(Math.min(at, 14)),
                    "--a": `${x0}%`,
                    "--b": `${100 - x1}%`,
                  })}
                >
                  <i className={cx(a.lo ? "" : "soft")} />
                  <span>
                    <b>{f.name}</b>
                    <em>
                      {a.lo
                        ? `${L.cash(a.lo)} to ${L.cash(a.hi)}`
                        : `up to ${L.cash(a.hi)}`}
                      {f.date
                        ? `, ${f.when
                            .replace(/^apply by \w+, /, "by ")
                            .replace(/^opens \w+, /, "opens ")
                            .replace(/, \d{4}$/, "")}`
                        : ""}
                    </em>
                  </span>
                </Tap>
              </li>
            );
          })}
        </ul>
      </div>
      {!!mute.length && (
        <section>
          <h3>These don’t say how much</h3>
          <div className={cx("grid")}>
            {mute.map((i) => (
              <MoneyTile
                key={i}
                d={d}
                i={i}
                on={on === i}
                open={() => open(i)}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
export const Need = ({
  fil,
  set,
  n,
  count,
}: {
  fil: Fil;
  set: (f: Partial<Fil>) => void;
  n: number;
  /** How many there are, until an amount says how many go that far. */
  count: ReactNode;
}) => (
  <div className={cx("need")}>
    <h1>
      <label htmlFor="need">How much do you need?</label>
    </h1>
    <div className={cx("amt")}>
      {fil.need ? (
        <Num
          value={fil.need}
          format={{
            style: "currency",
            currency: "USD",
            maximumFractionDigits: 0,
          }}
        />
      ) : (
        <span className={cx("ghosty")} aria-hidden>
          $0
        </span>
      )}
      <Blank
        id="need"
        inputMode="numeric"
        value=""
        placeholder=""
        aria-label="How much do you need, in dollars"
        onChange={(e) => {
          const v = Number(e.target.value.replace(/\D/g, ""));
          if (Number.isFinite(v)) {
            set({
              need:
                Number(String(fil.need ?? "") + v).valueOf() > 5e6
                  ? v
                  : Number(String(fil.need ?? "") + String(v)),
            });
          }
        }}
        onKeyDown={(e) => {
          if (e.key === "Backspace") {
            e.preventDefault();
            const s = String(fil.need ?? "").slice(0, -1);
            set({ need: s ? Number(s) : undefined });
          }
        }}
      />
    </div>
    {fil.need ? (
      <p>
        {n} {n === 1 ? "goes" : "go"} that far
      </p>
    ) : (
      count
    )}
    {!!fil.need && (
      <Tap
        look="rnd"
        aria-label="Clear the amount"
        onClick={() => set({ need: undefined })}
      >
        <X size={18} weight="bold" />
      </Tap>
    )}
  </div>
);

/* ---------- places to sell: the map is the page ---------- */
export function Map_({
  d,
  ids,
  fil,
  set,
  hover,
}: {
  d: Data;
  ids: number[];
  fil: Fil;
  set: (f: Partial<Fil>) => void;
  hover: string | null;
}) {
  const land = useLand();
  const pins = useMemo(() => {
    const m = new Map<string, { n: number; yes: number }>();
    for (const i of ids) {
      const p = d.places[i]!,
        t = p.towns[0] ?? "",
        a = m.get(t) || { n: 0, yes: 0 };
      a.n++;
      if (p.status === "taking") {
        a.yes++;
      }
      m.set(t, a);
    }
    return [...m]
      .map(([t, v]) => ({ t, ...v, at: land?.towns.get(t) }))
      .filter((x) => x.at)
      .sort((a, b) => a.n - b.n);
  }, [d, ids, land]);
  const used: [number, number, number, number][] = [],
    label = new Set<string>();
  for (const p of [...pins].sort((a, b) => b.n - a.n)) {
    const w = p.t.length * 17 + 20,
      b: [number, number, number, number] = [
        p.at![0] + 18,
        p.at![1] - 20,
        p.at![0] + 18 + w,
        p.at![1] + 20,
      ];
    if (
      used.some((u) => b[0] < u[2] && b[2] > u[0] && b[1] < u[3] && b[3] > u[1])
    ) {
      continue;
    }
    used.push(b);
    label.add(p.t);
  }
  if (!land) {
    return null;
  }
  return (
    <>
      <small className={cx("osm")}>© OpenStreetMap contributors</small>
      <svg
        className={cx("map")}
        viewBox={`-20 -20 ${land.w + 60} ${land.h + 40}`}
        preserveAspectRatio="xMidYMid meet"
        role="group"
        aria-label="Places to sell across Western New York"
      >
        <path
          className={cx("land")}
          d={land.dots.map(([x, y]) => `M${x} ${y}h0`).join("")}
        />
        {pins.map((p, at) => {
          const on = fil.town === p.t || hover === p.t,
            r = 13 + Math.sqrt(p.n) * 6;
          return (
            <g
              key={p.t}
              className={cx(
                "pin" +
                  (on ? " on" : "") +
                  (p.yes ? " yes" : "") +
                  (fil.town && !on ? " dim" : ""),
              )}
              transform={`translate(${p.at![0]} ${p.at![1]})`}
              role="button"
              tabIndex={0}
              aria-pressed={fil.town === p.t}
              aria-label={`${p.t}, ${p.n}`}
              onClick={() => set({ town: fil.town === p.t ? undefined : p.t })}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  set({ town: fil.town === p.t ? undefined : p.t });
                }
              }}
            >
              <g className={cx("up_")} style={vars({ "--i": String(at) })}>
                <circle className={cx("hit")} r={Math.max(34, r + 8)} />
                <circle className={cx("halo")} r={r + 10} />
                <circle className={cx("core")} r={r} />
                {p.n > 1 && (
                  <text className={cx("n")} y="8">
                    {p.n}
                  </text>
                )}
                {(label.has(p.t) || on) && (
                  <text className={cx("nm")} x={r + 9} y="9">
                    {p.t}
                  </text>
                )}
              </g>
            </g>
          );
        })}
      </svg>
    </>
  );
}
export function Places({
  d,
  ids,
  on,
  open,
  hover,
}: P & { hover: (t: string | null) => void }) {
  const now = ids.filter((i) => d.places[i]!.status === "taking"),
    later = ids.filter((i) => /later|not-now/.test(d.places[i]!.status)),
    ask = ids.filter((i) => d.places[i]!.status === "doesnt-say"),
    g = (l: number[]) => (
      <div className={cx("grid")}>
        {l.map((i) => (
          <PlaceTile
            key={i}
            d={d}
            i={i}
            on={on === i}
            open={() => open(i)}
            hover={hover}
            sorted
          />
        ))}
      </div>
    );
  return (
    <>
      {!!now.length && (
        <>
          <h3>Taking makers now</h3>
          {g(now)}
        </>
      )}
      {!!later.length && (
        <>
          <h3 className={cx("sp")}>Not yet</h3>
          {g(later)}
        </>
      )}
      {!!ask.length && (
        <>
          <h3 className={cx("sp")}>Doesn’t say if it’s taking makers</h3>
          {g(ask)}
        </>
      )}
    </>
  );
}

/* ---------- the strip under every list: the box, and the same list as a call ---------- */
export function Strip({
  k,
  fil,
  d,
  copy,
  mid,
  watch,
}: {
  mid?: ReactNode;
  watch?: { on: boolean; hit: () => void };
  k: Rec;
  fil: Fil;
  d: Data;
  copy: (t: string, then?: string) => void;
}) {
  const c = L.callFor(k, fil, d);
  return (
    <footer className={cx("strip")}>
      {mid}
      {watch && (
        <Tap look="wbtn" aria-pressed={watch.on} onClick={watch.hit}>
          {watch.on ? "Watching" : "Watch"}
        </Tap>
      )}
      <Tap
        look="callb"
        aria-label="Copy for your AI"
        onClick={() => copy(L.paste(c), "Copied. Paste it to your AI")}
      >
        <Robot size={20} weight="fill" />
        <CopySimple size={17} weight="bold" />
      </Tap>
    </footer>
  );
}
/** Everything we tried to read, and what didn't work. */
export function Trust({ k, d }: { k: Rec; d: Data }) {
  const s = d.employers,
    paid = d.jobs.filter((j: JobRow) => j[3]).length;
  if (k === "program" || k === "place") {
    const l = k === "program" ? d.funding : d.places,
      days = l
        .map((x) => x.checked)
        .filter(Boolean)
        .sort();
    return (
      <div className={cx("trust")}>
        <h2>Read from their own pages</h2>
        <p>
          All {l.length} were read between {say(days[0] ?? d.read)} and{" "}
          {say(days.at(-1) ?? d.read)}.{" "}
          {k === "place"
            ? `${d.places.filter((x) => x.status === "doesnt-say").length} don’t say whether they’re taking makers, so we say that too.`
            : `${d.funding.filter((x) => !L.AMOUNTS[x.id]).length} have no amount we could read, so we don’t guess.`}
        </p>
        <ul className={cx("srcs")}>
          {l.map((x) => (
            <li key={x.id}>
              <b>{x.name}</b>
              <time>{say(x.checked)}</time>
            </li>
          ))}
        </ul>
      </div>
    );
  }
  if (k === "event") {
    return (
      <div className={cx("trust")}>
        <h2>From each organizer’s own page</h2>
        <p>
          {d.events.length.toLocaleString("en-US")} dates from{" "}
          {new Set(d.events.map((e) => e[1])).size.toLocaleString("en-US")}{" "}
          organizers, read from their own pages and calendars. Check theirs
          before you go.
        </p>
      </div>
    );
  }
  return (
    <div className={cx("trust")}>
      <h2>
        {s.bad.length
          ? `${s.of - s.bad.length} of ${s.of} places loaded`
          : `All ${s.of} places loaded`}
      </h2>
      <div className={cx("grid9")} aria-hidden>
        {Array.from({ length: Math.min(s.of, 280) }, (_, i) => (
          <i key={i} className={cx(i < s.bad.length ? "no" : "")} />
        ))}
      </div>
      <p>
        {`Each employer’s own careers page, read ${say(d.read)}. ${paid.toLocaleString("en-US")} of ${d.jobs.length.toLocaleString("en-US")} jobs post their pay. We never estimate the rest.`}
      </p>
      {!!s.bad.length && (
        <>
          <h4>Couldn’t read these</h4>
          <p>They may well be hiring. Check their own site.</p>
          <ul className={cx("srcs")}>
            {s.bad.map((x) => (
              <li key={x.n}>
                <b>{x.n}</b>
                <time>
                  {x.last ? `last read ${say(x.last)}` : "not read yet"}
                </time>
              </li>
            ))}
          </ul>
        </>
      )}
      {k === "job" && (
        <>
          <h4>Town photos</h4>
          <ul className={cx("srcs")}>
            {CREDITS.map(([t, by]) => (
              <li key={t}>
                <b>{t}</b>
                <time>{by}</time>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
export const Chev = CaretRight,
  Pin = MapPin,
  hourOf = clock;
export type Kids = ReactNode;
