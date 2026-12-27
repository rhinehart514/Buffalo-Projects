/** Buffalo Projects, for you and your agent. One frame, a different shape for each kind of thing, a back to everything, and an agent that uses the same screen. */
import { AnimatePresence, m } from "motion/react";
import { usePathname } from "next/navigation";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";

import type { Data } from "../contract";
import { cx } from "../cx";
import { givenBy, productOf } from "../firstSale";
import * as E from "../model/engine";
import type { Find, Kind, Next, Rec, State, Thing } from "../model/engine";
import * as L from "../model/lists";
import type { Fil } from "../model/lists";
import * as K from "../model/projectKinds";
import * as R from "../model/ready";
import * as W_ from "../model/want";
import type { Act, Part } from "../model/want";
import * as Y from "../model/yes";
import { iconPath } from "../sky/iconPath";
import { FIRE, RC, SUN, World, type Body, type Tower } from "../sky/world";
import { Blank, Tap } from "../Tap";

import { AgentPage, ask as askRun, RunView, type Run } from "./agent";
import { spring, useSize } from "./bits";
import { Start } from "./build";
import { Dock, KIND, Sentence, actWords } from "./Dock";
import { Editor, type Ln } from "./Editor";
import { First, FirstPart, FirstSoon, usePlans } from "./First";
import { Openings } from "./Openings";
import {
  Brush,
  Jobs,
  Map_,
  Money,
  Need,
  Places,
  Strip,
  Trust,
  Week,
} from "./pages";
import {
  Badge,
  Company,
  EX,
  Glyph,
  Names,
  Room,
  SECTIONS,
  Sheet,
  long,
  plural,
  say,
} from "./parts";
import { Back, Face, FindTile, JobTile } from "./tiles";
import { Fit, Known, Mine, One, after } from "./work";
import {
  BuildCard,
  Quiet,
  Record as Log,
  RoomCard,
  RoomShow,
  Share,
  YesCard,
  type ShareLink,
} from "./yesCards";

import {
  ArrowRight,
  ArrowsClockwise,
  ArrowUpRight,
  Briefcase,
  CalendarBlank,
  Check,
  CurrencyDollar,
  Eye,
  GearSix,
  HourglassMedium,
  Plus,
  Bot as Robot,
  Storefront,
  Sun,
  Trash2 as Trash,
  X,
  type LucideIcon as Icon,
  RocketMark,
} from "@/icons";
import type { Plan } from "@/plan/contracts";

SUN.splice(0, 3, 0.66, 0.9, 1);
FIRE[0].splice(0, 3, 0.25, 0.55, 1);
FIRE[1].splice(0, 3, 0.65, 0.43, 0);
RC.event.splice(0, 3, 0.98, 0.78, 0.9);
RC.program.splice(
  0,
  3,
  0.78,
  0.7,
  1,
); /* one blue: what lights up is a brighter sky, not yellow */

/* ---------- what the product holds. A new kind of thing is one more row here ---------- */
type Place = { slug: string; rec: Rec; name: string; icon: Icon; find: string };
const PLACES: Place[] = [
  {
    slug: "jobs",
    rec: "job",
    name: "Jobs",
    icon: Briefcase,
    find: "A job or a company",
  },
  {
    slug: "events",
    rec: "event",
    name: "Events",
    icon: CalendarBlank,
    find: "An event or a place",
  },
  {
    slug: "money",
    rec: "program",
    name: "Money",
    icon: CurrencyDollar,
    find: "A grant, loan or program",
  },
  {
    slug: "places",
    rec: "place",
    name: "Places to sell",
    icon: Storefront,
    find: "A market, shop or kitchen",
  },
];
const HOME: { slug: string; name: string; icon: Icon }[] = [
  { slug: "today", name: "Today", icon: Sun },
  { slug: "waiting", name: "Waiting", icon: HourglassMedium },
  { slug: "agent", name: "In your tools", icon: Robot },
];
type Side =
  | { v: "rec"; f: Find; t: Thing }
  | { v: "org"; name: string }
  | { v: "won"; head: string; got: Find[]; t: Thing }
  | { v: "run" }
  | { v: "trust"; k: Rec };
const HELLO: Ln[] = [
  {
    by: "bp",
    text: "Listening while you work. Say what you want, what you finished, or what you’re stuck on.",
  },
];
type Tab = "next" | "open" | "log" | "page";
/** Where the new app lives until it takes over the site's own addresses. */
const BASE = "/new";
const SIGN_IN = `/signin?redirect=${encodeURIComponent(BASE)}`;
const NONE: Find[] = [];
const slugOfPath = (path: string) =>
  decodeURIComponent(path.slice(BASE.length + 1));

/* ---------- the frame's own parts ---------- */
const Tabs = <T extends string>({
  id,
  list,
  on,
  set,
}: {
  id: string;
  list: [T, string, number?][];
  on: T;
  set: (k: T) => void;
}) => (
  <div className={cx("tabs")} role="group">
    {list.map(([k, l, n]) => (
      <Tap key={k} aria-pressed={on === k} onClick={() => set(k)}>
        {on === k && <m.i layoutId={"tab-" + id} transition={spring} />}
        <span>
          {l}
          {n !== undefined && <em>{n.toLocaleString("en-US")}</em>}
        </span>
      </Tap>
    ))}
  </div>
);
const Line = ({
  badge,
  title,
  sub,
  end,
  on,
  open,
}: {
  badge?: ReactNode;
  title: string;
  sub?: ReactNode;
  end?: ReactNode;
  on?: boolean;
  open?: () => void;
}) => (
  <li className={cx("line-" + (on ? "on" : "off"))}>
    {badge}
    <Tap onClick={open} disabled={!open}>
      <b>{title}</b>
      {sub && <small>{sub}</small>}
    </Tap>
    {end}
  </li>
);

export interface AppProps {
  d: Data;
  day: string;
  /** What they had when they last left. */
  first: State;
  /** Called with every change, and the way to change it back. */
  save: (s: State, set: Dispatch<SetStateAction<State>>) => void;
  /** Their own account pages; null when nobody is signed in. */
  account: string | null;
  /** Turns what they picked into a link they can send; null when nobody is signed in. */
  share: ShareLink | null;
}
export function App({ d, day, first, save, account, share }: AppProps) {
  const cv = useRef<HTMLCanvasElement>(null),
    stage = useRef<HTMLDivElement>(null),
    body_ = useRef<HTMLDivElement>(null),
    [F, setF] = useState<World | null>(null),
    [W] = useSize(),
    sm = W < 1024;
  const [s, S] = useState(first);
  const path = usePathname();
  const [slug, setSlug] = useState(() =>
      first.things.length || slugOfPath(path)
        ? slugOfPath(path) || "today"
        : "home",
    ),
    [side, setSide] = useState<Side[]>([]),
    [tab, setTab] = useState<Tab>("next"),
    ask_ = useRef<HTMLInputElement>(null),
    [thinkL, think] = useState<Set<string> | null>(null),
    [held, hold] = useState<string | null>(null),
    [term, setTerm] = useState<Ln[]>([]);
  const [toast, setToast] = useState<{
      text: string;
      undo?: () => void;
    } | null>(null),
    [asked, setAsked] = useState(false),
    [sel, setSel] = useState<string | null>(null),
    [slim, setSlim] = useState(false);
  const [fils, setFils] = useState<Record<string, Fil>>({}),
    [flip, setFlip] = useState(false),
    [run, setRun] = useState<Run | null>(null),
    [hov, setHov] = useState<string | null>(null),
    [by, setBy] = useState<"pay" | "org">("pay"),
    stopper = useRef<AbortController | null>(null);

  /* where you are */
  const go = useCallback((x: string) => {
    setSide([]);
    setFlip(false);
    setToast(null);
    setAsked(false);
    setFils({});
    setSel(null);
    setSlug(x);
    window.history.pushState(null, "", x === "home" ? BASE : `${BASE}/${x}`);
    setSlim(false);
  }, []);
  useEffect(() => {
    // Back and forward: the address moved without `go`.
    const x = slugOfPath(path);
    if (x) {
      setSlug((o) => {
        if (o !== x) {
          setSide([]);
          setFlip(false);
        }
        return x;
      });
    }
  }, [path]);
  const place = PLACES.find((p) => p.slug === slug),
    mine = slug.startsWith("mine-")
      ? s.things.find((x) => "mine-" + x.id === slug)
      : undefined,
    page =
      !s.things.length && !place
        ? "home"
        : place
          ? "place"
          : mine
            ? "mine"
            : slug === "waiting"
              ? "waiting"
              : slug === "agent"
                ? "agent"
                : "today";
  const t = mine || s.things.find((x) => x.id === s.on) || s.things[0],
    top_ = side.at(-1),
    show_ = (x: Side, fresh = true) => {
      setAsked(false);
      setFlip(false);
      setSide((a) => (fresh ? [x] : [...a, x]));
    },
    shut = () => {
      setAsked(false);
      setSide([]);
    },
    back = () => {
      setAsked(false);
      setFlip(false);
      setSide((a) => a.slice(0, -1));
    };

  /* what there is */
  const yeses_ = useMemo(() => Y.ready(d, s, day), [d, s, day]),
    lead = yeses_[0];
  const hasJobs = useMemo(
      () =>
        !!mine &&
        mine.track === "work" &&
        E.all(d, mine, day).some((f) => f.kind === "job"),
      [d, mine, day],
    ),
    asksN = useMemo(
      () =>
        !!mine && mine.track !== "hire"
          ? R.tally(d, after(d, mine, s, day), mine, s.me).length
          : 0,
      [d, mine, s, day],
    );
  const found = useMemo(
      () => s.things.map((x) => ({ x, l: E.open(d, x, day) })),
      [d, s.things, day],
    ),
    opens = useMemo(
      () =>
        Object.fromEntries(
          found.map(({ x, l }) => [x.id, W_.within(d, x, s, day, l)]),
        ),
      [d, found, s, day],
    ),
    opened = (mine && opens[mine.id]) || NONE;
  const wants_ = useCallback(
      (id: string) =>
        mine?.kin
          ? opened.filter((f) => !f.far && f.steps?.some((x) => x.needs === id))
          : [],
      [mine, opened],
    ),
    nexts = useMemo(() => {
      const l = mine ? E.next(d, mine, day) : [];
      return mine?.kin
        ? l.filter((m) => m.gains.length || wants_(m.id).length)
        : l;
    }, [d, mine, day, wants_]),
    cur: Next | undefined = nexts.find((m) => m.id === sel) || nexts[0];
  /* the one thing to do first, for everything they're building */
  const plans = usePlans(s),
    firsts = s.things
      .filter((x) => x.track === "make" || x.track === "sell")
      .map((x) => ({
        t: x,
        plan: plans[x.id],
        n:
          productOf(x) && plans[x.id] !== null
            ? undefined
            : E.next(d, x, day).find((n) => n.gains.length || n.said),
      }));
  const waits = Object.entries(s.out)
      .map(([k, o]) => ({
        k,
        o,
        t: s.things.find((x) => x.id === k.split("/")[0]),
      }))
      .filter((x) => x.t)
      .sort((a, b) => b.o.at.localeCompare(a.o.at)),
    out = waits.filter((x) => x.o.st === "sent" || x.o.st === "given").length;
  const fitPage =
      mine?.track === "work"
        ? hasJobs
        : asksN > 0 &&
          !K.isBuild(mine) &&
          mine?.track !== "make" &&
          mine?.track !== "sell" &&
          mine?.track !== "idea",
    starting =
      !!mine &&
      mine.track !== "work" &&
      mine.track !== "hire" &&
      (!mine.kin || !mine.told);
  const kind: Rec = place?.rec || "job",
    fil = useMemo<Fil>(() => fils[slug] || {}, [fils, slug]),
    placed = !!place,
    dq = useSlow(fil.q || ""),
    eff = useMemo(() => ({ ...fil, q: dq || undefined }), [fil, dq]),
    setF_ = (f: Partial<Fil>) => {
      setFils((a) => ({ ...a, [slug]: { ...(a[slug] || {}), ...f } }));
    };
  const base = useMemo(
    () =>
      placed
        ? L.listIn(
            d,
            kind,
            {
              ...eff,
              topic: undefined,
              kind: undefined,
              need: undefined,
              makes: undefined,
              lo: undefined,
              hi: undefined,
            },
            day,
          )
        : E.search(d, kind, "", day),
    [d, kind, eff, day, placed],
  );
  const org =
      place?.rec === "job"
        ? side.find((x): x is Extract<Side, { v: "org" }> => x.v === "org")
            ?.name
        : undefined,
    seek_ = s.things.find((x) => x.track === "work") || E.nobody,
    mineF = useMemo(
      () =>
        new Set(
          seek_ === E.nobody
            ? []
            : E.all(d, seek_, day)
                .filter((f) => f.kind === "job")
                .map((f) => f.dot!.i),
        ),
      [d, seek_, day],
    ),
    hasAll = useCallback(
      (i: number) => {
        const l = R.jobAsks(d.jobs[i]!).filter((a) => !a.soft);
        return (
          l.length > (mineF.has(i) ? 0 : 1) &&
          l.every(
            (a) =>
              (a.key !== "years" || mineF.has(i)) &&
              R.answer(s.me, seek_, a) === "yes",
          )
        );
      },
      [d, mineF, s.me, seek_],
    ),
    ids = useMemo(() => {
      const l = placed ? L.listIn(d, kind, eff, day) : base;
      return eff.mine && kind === "job" ? l.filter(hasAll) : l;
    }, [d, base, eff, kind, day, placed, hasAll]),
    unit: L.Unit = fil.unit || "hour",
    payMode = place?.rec === "job" && by === "pay",
    isOn = Object.entries(fil).some(
      ([k, v]) => v !== undefined && v !== "" && k !== "unit",
    );
  const counts = useMemo(
      () =>
        Object.fromEntries(
          PLACES.map((p) => [p.rec, E.search(d, p.rec, "", day).length]),
        ) as Record<Rec, number>,
      [d, day],
    ),
    fresh = useMemo(() => E.search(d, "job", "", day, true).length, [d, day]);
  const rec = top_?.v === "rec" ? top_.f : null,
    pool = useMemo(
      () =>
        new Set(
          mine
            ? E.all(d, mine, day)
                .map((f) => f.dot && f.dot.t + f.dot.i)
                .filter(Boolean)
            : [],
        ),
      [d, mine, day],
    );

  /* the picture: one place, on top of every page */
  const [box, setBox] = useState<[number, number]>([1, 1]),
    [towers, setTowers] = useState<Tower[]>([]),
    CW = box[0],
    CH = box[1];
  useLayoutEffect(() => {
    const el = stage.current!;
    const f = () => setBox([el.clientWidth, el.clientHeight]);
    f();
    const o = new ResizeObserver(f);
    o.observe(el);
    return () => o.disconnect();
  }, []);
  useLayoutEffect(() => {
    const f = new World(
      cv.current!,
      {
        job: d.jobs.length,
        event: d.events.length,
        program: d.funding.length,
        place: d.places.length,
      },
      (i) => d.jobs[i]![17] >= d.read,
    );
    setF(f);
    return () => f.stop();
  }, [d]);
  const show =
    page === "today" && lead ? lead.t : page === "home" ? undefined : t;
  const body: Body = useMemo(() => {
    if (!show) {
      return { id: "rocket", parts: [] };
    }
    const all = show.kin
      ? K.partsOf(show).map((p) => p.id)
      : [
          ...new Set(E.next(d, { ...show, have: [] }, day).map((m) => m.id)),
        ].sort();
    return {
      id: show.id + show.icon,
      path: iconPath(show.icon),
      parts: all.map((id) => ({ id, on: show.have.includes(id) })),
    };
  }, [show, d, day]);
  const drawn = payMode ? base : ids;
  const city = useMemo(
    () => ({
      kind,
      groups: payMode ? L.payCols(d, drawn, unit) : E.groups(d, kind, drawn),
      flat: payMode,
      id: payMode
        ? `pay|${unit}|${drawn.length}|${drawn[0]}|${dq}|${CW}x${CH}`
        : `${kind}|${JSON.stringify(eff)}|${day}|${CW}x${CH}`,
    }),
    [d, kind, drawn, payMode, unit, dq, eff, day, CW, CH],
  );
  const lit = useMemo(() => {
    if (thinkL) {
      return thinkL;
    }
    if (payMode) {
      return fil.lo === undefined && fil.hi === undefined
        ? null
        : new Set(ids.map((i) => "j" + i));
    }
    if ((page !== "mine" && page !== "today") || !show) {
      return null;
    }
    const l =
      page === "mine" && tab === "next" && cur
        ? cur.gains
        : opens[show.id] || [];
    return new Set(
      l.map((f) => f.dot && f.dot.t + f.dot.i).filter((x): x is string => !!x),
    );
  }, [page, show, cur, opens, tab, payMode, ids, fil.lo, fil.hi, thinkL]);
  const high = Math.max(1, ...towers.map((x) => x.top)),
    ground =
      CH -
      (page === "home"
        ? sm
          ? 40
          : 64
        : page === "place"
          ? payMode
            ? 30
            : sm
              ? 6
              : 8
          : 5),
    room_ = CH - (sm ? 148 : 126),
    lift =
      page === "place"
        ? Math.min(1, (payMode ? CH - (sm ? 132 : 112) : room_) / high)
        : page === "home"
          ? sm
            ? 0.3
            : 0.6
          : Math.min(0.5, (CH * 0.4) / high);
  const hot =
    page === "today" && lead
      ? lead.f.part
      : page === "mine" && tab === "next"
        ? (cur?.id ?? null)
        : null;
  useLayoutEffect(() => {
    if (!F || CW < 2) {
      return;
    }
    F.size(CW, CH);
    const z = Math.min(CW * 0.5, CH * 1.1);
    const rect =
      page === "home"
        ? sm
          ? { x: CW * 0.12, y: 56, w: CW * 0.76, h: CH * 0.38 }
          : { x: CW * 0.5, y: 30, w: CW * 0.44, h: CH * 0.62 }
        : page === "place"
          ? { x: CW * 0.4, y: -CH * 2, w: 200, h: 200 }
          : sm
            ? {
                x: CW - 158,
                y: 40,
                w: 150,
                h:
                  CH -
                  (page !== "mine"
                    ? 96
                    : (s.want?.[mine!.id] || []).length > 1
                      ? 196
                      : 158),
              }
            : { x: CW - z - 24, y: 14, w: z, h: CH - 24 };
    F.set({
      body,
      rect,
      hide: page === "place",
      hot,
      city,
      cx: CW / 2,
      pickT: org || null,
      lift,
      ground,
      dim: page === "place" ? 1 : page === "home" ? 0.9 : 0.42,
      lit,
      spot: rec?.dot ? rec.dot.t + rec.dot.i : null,
      pan: page === "place" && !payMode,
    });
    if (F.towers !== towers) {
      setTowers(F.towers);
    }
  }, [
    F,
    CW,
    CH,
    sm,
    page,
    body,
    hot,
    city,
    lit,
    ground,
    lift,
    org,
    rec,
    towers,
    mine,
    payMode,
    s.want,
  ]);

  /* what a person does */
  useEffect(() => save(s, S), [s, save]);
  useEffect(() => {
    if (!toast) {
      return;
    }
    const x = setTimeout(() => setToast(null), 5200);
    return () => clearTimeout(x);
  }, [toast]);
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        ask_.current?.focus();
      } else if (e.key === "Escape") {
        if (held) {
          hold(null);
        } else {
          back();
        }
      }
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [held]);
  const note = (
    a: State,
    th: string,
    what: string,
    k?: Kind,
    you?: boolean,
  ): E.Note[] => [...a.log, { t: th, at: day, what, kind: k, you }];
  const change = (id: string, f: (x: Thing) => Thing) =>
    S((a) => ({ ...a, things: a.things.map((x) => (x.id === id ? f(x) : x)) }));
  const add = (
    said: string,
    parts: Part[] = W_.understand(said, d, day),
    quiet = false,
  ): Thing | undefined => {
    const w = said.trim();
    if (w.length < 2) {
      return;
    }
    const n =
        1 +
        Math.max(
          0,
          // A number stays spent after its thing is gone: its answers are still kept.
          ...[
            ...s.things.map((x) => x.id),
            ...s.log.map((x) => x.t),
            ...Object.keys(s.out).map((k) => k.split("/")[0] ?? ""),
          ].map((id) => Number(id.slice(1)) || 0),
        ),
      x: Thing = K.shape(
        E.start(d, w.replace(/^https?:\/\/(www\.)?/, ""), day, n),
      );
    const jq = parts.find((p) => p.kind === "job")?.fil.q;
    if (x.track === "work" && jq) {
      x.name = jq.replace(/^./, (c) => c.toUpperCase()) + " job";
    }
    const want = parts
      .filter(
        (p) =>
          p.kind !== "event" &&
          (x.track === "work" ? p.kind === "job" : p.kind !== "job"),
      )
      .map((p) => ({
        kind: p.kind,
        fil: { ...p.fil, q: undefined } as Fil,
      }));
    if (x.track === "work" && !want.length) {
      want.push({ kind: "job", fil: {} });
    }
    if (
      x.track === "sell" &&
      !want.some((p) => p.kind === "place" && p.fil.kind !== "kitchen")
    ) {
      const makes = W_.makesOf(w);
      want.unshift({ kind: "place", fil: makes ? { makes } : {} });
    }
    want.sort(
      (a, b) => Number(b.kind === "place") - Number(a.kind === "place"),
    );
    const nx = {
      ...s,
      things: [...s.things, x],
      on: x.id,
      log: note(s, x.id, "Started here"),
      want: { ...s.want, [x.id]: want },
    };
    S(nx);
    setTab("next");
    if (!quiet) {
      go("mine-" + x.id);
    }
    return x;
  };
  const skip = (x: Y.Yes) => {
    const k = E.key(x.t, x.f);
    S((a) => ({ ...a, past: [...a.past, k] }));
    shut();
    setToast({
      text: "Gone",
      undo: () => S((a) => ({ ...a, past: a.past.filter((y) => y !== k) })),
    });
  };
  /* a market letter should come from the thing you sell, not from your job search */
  const whose = (k: Rec, i: number): Thing | undefined => {
    const w = k === "job" ? ["work"] : ["sell", "make", "idea"],
      l = s.things.filter((x) => w.includes(x.track));
    const x =
      l.find((y) => y.id === s.on) || l[0] || (k === "event" ? t : undefined);
    return x &&
      k === "job" &&
      !(
        x.id === seek_.id
          ? mineF
          : new Set(
              E.all(d, x, day)
                .filter((f) => f.kind === "job")
                .map((f) => f.dot!.i),
            )
      ).has(i)
      ? { ...x, off: "j" + i }
      : x;
  };
  const asker =
      s.things.find((x) => x.id === s.on && x.track !== "hire") ||
      s.things.find((x) => x.track !== "hire"),
    seeker = s.things.find((x) => x.track === "work"),
    who = useMemo(
      () => ({ t: seeker || E.nobody, me: s.me, field: mineF }),
      [seeker, s.me, mineF],
    );
  const say_ = (th: Thing, a: R.Ask, v: string) => {
    const own =
      a.key === "years" ||
      a.key[0] === "q" ||
      a.key.startsWith("k-") ||
      a.key.startsWith("s-");
    S((x) => ({
      ...x,
      me: { ...x.me, [R.slot(th, a.key)]: v },
      things: own
        ? x.things
        : x.things.map((y) =>
            y.id !== th.id
              ? y
              : {
                  ...y,
                  have:
                    v === "yes"
                      ? [...new Set([...y.have, a.key])]
                      : y.have.filter((h) => h !== a.key),
                },
          ),
    }));
  };
  const visit = (f: Find, th: Thing) => show_({ v: "rec", f, t: th });
  const done = (th: Thing, p: string, head: string) => {
    const before = new Set(E.open(d, th, day).map((f) => f.id)),
      nt = { ...th, have: [...th.have, p] },
      got = E.open(d, nt, day).filter((f) => !before.has(f.id));
    F?.ship(p);
    setSel(null);
    S((a) => ({
      ...a,
      things: a.things.map((x) => (x.id === th.id ? nt : x)),
      log: note(a, th.id, head),
    }));
    show_({ v: "won", head, got, t: nt });
  };
  const mark = (f: Find, th: Thing, st: E.Out["st"], to?: string) => {
    const k = E.key(th, f);
    S((a) => ({
      ...a,
      out: {
        ...a.out,
        [k]: { st, at: day, to, title: f.title, org: f.org, kind: f.kind },
      },
      log: note(
        a,
        th.id,
        st === "given"
          ? `Gave ${f.title} to ${to === "Your agent" ? "your agent" : to}`
          : f.go === "room"
            ? `Going to ${f.title}`
            : f.go === "ask"
              ? `Asked ${f.title}`
              : f.kind === "job"
                ? `Applied: ${f.title}`
                : f.go === "steps"
                  ? `Signed up for ${f.title}`
                  : f.kind === "money"
                    ? `Applied to ${f.title}`
                    : `Started ${f.title}`,
        f.kind,
      ),
    }));
    shut();
    setToast({
      text:
        st === "given"
          ? to === "Your agent"
            ? "Copied. Send it to your agent"
            : `Copied. Send it to ${to}`
          : f.go === "room"
            ? "You’re going"
            : "It’s in Waiting",
    });
  };
  const sent = (k: string, th: Thing, o: E.Out) =>
    S((a) => ({
      ...a,
      out: { ...a.out, [k]: { ...o, st: "sent" } },
      log: note(
        a,
        th.id,
        `${o.to === "Your agent" ? "Your agent" : o.to} sent ${o.title}`,
        o.kind,
      ),
    }));
  const heard = (k: string, th: Thing, o: E.Out, st: "yes" | "no") => {
    S((a) => ({
      ...a,
      out: { ...a.out, [k]: { ...o, st, back: day } },
      log: note(
        a,
        th.id,
        st === "yes" ? `${o.title} said yes` : `${o.title}: not now`,
        o.kind,
      ),
    }));
    if (st === "no") {
      setToast({ text: "Okay. There are more" });
      return;
    }
    const part = givenBy(k.slice(th.id.length + 1));
    if (o.kind === "step") {
      if (part && !th.have.includes(part)) {
        done(th, part, o.title);
      }
      return;
    }
    const g = E.yes(th, o.kind).filter((x) => !th.have.includes(x));
    if (g[0]) {
      done(th, g[0], "Somebody said yes");
    } else {
      show_({ v: "won", head: "Somebody said yes", t: th, got: [] });
    }
  };
  /* a step on the way to a first sale: sent, through, or turned down */
  const stepped = (
    th: Thing,
    key: string,
    o: Pick<E.Out, "st" | "title" | "org">,
  ) => {
    const k = `${th.id}/${key}`,
      was: E.Out = s.out[k] ?? { ...o, at: day, kind: "step" };
    if (o.st === "yes" || o.st === "no") {
      heard(k, th, was, o.st);
    } else {
      S((a) => ({
        ...a,
        out: { ...a.out, [k]: was },
        log: note(a, th.id, `Sent: ${o.title}`, "step"),
      }));
    }
  };
  const copy = useCallback((x: string, then?: string) => {
    navigator.clipboard.writeText(x).then(
      () => then && setToast({ text: then }),
      () => setToast({ text: "Select the words to copy them" }),
    );
  }, []);
  const eye = (w: Omit<E.Watch, "at">) => {
      const on = watched(w.kind, w.q);
      S((a) => ({
        ...a,
        watch: on
          ? a.watch.filter((x) => !(x.kind === w.kind && x.q === w.q))
          : [...a.watch, { ...w, at: day }],
      }));
      setToast({
        text: on
          ? "Stopped watching"
          : sm
            ? "Watching. It’s in Today"
            : "It’s in your sidebar now",
      });
    },
    watched = (k: Rec, x: string) =>
      s.watch.some((w) => w.kind === k && w.q === x);
  const slugOf = (k: Rec) => PLACES.find((p) => p.rec === k)!.slug,
    toPlace = (k: Rec, x: { q?: string; org?: string; rec?: number }) => {
      const f =
        x.rec === undefined
          ? null
          : E.record(d, whose(k, x.rec), k, x.rec, day);
      go(slugOf(k));
      if (x.q) {
        setFils({ [slugOf(k)]: { q: x.q } });
      }
      if (x.org) {
        show_({ v: "org", name: x.org });
      } else if (f) {
        show_({ v: "rec", f, t: whose(k, x.rec!) || E.nobody });
      }
    };
  const find = (k: string): Find | undefined => {
    const [id, ...r] = k.split("/"),
      th = s.things.find((x) => x.id === id),
      fid = r.join("/");
    if (!th) {
      return;
    }
    const f = E.all(d, th, "2026-01-01").find((x) => x.id === fid);
    if (f) {
      return f;
    }
    const [kd, ...rest] = fid.split(":"),
      i = d.ix[kd as Rec]?.at.get(rest.join(":"));
    return i === undefined
      ? undefined
      : E.record(d, th, kd as Rec, i, day) || undefined;
  };
  useEffect(() => {
    if (F) {
      F.tap = (x) => {
        if (!x || !place) {
          setSide([]);
          return;
        }
        if (place.rec === "job") {
          show_({ v: "org", name: x.key });
        } else if (place.rec === "event") {
          document.getElementById("d" + x.key)?.scrollIntoView();
        } else {
          setFils((a) => ({
            ...a,
            [slug]: { ...(a[slug] || {}), kind: x.key.toLowerCase() },
          }));
        }
      };
    }
  }, [F, place, slug]);

  const minePlan = mine && plans[mine.id],
    planCard = (x: Thing, plan: Plan) => (
      <First
        key={x.id}
        plan={plan}
        t={x}
        many={page === "today" && s.things.length > 1}
        open={(key) => {
          const f = find(`${x.id}/${key}`);
          if (f) {
            visit(f, x);
          }
        }}
        mark={(key, o) => stepped(x, key, o)}
      />
    );
  /* asking. Each call lands on the page it is about, with the same filters a person would set */
  const askIt = (q_: string) => {
    stopper.current?.abort();
    const c = new AbortController(),
      id = Date.now();
    stopper.current = c;
    setRun({
      id,
      q: q_,
      steps: [],
      text: "",
      picks: [],
      busy: true,
    });
    setToast(null);
    setSide([{ v: "run" }]);
    setFlip(false);
    void askRun(
      d,
      day,
      q_,
      (f) => setRun((r) => (r && r.id === id ? f(r) : r)),
      (k, f) => follow(k, f),
      c.signal,
    );
  };
  const follow = (k: Rec, f: Fil) => {
    const to = slugOf(k);
    if (k === "job") {
      setBy("pay");
    }
    setFils((a) => ({ ...a, [to]: f }));
    setSlug(to);
    window.history.pushState(null, "", `${BASE}/${to}`);
  };
  useEffect(() => () => stopper.current?.abort(), []);

  /* one thing said, one thing done. The box, the terminal and Claude all end up here */
  const setWant = (id: string, i: number, f: Partial<Fil>, whole = false) =>
    S((a) => ({
      ...a,
      want: {
        ...a.want,
        [id]: ((a.want?.[id] || []) as Part[]).map((p, k) =>
          k === i
            ? { kind: p.kind, fil: whole ? (f as Fil) : { ...p.fil, ...f } }
            : p,
        ),
      },
    }));
  const tellYou = (th: Thing, facts: { key: string; v: string }[]) => {
    for (const x of facts) {
      say_(th, { key: x.key, name: "", q: "", by: "them" }, x.v);
    }
  };
  const wanted: Part | undefined =
      page === "mine" && mine
        ? ((s.want?.[mine.id] || []) as Part[])[0]
        : undefined,
    onPlace = useMemo(
      () => (place ? { kind: place.rec, fil: eff } : undefined),
      [place, eff],
    );
  const act = (a: Act, said: string) => {
    const th = mine || t;
    switch (a.do) {
      case "steer": {
        const before = place ? fil : wanted!.fil,
          put = (f: Fil) =>
            place
              ? setFils((x) => ({ ...x, [slug]: f }))
              : setWant(mine!.id, 0, f, true);
        put(a.r.fil);
        setToast({
          text:
            a.r.did.join(", ").replace(/^./, (c) => c.toUpperCase()) ||
            "Same as before",
          undo: () => put(before),
        });
        return;
      }
      case "see": {
        const to = slugOf(a.p.kind);
        go(to);
        if (a.p.kind === "job") {
          setBy("pay");
        }
        setFils({ [to]: a.p.fil });
        return;
      }
      case "mine":
        add(said, a.parts);
        return;
      case "tell":
        if (th) {
          const was = s;
          tellYou(th, a.facts);
          setToast({ text: "Remembered", undo: () => S(was) });
        }
        return;
      case "stuck":
        if (th) {
          const was = s;
          S((x) => ({ ...x, stuck: { ...x.stuck, [th.id]: a.what } }));
          setTab("log");
          go("mine-" + th.id);
          setToast({ text: "On your card for the room", undo: () => S(was) });
        }
        return;
      case "done":
        if (th) {
          const was = s;
          S((x) => ({ ...x, log: note(x, th.id, a.what, undefined, true) }));
          setTab("log");
          go("mine-" + th.id);
          setToast({
            text: `On the record for ${th.name}`,
            undo: () => S(was),
          });
        }
        return;
      case "ready":
        go("today");
        return;
      case "ask":
        askIt(a.q);
    }
  };
  /* the same thing from a terminal: words back, and the same record changed */
  const tell = (y: Y.Yes): Ln => ({
    by: "bp",
    text: y.full
      ? "One thing is ready for your yes:"
      : `One thing is a question away: ${y.left!.q}`,
    yes: {
      title: `${y.f.title}${y.f.org ? `, ${y.f.org}` : ""}`,
      pairs: y.pairs.slice(0, 3).map((p) => [p.you, p.them]),
    },
  });
  const termRun = (x: string) => {
    const th = t,
      out: Ln[] = [{ by: "you", text: x }],
      low = x.toLowerCase().trim(),
      put = (l: Ln) => out.push(l),
      up = [...term].reverse().find((l) => l.yes),
      y = yeses_[0];
    if (
      /^git (push|commit)/.test(low) ||
      /^(deploy|npm publish|gh pr merge)/.test(low)
    ) {
      const b = Y.seen(th)[0];
      if (th && b) {
        put({ by: "tool", text: b.raw });
        put({
          by: "bp",
          text: `Kept one line for ${th.name}, private: “${b.what}.” You didn’t have to write it up.`,
        });
        if (y) {
          put(tell(y));
        }
      } else {
        put({
          by: "bp",
          text: th
            ? `${th.name} isn’t watching a repo, so there’s nothing to keep.`
            : "Say what you’re making first.",
        });
      }
    } else if (/^(y|yes)$/.test(low) && up && y) {
      put({
        by: "bp",
        text: y.full
          ? "Your note is on the clipboard and their page is open in Buffalo Projects. You send it."
          : `Tell me first: ${y.left!.q}`,
      });
      if (y.full) {
        if (y.f.kind === "job") {
          void copy(R.letter(R.draft(d, y.f, y.t, s.me).bits));
        }
        visit(y.f, y.t);
      }
    } else if (/^(n|no|skip)$/.test(low) && up && y) {
      S((a) => ({ ...a, past: [...a.past, E.key(y.t, y.f)] }));
      put({ by: "bp", text: "Gone. It won’t come back." });
    } else {
      const a = W_.acts(x, { things: s.things }, d, day)[0];
      if (
        !a ||
        (a.do === "see" &&
          !a.n &&
          !/job|hir|work|event|grant|loan|fund|sell|market|money/i.test(x))
      ) {
        put({
          by: "bp",
          text: "I didn’t get that. Say what you want, what you finished, or what you’re stuck on.",
        });
      } else if (a.do === "ready") {
        if (y) {
          put(tell(y));
          put({
            by: "bp",
            text: y.full
              ? "y opens it with your note copied. n lets it go."
              : "Say the answer and I’ll look again.",
          });
        } else {
          const n = Y.looked(d, day);
          put({
            by: "bp",
            text: `Nothing needs you. I went through ${n.jobs.toLocaleString("en-US")} jobs, ${n.programs} ways to get money and ${n.places} places to sell.`,
          });
        }
      } else if (a.do === "stuck" && th) {
        S((z) => ({ ...z, stuck: { ...z.stuck, [th.id]: a.what } }));
        put({
          by: "bp",
          text: `Got it. “${a.what}” is on your card for the next room. Only you can see it.`,
        });
      } else if (a.do === "done" && th) {
        S((z) => ({ ...z, log: note(z, th.id, a.what, undefined, true) }));
        put({
          by: "bp",
          text: `On the record for ${th.name}, as something you said.`,
        });
      } else if (a.do === "tell") {
        const w =
          s.things.find((z) => z.track === "work") &&
          a.facts.some((z) => z.key === "years" || z.key === "cdl")
            ? s.things.find((z) => z.track === "work")!
            : th;
        if (w) {
          tellYou(w, a.facts);
          put({
            by: "bp",
            text: `Remembered: ${actWords(a).title}. I’ll check what that opens.`,
          });
        }
      } else if (a.do === "mine") {
        const n = add(x, a.parts, true);
        put({
          by: "bp",
          text: n
            ? `Looking for ${n.name.toLowerCase()} from now on. I’ll stay quiet until something’s ready.`
            : "Say a little more.",
        });
      } else {
        const parts =
          a.do === "see" ? [a.p] : W_.understand(x, d, day).slice(0, 2);
        for (const p of parts) {
          const l = L.listIn(d, p.kind, p.fil, day),
            c = L.callFor(p.kind, p.fil, d);
          put({ by: "tool", text: L.ink(c) });
          put({
            by: "bp",
            text: l.length
              ? `${l.length.toLocaleString("en-US")} ${KIND[p.kind].name.toLowerCase()}. Read ${say(d.read)}.`
              : "Nothing on the record says that right now.",
            list: l.slice(0, 4).map((i) => ({
              ...E.line(d, p.kind, i),
              go: () => {
                const f = E.record(d, whose(p.kind, i), p.kind, i, day);
                if (f) {
                  visit(f, whose(p.kind, i) || E.nobody);
                }
              },
            })),
          });
        }
      }
    }
    setTerm((l) => [...l, ...out]);
  };

  /* the pieces of the frame */
  const dock = (hero = false) => (
    <Dock
      d={d}
      day={day}
      things={s.things}
      place={onPlace}
      wanted={wanted}
      run={act}
      think={think}
      hero={hero}
      ask={ask_}
      open={(k, i) => {
        const f = E.record(d, whose(k, i), k, i, day);
        if (f) {
          visit(f, whose(k, i) || E.nobody);
        }
      }}
      org={(n) => toPlace("job", { org: n })}
      thing={(x) => {
        S((a) => ({ ...a, on: x.id }));
        setTab("next");
        go("mine-" + x.id);
      }}
      hold={
        hero
          ? sm
            ? "What are you working on?"
            : "What are you making, or looking for?"
          : place
            ? place.rec === "job"
              ? "Try “no nights, near Batavia”"
              : place.rec === "event"
                ? "Try “free, this weekend”"
                : place.rec === "place"
                  ? "Try “food, taking makers”"
                  : "Try “a $10,000 grant”"
            : page === "mine" && mine?.track === "work"
              ? "Try “I have 5 years and a CDL”"
              : page === "mine"
                ? "Say what you finished, or what you’re stuck on"
                : "Say what you want"
      }
    />
  );
  const exs = (
    <div className={cx("exs")}>
      {EX.map((x) => (
        <Tap key={x} onClick={() => add(x)}>
          {x}
        </Tap>
      ))}
    </div>
  );
  const Item = ({
    to,
    icon,
    name,
    n,
    hotN,
  }: {
    to: string;
    icon: ReactNode;
    name: string;
    n?: number;
    hotN?: boolean;
  }) => (
    <Tap
      look={"item" + (hotN ? " hotn" : "")}
      aria-current={
        (page === "home" ? "" : page === "today" ? "today" : slug) === to
          ? "page"
          : undefined
      }
      onClick={() => {
        if (to.startsWith("mine-")) {
          S((a) => ({ ...a, on: to.slice(5) }));
        }
        setTab("next");
        go(to);
      }}
    >
      {icon}
      <span>{name}</span>
      {!!n && <em>{n.toLocaleString("en-US")}</em>}
    </Tap>
  );
  const bar = (
    <aside className={cx("bar")}>
      <Tap look="logo" onClick={() => go(s.things.length ? "today" : "home")}>
        <RocketMark />
        <span>Buffalo Projects</span>
      </Tap>
      <nav aria-label="Main">
        <div>
          {HOME.map((h) => (
            <Item
              key={h.slug}
              to={h.slug}
              icon={<h.icon size={20} weight="fill" />}
              name={h.name}
              n={
                h.slug === "waiting"
                  ? out
                  : h.slug === "today"
                    ? yeses_.length
                    : undefined
              }
              hotN
            />
          ))}
        </div>
        <div>
          <h2>
            Yours
            <Tap
              aria-label="Add something you’re doing"
              onClick={() => ask_.current?.focus()}
            >
              <Plus size={16} weight="bold" />
            </Tap>
          </h2>
          {s.things.map((x) => (
            <Item
              key={x.id}
              to={"mine-" + x.id}
              icon={<Glyph t={x} s={20} />}
              name={x.name}
              n={opens[x.id]?.length}
            />
          ))}
        </div>
        <div>
          <h2>Buffalo</h2>
          {PLACES.map((p) => (
            <Item
              key={p.slug}
              to={p.slug}
              icon={<p.icon size={20} weight="fill" />}
              name={p.name}
              n={counts[p.rec]}
            />
          ))}
        </div>
        {!!s.watch.length && (
          <div>
            <h2>Watching</h2>
            {s.watch.map((w) => (
              <Tap
                key={w.kind + w.q}
                look="item"
                onClick={() =>
                  toPlace(w.kind, w.org ? { org: w.q } : { q: w.q })
                }
              >
                {w.org && d.marks[w.q] ? (
                  <img src={d.marks[w.q]} alt="" />
                ) : (
                  <Eye size={20} weight="fill" />
                )}
                <span>{w.q}</span>
                {!!E.news(d, w, day).fresh.length && (
                  <em className={cx("fresh")}>
                    {E.news(d, w, day).fresh.length} new
                  </em>
                )}
              </Tap>
            ))}
          </div>
        )}
      </nav>
      <a className={cx("item sand")} href={account || SIGN_IN}>
        <GearSix size={20} weight="fill" />
        <span>{account ? "Account" : "Sign in"}</span>
      </a>
    </aside>
  );
  const siblings =
    page === "mine" && s.things.length > 1
      ? s.things.map((x) => ({
          to: "mine-" + x.id,
          name: x.name,
          icon: <Glyph t={x} s={18} />,
        }))
      : page === "place"
        ? PLACES.map((p) => ({
            to: p.slug,
            name: p.name,
            icon: <p.icon size={17} weight="fill" />,
          }))
        : [];
  const foot = (
    <nav className={cx("foot")} aria-label="Main">
      {(
        [
          ["today", "Today", Sun, "today"],
          ["mine", "Yours", RocketMark, t ? "mine-" + t.id : "today"],
          ["place", "Buffalo", Briefcase, place?.slug || "jobs"],
          ["agent", "Tools", Robot, "agent"],
        ] as const
      ).map(([k, l, I, to]) => (
        <Tap
          key={k}
          aria-current={page === k ? "page" : undefined}
          onClick={() => {
            setTab("next");
            go(to);
          }}
        >
          {k === "mine" ? <RocketMark s={24} /> : <I size={23} weight="fill" />}
          <span>{l}</span>
          {k === "today" && !!yeses_.length && <em>{yeses_.length}</em>}
        </Tap>
      ))}
    </nav>
  );

  const yeses = t
      ? waits.filter((x) => x.t!.id === t.id && x.o.st === "yes").length
      : 0,
    soonest = useMemo(
      () =>
        s.things
          .flatMap((x) =>
            (opens[x.id] || [])
              .filter(
                (f) =>
                  (f.due || f.when?.date || "") > day &&
                  !yeses_.some((y) => y.build && y.f.id === f.id),
              )
              .map((f) => ({ f, t: x, at: f.due || f.when!.date })),
          )
          .sort((a, b) => a.at.localeCompare(b.at))
          .filter((x, i, l) => l.findIndex((y) => y.f.id === x.f.id) === i)
          .slice(0, 5),
      [s.things, opens, day, yeses_],
    );
  const news = useMemo(() => {
    const l = E.search(d, "job", "", day, true),
      mineI = new Set(
        Object.values(opens)
          .flat()
          .filter((f) => f.kind === "job")
          .map((f) => f.dot!.i),
      ),
      seen = new Set<string>();
    return [...l]
      .sort(
        (a, b) =>
          Number(hasAll(b)) - Number(hasAll(a)) ||
          Number(mineI.has(b)) - Number(mineI.has(a)) ||
          Number(!!d.jobs[b]![3]) - Number(!!d.jobs[a]![3]),
      )
      .filter((i) => !seen.has(d.jobs[i]![1]) && seen.add(d.jobs[i]![1]))
      .slice(0, 3);
  }, [d, opens, day, hasAll]);
  const fits = useMemo(
    () =>
      place?.rec === "job" && !isOn
        ? s.things
            .filter((x) => x.track === "work")
            .map((x) => ({
              t: x,
              ids: (opens[x.id] || [])
                .filter((f) => f.kind === "job" && f.dot)
                .map((f) => f.dot!.i),
            }))
            .filter((x) => x.ids.length)
        : [],
    [place, isOn, s.things, opens],
  );
  const maker = !!s.things.length && s.things.every(K.isBuild),
    bt = maker
      ? s.things.find((x) => x.id === s.on) || s.things[0]!
      : undefined,
    locked = bt ? E.all(d, bt, day).length - (opens[bt.id] || []).length : 0;
  const HEAD = new Map<string, [string, string]>(
    Object.entries({
      today: ["Today", long(day)],
      waiting: ["Waiting", out ? `${out} out there` : ""],
      mine: [
        mine?.name || "",
        mine && mine.said.toLowerCase() !== mine.name.toLowerCase()
          ? mine.said
          : "",
      ],
      place: [
        place?.name || "",
        place
          ? isOn
            ? `${ids.length.toLocaleString("en-US")} of ${counts[kind].toLocaleString("en-US")}`
            : `${counts[kind].toLocaleString("en-US")} open`
          : "",
      ],
      agent: ["In your tools", "The same record, without coming here."],
      home: ["", ""],
    }),
  );
  const waitRow = ({ k, o, t: th }: (typeof waits)[number], head: string) => {
    const f = find(k);
    return (
      <Line
        key={k}
        badge={
          f ? (
            <Badge f={f} />
          ) : (
            <span className={cx("tile")}>
              <Glyph t={th!} />
            </span>
          )
        }
        title={o.title}
        sub={
          <>
            <Glyph t={th!} s={14} />
            {th!.name}, {say(o.at)}
          </>
        }
        on={!!f && rec?.id === f.id}
        open={f ? () => visit(f, th!) : undefined}
        end={
          head === "You started" && k.includes("/step:") ? (
            <span className={cx("ends")}>
              <Tap look="yn" onClick={() => heard(k, th!, o, "yes")}>
                It came through
              </Tap>
              <Tap look="yn" onClick={() => heard(k, th!, o, "no")}>
                They said no
              </Tap>
            </span>
          ) : head === "Heard back?" ? (
            <span className={cx("ends")}>
              <Tap look="yn" onClick={() => heard(k, th!, o, "yes")}>
                Yes
              </Tap>
              <Tap look="yn" onClick={() => heard(k, th!, o, "no")}>
                No
              </Tap>
            </span>
          ) : head === "With someone" ? (
            <span className={cx("ends")}>
              <em className={cx("with")} aria-label={o.to}>
                {o.to === "Your agent" ? (
                  <Robot size={18} weight="fill" />
                ) : (
                  o.to?.[0]?.toUpperCase()
                )}
              </em>
              <Tap look="yn" onClick={() => sent(k, th!, o)}>
                It’s sent
              </Tap>
            </span>
          ) : (
            <em className={cx("end")}>
              {o.st === "yes"
                ? "Yes"
                : o.st === "no"
                  ? "Not now"
                  : o.kind === "room" && f?.when
                    ? say(f.when.date)
                    : ""}
            </em>
          )
        }
      />
    );
  };

  return (
    <Mine.Provider value={who}>
      <div
        className={cx(
          `frame p-${page}${sm ? " sm" : ""}${W >= 1700 ? " roomy_" : ""}${W >= 1900 ? " wide_" : ""}${W >= 2400 ? " vast_" : ""}${top_ ? " has" : ""}${place ? " k-" + place.slug : ""}${payMode ? " pay" : ""}${sm && slim ? " slim" : ""} t-${tab}`,
        )}
      >
        <div className={cx("night")} />
        {page !== "home" && !sm && bar}
        <main>
          <header className={cx("cover")} ref={stage}>
            <canvas
              ref={cv}
              aria-label={
                page === "place"
                  ? "A skyline. Each dot is one real listing. Drag to move along it"
                  : "Drag to turn it"
              }
            />
            {page === "home" ? (
              <div className={cx("hero")}>
                <div className={cx("hl")}>
                  <RocketMark />
                  <b>Buffalo Projects</b>
                </div>
                <h1>
                  Build it
                  <br />
                  in Buffalo
                </h1>
                {dock(true)}
                {exs}
              </div>
            ) : (
              <>
                {sm && (
                  <div className={cx("mtop")}>
                    <Tap
                      look="logo"
                      onClick={() => go("today")}
                      aria-label="Today"
                    >
                      <RocketMark s={28} />
                    </Tap>
                    <span />
                    <a
                      className={cx("rnd")}
                      aria-label={account ? "Account" : "Sign in"}
                      href={account || SIGN_IN}
                    >
                      <GearSix size={19} weight="fill" />
                    </a>
                  </div>
                )}
                {place?.rec === "program" ? (
                  <Need fil={fil} set={setF_} n={ids.length} />
                ) : (
                  <m.div
                    className={cx("title")}
                    key={slug}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={spring}
                  >
                    {page === "mine" && mine ? (
                      <h1>
                        <Blank
                          look="nm_"
                          style={{
                            width: `${Math.max(3, mine.name.length + 1)}ch`,
                          }}
                          value={mine.name}
                          maxLength={30}
                          aria-label="Its name"
                          onChange={(e) =>
                            change(mine.id, (x) => ({
                              ...x,
                              name: e.target.value,
                            }))
                          }
                          onBlur={(e) => {
                            if (!e.target.value.trim()) {
                              change(mine.id, (x) => ({
                                ...x,
                                name: K.nameFor(x.said),
                              }));
                            }
                          }}
                          onKeyDown={(e) =>
                            e.key === "Enter" && e.currentTarget.blur()
                          }
                        />
                      </h1>
                    ) : (
                      <h1>{HEAD.get(page)![0]}</h1>
                    )}
                    {HEAD.get(page)![1] &&
                      !(
                        page === "mine" &&
                        !!((s.want?.[mine!.id] || []) as Part[]).length
                      ) && <p className={cx("count_")}>{HEAD.get(page)![1]}</p>}
                    {place && (
                      <Sentence
                        d={d}
                        kind={place.rec}
                        fil={fil}
                        set={setF_}
                        day={day}
                      />
                    )}
                    {page === "mine" &&
                      mine &&
                      ((s.want?.[mine.id] || []) as Part[])
                        .slice(0, sm ? 2 : 3)
                        .map((p, i) => (
                          <Sentence
                            key={p.kind + i}
                            d={d}
                            kind={p.kind}
                            fil={p.fil}
                            thing
                            set={(f) => setWant(mine.id, i, f)}
                            day={day}
                            keep={(x) => pool.has(KIND[p.kind].dot + x)}
                          />
                        ))}
                  </m.div>
                )}
                {place?.rec === "place" && (
                  <Map_
                    d={d}
                    ids={L.placesIn(d, { ...eff, town: undefined }, day)}
                    fil={fil}
                    set={setF_}
                    hover={hov}
                  />
                )}
                {payMode && (
                  <Brush
                    towers={towers}
                    mid={CW / 2}
                    ground={ground}
                    H={CH}
                    fil={fil}
                    set={setF_}
                    unit={unit}
                    n={ids.length}
                  />
                )}
                {place?.rec === "job" && (
                  <div className={cx("how")} role="group">
                    {(
                      [
                        ["hour", "By the hour"],
                        ["year", "By the year"],
                      ] as const
                    ).map(([k, l]) => (
                      <Tap
                        key={k}
                        aria-pressed={payMode && unit === k}
                        onClick={() => {
                          setBy("pay");
                          setF_({ unit: k, lo: undefined, hi: undefined });
                        }}
                      >
                        {l}
                      </Tap>
                    ))}
                    <Tap
                      aria-pressed={!payMode}
                      onClick={() => {
                        setBy("org");
                        setF_({ lo: undefined, hi: undefined });
                      }}
                    >
                      By company
                    </Tap>
                  </div>
                )}
                {place?.rec === "job" && !payMode && F && (
                  <Names
                    F={F}
                    towers={towers}
                    kind={kind}
                    W={sm ? 390 : 1200}
                    ground={ground}
                    lift={lift}
                    mid={CW / 2}
                    on={org || undefined}
                    pick={(x) => F.tap?.(x)}
                  />
                )}
              </>
            )}
          </header>
          {page !== "home" && (
            <section className={cx("sheet")} key={slug}>
              {sm && !!siblings.length && (
                <div className={cx("sibs")}>
                  {siblings.map((x) => (
                    <Tap
                      key={x.to}
                      ref={
                        slug === x.to
                          ? (el) =>
                              el?.scrollIntoView({
                                inline: "center",
                                block: "nearest",
                              })
                          : undefined
                      }
                      aria-pressed={slug === x.to}
                      onClick={() => go(x.to)}
                    >
                      {x.icon}
                      {x.name}
                    </Tap>
                  ))}
                </div>
              )}
              {page === "mine" && mine && (
                <div className={cx("tools")}>
                  <Tabs
                    id="mine"
                    on={tab}
                    set={(k) => {
                      setTab(k);
                      setSlim(false);
                      shut();
                    }}
                    list={[
                      ["next", "Next"],
                      ["open", "Open", opened.length],
                      ["log", "Record"],
                      ["page", "Share"],
                    ]}
                  />
                  <span className={cx("gap")} />
                  <Tap
                    look="tool ic"
                    aria-label={`Remove ${mine.name}`}
                    onClick={() => {
                      const was = s,
                        name = mine.name,
                        l = s.things.filter((x) => x.id !== mine.id);
                      S({
                        ...s,
                        things: l,
                        on: l[0]?.id || "",
                        hid: mine.project
                          ? [...(s.hid ?? []), mine.project]
                          : s.hid,
                      });
                      go(l.length ? "today" : "home");
                      setToast({
                        text: `${name} is gone`,
                        undo: () => {
                          S(was);
                          go(slug);
                        },
                      });
                    }}
                  >
                    <Trash size={19} weight="fill" />
                  </Tap>
                </div>
              )}
              <div
                className={cx("body")}
                key={slug + tab + (place ? fil.town || "" : "")}
                ref={body_}
                onScroll={(e) => {
                  if (!sm) {
                    return;
                  }
                  const el = e.currentTarget;
                  if (
                    !slim &&
                    el.scrollTop > 40 &&
                    el.scrollHeight - el.clientHeight > 240
                  ) {
                    setSlim(true);
                  } else if (slim && el.scrollTop < 4) {
                    setSlim(false);
                  }
                }}
              >
                {page === "today" && (
                  <div className={cx("two day")}>
                    <div className={cx("yeses")}>
                      <AnimatePresence mode="popLayout">
                        {yeses_.map((y, i) =>
                          y.build ? (
                            <BuildCard
                              key={E.key(y.t, y.f)}
                              many={s.things.length > 1}
                              first={!i}
                              y={y}
                              s={s}
                              day={day}
                              d={d}
                              look={() => visit(y.f, y.t)}
                              no={() => skip(y)}
                              me={(k, v) =>
                                S((a) => ({ ...a, me: { ...a.me, [k]: v } }))
                              }
                              copy={copy}
                              mark={(st, to) => mark(y.f, y.t, st, to)}
                            />
                          ) : (
                            <YesCard
                              key={E.key(y.t, y.f)}
                              first={!i}
                              y={y}
                              d={d}
                              s={s}
                              day={day}
                              many={s.things.length > 1}
                              look={() => visit(y.f, y.t)}
                              no={() => skip(y)}
                              answer={(a, v) => say_(y.t, a, v)}
                              me={(k, v) =>
                                S((a) => ({ ...a, me: { ...a.me, [k]: v } }))
                              }
                              copy={copy}
                              mark={(st, to) => mark(y.f, y.t, st, to)}
                            />
                          ),
                        )}
                      </AnimatePresence>
                      {firsts.map((x) =>
                        x.plan ? (
                          planCard(x.t, x.plan)
                        ) : x.n ? (
                          <FirstPart
                            key={x.t.id}
                            t={x.t}
                            n={x.n}
                            many={s.things.length > 1}
                            done={() =>
                              done(
                                x.t,
                                x.n!.id,
                                K.partsOf(x.t).find((p) => p.id === x.n!.id)
                                  ?.done || x.n!.name,
                              )
                            }
                            go={() => {
                              setSel(x.n!.id);
                              setTab("next");
                              go("mine-" + x.t.id);
                            }}
                          />
                        ) : productOf(x.t) && x.plan === undefined ? (
                          <FirstSoon key={x.t.id} t={x.t} />
                        ) : null,
                      )}
                      {firsts.some(
                        (x) => x.plan || x.n || productOf(x.t),
                      ) ? null : maker ? (
                        <section className={cx("quiet")}>
                          <h2>
                            {yeses_.length
                              ? "That’s all that needs you"
                              : "Nothing needs you yet"}
                          </h2>
                          {locked > 0 && <p>{locked} more open as you go.</p>}
                        </section>
                      ) : (
                        <Quiet d={d} day={day} some={!!yeses_.length} />
                      )}
                    </div>
                    <div className={cx("lists")}>
                      {sm && !!waits.length && (
                        <Tap look="wlink" onClick={() => go("waiting")}>
                          <HourglassMedium size={19} weight="fill" />
                          <b>Waiting to hear</b>
                          <em>{out || waits.length}</em>
                          <ArrowRight size={17} weight="bold" />
                        </Tap>
                      )}
                      {(() => {
                        const l = waits
                          .filter((x) => SECTIONS[0]![1](x.o))
                          .slice(0, 3);
                        return (
                          !!l.length && (
                            <section>
                              <h3>Heard back?</h3>
                              <ul className={cx("lines")}>
                                {l.map((x) => waitRow(x, "Heard back?"))}
                              </ul>
                            </section>
                          )
                        );
                      })()}
                      {asker && (
                        <One
                          d={d}
                          t={asker}
                          s={s}
                          day={day}
                          set={(a, v) => say_(asker, a, v)}
                          go={() => {
                            S((a) => ({ ...a, on: asker.id }));
                            setTab("next");
                            go("mine-" + asker.id);
                          }}
                        />
                      )}
                      {!!soonest.length && (
                        <section>
                          <h3>Coming up</h3>
                          <ol className={cx("rail")}>
                            {[...new Set(soonest.map((x) => x.at))]
                              .map((at) => ({
                                at,
                                l: soonest.filter((x) => x.at === at),
                              }))
                              .map(({ at, l }) => {
                                const n = Math.round(
                                  (Date.parse(at) - Date.parse(day)) / 864e5,
                                );
                                return (
                                  <li key={at}>
                                    <time>
                                      <b>{say(at).split(" ")[1]}</b>
                                      <small>{say(at).split(" ")[0]}</small>
                                      <em>
                                        {n === 1 ? "tomorrow" : `${n} days`}
                                      </em>
                                    </time>
                                    <div className={cx("grid")}>
                                      {l.map((x) => (
                                        <FindTile
                                          key={x.t.id + x.f.id}
                                          d={d}
                                          f={x.f}
                                          on={rec?.id === x.f.id}
                                          open={() => visit(x.f, x.t)}
                                          tag={
                                            <em className={cx("tag")}>
                                              <Glyph t={x.t} s={14} />
                                              {x.t.name}
                                              {x.f.due && !x.f.when
                                                ? ", last day"
                                                : ""}
                                            </em>
                                          }
                                        />
                                      ))}
                                    </div>
                                  </li>
                                );
                              })}
                          </ol>
                        </section>
                      )}
                      {sm && !!s.watch.length && (
                        <section>
                          <h3>Watching</h3>
                          <ul className={cx("lines")}>
                            {s.watch.map((w) => {
                              const n = E.news(d, w, day);
                              return (
                                <Line
                                  key={w.kind + w.q}
                                  badge={
                                    <span className={cx("tile")}>
                                      {w.org && d.marks[w.q] ? (
                                        <img src={d.marks[w.q]} alt="" />
                                      ) : (
                                        <Eye size={20} weight="fill" />
                                      )}
                                    </span>
                                  }
                                  title={w.q}
                                  open={() =>
                                    toPlace(
                                      w.kind,
                                      w.org ? { org: w.q } : { q: w.q },
                                    )
                                  }
                                  end={
                                    <em className={cx("end")}>
                                      {n.fresh.length
                                        ? `${n.fresh.length} new`
                                        : `${n.all.length} open`}
                                    </em>
                                  }
                                />
                              );
                            })}
                          </ul>
                        </section>
                      )}
                      {!maker && !!news.length && (
                        <section>
                          <h3>
                            New since yesterday
                            <Tap
                              look="lnk"
                              onClick={() => {
                                go("jobs");
                                setFils({ jobs: { fresh: true } });
                              }}
                            >
                              All {fresh}
                            </Tap>
                          </h3>
                          <div className={cx("grid")}>
                            {news.map((i) => (
                              <JobTile
                                key={i}
                                d={d}
                                i={i}
                                town
                                open={() => {
                                  const f = E.record(
                                    d,
                                    whose("job", i),
                                    "job",
                                    i,
                                    day,
                                  );
                                  if (f) {
                                    visit(f, whose("job", i) || E.nobody);
                                  }
                                }}
                              />
                            ))}
                          </div>
                        </section>
                      )}
                      {maker ? (
                        <section>
                          <h3>
                            {s.things.length > 1
                              ? `${bt!.name}, next`
                              : "Do next"}
                          </h3>
                          <ul className={cx("lines")}>
                            {E.next(d, bt!, day)
                              .filter(
                                (m) =>
                                  m.gains.length &&
                                  // Its plan already says these, with dates.
                                  !(
                                    plans[bt!.id] &&
                                    /^(?:food|tax|biz|sales)$/.test(m.id)
                                  ),
                              )
                              .slice(0, 4)
                              .map((m) => (
                                <Line
                                  key={m.id}
                                  badge={
                                    <span className={cx("tile")}>
                                      <Glyph t={bt!} />
                                    </span>
                                  }
                                  title={m.name}
                                  sub={m.said}
                                  open={() => {
                                    setTab("next");
                                    go("mine-" + bt!.id);
                                    setSel(m.id);
                                  }}
                                  end={
                                    <em className={cx("end plus")}>
                                      opens {m.gains.length}
                                    </em>
                                  }
                                />
                              ))}
                          </ul>
                        </section>
                      ) : (
                        <section>
                          <h3>Next steps</h3>
                          <ul className={cx("lines")}>
                            {s.things.map((x) => {
                              const m = E.next(d, x, day)[0];
                              return m && m.gains.length ? (
                                <Line
                                  key={x.id}
                                  badge={
                                    <span className={cx("tile")}>
                                      <Glyph t={x} />
                                    </span>
                                  }
                                  title={m.name}
                                  sub={x.name}
                                  open={() => {
                                    S((a) => ({ ...a, on: x.id }));
                                    setTab("next");
                                    go("mine-" + x.id);
                                  }}
                                  end={
                                    <em className={cx("end plus")}>
                                      +{m.gains.length}
                                    </em>
                                  }
                                />
                              ) : null;
                            })}
                          </ul>
                        </section>
                      )}
                    </div>
                  </div>
                )}

                {page === "mine" && mine && tab === "next" && fitPage && (
                  <Fit
                    key={mine.id}
                    d={d}
                    t={mine}
                    s={s}
                    day={day}
                    set={(a, v) => say_(mine, a, v)}
                    tile={(f) =>
                      f.kind === "job" ? (
                        <JobTile
                          d={d}
                          i={f.dot!.i}
                          town
                          on={rec?.id === f.id}
                          open={() => visit(f, mine)}
                        />
                      ) : (
                        <FindTile
                          d={d}
                          f={f}
                          on={rec?.id === f.id}
                          open={() => visit(f, mine)}
                        />
                      )
                    }
                    more={
                      mine.track !== "work" &&
                      !!nexts.filter((m) => m.get).length && (
                        <section className={cx("howto")}>
                          <h3>How to get one</h3>
                          <ul className={cx("lines")}>
                            {nexts
                              .filter((m) => m.get)
                              .slice(0, 4)
                              .map((m) => (
                                <li key={m.id}>
                                  <a
                                    href={m.get!.url}
                                    target="_blank"
                                    rel="noreferrer"
                                  >
                                    <b>{m.name}</b>
                                    <small>{m.said}</small>
                                  </a>
                                  {!!m.gains.length && (
                                    <em className={cx("end plus")}>
                                      +{m.gains.length}
                                    </em>
                                  )}
                                </li>
                              ))}
                          </ul>
                        </section>
                      )
                    }
                  />
                )}
                {page === "mine" &&
                  mine &&
                  tab === "next" &&
                  !starting &&
                  minePlan && (
                    <div className={cx("ontop_")}>
                      {planCard(mine, minePlan)}
                    </div>
                  )}
                {page === "mine" && mine && tab === "next" && starting && (
                  <Start
                    first={minePlan ? planCard(mine, minePlan) : undefined}
                    t={mine}
                    open={opened}
                    pick={(k) =>
                      change(mine.id, (x) =>
                        k
                          ? { ...K.shape(x, k), name: x.name }
                          : { ...x, kin: undefined, have: [] },
                      )
                    }
                    toggle={(p) => {
                      const on = mine.have.includes(p);
                      if (!on) {
                        F?.ship(p);
                      }
                      change(mine.id, (x) => ({
                        ...x,
                        have: on
                          ? x.have.filter((h) => h !== p)
                          : [...x.have, p],
                      }));
                    }}
                    done={() => {
                      change(mine.id, (x) => ({ ...x, told: true }));
                      go("today");
                    }}
                    tile={(f) => (
                      <FindTile
                        d={d}
                        f={f}
                        on={rec?.id === f.id}
                        open={() => visit(f, mine)}
                      />
                    )}
                  />
                )}
                {page === "mine" &&
                  mine &&
                  tab === "next" &&
                  !fitPage &&
                  !starting &&
                  (nexts.length ? (
                    <div className={cx("two moves")}>
                      <div>
                        <h3>
                          {mine.track === "work" ? "Get this" : "Do this"}
                        </h3>
                        <ul className={cx("parts")}>
                          {nexts.map((m) => (
                            <li key={m.id}>
                              <Tap
                                aria-pressed={cur?.id === m.id}
                                onClick={() => {
                                  setSel(m.id);
                                  shut();
                                }}
                              >
                                <span>
                                  <b>{m.name}</b>
                                  <small>{m.said}</small>
                                </span>
                                {!!m.gains.length && <em>+{m.gains.length}</em>}
                              </Tap>
                            </li>
                          ))}
                        </ul>
                        <div className={cx("acts")}>
                          {cur && (
                            <Tap
                              look="btn"
                              onClick={() =>
                                done(
                                  mine,
                                  cur.id,
                                  K.partsOf(mine).find((p) => p.id === cur.id)
                                    ?.done || cur.name,
                                )
                              }
                            >
                              <Check size={20} weight="bold" />I have it
                            </Tap>
                          )}
                          {cur?.get && (
                            <a
                              className={cx("btn soft")}
                              href={cur.get.url}
                              target="_blank"
                              rel="noreferrer"
                            >
                              How to get it
                              <ArrowUpRight size={18} weight="bold" />
                            </a>
                          )}
                        </div>
                      </div>
                      <div className={cx("lists")}>
                        <section className={cx(cur!.gains.length ? "" : "nil")}>
                          <h3>And it opens</h3>
                          <div className={cx("grid")} key={cur!.id}>
                            {cur!.gains.slice(0, 30).map((f, i) => (
                              <m.div
                                key={f.id}
                                initial={{ opacity: 0, y: 18 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{
                                  delay: Math.min(i, 8) * 0.04,
                                  ...spring,
                                }}
                              >
                                <FindTile
                                  d={d}
                                  f={f}
                                  on={rec?.id === f.id}
                                  open={() => visit(f, mine)}
                                />
                              </m.div>
                            ))}
                          </div>
                          {!cur!.gains.length && !wants_(cur!.id).length && (
                            <p className={cx("none")}>
                              Nothing on the record asks for this yet.
                            </p>
                          )}
                        </section>
                        {!!wants_(cur!.id).length && (
                          <section>
                            <h3>Asks for it</h3>
                            <div className={cx("grid")}>
                              {wants_(cur!.id).map((f) => (
                                <FindTile
                                  key={f.id}
                                  d={d}
                                  f={f}
                                  on={rec?.id === f.id}
                                  open={() => visit(f, mine)}
                                />
                              ))}
                            </div>
                          </section>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className={cx("fin")}>
                      <h2>
                        {mine.track === "hire"
                          ? "Say who you need"
                          : opened.length
                            ? "Nothing’s in the way"
                            : "All of it is done"}
                      </h2>
                      <div className={cx("acts")}>
                        <Tap
                          look="btn"
                          onClick={() => {
                            const p = opened.find((f) => f.kind === "post");
                            if (p) {
                              visit(p, mine);
                            } else {
                              setTab("open");
                            }
                          }}
                        >
                          {mine.track === "hire"
                            ? "Write the job"
                            : "See what’s open"}
                          <ArrowRight size={20} weight="bold" />
                        </Tap>
                      </div>
                    </div>
                  ))}
                {page === "mine" && mine && tab === "open" && (
                  <Openings
                    key={mine.id}
                    d={d}
                    t={mine}
                    s={s}
                    day={day}
                    open={(f) => visit(f, mine)}
                  />
                )}
                {page === "mine" && mine && tab === "log" && (
                  <>
                    <RoomCard
                      s={s}
                      S={S}
                      t={mine}
                      day={day}
                      show={() => hold(mine.id)}
                    />
                    <Log s={s} S={S} t={mine} day={day} copy={copy} />
                  </>
                )}
                {page === "mine" && mine && tab === "page" && F && (
                  <>
                    <Share
                      s={s}
                      S={S}
                      t={mine}
                      day={day}
                      me={s.me["your name"] || ""}
                      make={share}
                      copy={copy}
                    />
                    {mine.track !== "work" && mine.track !== "hire" && (
                      <section className={cx("hand")}>
                        <h3>On paper</h3>
                        <Sheet
                          F={F}
                          t={mine}
                          body={body}
                          yeses={yeses}
                          done={(ok) =>
                            setToast({
                              text: ok ? "Saved" : "It didn’t save. Try again",
                            })
                          }
                        />
                      </section>
                    )}
                  </>
                )}

                {page === "waiting" &&
                  (waits.length ? (
                    <div className={cx("lists wide")}>
                      {SECTIONS.map(([head, is]) => {
                        const l = waits.filter((x) => is(x.o));
                        return (
                          !!l.length && (
                            <section key={head}>
                              <h3>{head}</h3>
                              <ul className={cx("lines")}>
                                {l.map((x) => waitRow(x, head))}
                              </ul>
                            </section>
                          )
                        );
                      })}
                    </div>
                  ) : (
                    <div className={cx("fin")}>
                      <h2>Nothing’s out yet</h2>
                      <div className={cx("acts")}>
                        <Tap look="btn" onClick={() => go("today")}>
                          See what’s open
                          <ArrowRight size={20} weight="bold" />
                        </Tap>
                      </div>
                    </div>
                  ))}

                {page === "agent" && (
                  <AgentPage
                    mid={
                      (seeker || t) && (
                        <Known
                          t={(seeker || t)!}
                          me={s.me}
                          copy={copy}
                          go={() => {
                            const x = (seeker || t)!;
                            setTab("next");
                            go("mine-" + x.id);
                          }}
                        />
                      )
                    }
                    top={
                      !sm &&
                      /app|open|game|device/.test(t?.kin ?? "") && (
                        <Editor
                          lines={term.length ? term : HELLO}
                          run={termRun}
                          tries={[
                            ...(Y.seen(t).length ? ["git push"] : []),
                            "anything for me?",
                            "stuck on pricing",
                            ...(maker
                              ? [
                                  "finished the first version",
                                  "free events this weekend",
                                ]
                              : [
                                  "welding jobs from $25 in Batavia",
                                  "I have 5 years and a CDL",
                                ]),
                          ]}
                        />
                      )
                    }
                    copy={copy}
                  />
                )}
                {place &&
                  (() => {
                    const p = {
                      d,
                      ids,
                      fil,
                      set: setF_,
                      on:
                        rec?.dot && E.recOf(rec) === kind
                          ? rec.dot.i
                          : undefined,
                      day,
                      sm,
                      open: (i: number) => {
                        const f = E.record(d, whose(kind, i), kind, i, day);
                        if (f) {
                          visit(f, whose(kind, i) || E.nobody);
                        }
                      },
                    };
                    return kind === "job" ? (
                      <Jobs
                        key={JSON.stringify({ ...eff, q: dq })}
                        {...p}
                        mine={fits}
                      />
                    ) : kind === "event" ? (
                      <Week {...p} />
                    ) : kind === "program" ? (
                      <Money {...p} />
                    ) : (
                      <Places {...p} hover={setHov} />
                    );
                  })()}
                {place && !ids.length && kind !== "program" && (
                  <p className={cx("none")}>
                    Nothing says that right now.
                    {isOn && (
                      <Tap look="btn soft" onClick={() => setFils({})}>
                        Show everything
                      </Tap>
                    )}
                  </p>
                )}
              </div>
              {place && (
                <Strip
                  k={kind}
                  fil={eff}
                  d={d}
                  copy={copy}
                  trust={() => show_({ v: "trust", k: kind })}
                  mid={dock()}
                  watch={
                    dq && ids.length
                      ? {
                          on: watched(kind, dq),
                          hit: () => eye({ kind, q: dq }),
                        }
                      : undefined
                  }
                />
              )}
              {!place && <div className={cx("dockbar")}>{dock()}</div>}
            </section>
          )}
        </main>
        <AnimatePresence>
          {top_ && (
            <m.aside
              key="side"
              className={cx("side")}
              aria-label="Open"
              initial={sm ? { y: "100%" } : { x: 60, opacity: 0 }}
              animate={sm ? { y: 0 } : { x: 0, opacity: 1 }}
              exit={
                sm
                  ? { y: "100%" }
                  : { x: 60, opacity: 0, transition: { duration: 0.14 } }
              }
              transition={spring}
            >
              <div className={cx("sbar")}>
                {side.length > 1 ? (
                  <Tap look="tool" onClick={back}>
                    <ArrowRight
                      size={17}
                      weight="bold"
                      style={{ rotate: "180deg" }}
                    />
                    Back
                  </Tap>
                ) : (
                  <span className={cx("gap")} />
                )}
                <span className={cx("gap")} />
                {top_.v === "rec" && !asked && (
                  <Tap
                    look="tool turn"
                    aria-pressed={flip}
                    onClick={() => setFlip(!flip)}
                  >
                    <ArrowsClockwise size={18} weight="bold" />
                    {flip ? "Front" : "Turn it over"}
                  </Tap>
                )}
                {top_.v !== "run" &&
                  run &&
                  !side.some((x) => x.v === "run") && (
                    <Tap look="tool" onClick={() => show_({ v: "run" }, false)}>
                      <Robot size={18} weight="fill" />
                      Your question
                    </Tap>
                  )}
                <Tap look="tool ic" aria-label="Close" onClick={shut}>
                  <X size={18} weight="bold" />
                </Tap>
              </div>
              <div
                className={cx("sin")}
                key={
                  top_.v === "rec"
                    ? top_.f.id
                    : top_.v === "org"
                      ? top_.name
                      : top_.v === "won"
                        ? "won" + top_.head
                        : top_.v
                }
              >
                {top_.v === "rec" && (
                  <div className={cx("flip" + (flip ? " over" : ""))}>
                    <div className={cx("front")} inert={flip}>
                      {!asked && <Face d={d} f={top_.f} day={day} />}
                      <Room
                        say={(a, v) => say_(top_.t, a, v)}
                        d={d}
                        day={day}
                        f={top_.f}
                        t={(() => {
                          const x = s.things.find((y) => y.id === top_.t.id);
                          return x
                            ? top_.t.off
                              ? { ...x, off: top_.t.off }
                              : x
                            : top_.t;
                        })()}
                        s={s}
                        S={S}
                        asked={asked}
                        setAsked={setAsked}
                        copy={copy}
                        mark={(st, to) => mark(top_.f, top_.t, st, to)}
                        back={side.length > 1 ? back : shut}
                        have={(g) => done(top_.t, g, "Got it")}
                        loose={!s.things.some((x) => x.id === top_.t.id)}
                        make={() => {
                          shut();
                          ask_.current?.focus();
                        }}
                        near={(k, i) => {
                          const w = whose(k, i) || top_.t,
                            f = E.record(d, w, k, i, day);
                          if (f) {
                            show_({ v: "rec", f, t: w }, false);
                          }
                        }}
                        company={
                          E.recOf(top_.f) === "job" && top_.f.org
                            ? () =>
                                show_(
                                  { v: "org", name: d.jobs[top_.f.dot!.i]![1] },
                                  false,
                                )
                            : undefined
                        }
                      />
                    </div>
                    {flip && <Back d={d} f={top_.f} copy={copy} />}
                  </div>
                )}
                {top_.v === "run" && run && (
                  <RunView
                    r={run}
                    d={d}
                    stop={() => stopper.current?.abort()}
                    go={(x) =>
                      follow(x.kind, L.filFrom(x.call.tool, x.call.args, d))
                    }
                    open={(k, i) => {
                      const f = E.record(d, whose(k, i), k, i, day);
                      if (f) {
                        show_(
                          { v: "rec", f, t: whose(k, i) || E.nobody },
                          false,
                        );
                      }
                    }}
                  />
                )}
                {top_.v === "trust" && <Trust k={top_.k} d={d} />}
                {top_.v === "org" && (
                  <Company
                    d={d}
                    name={top_.name}
                    day={day}
                    on={watched("job", top_.name)}
                    eye={() => eye({ kind: "job", q: top_.name, org: true })}
                    open={(k, i) => {
                      const f = E.record(d, whose(k, i), k, i, day);
                      if (f) {
                        show_(
                          { v: "rec", f, t: whose(k, i) || E.nobody },
                          false,
                        );
                      }
                    }}
                  />
                )}
                {top_.v === "won" && (
                  <div className={cx("won")}>
                    <m.span
                      className={cx("tick")}
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{
                        type: "spring",
                        stiffness: 300,
                        damping: 16,
                      }}
                    >
                      <Check size={30} weight="bold" />
                    </m.span>
                    <h2>{top_.head}</h2>
                    {!!top_.got.length && (
                      <p>{plural(top_.got.length, "thing")} just opened</p>
                    )}
                    <div className={cx("grid")}>
                      {top_.got.slice(0, 12).map((f, i) => (
                        <m.div
                          key={f.id}
                          initial={{ y: 40, opacity: 0 }}
                          animate={{ y: 0, opacity: 1 }}
                          transition={{ delay: 0.3 + i * 0.07, ...spring }}
                        >
                          <FindTile
                            d={d}
                            f={f}
                            open={() =>
                              show_({ v: "rec", f, t: top_.t }, false)
                            }
                          />
                        </m.div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </m.aside>
          )}
        </AnimatePresence>
        {sm && page !== "home" && foot}
        <AnimatePresence>
          {held && s.things.some((x) => x.id === held) && (
            <RoomShow
              key="held"
              s={s}
              t={s.things.find((x) => x.id === held)!}
              day={day}
              close={() => hold(null)}
            />
          )}
        </AnimatePresence>
        <AnimatePresence>
          {toast && (
            <m.div
              className={cx("toast")}
              role="status"
              initial={{ y: 30, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              {toast.text}
              {toast.undo && (
                <Tap
                  onClick={() => {
                    toast.undo!();
                    setToast(null);
                  }}
                >
                  Undo
                </Tap>
              )}
            </m.div>
          )}
        </AnimatePresence>
      </div>
    </Mine.Provider>
  );
}
const useSlow = (q: string) => {
  const [s, S] = useState(q);
  useEffect(() => {
    const x = setTimeout(() => S(q.trim()), 160);
    return () => clearTimeout(x);
  }, [q]);
  return s;
};
