/** Today's few. Your words on one side, theirs on the other, and one button. Then what your work left behind by itself, the card you take into a room, and a link that ends. */
import { AnimatePresence, m } from "motion/react";
import { useState } from "react";
import type { ReactNode } from "react";

import type { Data } from "../contract";
import { cx } from "../cx";
import { blanks, filled } from "../model/blanks";
import { addDays } from "../model/data";
import * as E from "../model/engine";
import type { State, Thing } from "../model/engine";
import * as R from "../model/ready";
import * as Y from "../model/yes";
import { Blank, Tap } from "../Tap";

import { spring } from "./bits";
import { Glyph, say } from "./parts";
import { Face } from "./tiles";
import { Say } from "./work";

import { Dialog } from "@/components/ui/Dialog";
import { Textarea } from "@/components/ui/Textarea";
import {
  ArrowUpRight,
  Check,
  CopySimple,
  Eye,
  EyeOff as EyeSlash,
  GitCommitHorizontal as GitCommit,
  HandPalm,
  LinkSimple,
  Lock,
  PencilSimpleLine,
  Bot as Robot,
  RocketLaunch,
  X,
} from "@/icons";

type Copy = (t: string, then?: string) => void;
/** Opens their page, once every blank is filled. Until then it points at the blanks. */
function Leave({
  to,
  ready,
  asked,
  ask,
  go,
  children,
}: {
  to: string | undefined;
  ready: boolean;
  asked: boolean;
  ask: () => void;
  go: () => void;
  children: ReactNode;
}) {
  return ready ? (
    <a
      className={cx("btn")}
      href={to}
      target="_blank"
      rel="noreferrer"
      onClick={go}
    >
      {children}
    </a>
  ) : (
    <Tap look={asked ? "btn off" : "btn"} aria-disabled={asked} onClick={ask}>
      {children}
    </Tap>
  );
}
export function YesCard({
  y,
  d,
  s,
  day,
  many,
  look,
  no,
  answer,
  me,
  copy,
  mark,
  first,
}: {
  y: Y.Yes;
  d: Data;
  s: State;
  day: string;
  many: boolean;
  look: () => void;
  no: () => void;
  answer: (a: R.Ask, v: string) => void;
  me: (k: string, v: string) => void;
  copy: Copy;
  mark: (st: E.Out["st"], to?: string) => void;
  first: boolean;
}) {
  const { f, t, pairs, left, full } = y,
    [read, setRead] = useState(false),
    [gone, setGone] = useState(false),
    [sign, setSign] = useState(false),
    job = f.kind === "job",
    ours = job ? R.letter(R.draft(d, f, t, s.me).bits) : "",
    holes = job
      ? ["your name", "your phone or email"].filter((k) => !s.me[k]?.trim())
      : [],
    pay = job ? d.jobs[f.dot!.i]![3] : null;
  return (
    <m.article
      layout="position"
      className={cx("offer" + (first ? " lead" : "") + (full ? " full" : ""))}
      initial={{ opacity: 0, y: 26 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -60, transition: { duration: 0.2 } }}
      transition={spring}
    >
      {first && (
        <Tap look="pic_" onClick={look} aria-label={`Look at ${f.title}`}>
          <Face d={d} f={f} day={day} />
        </Tap>
      )}
      <div className={cx("yb")}>
        <header>
          {many && (
            <small className={cx("for")}>
              <Glyph t={t} s={15} />
              {t.name}
            </small>
          )}
          <Tap look="yt" onClick={look}>
            <h2>{f.title.replace(/(\d)-([A-Z])/g, "$1\u2011$2")}</h2>
          </Tap>
          <p>
            {[
              f.org,
              job && d.jobs[f.dot!.i]![2],
              !first && pay && `${pay[0]} ${pay[1]}`,
              f.due && `closes ${say(f.due)}`,
            ]
              .filter(Boolean)
              .join(", ")}
          </p>
        </header>
        {!!pairs.length && (
          <table className={cx("pairs")}>
            <thead>
              <tr>
                <th>You said</th>
                <th>They ask</th>
              </tr>
            </thead>
            <tbody>
              {pairs
                .filter((p) => p.quote)
                .slice(0, first ? 3 : 1)
                .map((p) => (
                  <tr key={p.key}>
                    <td>
                      <Check size={15} weight="bold" />
                      {p.you}
                    </td>
                    <td>
                      <q>{p.them.replace(/^["“]|["”]$/g, "")}</q>
                    </td>
                  </tr>
                ))}
              {pairs.some((p) => !p.quote) && (
                <tr>
                  <td>
                    <Check size={15} weight="bold" />
                    {pairs
                      .filter((p) => !p.quote)
                      .slice(0, 4)
                      .map((p, i) =>
                        i
                          ? p.you.charAt(0).toLowerCase() + p.you.slice(1)
                          : p.you,
                      )
                      .join(", ")}
                  </td>
                  <td>Named in the posting</td>
                </tr>
              )}
            </tbody>
          </table>
        )}
        {gone ? (
          <div className={cx("went")}>
            <b>Did it go?</b>
            <div className={cx("acts")}>
              <Tap look="btn" onClick={() => mark("sent")}>
                <Check size={19} weight="bold" />
                It’s sent
              </Tap>
              <Tap look="btn soft" onClick={() => setGone(false)}>
                Not yet
              </Tap>
            </div>
          </div>
        ) : left ? (
          <div className={cx("lastq")}>
            <p>
              <b>{left.key[0] === "q" ? "Is this you?" : left.q}</b>
              {left.quote && <q>{left.quote}</q>}
            </p>
            <Say a={left} v="" big set={(v) => answer(left, v)} />
          </div>
        ) : (
          <>
            {job && (
              <Tap
                look="lnk rn"
                aria-expanded={read}
                onClick={() => setRead(!read)}
              >
                {read ? "Close the note" : "Read the note it wrote"}
              </Tap>
            )}
            <AnimatePresence initial={false}>
              {read && (
                <m.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={spring}
                  style={{ overflow: "hidden" }}
                >
                  <div className={cx("paper")}>
                    <p>{ours}</p>
                  </div>
                </m.div>
              )}
            </AnimatePresence>
            {sign && !!holes.length && (
              <div className={cx("sig2")}>
                {holes.map((k, i) => (
                  <Blank
                    key={k}
                    autoFocus={!i}
                    defaultValue=""
                    onBlur={(e) => me(k, e.target.value)}
                    onKeyDown={(e) =>
                      e.key === "Enter" && e.currentTarget.blur()
                    }
                    placeholder={k[0]!.toUpperCase() + k.slice(1)}
                    aria-label={k}
                    maxLength={90}
                    autoComplete="off"
                  />
                ))}
              </div>
            )}
            <div className={cx("acts")}>
              <Leave
                to={f.link}
                ready={!holes.length}
                asked={sign}
                ask={() => setSign(true)}
                go={() => {
                  if (job) {
                    copy(ours, "Copied. Paste it into their form");
                  }
                  setGone(true);
                }}
              >
                {job
                  ? "Yes. Copy it and open their form"
                  : "Yes. Open their form"}
                <ArrowUpRight size={19} weight="bold" />
              </Leave>
              <Tap
                look="btn soft"
                onClick={() => {
                  copy(
                    [E.brief(t, f), R.forAgent(d, f, t, s.me)]
                      .filter(Boolean)
                      .join("\n\n"),
                  );
                  mark("given", "Your agent");
                }}
              >
                <Robot size={19} weight="fill" />
                My agent can fill it
              </Tap>
              <Tap look="btn soft ic" aria-label="Not this one" onClick={no}>
                <X size={19} weight="bold" />
              </Tap>
            </div>
          </>
        )}
        {left && !gone && (
          <Tap look="lnk skip" onClick={no}>
            Not this one
          </Tap>
        )}
      </div>
    </m.article>
  );
}
/** The same card for something you're building: the part that exists, beside who it's for. */
export function BuildCard({
  y,
  d,
  s,
  day,
  many,
  look,
  no,
  me,
  copy,
  mark,
  first,
}: {
  y: Y.Yes;
  d: Data;
  s: State;
  day: string;
  many: boolean;
  look: () => void;
  no: () => void;
  me: (k: string, v: string) => void;
  copy: Copy;
  mark: (st: E.Out["st"], to?: string) => void;
  first: boolean;
}) {
  const { f, t } = y,
    b = y.build!,
    room = f.go === "room",
    ask = f.go === "ask",
    [read, setRead] = useState(false),
    [gone, setGone] = useState(false),
    [sign, setSign] = useState(false),
    words = f.words || "",
    holes = ask ? blanks(words).filter((k) => !s.me[k]?.trim()) : [];
  return (
    <m.article
      layout="position"
      className={cx("offer full" + (first ? " lead" : ""))}
      initial={{ opacity: 0, y: 26 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -60, transition: { duration: 0.2 } }}
      transition={spring}
    >
      {first && (
        <Tap look="pic_" onClick={look} aria-label={`Look at ${f.title}`}>
          {f.kind === "money" ? (
            <div className={cx("face prize")}>
              <b
                className={cx(
                  (f.big || "Ask how much").length > 9 ? "long" : "",
                )}
              >
                {f.big || "Ask how much"}
              </b>
              {f.due && (
                <span>
                  <b>{say(f.due)}</b>
                  {Math.round(
                    (Date.parse(f.due) - Date.parse(day)) / 864e5,
                  )}{" "}
                  days left
                </span>
              )}
            </div>
          ) : (
            <Face d={d} f={f} day={day} />
          )}
        </Tap>
      )}
      <div className={cx("yb")}>
        <header>
          {many && (
            <small className={cx("for")}>
              <Glyph t={t} s={15} />
              {t.name}
            </small>
          )}
          <Tap look="yt" onClick={look}>
            <h2>{f.title}</h2>
          </Tap>
          <p>
            {[
              f.big && !first && f.big,
              f.org,
              room
                ? `${say(f.when!.date)}, ${f.when!.start ? E.hour(f.when!.start) : ""}`.replace(
                    /, $/,
                    "",
                  )
                : f.due && `closes ${say(f.due)}`,
            ]
              .filter(Boolean)
              .join(", ")}
          </p>
        </header>
        {b.why && <p className={cx("why_")}>{b.why}</p>}
        {!!b.rows.length && (
          <table className={cx("pairs")}>
            <thead>
              <tr>
                <th>
                  {["app", "open", "game", "device"].includes(t.kin || "")
                    ? "You built"
                    : "You have"}
                </th>
                <th>{b.them}</th>
              </tr>
            </thead>
            <tbody>
              {b.rows.map((r, i) => (
                <tr key={i}>
                  <td>
                    <Check size={15} weight="bold" />
                    {r.you}
                  </td>
                  <td>{r.them}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {f.only && <p className={cx("only")}>Only for {f.only}</p>}
        {!!b.todo.length && (
          <div className={cx("todo")}>
            <small>
              {b.rows.length ? "They also ask for" : "They ask for"}
            </small>
            <ul>
              {b.todo.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </div>
        )}
        {gone ? (
          <div className={cx("went")}>
            <b>{ask ? "Did it go?" : "Did it go in?"}</b>
            <div className={cx("acts")}>
              <Tap look="btn" onClick={() => mark("sent")}>
                <Check size={19} weight="bold" />
                {ask ? "It’s sent" : "It’s in"}
              </Tap>
              <Tap look="btn soft" onClick={() => setGone(false)}>
                Not yet
              </Tap>
            </div>
          </div>
        ) : (
          <>
            {ask && (
              <Tap
                look="lnk rn"
                aria-expanded={read}
                onClick={() => setRead(!read)}
              >
                {read ? "Close the note" : "Read the note it wrote"}
              </Tap>
            )}
            {room && words && (
              <p className={cx("askit")}>
                <small>Ask them</small>“{words}”
              </p>
            )}
            {room && !words && s.stuck?.[t.id] && (
              <p className={cx("askit")}>
                <small>Ask them</small>“{s.stuck[t.id]}”
              </p>
            )}
            <AnimatePresence initial={false}>
              {read && (
                <m.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={spring}
                  style={{ overflow: "hidden" }}
                >
                  <div className={cx("paper")}>
                    <p>{filled(words, s.me)}</p>
                  </div>
                </m.div>
              )}
            </AnimatePresence>
            {sign && !!holes.length && (
              <div className={cx("sig2")}>
                {holes.map((k, i) => (
                  <Blank
                    key={k}
                    autoFocus={!i}
                    defaultValue=""
                    onBlur={(e) => me(k, e.target.value)}
                    onKeyDown={(e) =>
                      e.key === "Enter" && e.currentTarget.blur()
                    }
                    placeholder={
                      /phone/.test(k)
                        ? "Your phone or email"
                        : k.charAt(0).toUpperCase() + k.slice(1)
                    }
                    aria-label={k}
                    maxLength={90}
                    autoComplete="off"
                  />
                ))}
              </div>
            )}
            <div className={cx("acts tight")}>
              {room ? (
                <Tap look="btn" onClick={() => mark("sent")}>
                  <Check size={19} weight="bold" />
                  Yes, {t.have.includes("team") ? "we’re" : "I’m"} going
                </Tap>
              ) : (
                <Leave
                  to={f.link}
                  ready={!holes.length}
                  asked={sign}
                  ask={() => setSign(true)}
                  go={() => {
                    if (ask) {
                      copy(
                        filled(words, s.me),
                        "Copied. Paste it into an email",
                      );
                    }
                    setGone(true);
                  }}
                >
                  {ask
                    ? "Yes. Copy it, open their site"
                    : "Yes. Open their page"}
                  <ArrowUpRight size={19} weight="bold" />
                </Leave>
              )}
              <Tap look="btn soft ic" aria-label="Not this one" onClick={no}>
                <X size={19} weight="bold" />
              </Tap>
            </div>
          </>
        )}
      </div>
    </m.article>
  );
}
/** The usual day. It says what it went through, so quiet reads as work done and not as nothing there. */
export const Quiet = ({
  d,
  day,
  some,
}: {
  d: Data;
  day: string;
  some: boolean;
}) => {
  const n = Y.looked(d, day);
  return (
    <section className={cx("quiet")}>
      <h2>{some ? "That’s all that needs you" : "Nothing needs you yet"}</h2>
      <p>
        It went through {n.jobs.toLocaleString("en-US")} jobs, {n.programs} ways
        to get money and {n.places} places to sell
        {some
          ? "."
          : ". It speaks up when your answers cover what one of them asks."}
      </p>
    </section>
  );
};

/* ---------- the record ---------- */
export function Record({
  s,
  S,
  t,
  day,
  copy,
}: {
  s: State;
  S: (f: (a: State) => State) => void;
  t: Thing;
  day: string;
  copy: Copy;
}) {
  const [w, setW] = useState(""),
    saw = Y.seen(t),
    said = s.log.map((x, i) => ({ ...x, i })).filter((x) => x.t === t.id);
  type R = {
    id: string;
    at: string;
    what: string;
    saw?: Y.Seen;
    you?: boolean;
  };
  const l: R[] = [
      ...saw.map((x): R => ({ id: x.id, at: x.at, what: x.what, saw: x })),
      ...said.map(
        (x): R => ({
          id: t.id + ":" + x.i,
          at: x.at,
          what: x.what,
          you: x.you,
        }),
      ),
    ].sort(
      (a, b) => b.at.localeCompare(a.at) || Number(!!b.saw) - Number(!!a.saw),
    ),
    days = [...new Set(l.map((x) => x.at))];
  return (
    <div className={cx("two rec")}>
      <div className={cx("talk")}>
        <section className={cx("src2")}>
          <h3>Let it keep this for you</h3>
          {t.project ? (
            <a className={cx("repo")} href={`/projects/${t.project}`}>
              <GitCommit size={24} weight="bold" />
              <span>
                <b>
                  {saw.length ? "What it’s watching" : "Connect where you work"}
                </b>
                <small>GitHub, your site, your shop</small>
              </span>
              <ArrowUpRight size={17} weight="bold" />
            </a>
          ) : null}
          <p className={cx("hint_")}>
            {t.track === "work"
              ? "Say what you finished, in the box below or to your agent."
              : t.track === "sell"
                ? "Say what you sold or made, in the box below or to your agent."
                : "It keeps one line about each change. It doesn’t keep your code."}
          </p>
        </section>
        <form
          className={cx("who")}
          onSubmit={(e) => {
            e.preventDefault();
            if (w.trim().length > 1) {
              S((a) => ({
                ...a,
                log: [
                  ...a.log,
                  { t: t.id, at: day, what: w.trim(), you: true },
                ],
              }));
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
        <Tap
          look="lnk"
          onClick={() =>
            copy(
              `${t.name}, what happened:\n${l.map((x) => `- ${x.at} ${x.what} (${x.saw ? `seen: ${x.saw.url}` : x.you ? "I said this" : "Buffalo Projects"})`).join("\n")}`,
              "Copied",
            )
          }
        >
          Copy all of it
        </Tap>
      </div>
      <div className={cx("tl")}>
        {days.map((x) => (
          <section key={x}>
            <h3>{say(x)}</h3>
            <ol>
              {l
                .filter((y) => y.at === x)
                .map((y) => (
                  <li
                    key={y.id}
                    className={cx(y.saw ? "saw" : y.you ? "you" : "sys")}
                  >
                    <span className={cx("mk_")}>
                      {y.saw ? (
                        y.saw.kind === "live" ? (
                          <RocketLaunch size={16} weight="fill" />
                        ) : (
                          <GitCommit size={16} weight="bold" />
                        )
                      ) : y.you ? (
                        <PencilSimpleLine size={15} weight="fill" />
                      ) : (
                        <Check size={15} weight="bold" />
                      )}
                    </span>
                    <div>
                      <b>{y.what}</b>
                      <small>
                        {y.saw ? (
                          <a href={y.saw.url} target="_blank" rel="noreferrer">
                            {y.saw.kind === "live" ? "Went live" : "Pushed"}
                            {y.saw.files ? `, ${y.saw.files} files` : ""}
                            <ArrowUpRight size={13} weight="bold" />
                          </a>
                        ) : y.you ? (
                          "You said this"
                        ) : (
                          "Here"
                        )}
                      </small>
                    </div>
                    {(y.saw || y.you) && (
                      <span className={cx("vis")}>
                        <Lock size={15} weight="fill" />
                        Only you
                      </span>
                    )}
                  </li>
                ))}
            </ol>
          </section>
        ))}
        {!l.length && <p className={cx("none")}>Nothing yet.</p>}
      </div>
    </div>
  );
}

/* ---------- the room ---------- */
export function RoomCard({
  s,
  S,
  t,
  day,
  show,
}: {
  s: State;
  S: (f: (a: State) => State) => void;
  t: Thing;
  day: string;
  show: () => void;
}) {
  const r = Y.room(s, t, day);
  return (
    <section className={cx("roomc")}>
      <h3>For the next room you’re in</h3>
      <div className={cx("facts")}>
        <div>
          <small>Since {say(r.since)}</small>
          {r.did.length ? (
            <ul>
              {r.did.slice(0, 3).map((x) => (
                <li key={x.id}>{x.what}</li>
              ))}
            </ul>
          ) : (
            <p className={cx("none")}>Nothing on the record yet</p>
          )}
          {r.did.length > 3 && <em>and {r.did.length - 3} more</em>}
        </div>
        <label>
          <small>Stuck on</small>
          <Textarea
            value={r.stuck}
            rows={3}
            maxLength={140}
            placeholder="One thing you want help with"
            onChange={(e) => {
              const v = e.target.value;
              S((a) => ({ ...a, stuck: { ...a.stuck, [t.id]: v } }));
            }}
          />
        </label>
      </div>
      <Tap look="btn" onClick={show} disabled={!r.did.length && !r.stuck}>
        Hold it up
      </Tap>
    </section>
  );
}
/** Big enough to read from across a table. Nobody else gets it unless you show them. */
export function RoomShow({
  s,
  t,
  day,
  close,
}: {
  s: State;
  t: Thing;
  day: string;
  close: () => void;
}) {
  const r = Y.room(s, t, day);
  return (
    <Dialog.Root open onOpenChange={(open) => !open && close()}>
      <Dialog.Portal container={document.getElementById("whole")}>
        <Dialog.Popup
          aria-label="For the room"
          render={
            <m.div
              className={cx("holdup")}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            />
          }
        >
          <Tap look="rnd" aria-label="Close" autoFocus onClick={close}>
            <X size={22} weight="bold" />
          </Tap>
          <p className={cx("hn")}>
            <Glyph t={t} s={34} />
            {t.name}
          </p>
          <m.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ ...spring, delay: 0.08 }}
          >
            <small>Since {say(r.since)}</small>
            <ul>
              {(r.did.length
                ? r.did.slice(0, 3)
                : [{ id: "0", what: "Nothing on the record yet" }]
              ).map((x) => (
                <li key={x.id}>{x.what}</li>
              ))}
            </ul>
          </m.div>
          {r.stuck && (
            <m.div
              className={cx("st_")}
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ ...spring, delay: 0.2 }}
            >
              <small>Stuck on</small>
              <p>{r.stuck}</p>
            </m.div>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/* ---------- a link that ends ---------- */
/** Makes the picked lines a page only its link opens, and takes it back. */
export interface ShareLink {
  make: (
    t: Thing,
    lines: string[],
    until: string,
  ) => Promise<{ url: string; token: string }>;
  stop: (t: Thing, token: string) => Promise<void>;
}

export function Share({
  s,
  S,
  t,
  day,
  me,
  make,
  copy,
}: {
  s: State;
  S: (f: (a: State) => State) => void;
  t: Thing;
  day: string;
  me: string;
  make: ShareLink | null;
  copy: Copy;
}) {
  const all = [
      ...Y.seen(t).map((x) => ({
        id: x.id,
        at: x.at,
        what: x.what,
        saw: true,
      })),
      ...s.log
        .map((x, i) => ({
          id: t.id + ":" + i,
          at: x.at,
          what: x.what,
          saw: false,
          you: x.you,
          t: x.t,
        }))
        .filter((x) => x.t === t.id && x.you),
    ]
      .sort((a, b) => b.at.localeCompare(a.at))
      .slice(0, 12),
    [pick, setPick] = useState<string[]>(all.slice(0, 3).map((x) => x.id)),
    [to, setTo] = useState(""),
    [n, setN] = useState(7),
    [st, setSt] = useState(false),
    [every, setEvery] = useState(false),
    [busy, setBusy] = useState(false),
    [bad, setBad] = useState(""),
    [fresh, setFresh] = useState(""),
    links = (s.links || []).filter((x) => x.t === t.id),
    stuck = s.stuck?.[t.id] || "",
    until = addDays(day, n);
  return (
    <div className={cx("two share")}>
      <div className={cx("talk")}>
        <h3>What they’ll see</h3>
        <ul className={cx("picks")}>
          {all.slice(0, every ? 12 : 4).map((x) => (
            <li key={x.id}>
              <Tap
                aria-pressed={pick.includes(x.id)}
                onClick={() =>
                  setPick(
                    pick.includes(x.id)
                      ? pick.filter((y) => y !== x.id)
                      : [...pick, x.id],
                  )
                }
              >
                <i>
                  {pick.includes(x.id) && <Check size={14} weight="bold" />}
                </i>
                <span>
                  <b>{x.what}</b>
                  <small>
                    {say(x.at)}
                    {x.saw ? "" : ", you said this"}
                  </small>
                </span>
              </Tap>
            </li>
          ))}
          {!!stuck && (
            <li>
              <Tap aria-pressed={st} onClick={() => setSt(!st)}>
                <i>{st && <Check size={14} weight="bold" />}</i>
                <span>
                  <b>Stuck on: {stuck}</b>
                </span>
              </Tap>
            </li>
          )}
          {!all.length && !stuck && (
            <li className={cx("none")}>
              Your record is empty. Say what you finished, and it can go on a
              link.
            </li>
          )}
        </ul>
        {all.length > 4 && !every && (
          <Tap look="moreb" onClick={() => setEvery(true)}>
            {all.length - 4} more
          </Tap>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!make || busy || (!pick.length && !st)) {
              return;
            }
            const who = to.trim() || "Anyone you send it to";
            setBusy(true);
            setBad("");
            void make
              .make(
                t,
                [
                  ...all
                    .filter((x) => pick.includes(x.id))
                    .map(
                      (x) =>
                        `${say(x.at)}: ${x.what}${x.saw ? " (seen in the work)" : ""}`,
                    ),
                  ...(st ? [`Stuck on: ${stuck}`] : []),
                ],
                until,
              )
              .then(({ url, token }) => {
                S((a) => ({
                  ...a,
                  links: [
                    {
                      id: token,
                      t: t.id,
                      to: who,
                      show: pick,
                      stuck: st,
                      until,
                      url,
                    },
                    ...(a.links || []),
                  ],
                }));
                setTo("");
                setFresh(url);
              })
              .catch((error: Error) => setBad(error.message))
              .finally(() => setBusy(false));
          }}
        >
          <Blank
            look="toin"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            placeholder="Who’s it for?"
            aria-label="Who’s it for?"
            maxLength={60}
          />
          <div className={cx("tw")} role="group" aria-label="How long it works">
            {(
              [
                [1, "1 day"],
                [7, "7 days"],
                [30, "30 days"],
              ] as const
            ).map(([x, l]) => (
              <Tap
                type="button"
                key={x}
                aria-pressed={n === x}
                onClick={() => setN(x)}
              >
                {l}
              </Tap>
            ))}
          </div>
          <Tap
            type="submit"
            look="btn"
            disabled={!make || busy || (!pick.length && !st)}
          >
            <LinkSimple size={20} weight="bold" />
            {busy ? "Making it" : "Make the link"}
          </Tap>
          {fresh && !busy && (
            <Tap
              type="button"
              look="btn soft"
              onClick={() => copy(fresh, "Link copied")}
            >
              <CopySimple size={20} weight="bold" />
              It’s ready. Copy the link
            </Tap>
          )}
          {(bad || !make) && (
            <p className={cx("hint_")} role="status">
              {bad || "Sign in to make a link you can send."}
            </p>
          )}
        </form>
      </div>
      <div className={cx("lists")}>
        <div className={cx("peek")}>
          <header>
            <Lock size={15} weight="fill" />
            {to.trim() || "Whoever you send it to"}, until {say(until)}
          </header>
          <div>
            <span className={cx("big_")}>
              <Glyph t={t} s={44} />
            </span>
            <h2>{t.name}</h2>
            {me && <p>{me}</p>}
            <ul>
              <AnimatePresence initial={false}>
                {all
                  .filter((x) => pick.includes(x.id))
                  .map((x) => (
                    <m.li
                      layout
                      key={x.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={spring}
                    >
                      <b>{x.what}</b>
                      <small>
                        {say(x.at)}
                        {x.saw ? ", seen in the work" : ", in their words"}
                      </small>
                    </m.li>
                  ))}
              </AnimatePresence>
            </ul>
            {st && (
              <p className={cx("stq")}>
                <HandPalm size={18} weight="fill" />
                {stuck}
              </p>
            )}
          </div>
        </div>
        {!!links.length && (
          <section>
            <h3>Links you made</h3>
            <ul className={cx("lines")}>
              {links.map((x) => {
                const dead = x.off || x.until < day;
                return (
                  <li key={x.id}>
                    <span className={cx("tile")}>
                      {dead ? (
                        <EyeSlash size={20} weight="fill" />
                      ) : (
                        <Eye size={20} weight="fill" />
                      )}
                    </span>
                    <Tap
                      disabled={dead || !x.url}
                      onClick={() => x.url && copy(x.url, "Link copied")}
                    >
                      <b>{x.to}</b>
                      <small>
                        {x.off
                          ? "You stopped it"
                          : dead
                            ? "It ended"
                            : `Works until ${say(x.until)}`}
                        , {x.show.length + (x.stuck ? 1 : 0)}{" "}
                        {x.show.length + (x.stuck ? 1 : 0) === 1
                          ? "line"
                          : "lines"}
                      </small>
                    </Tap>
                    {!dead && x.url && (
                      <Tap
                        look="yn"
                        onClick={() => x.url && copy(x.url, "Link copied")}
                      >
                        Copy
                      </Tap>
                    )}
                    {!dead && (
                      <Tap
                        look="yn"
                        onClick={() =>
                          void make
                            ?.stop(t, x.id)
                            .then(() =>
                              S((a) => ({
                                ...a,
                                links: (a.links || []).map((y) =>
                                  y.id === x.id ? { ...y, off: true } : y,
                                ),
                              })),
                            )
                            .catch((error: Error) => setBad(error.message))
                        }
                      >
                        Stop it
                      </Tap>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
