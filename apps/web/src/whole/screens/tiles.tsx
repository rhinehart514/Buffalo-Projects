/** One shape for each kind of thing. A job leads with its pay, an event with its hour, money with its amount, a place with where it is. */
import {
  m,
  useMotionValue,
  useTransform,
  animate,
  type MotionValue,
} from "motion/react";
import { useMemo, type ReactNode } from "react";

import type { Data } from "../contract";
import { cx } from "../cx";
import { clock } from "../model/data";
import * as E from "../model/engine";
import type { Find, Rec, Thing } from "../model/engine";
import * as L from "../model/lists";
import { vars } from "../paint";
import { Tap } from "../Tap";

import { spring } from "./bits";
import MAP from "./map.json";
import { Glyph, LOOK, days, long, plural, say } from "./parts";
import { JobPips } from "./work";

import {
  ArrowUpRight,
  Check,
  Clock,
  GraduationCap,
  IdentificationCard,
  MapPin,
  Moon,
  Bot as Robot,
  SunHorizon,
  Sun,
} from "@/icons";

/* ---------- pictures: a licensed photo of the town, or where it is on the map ---------- */
const PHOTO = new Map<string, [string, string]>(
  Object.entries({
    Buffalo: ["buffalo", "Andre Carrotflower, CC BY-SA 4.0"],
    "East Aurora": ["east-aurora", "Dougtone, CC BY-SA 2.0"],
    Hamburg: ["hamburg", "Doug Kerr, CC BY-SA 2.0"],
    Lackawanna: ["lackawanna", "Jayu, CC BY-SA 2.0"],
    Lockport: ["lockport", "GullyWalker, CC BY-SA 4.0"],
    "Niagara Falls": [
      "niagara-falls",
      "The Cosmonaut, edited by Wilfredor, CC BY-SA 2.5 CA",
    ],
    "Orchard Park": ["orchard-park", "Andre Carrotflower, CC BY-SA 4.0"],
    Tonawanda: ["tonawanda", "Andre Carrotflower, CC BY-SA 4.0"],
    "West Seneca": ["west-seneca", "Andre Carrotflower, CC BY-SA 4.0"],
    Williamsville: ["williamsville", "Andre Carrotflower, CC BY-SA 4.0"],
  }),
);
export const photoOf = (town?: string): { src: string; by: string } | null => {
  const p = town ? PHOTO.get(town) : undefined;
  return p ? { src: `/places/${p[0]}.jpg`, by: p[1] } : null;
};
export const CREDITS: [string, string][] = [...PHOTO].map(([t, p]) => [
  t,
  p[1],
]);
const TOWNS = new Map(
  Object.entries({
    ...MAP.towns,
    Snyder: [548, 319],
    "Niagara University": [407, 193],
    Getzville: [562, 280],
  }).map(([town, [x = 0, y = 0]]): [string, [number, number]] => [
    town,
    [x, y],
  ]),
);
export const townAt = (t?: string): [number, number] | null =>
  (t && TOWNS.get(t)) || null;
export const MW = MAP.w,
  MH = MAP.h,
  LAND = (MAP.dots as [number, number][])
    .map(([x, y]) => `M${x} ${y}h0`)
    .join("");
const near = new Map<string, string>();
/** The land around one town, in dots, with the town lit. */
export function Spot({ town }: { town: string }) {
  const at = townAt(town);
  if (!at) {
    return null;
  }
  const W = 300,
    H = 230,
    x0 = at[0] - W / 2,
    y0 = at[1] - H / 2;
  let p = near.get(town);
  if (!p) {
    p = (MAP.dots as [number, number][])
      .filter(
        ([x, y]) =>
          x > x0 - 9 && x < x0 + W + 9 && y > y0 - 9 && y < y0 + H + 9,
      )
      .map(([x, y]) => `M${x} ${y}h0`)
      .join("");
    near.set(town, p);
  }
  return (
    <svg
      className={cx("spot")}
      viewBox={`${x0} ${y0} ${W} ${H}`}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden
    >
      <path d={p} />
      <circle cx={at[0]} cy={at[1]} r="17" />
      <circle cx={at[0]} cy={at[1]} r="6" />
    </svg>
  );
}
/** A photo printed in our blue. It turns to full colour when you point at it, or as far as `u` says. */
export function Ink({
  town,
  u,
  tall,
}: {
  town?: string;
  u?: MotionValue<number>;
  tall?: boolean;
}) {
  const p = photoOf(town);
  return p ? (
    <span className={cx("ink" + (tall ? " tall" : ""))}>
      <img src={p.src} alt="" loading="lazy" draggable={false} />
      <m.img
        className={cx("full")}
        src={p.src}
        alt=""
        loading="lazy"
        draggable={false}
        style={u ? { opacity: u } : undefined}
      />
    </span>
  ) : town && townAt(town) ? (
    <span className={cx("ink dotted")}>
      <Spot town={town} />
    </span>
  ) : (
    <span className={cx("ink flat")} />
  );
}

/* ---------- tiles ---------- */
const LICN = new Map<string, string>(
  Object.entries({
    drivers_license: "Driver’s license",
    cdl: "CDL",
    bls: "BLS card",
    cpr: "CPR card",
    cna: "CNA",
    lpn: "LPN",
    rn: "RN",
    teaching_certification: "Teaching certificate",
    security_guard: "Guard license",
    hha: "HHA",
    pharmacy_technician: "Pharmacy tech",
    insurance_license: "Insurance license",
    emt: "EMT",
  }),
);
type TP = {
  d: Data;
  i: number;
  on?: boolean;
  open: () => void;
  tag?: ReactNode;
};
export function JobTile({
  d,
  i,
  on,
  open,
  tag,
  town,
}: TP & { town?: boolean }) {
  const j = d.jobs[i]!,
    night = (j[9] || []).includes("night"),
    hrs = L.hoursOf(j),
    lic = (j[7] || []).map((x: string) => LICN.get(x)).filter(Boolean)[0],
    m = d.marks[j[1]];
  return (
    <Tap look="t tj" aria-pressed={on} onClick={open}>
      {tag}
      {j[3] ? (
        <b className={cx("pay")}>
          {j[3][0]}
          <i>{j[3][1]}</i>
        </b>
      ) : (
        <b className={cx("pay no")}>Pay not posted</b>
      )}
      <span className={cx("ti")}>{j[0]}</span>
      <span className={cx("fx")}>
        {hrs && (
          <span>
            {night ? (
              <Moon size={15} weight="fill" />
            ) : (
              <Clock size={15} weight="bold" />
            )}
            {hrs}
          </span>
        )}
        {j[6] === "not_required" && (
          <span>
            <GraduationCap size={16} weight="fill" />
            No degree
          </span>
        )}
        {lic && (
          <span>
            <IdentificationCard size={16} weight="fill" />
            {lic}
          </span>
        )}
      </span>
      <span className={cx("by")}>
        {m && <img src={m} alt="" loading="lazy" />}
        <span>
          {j[1]}
          {town && j[2] ? `, ${j[2]}` : ""}
        </span>
        {j[17] >= d.read && <i className={cx("new")}>New</i>}
      </span>
      <JobPips d={d} i={i} />
    </Tap>
  );
}
export const part = (t: string) =>
  !t
    ? "any"
    : Number(t.slice(0, 2)) < 12
      ? "am"
      : Number(t.slice(0, 2)) < 17
        ? "pm"
        : "eve";
export function EventTile({
  d,
  i,
  on,
  open,
  dated,
  tag,
}: TP & { dated?: boolean }) {
  const e = d.events[i]!,
    p = part(e[4]);
  return (
    <Tap look={"t te " + p} aria-pressed={on} onClick={open}>
      {tag}
      <b className={cx("hr")}>
        {dated ? say(e[3]) : e[4] ? clock(e[4]) : "Time not given"}
        {dated && e[4] && <i>{clock(e[4])}</i>}
      </b>
      <span className={cx("ti")}>{e[0]}</span>
      <span className={cx("by")}>
        <span>{e[2] || e[1]}</span>
      </span>
    </Tap>
  );
}
export function MoneyTile({ d, i, on, open, tag }: TP) {
  const f = d.funding[i]!,
    a = L.AMOUNTS[f.id],
    k = L.DEAL[L.dealOf(f)];
  return (
    <Tap
      look="t tm"
      aria-pressed={on}
      onClick={open}
      style={vars({ "--k": k.color })}
    >
      {tag}
      <b className={cx("pay")}>
        {a ? (
          <>
            {a.lo ? L.cash(a.lo) + "–" : <i className={cx("up")}>up to</i>}
            {L.cash(a.hi).replace(a.lo ? /^\$/ : /^$/, "")}
          </>
        ) : (
          <span className={cx("no")}>Ask how much</span>
        )}
      </b>
      <span className={cx("ti")}>{f.name}</span>
      <span className={cx("fx")}>
        <span>
          <i className={cx("dot")} />
          {k.name}
        </span>
      </span>
      <span className={cx("by")}>
        <span>
          {f.date
            ? f.when
                .replace(/^apply by \w+, /, "by ")
                .replace(/^opens \w+, /, "opens ")
            : "No deadline"}
        </span>
      </span>
    </Tap>
  );
}
export function PlaceTile({
  d,
  i,
  on,
  open,
  hover,
  tag,
}: TP & { hover?: (t: string | null) => void }) {
  const p = d.places[i]!,
    cost = p.facts.find((x: string[]) => x[0] === "cost"),
    st = p.status;
  return (
    <Tap
      look={"t tp s-" + st}
      aria-pressed={on}
      onClick={open}
      onPointerEnter={() => hover?.(p.towns[0] ?? null)}
      onPointerLeave={() => hover?.(null)}
    >
      {tag}
      <span className={cx("st")}>
        {st === "taking" ? (
          <>
            <Check size={16} weight="bold" />
            Taking makers
          </>
        ) : st === "later" ? (
          "Opens later"
        ) : st === "not-now" ? (
          "Full now"
        ) : (
          "Doesn’t say. Ask"
        )}
      </span>
      <span className={cx("ti")}>{p.name}</span>
      <span className={cx("sm")}>
        {st === "doesnt-say" ? cost?.[1] || p.summary : p.say}
      </span>
      <span className={cx("by")}>
        <MapPin size={16} weight="fill" />
        <span>{p.towns[0]}</span>
      </span>
    </Tap>
  );
}
/** Any opening, in its own shape. */
export function FindTile({
  d,
  f,
  open,
  on,
  tag,
}: {
  d: Data;
  f: Find;
  open: () => void;
  on?: boolean;
  tag?: ReactNode;
}) {
  const k = E.recOf(f),
    p = { d, i: f.dot?.i ?? 0, on, open, tag };
  if (k === "job") {
    return <JobTile {...p} town />;
  }
  if (k === "event") {
    return <EventTile {...p} dated />;
  }
  if (k === "program") {
    return <MoneyTile {...p} />;
  }
  if (k === "place") {
    return <PlaceTile {...p} />;
  }
  const K = LOOK[f.kind];
  return (
    <Tap
      look="t tx"
      aria-pressed={on}
      onClick={open}
      style={vars({ "--k": K.color })}
    >
      {tag}
      <span className={cx("st")}>
        <K.icon size={17} weight="fill" />
        {K.name}
      </span>
      <span className={cx("ti")}>{f.title}</span>
      <span className={cx("sm")}>{f.why}</span>
      <span className={cx("by")}>
        <span>{f.org || f.src.name}</span>
      </span>
    </Tap>
  );
}
export const TileOf = ({ k, ...p }: TP & { k: Rec }) =>
  k === "job" ? (
    <JobTile {...p} town />
  ) : k === "event" ? (
    <EventTile {...p} dated />
  ) : k === "program" ? (
    <MoneyTile {...p} />
  ) : (
    <PlaceTile {...p} />
  );

/* ---------- the face: the picture at the top of whatever is open, and on the card you flick ---------- */
export function Face({
  d,
  f,
  u,
  day,
}: {
  d: Data;
  f: Find;
  u?: MotionValue<number>;
  day: string;
}) {
  const k = E.recOf(f),
    i = f.dot?.i ?? 0;
  if (k === "job") {
    const j = d.jobs[i]!,
      m = d.marks[j[1]];
    return (
      <div className={cx("face fj")}>
        <Ink town={j[2]} u={u} />
        <span className={cx("fpay")}>
          {j[3] ? (
            <>
              <b>{j[3][0]}</b>
              <i>{j[3][1]}</i>
            </>
          ) : (
            <b className={cx("no")}>Pay not posted</b>
          )}
        </span>
        {m && (
          <span className={cx("flogo")}>
            <img src={m} alt="" draggable={false} />
          </span>
        )}
      </div>
    );
  }
  if (k === "event") {
    const e = d.events[i]!,
      p = part(e[4]),
      I = p === "eve" ? Moon : p === "am" ? SunHorizon : Sun,
      n = days(day, e[3]);
    return (
      <div className={cx("face fe " + p)}>
        <I className={cx("sky")} size={150} weight="fill" />
        <span className={cx("fdate")}>
          <small>{long(e[3]).split(",")[0]}</small>
          <b>{say(e[3])}</b>
          <i>
            {[
              e[4] && clock(e[4]),
              n === 0 ? "today" : n === 1 ? "tomorrow" : `in ${n} days`,
            ]
              .filter(Boolean)
              .join(", ")}
          </i>
        </span>
      </div>
    );
  }
  if (k === "program") {
    const p = d.funding[i]!,
      a = L.AMOUNTS[p.id],
      K = L.DEAL[L.dealOf(p)];
    return (
      <div className={cx("face fm")} style={vars({ "--k": K.color })}>
        <span className={cx("fpay")}>
          <i>{a ? (a.lo ? `${L.cash(a.lo)} to` : "Up to") : K.name}</i>
          <b className={cx(a ? "" : "no")}>
            {a ? L.cash(a.hi) : "Ask how much"}
          </b>
        </span>
        {a && <Scale a={a} />}
      </div>
    );
  }
  const town =
      k === "place"
        ? d.places[i]!.towns[0]
        : [f.org, f.title, f.why].flatMap((x) =>
            Object.keys(TOWNS).filter((t) => t.length > 4 && x.includes(t)),
          )[0],
    K = LOOK[f.kind];
  if (town && townAt(town)) {
    return (
      <div className={cx("face fp")}>
        <Ink town={photoOf(town) ? town : town} u={u} />
        <span className={cx("fwhere")}>
          <MapPin size={19} weight="fill" />
          {town}
        </span>
      </div>
    );
  }
  const n = f.due ? days(day, f.due) : -1;
  return (
    <div className={cx("face fx")} style={vars({ "--k": K.color })}>
      <K.icon className={cx("sky")} size={170} weight="fill" />
      <span className={cx("fdate")}>
        {f.due ? (
          <>
            <small>Closes</small>
            <b>{say(f.due)}</b>
            <i>{n ? `${plural(n, "day")} left` : "today"}</i>
          </>
        ) : (
          <>
            <small>{K.name}</small>
            <b className={cx("wd")}>
              {f.big || f.src.name.replace(/^www\./, "")}
            </b>
          </>
        )}
      </span>
    </div>
  );
}
export const Scale = ({ a }: { a: L.Amount }) => (
  <span className={cx("scale")}>
    <i
      style={{
        left: `${L.spot(a.lo) * 100}%`,
        right: `${100 - L.spot(a.hi) * 100}%`,
      }}
    />
  </span>
);

/** The card you flick. The photo warms to full colour as you pull it toward yes. */
export function Deal({
  d,
  f,
  t,
  day,
  many,
  yes,
  no,
}: {
  d: Data;
  f: Find;
  t: Thing;
  day: string;
  many: boolean;
  yes: () => void;
  no: () => void;
}) {
  const x = useMotionValue(0),
    rot = useTransform(x, [-240, 240], [-7, 7]),
    u = useTransform(x, [0, 130], [0, 1]),
    fade = useTransform(x, [-150, 0], [0.45, 1]),
    left = f.due ? days(day, f.due) : 99;
  const end = (
    _: PointerEvent | MouseEvent | TouchEvent,
    i: { offset: { x: number }; velocity: { x: number } },
  ) => {
    const r = i.offset.x > 100 || i.velocity.x > 600,
      l = i.offset.x < -100 || i.velocity.x < -600;
    if (r || l) {
      void animate(x, r ? 640 : -640, { duration: 0.26, ease: "easeOut" }).then(
        r ? yes : no,
      );
    } else {
      animate(x, 0, spring);
    }
  };
  return (
    <m.article
      className={cx("deal")}
      style={{ x, rotate: rot, opacity: fade }}
      drag="x"
      dragMomentum={false}
      onDragEnd={end}
      initial={{ scale: 0.94, y: 26 }}
      animate={{ scale: 1, y: 0 }}
      exit={{ opacity: 0, transition: { duration: 0.12 } }}
      transition={{ type: "spring", stiffness: 180, damping: 24 }}
    >
      <Face d={d} f={f} u={u} day={day} />
      <div className={cx("bd")}>
        {many && (
          <small className={cx("for")}>
            <Glyph t={t} s={16} />
            {t.name}
          </small>
        )}
        <h2>{f.title.replace(/(\d)-([A-Z])/g, "$1\u2011$2")}</h2>
        {f.org && <p className={cx("org")}>{f.org}</p>}
        <p className={cx("why")}>{f.why}</p>
        {left <= 21 && f.kind !== "room" && (
          <p className={cx("left")}>
            {left ? `${plural(left, "day")} left` : "Last day"}
          </p>
        )}
      </div>
    </m.article>
  );
}

/* ---------- the back of anything: their words, what they leave out, and what your agent gets ---------- */
export function Back({
  d,
  f,
  copy,
}: {
  d: Data;
  f: Find;
  copy: (t: string, then?: string) => void;
}) {
  const k = E.recOf(f),
    r = useMemo(() => (k ? L.record(d, k, f.dot!.i, long) : null), [d, f, k]);
  const said: L.Said[] = r
    ? r.said
    : [
        ...(f.why
          ? [
              {
                label: f.src.claude ? "Claude found" : "Why it’s here",
                text: f.why,
                by: "read" as const,
              },
            ]
          : []),
        ...(f.facts || []).map((x) => ({
          label: x.label,
          text: x.quote || x.label,
          by: "them" as const,
        })),
      ];
  return (
    <div className={cx("back")}>
      <a
        className={cx("stamp2")}
        href={f.src.url}
        target="_blank"
        rel="noreferrer"
      >
        <span>
          <small>Read {long(f.src.checked)}</small>
          <b>{f.src.name}</b>
        </span>
        <ArrowUpRight size={22} weight="bold" />
      </a>
      <h4>{r?.silent.length ? "What it says" : "Everything it says"}</h4>
      <dl>
        {said.map((x, i) => (
          <div key={i} className={cx(x.by)}>
            <dt>{x.label}</dt>
            <dd>
              {x.quote ? (
                <>
                  {x.text}
                  <q>{x.quote}</q>
                </>
              ) : (
                x.text
              )}
              {x.by === "read" && r && (
                <small>Our reading of the posting</small>
              )}
            </dd>
          </div>
        ))}
      </dl>
      {!!r?.silent.length && (
        <>
          <h4>What it doesn’t say</h4>
          <ul className={cx("silent")}>
            {r.silent.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </>
      )}
      {r && (
        <>
          <h4>
            <Robot size={21} weight="fill" />
            Your agent gets the same record
          </h4>
          <pre>{L.ink(r.call)}</pre>
          <Tap
            look="btn"
            onClick={() =>
              copy(L.paste(r.call), "Copied. Paste it to your agent")
            }
          >
            Copy it for your agent
          </Tap>
        </>
      )}
    </div>
  );
}
