/** One box, always in the same place. It says what it understood while you type, and the skyline lights what you'd get. */
import { AnimatePresence, m } from "motion/react";
import type { KeyboardEvent as KeyPress } from "react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";

import type { Data } from "../contract";
import { cx } from "../cx";
import * as E from "../model/engine";
import type { Rec, Thing } from "../model/engine";
import * as L from "../model/lists";
import type { Fil } from "../model/lists";
import { shape } from "../model/projectKinds";
import * as W from "../model/want";
import type { Act, Part } from "../model/want";
import { vars } from "../paint";
import { Blank, Tap } from "../Tap";

import { Num, spring } from "./bits";
import { say } from "./parts";

import {
  ArrowUp,
  Briefcase,
  CalendarBlank,
  Check,
  CurrencyDollar,
  Eye,
  HandPalm,
  PencilSimpleLine,
  SlidersHorizontal,
  Sparkle,
  Storefront,
  Inbox as Tray,
  UserRound as UserCircle,
  X,
  type LucideIcon as Icon,
  Plus,
} from "@/icons";

export const KIND: Record<Rec, { name: string; icon: Icon; dot: string }> = {
  job: { name: "Jobs", icon: Briefcase, dot: "j" },
  event: { name: "Events", icon: CalendarBlank, dot: "e" },
  program: { name: "Money", icon: CurrencyDollar, dot: "f" },
  place: { name: "Places to sell", icon: Storefront, dot: "p" },
};
const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1),
  num = (n: number) => n.toLocaleString("en-US");
/** The part of a sentence somebody set, without the words for what they left open. */
export const inWords = (k: Rec, f: Fil): string =>
  W.sentence(k, f)
    .filter((x) => "slot" in x && x.on)
    .map((x) => x.t)
    .join(", ");
export const actWords = (
  a: Act,
  /** What a thing they say they make would be called. */
  named?: string,
): { icon: Icon; title: string; sub: string; n?: number } => {
  switch (a.do) {
    case "steer":
      return {
        icon: SlidersHorizontal,
        title: a.r.did.length ? cap(a.r.did.join(", ")) : "Change this",
        sub: a.r.miss
          ? `Didn’t catch “${a.r.miss}”`
          : `Changes your ${KIND[a.kind].name.toLowerCase()}`,
        n: a.n,
      };
    case "see":
      return {
        icon: KIND[a.p.kind].icon,
        title:
          cap(inWords(a.p.kind, a.p.fil)) ||
          `All ${KIND[a.p.kind].name.toLowerCase()}`,
        sub: KIND[a.p.kind].name,
        n: a.n,
      };
    case "mine": {
      const w = a.parts
        .filter((p) => inWords(p.kind, { ...p.fil, q: undefined }))
        .map((p) => inWords(p.kind, { ...p.fil, q: undefined }));
      if (named) {
        return {
          icon: Plus,
          title: `Start ${named}`,
          sub: "A private project. It finds what’s open for it",
        };
      }
      return {
        icon: Eye,
        title: "Keep looking for me",
        sub: w.length
          ? cap(w.join(", then "))
          : "It stays quiet until something’s ready",
      };
    }
    case "tell":
      return {
        icon: UserCircle,
        title: a.facts
          .map((x) =>
            x.v === "no"
              ? `No ${x.name.replace(/^A /, "").toLowerCase()}`
              : x.name,
          )
          .join(", "),
        sub: "Remember this about me",
      };
    case "stuck":
      return {
        icon: HandPalm,
        title: a.what,
        sub: "What you’re stuck on. For the next room you’re in",
      };
    case "done":
      return {
        icon: PencilSimpleLine,
        title: a.what,
        sub: "Add it to your record, as something you said",
      };
    case "ready":
      return {
        icon: Tray,
        title: "What’s ready for me",
        sub: "Only what needs a yes",
      };
    case "ask":
      return {
        icon: Sparkle,
        title: "Look it up",
        sub: `“${a.q}”`,
      };
  }
};
type Row = {
  id: string;
  icon: ReactNode;
  title: string;
  sub: string;
  n?: number;
  go: () => void;
  head?: string;
};
export function Dock({
  d,
  day,
  things,
  place,
  wanted,
  run,
  open,
  org,
  thing,
  think,
  hero,
  ask,
  hold,
}: {
  d: Data;
  day: string;
  things: Thing[];
  place?: Part;
  wanted?: Part;
  run: (a: Act, said: string) => void;
  open: (k: Rec, i: number) => void;
  org: (n: string) => void;
  thing: (t: Thing) => void;
  think: (x: Set<string> | null) => void;
  hero?: boolean;
  ask: RefObject<HTMLInputElement | null>;
  hold: string;
}) {
  const [q, setQ] = useState(""),
    [on, setOn] = useState(false),
    [at, setAt] = useState(0),
    ul = useRef<HTMLDivElement>(null),
    box = useRef<HTMLDivElement>(null),
    now = useRef({ run, open, org, thing, think });
  now.current = { run, open, org, thing, think };
  const acts = useMemo(
      () => W.acts(q, { place, things, wanted }, d, day),
      [q, place, things, wanted, d, day],
    ),
    done = useCallback(() => {
      setQ("");
      setOn(false);
      ask.current?.blur();
    }, [ask]);
  const rows = useMemo(() => {
    const out: Row[] = acts.map((a, i) => {
      const it =
          a.do === "mine" ? shape(E.start(d, a.said, day, 0)) : undefined,
        x = actWords(
          a,
          it && (it.track === "make" || it.track === "sell")
            ? it.name
            : undefined,
        );
      return {
        id: a.do + i,
        icon: (
          <span className={cx("tile a-" + a.do)}>
            <x.icon size={21} weight="fill" />
          </span>
        ),
        title: x.title,
        sub: x.sub,
        n: x.n,
        go: () => {
          now.current.run(a, q.trim());
          done();
        },
      };
    });
    const w = q.trim(),
      low = w.toLowerCase();
    if (!w) {
      for (const t of things) {
        out.push({
          id: t.id,
          icon: (
            <span className={cx("tile")}>
              <Eye size={20} weight="fill" />
            </span>
          ),
          title: t.name,
          sub: "Go there",
          go: () => {
            now.current.thing(t);
            done();
          },
        });
      }
    }
    if (w.length > 1 && w.split(/\s+/).length < 5) {
      const l: Row[] = [
        ...things
          .filter((t) => t.name.toLowerCase().includes(low))
          .map(
            (t): Row => ({
              id: t.id,
              icon: (
                <span className={cx("tile")}>
                  <Eye size={20} weight="fill" />
                </span>
              ),
              title: t.name,
              sub: "Yours",
              go: () => {
                now.current.thing(t);
                done();
              },
            }),
          ),
        ...E.orgs(d, w)
          .slice(0, 2)
          .map(
            (o): Row => ({
              id: "o" + o.name,
              icon: d.marks[o.name] ? (
                <span className={cx("tile logo")}>
                  <img src={d.marks[o.name]} alt="" />
                </span>
              ) : (
                <span className={cx("tile")}>
                  <Briefcase size={20} weight="fill" />
                </span>
              ),
              title: o.name,
              sub: `${num(o.n)} open`,
              go: () => {
                now.current.org(o.name);
                done();
              },
            }),
          ),
      ];
      for (const k of ["event", "place", "program", "job"] as Rec[]) {
        for (const i of E.search(d, k, w, day).slice(0, k === "job" ? 2 : 1)) {
          const x = E.line(d, k, i),
            I = KIND[k].icon;
          l.push({
            id: k + i,
            icon: (
              <span className={cx("tile")}>
                <I size={20} weight="fill" />
              </span>
            ),
            title: x.title,
            sub: k === "event" ? `${say(d.events[i]![3])}, ${x.sub}` : x.sub,
            go: () => {
              now.current.open(k, i);
              done();
            },
          });
        }
      }
      if (l[0]) {
        l[0].head = "On the record";
      }
      out.push(...l.slice(0, 6));
    }
    return out;
  }, [acts, q, things, d, day, done]);
  useEffect(() => {
    setAt(0);
    const a =
        on &&
        acts.find(
          (x) =>
            x.do === "see" ||
            x.do === "steer" ||
            (x.do === "mine" && x.parts.length),
        ),
      p: Part | undefined = !a
        ? undefined
        : a.do === "see"
          ? a.p
          : a.do === "steer"
            ? { kind: a.kind, fil: a.r.fil }
            : a.do === "mine"
              ? a.parts[0]
              : undefined;
    now.current.think(
      p && q.trim().length > 2
        ? new Set(
            L.listIn(d, p.kind, { ...p.fil, mine: undefined }, day).map(
              (i) => KIND[p.kind].dot + i,
            ),
          )
        : null,
    );
  }, [acts, on, q, d, day]);
  useEffect(() => {
    const f = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) {
        setOn(false);
      }
    };
    window.addEventListener("pointerdown", f);
    return () => window.removeEventListener("pointerdown", f);
  }, []);
  useEffect(() => {
    ul.current
      ?.querySelector("[aria-selected=true]")
      ?.scrollIntoView({ block: "nearest" });
  }, [at]);
  const key = (e: KeyPress) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setAt((x) =>
        Math.max(
          0,
          Math.min(rows.length - 1, x + (e.key === "ArrowDown" ? 1 : -1)),
        ),
      );
    } else if (e.key === "Escape") {
      e.stopPropagation();
      if (q) {
        setQ("");
      } else {
        done();
      }
    }
  };
  return (
    <div
      className={cx("dock" + (hero ? " hero_" : "") + (on ? " on" : ""))}
      ref={box}
    >
      <AnimatePresence>
        {on && !!rows.length && (!hero || q.trim().length > 1) && (
          <m.div
            className={cx("guess")}
            initial={{ opacity: 0, y: hero ? -10 : 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.1 } }}
            transition={spring}
          >
            <div
              id="dl"
              className={cx("dl_")}
              ref={ul}
              role="listbox"
              aria-label="What this could mean"
            >
              {rows.map((r, i) => (
                <div className={cx("di_")} role="presentation" key={r.id}>
                  {r.head && <h4>{r.head}</h4>}
                  <Tap
                    type="button"
                    role="option"
                    aria-selected={i === at}
                    onMouseMove={() => at !== i && setAt(i)}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={r.go}
                  >
                    {r.icon}
                    <span>
                      <b>{r.title}</b>
                      <small>{r.sub}</small>
                    </span>
                    {r.n !== undefined && (
                      <em>
                        <Num value={r.n} />
                      </em>
                    )}
                  </Tap>
                </div>
              ))}
            </div>
          </m.div>
        )}
      </AnimatePresence>
      <form
        className={cx("ask")}
        onSubmit={(e) => {
          e.preventDefault();
          rows[at]?.go();
        }}
      >
        <Blank
          id="ask"
          ref={ask}
          value={q}
          onFocus={() => setOn(true)}
          onChange={(e) => {
            setQ(e.target.value);
            setOn(true);
          }}
          onKeyDown={key}
          placeholder={hold}
          aria-label="Say what you want"
          autoComplete="off"
          role="combobox"
          aria-expanded={on}
          aria-controls="dl"
        />
        {!hero && !on && <kbd>⌘K</kbd>}
        {on && q && (
          <Tap
            type="button"
            look="clr"
            aria-label="Clear"
            onClick={() => {
              setQ("");
              ask.current?.focus();
            }}
          >
            <X size={17} weight="bold" />
          </Tap>
        )}
        <Tap type="submit" aria-label="Go" disabled={q.trim().length < 2}>
          <ArrowUp size={21} weight="bold" />
        </Tap>
      </form>
    </div>
  );
}

/** The sentence that runs the page. Tap a word and see what every other choice would leave you. */
export function Sentence({
  d,
  kind,
  fil,
  set,
  day,
  thing,
  keep,
  small,
}: {
  d: Data;
  kind: Rec;
  fil: Fil;
  set: (f: Partial<Fil>) => void;
  day: string;
  thing?: boolean;
  keep?: (i: number) => boolean;
  small?: boolean;
}) {
  const toks = W.sentence(kind, fil, thing),
    [at, setAt] = useState<{ slot: W.Slot; x: number; y: number } | null>(null),
    opts = useMemo(
      () => (at ? W.options(d, kind, fil, at.slot, day, keep) : []),
      [at, d, kind, fil, day, keep],
    ),
    pop = useRef<HTMLDivElement>(null),
    from = useRef<HTMLElement | null>(null),
    shut = () => {
      setAt(null);
      from.current?.focus({ preventScroll: true });
    };
  const slot = at?.slot;
  useEffect(() => {
    if (!slot) {
      return;
    }
    pop.current
      ?.querySelector<HTMLElement>("[aria-pressed=true],button")
      ?.focus({ preventScroll: true });
    const f = (e: PointerEvent) => {
        if (
          !pop.current?.contains(e.target as Node) &&
          !from.current?.contains(e.target as Node)
        ) {
          setAt(null);
        }
      },
      k = (e: KeyboardEvent) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          shut();
        } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          const l = [...pop.current!.querySelectorAll<HTMLElement>("button")],
            i = l.indexOf(document.activeElement as HTMLElement);
          l[
            Math.max(
              0,
              Math.min(l.length - 1, i + (e.key === "ArrowDown" ? 1 : -1)),
            )
          ]?.focus();
        }
      };
    window.addEventListener("pointerdown", f);
    window.addEventListener("keydown", k, true);
    return () => {
      window.removeEventListener("pointerdown", f);
      window.removeEventListener("keydown", k, true);
    };
  }, [slot]);
  const top = Math.max(1, ...opts.map((o) => o.n)),
    sm = window.innerWidth < 1024;
  return (
    <>
      <p className={cx("sent" + (small ? " small" : ""))}>
        {toks.map((t, i) => {
          const nx = toks[i + 1],
            pv = toks[i - 1];
          if (!("slot" in t)) {
            return pv && t.t === ", " ? " " : <span key={"x" + i}>{t.t}</span>;
          }
          return (
            <span className={cx("tk")} key={t.slot}>
              <Tap
                look={t.on ? "on" : ""}
                aria-expanded={at?.slot === t.slot}
                aria-haspopup="true"
                onClick={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  from.current = e.currentTarget;
                  setAt(
                    at?.slot === t.slot
                      ? null
                      : {
                          slot: t.slot,
                          x: Math.min(r.left, window.innerWidth - 332),
                          y: r.bottom + 8,
                        },
                  );
                }}
              >
                <AnimatePresence mode="popLayout" initial={false}>
                  <m.span
                    key={t.t}
                    initial={{ opacity: 0, y: 9 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -9, transition: { duration: 0.1 } }}
                    transition={spring}
                  >
                    {t.t}
                  </m.span>
                </AnimatePresence>
              </Tap>
              {nx && !("slot" in nx) && nx.t === ", " ? "," : ""}
            </span>
          );
        })}
      </p>
      {createPortal(
        <AnimatePresence>
          {at && (
            <m.div
              ref={pop}
              className={cx("swap" + (sm ? " low" : ""))}
              role="group"
              aria-label="Change this"
              style={
                sm
                  ? undefined
                  : {
                      left: at.x,
                      top: at.y,
                      maxHeight: window.innerHeight - at.y - 20,
                    }
              }
              initial={{ opacity: 0, y: sm ? 60 : -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, transition: { duration: 0.1 } }}
              transition={spring}
            >
              {opts.map((o) => (
                <Tap
                  key={o.label}
                  aria-pressed={o.on}
                  disabled={!o.n && !o.on}
                  style={vars({ "--w": `${(o.n / top) * 100}%` })}
                  onClick={() => {
                    set(o.fil);
                    shut();
                  }}
                >
                  <b>{o.label}</b>
                  {o.on && <Check size={16} weight="bold" />}
                  <em>{num(o.n)}</em>
                </Tap>
              ))}
            </m.div>
          )}
        </AnimatePresence>,
        document.getElementById("whole") ?? document.body,
      )}
    </>
  );
}
