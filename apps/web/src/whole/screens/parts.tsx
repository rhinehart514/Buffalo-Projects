/** The pieces that go inside the frame: a card, a listing, a company, a history, a search. None of them knows where on the page it is. */
import { m } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";

import type { Data } from "../contract";
import { cx } from "../cx";
import { bits, blanks, filled } from "../model/blanks";
import * as E from "../model/engine";
import type { Find, Kind, Rec, State, Thing } from "../model/engine";
import * as K from "../model/projectKinds";
import { asks, forAgent, type Ask } from "../model/ready";
import { paint } from "../paint";
import { iconPath } from "../sky/iconPath";
import type { World } from "../sky/world";
import { type Body, type Tower } from "../sky/world";
import { Blank, Tap } from "../Tap";

import { spring } from "./bits";
import { FindTile } from "./tiles";
import { Asked, Draft } from "./work";

import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Briefcase,
  Eye,
  EyeOff as EyeSlash,
  CalendarPlus,
  Check,
  CopySimple,
  CurrencyDollar,
  DownloadSimple,
  Lightning,
  PencilSimpleLine,
  Plus,
  Bot as Robot,
  Scales,
  Storefront,
  Student,
  Tag,
  UserPlus,
  UsersThree,
  type LucideIcon as Icon,
} from "@/icons";
import { counted } from "@/lib/counted";

export const LOOK: Record<
  Kind,
  { color: string; name: string; icon: Icon; yes: string }
> = {
  job: {
    color: "var(--sky-blue-82)",
    name: "Hiring",
    icon: Briefcase,
    yes: "I want it",
  },
  sell: {
    color: "var(--sky-mint-88)",
    name: "Could sell it",
    icon: Storefront,
    yes: "Ask them",
  },
  buyer: {
    color: "var(--sky-mint-88)",
    name: "Might want one",
    icon: Student,
    yes: "Ask them",
  },
  money: {
    color: "var(--sky-violet-81)",
    name: "Money",
    icon: CurrencyDollar,
    yes: "See what they ask",
  },
  room: {
    color: "var(--sky-coral-79)",
    name: "Be in the room",
    icon: UsersThree,
    yes: "I’ll go",
  },
  step: {
    color: "var(--sky-violet-81)",
    name: "Do this first",
    icon: Scales,
    yes: "Show me",
  },
  tech: {
    color: "var(--sky-violet-81)",
    name: "New this month",
    icon: Lightning,
    yes: "Try it",
  },
  price: {
    color: "var(--sky-blue-82)",
    name: "What it’s worth",
    icon: Tag,
    yes: "Add mine up",
  },
  post: {
    color: "var(--sky-blue-82)",
    name: "Find someone",
    icon: PencilSimpleLine,
    yes: "Write it",
  },
};
export const REC: [Rec, string][] = [
    ["job", "Jobs"],
    ["event", "Events"],
    ["program", "Money"],
    ["place", "Places to sell"],
  ],
  EX = [
    "I make hot sauce",
    "Looking for a welding job, no nights",
    "I play in a band",
    "An app for tutoring kids",
  ];
export const say = (d: string) =>
    new Date(d + "T12:00").toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    }),
  long = (d: string) =>
    new Date(d + "T12:00").toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
    }),
  plural = counted,
  days = (a: string, b: string) =>
    Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
export function give(filename: string, data: Blob): Promise<boolean> {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(data);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return Promise.resolve(true);
}
export const Glyph = ({ t, s = 22 }: { t: Thing; s?: number }) => (
  <svg
    width={s}
    height={s}
    viewBox="0 0 256 256"
    fill="currentColor"
    aria-hidden
  >
    <path d={iconPath(t.icon)} />
  </svg>
);
export function Badge({ f, s = 44 }: { f: Find; s?: number }) {
  const I = LOOK[f.kind].icon;
  if (f.when) {
    return (
      <span className={cx("tile date")} style={{ width: s, height: s }}>
        <i>{say(f.when.date).split(" ")[0]}</i>
        <b>{say(f.when.date).split(" ")[1]}</b>
      </span>
    );
  }
  if (f.mark) {
    return (
      <span className={cx("tile logo")} style={{ width: s, height: s }}>
        <img src={f.mark} alt="" />
      </span>
    );
  }
  return (
    <span
      className={cx("tile")}
      style={{
        width: s,
        height: s,
        background: LOOK[f.kind].color,
        color: "var(--sky-blue-21)",
      }}
    >
      <I size={s * 0.5} weight="fill" />
    </span>
  );
}
export const Src = ({ f }: { f: Find }) => (
  <a className={cx("src")} href={f.src.url} target="_blank" rel="noreferrer">
    {f.src.claude
      ? `${f.src.name}, found by Claude. Check it`
      : `${f.src.name}, read ${say(f.src.checked)}`}
    <ArrowUpRight size={14} weight="bold" />
  </a>
);

export const Letter = ({
  words,
  me,
  set,
}: {
  words: string;
  me: Record<string, string>;
  set: (k: string, v: string) => void;
}) => (
  <div className={cx("letter")}>
    {bits(words).map((b, i) =>
      "text" in b ? (
        <span key={i}>{b.text}</span>
      ) : (
        <span
          key={b.blank + i}
          className={cx("hole" + (me[b.blank] ? " on" : ""))}
          data-hole={me[b.blank] ? "full" : "empty"}
          data-v={me[b.blank] || b.blank}
        >
          <Blank
            value={me[b.blank] || ""}
            onChange={(e) => set(b.blank, e.target.value)}
            placeholder={b.blank}
            aria-label={b.blank}
            size={1}
            maxLength={120}
            autoComplete="off"
          />
        </span>
      ),
    )}
  </div>
);
export function Sheet({
  F,
  t,
  body,
  yeses,
  done,
}: {
  F: World;
  t: Thing;
  body: Body;
  yeses: number;
  done: (ok: boolean) => void;
}) {
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let ok = true;
    const face = window.getComputedStyle(cv.current!).fontFamily;
    void document.fonts.load(`500 90px ${face}`).then(() => {
      const c = cv.current?.getContext("2d");
      if (!ok || !c) {
        return;
      }
      c.fillStyle = paint("--sky-white");
      c.fillRect(0, 0, 1080, 1350);
      c.fillStyle = paint("--sky-blue-93");
      c.beginPath();
      c.roundRect(40, 40, 1000, 760, 56);
      c.fill();
      F.draw(c, 110, 90, 860, 670, body);
      c.fillStyle = paint("--sky-blue-21");
      let z = 112;
      c.letterSpacing = "-5px";
      do {
        c.font = `500 ${z}px ${face}`;
        z -= 4;
      } while (c.measureText(t.name).width > 950 && z > 48);
      c.fillText(t.name, 60, 930);
      c.letterSpacing = "-1.2px";
      c.font = `400 38px ${face}`;
      c.fillStyle = paint("--sky-blue-49");
      c.fillText("Made in Buffalo.", 64, 990);
      const have = new Map<string, [string, string]>(
          Object.entries({
            food: ["Licensed", "to make food to sell"],
            tax: ["Certified", "to collect sales tax"],
            biz: ["Registered", "with the county"],
            proto: ["Working", "you can try it"],
            sales: ["Selling", "people already pay"],
            ins: ["Insured", "certificate ready"],
            team: ["A team", "more than one of us"],
            plan: ["A plan", "ready to read"],
          }),
        ),
        fs = [
          ...t.have
            .map(
              (h) =>
                have.get(h) ||
                (K.partsOf(t).some((p) => p.id === h)
                  ? ([
                      "Yes",
                      K.partsOf(t)
                        .find((p) => p.id === h)!
                        .done.toLowerCase()
                        .slice(0, 26),
                    ] as [string, string])
                  : undefined),
            )
            .filter((x) => !!x),
          ...(yeses
            ? [
                [
                  String(yeses),
                  yeses === 1 ? "place said yes" : "places said yes",
                ] as [string, string],
              ]
            : []),
        ];
      fs.slice(0, 6).forEach((f, i) => {
        const x = 62 + (i % 3) * 320,
          y = 1090 + Math.floor(i / 3) * 122;
        c.fillStyle = paint("--sky-blue-57");
        c.font = `500 52px ${face}`;
        c.letterSpacing = "-2.4px";
        c.fillText(f[0], x, y);
        c.fillStyle = paint("--sky-blue-49");
        c.font = `400 27px ${face}`;
        c.letterSpacing = "-.6px";
        c.fillText(f[1], x, y + 38);
      });
      if (fs.length <= 3) {
        c.fillStyle = paint("--sky-blue-21");
        c.font = `500 36px ${face}`;
        c.letterSpacing = "-1px";
        c.fillText("Want one, or know who would? Tell me.", 62, 1248);
      }
    });
    return () => {
      ok = false;
    };
  }, [F, t, body, yeses]);
  const save = () =>
    cv.current?.toBlob((b) => {
      if (b) {
        void give(`${t.name.toLowerCase().replace(/\W+/g, "-")}.png`, b).then(
          done,
        );
      }
    });
  return (
    <div className={cx("pic")}>
      <m.canvas
        ref={cv}
        width={1080}
        height={1350}
        role="img"
        aria-label={`A one-page picture of ${t.name} to hand to somebody`}
        initial={{ y: 40, rotate: -2, opacity: 0 }}
        animate={{ y: 0, rotate: 0, opacity: 1 }}
        transition={spring}
      />
      <div className={cx("acts")}>
        <Tap look="btn" onClick={save}>
          <DownloadSimple size={20} weight="bold" />
          Save it
        </Tap>
      </div>
    </div>
  );
}

/** Names over the tallest buildings. They move with the city and never sit on each other. */
export function Names({
  F,
  towers,
  kind,
  W,
  ground,
  lift,
  mid,
  pick,
  on,
}: {
  F: World;
  towers: Tower[];
  kind: Rec;
  W: number;
  ground: number;
  lift: number;
  mid: number;
  pick: (t: Tower) => void;
  on?: string;
}) {
  const el = useRef<HTMLDivElement>(null),
    sm = W < 1024;
  useEffect(() => {
    F.onPan = (x) => {
      if (el.current) {
        el.current.style.transform = `translateX(${-x}px)`;
      }
    };
    F.onPan(F.pan);
    return () => {
      F.onPan = null;
    };
  }, [F, towers]);
  const list = useMemo(() => {
    const used: [number, number, number, number][] = [],
      out: { t: Tower; label: string }[] = [];
    for (const t of [...towers].sort((a, b) => b.n - a.n)) {
      const label =
          kind === "event" ? say(t.key) : t.key.replace(/ \/.*| \(.*/g, ""),
        w = Math.max(40, label.length * (sm ? 6.6 : 7.6)) + 12,
        x0 = t.x - w / 2,
        x1 = t.x + w / 2,
        y1 = -t.top * lift - 4,
        y0 = y1 - 44;
      if (
        used.some(([a, b, c, e]) => x0 < b && x1 > a && y0 < e && y1 > c) ||
        towers.some(
          (o) =>
            o !== t &&
            o.top * lift > t.top * lift + 4 &&
            Math.abs(o.x - t.x) < (o.w + w) / 2,
        )
      ) {
        continue;
      }
      used.push([x0, x1, y0, y1]);
      out.push({ t, label });
      if (out.length > 90) {
        break;
      }
    }
    return out;
  }, [towers, kind, sm, lift]);
  return (
    <div className={cx("names")} ref={el} style={{ left: mid, top: ground }}>
      {list.map(({ t, label }) => (
        <Tap
          key={t.key}
          aria-pressed={on === t.key}
          style={{ left: t.x, bottom: t.top * lift + 8 }}
          onClick={() => pick(t)}
        >
          <b>{t.n}</b>
          <span>{label}</span>
        </Tap>
      ))}
    </div>
  );
}

export const ANSWERS: Kind[] = ["buyer", "sell", "job", "money"];
export const SECTIONS: [string, (o: E.Out) => boolean][] = [
  ["Heard back?", (o) => o.st === "sent" && ANSWERS.includes(o.kind)],
  ["Going", (o) => o.st === "sent" && o.kind === "room"],
  ["With someone", (o) => o.st === "given"],
  [
    "You started",
    (o) => o.st === "sent" && !ANSWERS.includes(o.kind) && o.kind !== "room",
  ],
  ["Done", (o) => o.st === "yes" || o.st === "no"],
];
export function List({
  d,
  k,
  ids,
  dated,
  open,
  bare,
}: {
  bare?: boolean;
  d: Data;
  k: Rec;
  ids: number[];
  dated?: boolean;
  open: (i: number) => void;
}) {
  const [n, setN] = useState(40),
    l =
      k === "event"
        ? [...ids].sort((a, b) =>
            (d.events[a]![3] + d.events[a]![4]).localeCompare(
              d.events[b]![3] + d.events[b]![4],
            ),
          )
        : ids;
  return (
    <>
      <ul>
        {l.slice(0, n).map((i) => (
          <Row
            key={i}
            k={k}
            i={i}
            d={d}
            dated={k === "event" && dated}
            bare={bare}
            open={() => open(i)}
          />
        ))}
      </ul>
      {l.length > n && (
        <Tap look="eye mid2" onClick={() => setN(n + 60)}>
          Show more
        </Tap>
      )}
    </>
  );
}
/** A company: how it has been hiring, where, what it asks for, and everything it has open. */
export function Company({
  d,
  name,
  day,
  on,
  eye,
  open,
}: {
  d: Data;
  name: string;
  day: string;
  on: boolean;
  eye: () => void;
  open: (k: Rec, i: number) => void;
}) {
  const o = useMemo(() => E.org(d, name, day), [d, name, day]),
    [town, setTown] = useState(""),
    most = Math.max(1, ...o.weeks.map((w) => w.n)),
    per = Math.max(1, Math.ceil(most / 9)),
    list = town ? o.jobs.filter((i) => d.jobs[i]![2] === town) : o.jobs;
  return (
    <div className={cx("co")}>
      <div className={cx("ph2")}>
        {o.mark && (
          <span className={cx("tile logo")} style={{ width: 56, height: 56 }}>
            <img src={o.mark} alt="" />
          </span>
        )}
        <h2>{name}</h2>
      </div>
      <div className={cx("stat")}>
        <b>{o.jobs.length.toLocaleString("en-US")}</b>
        <span>open now</span>
      </div>
      {o.weeks.length > 2 && (
        <figure
          className={cx("wks")}
          style={{ gridTemplateColumns: `repeat(${o.weeks.length}, 1fr)` }}
          aria-label="Openings by the week we first saw them"
        >
          {o.weeks.map((w, k) => (
            <span key={w.from}>
              {Array.from({ length: Math.ceil(w.n / per) }, (_, i) => (
                <i
                  key={i}
                  className={cx(k === o.weeks.length - 1 ? "now" : "")}
                />
              ))}
            </span>
          ))}
          <figcaption>
            <span>{say(o.weeks[0]!.from)}</span>
            <span>{o.weeks.at(-1)!.n} new this week</span>
          </figcaption>
        </figure>
      )}
      {(o.noDegree > 0 || !!o.asks.length) && (
        <ul className={cx("bitsy")}>
          {o.noDegree > 0 && (
            <li>
              <b>{o.noDegree}</b>ask for no degree
            </li>
          )}
          {o.asks.map(([l, n]) => (
            <li key={l}>
              <b>{n}</b>
              {l}
            </li>
          ))}
        </ul>
      )}
      <Tap look="eye" aria-pressed={on} onClick={eye}>
        {on ? (
          <EyeSlash size={19} weight="fill" />
        ) : (
          <Eye size={19} weight="fill" />
        )}
        {on ? "Stop watching" : "Watch them for me"}
      </Tap>
      {!!o.events.length && (
        <>
          <h4>Events</h4>
          <List
            d={d}
            k="event"
            ids={o.events.slice(0, 5)}
            dated
            open={(i) => open("event", i)}
          />
        </>
      )}
      {o.towns.length > 1 && (
        <div className={cx("tw")} role="group">
          {["", ...o.towns.map(([x]) => x)].map((x) => (
            <Tap key={x} aria-pressed={town === x} onClick={() => setTown(x)}>
              {x || "Everywhere"}
            </Tap>
          ))}
        </div>
      )}
      <List
        key={town}
        bare
        d={d}
        k="job"
        ids={list}
        open={(i) => open("job", i)}
      />
    </div>
  );
}
export const HEADS: [Kind, string][] = [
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
/** The record of what happened, newest first. Most of it writes itself. */
export function SoFar({
  list,
  add,
}: {
  list: E.Note[];
  add: (w: string) => void;
}) {
  const [w, setW] = useState(""),
    l = [...list].reverse();
  return (
    <div className={cx("sofar")}>
      <form
        className={cx("who")}
        onSubmit={(e) => {
          e.preventDefault();
          if (w.trim().length > 1) {
            add(w.trim());
            setW("");
          }
        }}
      >
        <Blank
          value={w}
          onChange={(e) => setW(e.target.value)}
          placeholder="What happened?"
          aria-label="What happened?"
          maxLength={140}
        />
        <Tap type="submit" look="yn" disabled={w.trim().length < 2}>
          Add
        </Tap>
      </form>
      <ol>
        {l.map((x, i) => {
          const I = x.kind
            ? LOOK[x.kind].icon
            : x.you
              ? PencilSimpleLine
              : Check;
          return (
            <m.li
              key={l.length - i}
              layout="position"
              initial={{ opacity: 0, x: -14 }}
              animate={{ opacity: 1, x: 0 }}
            >
              <span
                className={cx("tile")}
                style={{
                  width: 38,
                  height: 38,
                  background: x.kind
                    ? LOOK[x.kind].color
                    : x.you
                      ? "var(--sky-white)"
                      : "var(--sky-blue-93)",
                  color: "var(--sky-blue-21)",
                }}
              >
                <I size={18} weight="fill" />
              </span>
              <b>{x.what}</b>
              <time>{say(x.at)}</time>
            </m.li>
          );
        })}
      </ol>
    </div>
  );
}
/** One box for everything: what you are doing, what is open for you, and all of Buffalo. */
export function Row({
  k,
  i,
  d,
  open,
  dated,
  bare,
}: {
  bare?: boolean;
  k: Rec;
  i: number;
  d: Data;
  open: () => void;
  dated?: boolean;
}) {
  const l = E.line(d, k, i);
  return (
    <li>
      <Tap onClick={open}>
        {dated && <time>{say(d.events[i]![3])}</time>}
        <span>
          <b>{l.title}</b>
          <small>
            {bare && k === "job"
              ? l.sub
                  .split(", ")
                  .slice(d.jobs[i]![1].split(", ").length)
                  .join(", ")
              : l.sub}
          </small>
        </span>
        <ArrowRight size={17} weight="bold" />
      </Tap>
    </li>
  );
}

export type RoomP = {
  say: (a: Ask, v: string) => void;
  d: Data;
  f: Find;
  t: Thing;
  s: State;
  S: (n: (a: State) => State) => void;
  asked: boolean;
  setAsked: (b: boolean) => void;
  copy: (t: string, then?: string) => void;
  mark: (st: E.Out["st"], to?: string) => void;
  back: () => void;
  have: (g: string) => void;
  loose: boolean;
  make: () => void;
  company?: () => void;
  day: string;
  near: (k: Rec, i: number) => void;
};
export function Room({
  say: answer,
  d,
  f,
  t,
  s,
  S,
  asked,
  setAsked,
  copy,
  mark,
  back,
  have,
  loose,
  make,
  company,
  day,
  near,
}: RoomP) {
  const set = (k: string, v: string) =>
      S((a) => ({ ...a, me: { ...a.me, [k]: v } })),
    words = f.words || "",
    n = blanks(words).filter((b) => !s.me[b]?.trim()).length,
    [who, setWho] = useState<string | null>(null),
    [lit, light] = useState(""),
    wants = useMemo(() => asks(d, f).length, [d, f]);
  const rk = E.recOf(f),
    kin = useMemo(
      () => (rk ? E.like(d, rk, f.dot!.i, day) : []),
      [d, f, rk, day],
    );
  const first = () =>
      document
        .querySelector<HTMLInputElement>("[data-hole=empty] input")
        ?.focus(),
    save = () => {
      void give(
        `${f.title.toLowerCase().replace(/\W+/g, "-").slice(0, 40)}.ics`,
        new Blob([E.ics(f)], { type: "text/calendar" }),
      ).then((ok) => {
        if (ok && !loose) {
          mark("sent");
        }
      });
    },
    later = (
      <Tap look="btn soft" onClick={back}>
        {loose ? "Back" : "Later"}
      </Tap>
    ),
    sent = () => {
      if (!loose) {
        setAsked(true);
      }
    };
  const pass = (to: string) => {
    void copy(
      to === "Your agent"
        ? [E.brief(t, f), forAgent(d, f, t, s.me)].filter(Boolean).join("\n\n")
        : `${to}, could you take this one? ${f.title}${f.org ? `, ${f.org}` : ""}. ${f.why} ${f.link || f.src.url}`,
    );
    mark("given", to);
  };
  return (
    <m.main
      className={cx("room")}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
    >
      {asked ? (
        <>
          <p className={cx("when")}>{f.title}</p>
          <h2 className={cx("big2")}>
            {f.go === "room" ? "Are you going?" : "Did you send it?"}
          </h2>
          <div className={cx("acts")}>
            <Tap look="btn" onClick={() => mark("sent")}>
              It’s sent
            </Tap>
            <Tap look="btn soft" onClick={() => setAsked(false)}>
              Not yet
            </Tap>
          </div>
        </>
      ) : (
        <>
          <Tap look="lnk bk" onClick={back}>
            <ArrowLeft size={18} weight="bold" />
            Back
          </Tap>
          <div className={cx("rh")}>
            <Badge f={f} s={52} />
            <div>
              <h2>{f.title.replace(/(\d)-([A-Z])/g, "$1\u2011$2")}</h2>
              {f.org &&
                (company ? (
                  <Tap look="lnk" onClick={company}>
                    {f.org}
                  </Tap>
                ) : (
                  <p>{f.org}</p>
                ))}
            </div>
          </div>
          {f.go === "ask" && (
            <>
              {wants > 0 && (
                <Asked
                  d={d}
                  f={f}
                  t={t}
                  s={s}
                  set={answer}
                  me={set}
                  lit={lit}
                  light={light}
                />
              )}
              <Letter words={words} me={s.me} set={set} />
              <div className={cx("acts")}>
                {n ? (
                  <Tap look="btn off" onClick={first}>
                    {plural(n, "blank")} left
                  </Tap>
                ) : (
                  <a
                    className={cx("btn")}
                    href={f.link}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => {
                      void copy(filled(words, s.me));
                      sent();
                    }}
                  >
                    <CopySimple size={20} weight="bold" />
                    Copy it and open their site
                  </a>
                )}
                {later}
              </div>
            </>
          )}
          {f.go === "post" && (
            <>
              <p className={cx("where")}>{f.why}</p>
              <Letter words={words} me={s.me} set={set} />
              <div className={cx("acts")}>
                {n ? (
                  <Tap look="btn off" onClick={first}>
                    {plural(n, "blank")} left
                  </Tap>
                ) : (
                  <Tap
                    look="btn"
                    onClick={() => {
                      void copy(filled(words, s.me));
                      mark("sent");
                    }}
                  >
                    <CopySimple size={20} weight="bold" />
                    Copy the job
                  </Tap>
                )}
                {later}
              </div>
            </>
          )}
          {wants > 0 && f.go === "apply" && (
            <>
              <p className={cx("where")}>{f.why}</p>
              <Asked
                d={d}
                f={f}
                t={t}
                s={s}
                set={answer}
                me={set}
                lit={lit}
                light={light}
              />
              {f.kind === "job" ? (
                <Draft
                  key={f.id}
                  d={d}
                  f={f}
                  t={t}
                  s={s}
                  me={set}
                  lit={lit}
                  light={light}
                  copy={copy}
                  sent={sent}
                  later={later}
                />
              ) : (
                <div className={cx("acts")}>
                  <a
                    className={cx("btn")}
                    href={f.link}
                    target="_blank"
                    rel="noreferrer"
                    onClick={sent}
                  >
                    Open their page
                    <ArrowUpRight size={20} weight="bold" />
                  </a>
                  {later}
                </div>
              )}
            </>
          )}
          {(f.go === "read" || (f.go === "apply" && !wants)) && (
            <>
              <p className={cx("where")}>{f.why}</p>
              {!!f.facts?.length && (
                <ul className={cx("says")}>
                  {f.facts.map((x) => (
                    <li key={x.label + x.quote}>
                      {x.quote ? (
                        <>
                          <q>{x.quote.replace(/^["“]|["”]$/g, "")}</q>
                          {x.label !== "In their words" && (
                            <small>{x.label}</small>
                          )}
                        </>
                      ) : (
                        <b>{x.label}</b>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              <div className={cx("acts")}>
                <a
                  className={cx("btn")}
                  href={f.link}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => f.go === "apply" && sent()}
                >
                  {f.kind === "job"
                    ? "Apply on their site"
                    : f.go === "read"
                      ? "See how"
                      : "Open their page"}
                  <ArrowUpRight size={20} weight="bold" />
                </a>
                {f.gives && !loose ? (
                  <Tap look="btn soft" onClick={() => have(f.gives!)}>
                    <Check size={18} weight="bold" />I have it
                  </Tap>
                ) : f.go === "read" && !loose ? (
                  <Tap look="btn soft" onClick={() => mark("sent")}>
                    I’m on it
                  </Tap>
                ) : (
                  later
                )}
              </div>
            </>
          )}
          {f.go === "steps" && (
            <>
              <ul className={cx("steps")}>
                {f.steps!.map((x) => {
                  const ok = x.needs ? t.have.includes(x.needs) : !!x.have;
                  return (
                    <li key={x.ask} className={cx(ok ? "ok" : "")}>
                      <span className={cx("ck")}>
                        {ok && <Check size={16} weight="bold" />}
                      </span>
                      <span>
                        <b>{x.ask}</b>
                        {((ok && x.have) || x.needs === "yes") && (
                          <small>
                            {x.have ||
                              (ok
                                ? "A school said yes"
                                : "A school’s answer covers this")}
                          </small>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>
              <p className={cx("mine")}>
                The work has to be yours, so we only show what you already have.
              </p>
              <div className={cx("acts")}>
                <a
                  className={cx("btn")}
                  href={f.link}
                  target="_blank"
                  rel="noreferrer"
                  onClick={sent}
                >
                  Sign up on their site
                  <ArrowUpRight size={20} weight="bold" />
                </a>
                {later}
              </div>
            </>
          )}
          {f.go === "agent" && (
            <>
              <p className={cx("where")}>{f.why}</p>
              <div className={cx("letter code")}>{words}</div>
              <div className={cx("acts")}>
                <Tap
                  look="btn"
                  onClick={() => {
                    void copy(words);
                    mark("given", "Your agent");
                  }}
                >
                  <CopySimple size={20} weight="bold" />
                  Copy for your agent
                </Tap>
                {later}
              </div>
            </>
          )}
          {f.go === "room" && (
            <>
              <p className={cx("where")}>
                {long(f.when!.date)}
                {f.when!.start && `, ${E.hour(f.when!.start)}`}
                {f.when!.end && ` to ${E.hour(f.when!.end)}`}
                <br />
                {f.when!.place}
              </p>
              <p className={cx(words ? "line" : "where")}>
                {words ? `“${words}”` : f.why}
              </p>
              <div className={cx("acts")}>
                <Tap look="btn" onClick={save}>
                  <CalendarPlus size={20} weight="bold" />
                  Put it in my calendar
                </Tap>
                {later}
              </div>
            </>
          )}
          <p className={cx("own")}>
            <Src f={f} />
          </p>
          {loose ? (
            <div className={cx("also")}>
              <Tap onClick={make}>
                <Plus size={20} weight="bold" />
                Say what you’re doing, to keep this
              </Tap>
            </div>
          ) : who === null ? (
            f.go !== "agent" && (
              <div className={cx("also")}>
                <Tap onClick={() => pass("Your agent")}>
                  <Robot size={20} weight="fill" />
                  Give it to my agent
                </Tap>
                <Tap onClick={() => setWho("")}>
                  <UserPlus size={20} weight="fill" />
                  Ask someone
                </Tap>
              </div>
            )
          ) : (
            <form
              className={cx("who")}
              onSubmit={(e) => {
                e.preventDefault();
                if (who.trim()) {
                  pass(who.trim());
                }
              }}
            >
              <Blank
                autoFocus
                value={who}
                onChange={(e) => setWho(e.target.value)}
                placeholder="Their first name"
                aria-label="Their first name"
                maxLength={30}
              />
              <Tap type="submit" look="yn" disabled={!who.trim()}>
                Copy the message
              </Tap>
            </form>
          )}
          {!!kin.length && (
            <section className={cx("kin")}>
              <h4>Like this</h4>
              <ul>
                {kin.map((i) => (
                  <Row
                    key={i}
                    k={rk!}
                    i={i}
                    d={d}
                    dated={rk === "event"}
                    open={() => near(rk!, i)}
                  />
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </m.main>
  );
}
