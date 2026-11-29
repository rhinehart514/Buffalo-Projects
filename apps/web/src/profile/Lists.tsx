"use client";

import { AnimatePresence, m } from "motion/react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import { CallDetail, stateWord } from "./CallDetail";
import enter from "./Enter.module.css";
import styles from "./Instrument.module.css";
import { useNewJobs, type NewJob } from "./jobsFeed";
import { shortcutAllowed } from "./keys";
import list from "./Lists.module.css";
import {
  DAY,
  fitReason,
  KIND_WORD,
  matchableRoles,
  matchState,
  peopleGroups,
  personLinks,
  personWord,
  type ReasonPart,
} from "./listsModel";
import { PersonDetail } from "./PersonDetail";
import { SendPick } from "./SendPick";
import type {
  CallRow,
  PersonModel,
  ProjectRow,
  TableModel,
} from "./tableModel";
import type { ProfileActions } from "./useProfile";

import { FLOAT } from "@/components/motion/float";
import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { CoverImage } from "@/components/ui/CoverImage";
import { Face } from "@/components/ui/Face";
import { Icon } from "@/components/ui/Icon";
import { Thumb } from "@/components/ui/Thumb";
import { cn } from "@/lib/utils";

export type ListView = "people" | "jobs";

const LONG_DAY = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "long",
  day: "numeric",
  timeZone: "UTC",
});

const WIDE = "(min-width: 1100px)";

// Kept outside the hook: a new subscribe each render makes React unsubscribe
// and subscribe again every time.
function onWideChange(changed: () => void): () => void {
  const query = window.matchMedia(WIDE);
  query.addEventListener("change", changed);
  return () => query.removeEventListener("change", changed);
}
const wideNow = () => window.matchMedia(WIDE).matches;
const wideOnServer = () => false;

/** Room for the list and the sheet side by side, the way Mail and Contacts sit. */
function useWide(): boolean {
  return useSyncExternalStore(onWideChange, wideNow, wideOnServer);
}

/** A public role's place in the list's order, apart from a matched call's. */
const feedId = (job: NewJob) => `feed:${job.id}`;

const POSTED = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});
const dated = (day: string) => POSTED.format(new Date(`${day}T12:00:00Z`));

/**
 * A role from Buffalo's public index, in the posting's own words: what it
 * pays, what it asks, when it went up and when it closes, and the way to
 * apply. Nothing here is inferred.
 */
function FeedJob({ job, sheet = false }: { job: NewJob; sheet?: boolean }) {
  const facts: [string, string | null][] = [
    ["Pay", job.pay],
    ["In their words", job.payQuote],
    ["Asks for", job.experienceQuote],
    ["Hours", job.type],
    ["Posted", job.posted ? dated(job.posted) : null],
    ["Apply by", job.deadline ? dated(job.deadline) : null],
  ];
  const shown = facts.filter((fact): fact is [string, string] =>
    Boolean(fact[1]),
  );
  return (
    <>
      {sheet ? (
        <header className={list["sheetHead"]} data-call>
          <Thumb name={job.employer || job.title} mark={job.mark} />
          <div className={list["sheetTitle"]}>
            <span className={list["sheetDay"]}>
              {[job.employer, job.place].filter(Boolean).join(" · ")}
            </span>
            <h2>{job.title}</h2>
          </div>
        </header>
      ) : null}
      {shown.length > 0 ? (
        <dl className={list["facts"]}>
          {shown.map(([term, value]) => (
            <div key={term}>
              <dt>{term}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className={list["sub"]}>
          The posting states no pay or requirements. Its page has the rest.
        </p>
      )}
      <div className={list["feedMoves"]}>
        <a
          href={job.url}
          target="_blank"
          rel="noreferrer"
          className={styles["primary"]}
        >
          Apply at {job.employer || "the employer"}
        </a>
        {job.employer ? (
          <Link
            href={`/jobs?q=${encodeURIComponent(job.employer)}`}
            className={styles["quiet"]}
          >
            More from {job.employer}
          </Link>
        ) : null}
      </div>
    </>
  );
}

interface Host {
  readonly name: string;
  readonly event: string;
  readonly when: string;
  /** The call for their next event: what the sheet beside the list shows. */
  readonly callId: string;
  readonly image: string | null;
  /** Further events of theirs after the next one. */
  readonly more: number;
}

/** Who hosts what's coming up, soonest first, each once with their next event. */
function upcomingHosts(calls: readonly CallRow[]): Host[] {
  const events = calls
    .filter((call) => call.kind === "event" && call.bring?.host)
    .sort((a, b) => (a.closes ?? "").localeCompare(b.closes ?? ""));
  const hosts = new Map<string, Host>();
  for (const call of events) {
    const name = call.bring!.host;
    const known = hosts.get(name);
    if (known) {
      hosts.set(name, { ...known, more: known.more + 1 });
      continue;
    }
    hosts.set(name, {
      name,
      event: call.name,
      when: call.closes ? DAY.format(new Date(`${call.closes}T17:00:00Z`)) : "",
      callId: call.id,
      image: call.image ?? null,
      more: 0,
    });
  }
  return [...hosts.values()].slice(0, 10);
}

/** A group of rows under a quiet heading with its count, the way a list app groups. */
function Group({
  title,
  count,
  children,
}: {
  title: string;
  count?: number | undefined;
  children: ReactNode;
}) {
  return (
    <section className={list["group"]} aria-label={title}>
      <h2 className={list["groupHead"]}>
        {title}{" "}
        {count !== undefined ? (
          <span className={list["groupCount"]}>{count}</span>
        ) : null}
      </h2>
      {children}
    </section>
  );
}

/** Why a role fits, with the words it was matched on marked. */
function Reason({ parts }: { parts: readonly ReasonPart[] }) {
  return (
    <>
      {parts.map((part, index) =>
        part.mark ? (
          <mark key={index} className={list["mark"]}>
            {part.text}
          </mark>
        ) : (
          <span key={index}>{part.text}</span>
        ),
      )}
    </>
  );
}

/**
 * One row. Beside a sheet it selects what the sheet shows; on its own it
 * opens what can be done about it underneath.
 */
function Row({
  id,
  open,
  wide,
  onToggle,
  lead,
  name,
  sub,
  why,
  end,
  tone,
  detail,
}: {
  id: string;
  open: boolean;
  wide: boolean;
  onToggle: () => void;
  lead: ReactNode;
  name: string;
  sub?: string | undefined;
  /** A line under the sub that says why the row is here. */
  why?: ReactNode;
  end: ReactNode;
  tone?: string | undefined;
  detail: ReactNode;
}) {
  return (
    <li className={list["item"]} data-lane-id={id}>
      <button
        type="button"
        className={list["row"]}
        aria-expanded={wide ? undefined : open}
        aria-current={wide && open ? "true" : undefined}
        // Beside a sheet the list is one Tab stop; the arrow keys walk it.
        tabIndex={wide && !open ? -1 : undefined}
        onClick={onToggle}
      >
        {lead ? <span className={list["lead"]}>{lead}</span> : null}
        <span className={list["text"]}>
          <span className={list["name"]}>{name}</span>{" "}
          {sub ? <span className={list["sub"]}>{sub}</span> : null}
          {why ? <span className={list["why"]}>{why}</span> : null}
        </span>{" "}
        <span className={list["end"]} data-tone={tone}>
          {end}
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && !wide ? (
          <m.div className={list["detail"]} {...FLOAT}>
            {detail}
          </m.div>
        ) : null}
      </AnimatePresence>
    </li>
  );
}

/** Who runs an event and where, from what its calendar says. */
function callSub(call: CallRow): string {
  const from = call.kind === "event" ? call.from.split(" · ")[0] : call.from;
  // The room, not the postal address: everything after the first comma is
  // on the event's own page.
  const place = call.place?.split(",")[0]?.trim();
  return [from, place === from ? "" : place].filter(Boolean).join(" · ");
}

/** The sheet beside the list: the person, large, and everything between you. */
function PersonSheet({
  person,
  model,
  actions,
}: {
  person: PersonModel;
  model: TableModel;
  actions: ProfileActions;
}) {
  return (
    <>
      <header className={list["sheetHead"]}>
        <Face person={person} size={56} />
        <div className={list["sheetTitle"]}>
          <h2>{person.name}</h2>
        </div>
      </header>
      <PersonDetail person={person} model={model} actions={actions} />
    </>
  );
}

/** The sheet beside the agenda: the event's own picture, its day, and what to do. */
export function CallSheet({
  call,
  model,
  actions,
}: {
  call: CallRow;
  model: TableModel;
  actions: ProfileActions;
}) {
  const day = call.closes
    ? LONG_DAY.format(new Date(`${call.closes}T12:00:00Z`))
    : KIND_WORD[call.kind];
  const reason = call.kind === "job" ? fitReason(call) : null;
  return (
    <>
      {call.kind === "event" && call.image ? (
        <div className={list["sheetCover"]} aria-hidden>
          {/* The picture shown whole, over a soft blur of itself: a logo is
              never cropped, a photo still fills the frame. */}
          <span
            className={list["sheetCoverBlur"]}
            style={{ backgroundImage: `url("${call.image}")` }}
          />
          <CoverImage src={call.image} host={call.from} sizes="760px" />
        </div>
      ) : null}
      <header className={list["sheetHead"]} data-call>
        {call.kind !== "event" && call.mark ? (
          <Thumb name={call.from} picture={call.image} mark={call.mark} />
        ) : null}
        <div className={list["sheetTitle"]}>
          <span className={list["sheetDay"]}>{day}</span>
          <h2>{call.name}</h2>
          {/* Who and where are in the facts below; here only where it stands. */}
          {call.kind === "event" && !call.going ? null : (
            <span className={list["sheetMeta"]}>
              <span className={list["end"]} data-tone={call.state.tone}>
                {stateWord(call.state.word)}
              </span>
            </span>
          )}
        </div>
      </header>
      {reason ? (
        <p className={list["sheetWhy"]}>
          <Reason parts={reason} />
        </p>
      ) : null}
      <dl className={list["facts"]}>
        {callFacts(call, model, reason !== null).map(([term, value]) => (
          <div key={term}>
            <dt>{term}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <div className={list["sheetActions"]}>
        <CallDetail call={call} model={model} actions={actions} facts={false} />
      </div>
    </>
  );
}

/** What a call's record says, as label and value, leaving out what it lacks. */
function callFacts(
  call: CallRow,
  model: TableModel,
  /** A role whose reason is already said above names its project there. */
  reasoned: boolean,
): [string, string][] {
  const [host = call.from, ...rest] = call.from.split(" · ");
  const bringing = call.going
    ? (model.projects.find((item) => item.id === call.going?.projectId)?.name ??
      "Just you")
    : null;
  const rows: [string, string | null | undefined][] =
    call.kind === "event"
      ? [
          ["Where", call.place],
          ["Host", host],
          // With a picker below, it says what is brought; only without one is it a fact.
          ["Bringing", call.bring ? null : bringing],
        ]
      : call.kind === "job"
        ? [
            ["Employer", host],
            ["Where", rest.join(" · ")],
            ["Your project", reasoned ? null : call.withProject],
          ]
        : [
            ["Source", host],
            ["Read", rest.join(" · ") || call.meta],
            [
              "Papers you hold",
              call.score ? `${call.score.met} of ${call.score.of}` : null,
            ],
          ];
  return rows.filter((row): row is [string, string] => Boolean(row[1]));
}

/** Opens Projects with the add form up. */
const NEW_PROJECT = "/app?view=projects&new=1";

/**
 * One of your projects as matching sees it: private ones say so and offer the
 * one move that lets roles be matched to them; the rest say what fits.
 */
function MatchRow({
  row,
  fitting,
  actions,
}: {
  row: ProjectRow;
  fitting: number;
  actions: ProfileActions;
}) {
  const [working, setWorking] = useState(false);
  const state = matchState(row, fitting);
  const projectId = row.projectId;

  function letOut() {
    if (!projectId) {
      return;
    }
    const before = row.sharing.level ?? "private";
    setWorking(true);
    actions
      .share(projectId, "link", row.sharing.named)
      .then(
        () =>
          say({
            text: `${row.name} is matched to roles now. Anyone you give its link can open it.`,
            undo: () => {
              actions.share(projectId, before, row.sharing.named).catch(() =>
                say({
                  text: `Couldn’t make ${row.name} private again. Try again.`,
                  keep: true,
                  irreversible: true,
                }),
              );
            },
          }),
        () =>
          say({
            text: `Couldn’t change ${row.name}. Try again.`,
            keep: true,
            irreversible: true,
          }),
      )
      .finally(() => setWorking(false));
  }

  return (
    <li className={list["match"]} data-kept={state.kept ? "" : undefined}>
      <Thumb name={row.name} picture={row.picture} mark={row.icon} />
      <span className={list["text"]}>
        <span className={list["name"]}>{row.name}</span>
        <span className={list["sub"]}>{state.text}</span>
      </span>
      {state.kept ? (
        <Button
          variant="move-quiet"
          size="sm"
          working={working ? "Letting it out" : undefined}
          onClick={letOut}
        >
          Let it be matched
        </Button>
      ) : null}
    </li>
  );
}

/**
 * People as a contacts list, and Jobs: the roles that fit your projects, the
 * ones you applied to, then what's new in Buffalo. On a wide screen the list
 * sits beside a sheet that shows the one selected, like Mail; narrower, a row
 * opens in place. A link can name the one to show:
 * /app?view=people&person=<id>, /app?view=jobs&job=<id>.
 */
export function ListsView({
  view,
  model,
  actions,
}: {
  view: ListView;
  model: TableModel;
  actions: ProfileActions;
}) {
  const params = useSearchParams();
  const key = view === "people" ? "person" : "job";
  const named = params.get(key);
  const wide = useWide();
  const [open, setOpen] = useState<string | null>(named);
  const [sending, setSending] = useState(false);
  // A link that names another one opens it, set while rendering so the old
  // one never paints again first.
  const [linked, setLinked] = useState(named);
  if (named !== linked) {
    setLinked(named);
    if (named) {
      setOpen(named);
    }
  }
  useEffect(() => {
    if (!named) {
      return;
    }
    const row = [
      ...document.querySelectorAll<HTMLElement>("[data-lane-id]"),
    ].find((item) => item.dataset["laneId"] === named);
    row?.scrollIntoView({ block: "nearest" });
  }, [named]);

  const groups = view === "people" ? peopleGroups(model.people) : [];
  const ownProjects = model.rows.filter((row) => row.projectId && !row.owner);
  const roles = view === "jobs" ? matchableRoles(model.calls, model.rows) : [];
  // A role still to apply to carries what to record when you do.
  const fits = roles.filter((call) => call.apply);
  const applied = roles.filter((call) => !call.apply);
  const feed = useNewJobs(view === "jobs" ? 12 : 0);
  const hosts =
    view === "people" && groups.length === 0 ? upcomingHosts(model.calls) : [];
  // Every row in the order it is drawn, so the arrow keys walk the list.
  const order: string[] =
    view === "people"
      ? groups.length > 0
        ? groups.flatMap((group) => group.people.map((person) => person.id))
        : hosts.map((host) => host.callId)
      : [
          ...[...fits, ...applied].map((call) => call.id),
          ...(feed?.jobs ?? []).map(feedId),
        ];
  // Beside a sheet something is always shown: what the link named, else the first.
  const shown = wide ? (open && order.includes(open) ? open : order[0]) : open;

  const select = (id: string) => {
    setOpen((now) => (now === id && !wide ? null : id));
    if (wide) {
      const url = new URL(window.location.href);
      url.searchParams.set(key, id);
      window.history.replaceState(window.history.state, "", url);
    }
  };

  const walk = (event: {
    readonly key: string;
    preventDefault: () => void;
  }) => {
    // Down/Up (or j/k) step, Home/End jump, as a mail list does.
    const step =
      event.key === "ArrowDown" || event.key === "j"
        ? 1
        : event.key === "ArrowUp" || event.key === "k"
          ? -1
          : 0;
    const jump = event.key === "Home" || event.key === "End";
    if (!wide || (step === 0 && !jump)) {
      return;
    }
    event.preventDefault();
    const at = order.indexOf(shown ?? "");
    const next = jump
      ? order[event.key === "Home" ? 0 : order.length - 1]
      : order[Math.min(order.length - 1, Math.max(0, at + step))];
    if (!next) {
      return;
    }
    select(next);
    const row = [
      ...document.querySelectorAll<HTMLElement>("[data-lane-id]"),
    ].find((item) => item.dataset["laneId"] === next);
    row?.querySelector("button")?.focus();
    row?.scrollIntoView({ block: "nearest" });
  };
  // The keys walk the list from anywhere on the page, not only once a row
  // has focus: the selected one is already showing beside it.
  const walkNow = useRef(walk);
  useEffect(() => {
    walkNow.current = walk;
  });
  useEffect(() => {
    function onKey(event: globalThis.KeyboardEvent) {
      if (event.defaultPrevented || !shortcutAllowed(event)) {
        return;
      }
      walkNow.current(event);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Nobody has been sent anything yet: the one move is to send something,
  // and the people to meet meanwhile are the hosts of what's coming up.
  const firstSend =
    view === "people" && groups.length === 0 ? (
      <div className={list["intro"]}>
        <p className={list["introText"]}>
          {ownProjects.length > 0
            ? "Send a project to someone. When they open it, you see it here."
            : "Add something you’ve made, then send it to someone. When they open it, you see it here."}
        </p>
        {ownProjects.length > 0 ? (
          <Button variant="move" onClick={() => setSending(true)}>
            <Icon name="link" />
            {ownProjects.length === 1
              ? `Send ${ownProjects[0]!.name}`
              : "Send a project"}
          </Button>
        ) : (
          <Link href={NEW_PROJECT} className={styles["primary"]}>
            Add something you’ve made
          </Link>
        )}
      </div>
    ) : null;

  const hosting =
    hosts.length > 0 ? (
      <Group title="Hosting in Buffalo soon" count={hosts.length}>
        <ul className={list["rows"]}>
          {hosts.map((host) => {
            const call = model.calls.find((item) => item.id === host.callId);
            return (
              <Row
                key={host.callId}
                id={host.callId}
                open={shown === host.callId}
                wide={wide}
                onToggle={() => select(host.callId)}
                lead={<Thumb name={host.name} picture={host.image} />}
                name={host.name}
                sub={`${host.event}${host.more > 0 ? ` and ${host.more} more` : ""}`}
                end={host.when}
                detail={
                  call ? (
                    <CallDetail call={call} model={model} actions={actions} />
                  ) : null
                }
              />
            );
          })}
        </ul>
        <Link href="/events" className={list["all"]}>
          Everything coming up in Buffalo
        </Link>
      </Group>
    ) : null;

  const people = groups.map((group) => (
    <Group key={group.key} title={group.title} count={group.people.length}>
      <ul className={list["rows"]}>
        {group.people.map((person) => {
          const status = personWord(
            person,
            personLinks(person, model.rows, model.away),
          );
          return (
            <Row
              key={person.id}
              id={person.id}
              open={shown === person.id}
              wide={wide}
              onToggle={() => select(person.id)}
              lead={<Face person={person} size={28} />}
              name={person.name}
              sub={
                person.projects.length > 0
                  ? person.projects.map((project) => project.name).join(", ")
                  : (person.lines[0]?.lead ?? person.sub)
              }
              end={status.word}
              tone={status.tone}
              detail={
                <PersonDetail person={person} model={model} actions={actions} />
              }
            />
          );
        })}
      </ul>
    </Group>
  ));

  const callRow = (call: CallRow) => {
    const reason = fitReason(call);
    return (
      <Row
        key={call.id}
        id={call.id}
        open={shown === call.id}
        wide={wide}
        onToggle={() => select(call.id)}
        lead={<Thumb name={call.from} picture={call.image} mark={call.mark} />}
        name={call.name}
        sub={callSub(call)}
        why={reason ? <Reason parts={reason} /> : undefined}
        end={stateWord(call.state.word)}
        tone={call.state.tone}
        detail={<CallDetail call={call} model={model} actions={actions} />}
      />
    );
  };

  const fittingFor = (row: ProjectRow) =>
    fits.filter((call) => call.withProject === row.name).length;
  const kept = ownProjects.filter((row) => row.sharing.level === "private");
  const matching =
    ownProjects.length > 0 ? (
      <Group title="Your projects in matching">
        <ul className={list["matches"]}>
          {ownProjects.map((row) => (
            <MatchRow
              key={row.id}
              row={row}
              fitting={fittingFor(row)}
              actions={actions}
            />
          ))}
        </ul>
      </Group>
    ) : null;
  const feedRows = feed?.jobs.length ? (
    <Group title="New in Buffalo" count={feed.total}>
      <ul className={list["rows"]}>
        {feed.jobs.map((job) => (
          <Row
            key={job.id}
            id={feedId(job)}
            open={shown === feedId(job)}
            wide={wide}
            onToggle={() => select(feedId(job))}
            lead={<Thumb name={job.employer || job.title} mark={job.mark} />}
            name={job.title}
            sub={[job.employer, job.place].filter(Boolean).join(" · ")}
            end={job.pay ?? ""}
            detail={<FeedJob job={job} />}
          />
        ))}
      </ul>
      <a href="/jobs" className={list["all"]}>
        All {feed.total.toLocaleString()} jobs in Buffalo
      </a>
    </Group>
  ) : null;

  const jobs =
    fits.length > 0 ? (
      <>
        <Group title="Fits your projects" count={fits.length}>
          <ul className={list["rows"]}>{fits.map(callRow)}</ul>
        </Group>
        {applied.length > 0 ? (
          <Group title="You applied" count={applied.length}>
            <ul className={list["rows"]}>{applied.map(callRow)}</ul>
          </Group>
        ) : null}
        {feedRows}
        {kept.length > 0 ? matching : null}
      </>
    ) : (
      <>
        <div className={list["intro"]}>
          <p className={list["introText"]}>
            {ownProjects.length === 0
              ? "Add something you’ve made, and the roles in Buffalo that fit it show here first."
              : kept.length > 0
                ? `Nothing fits your projects yet. Roles are only matched to a project you let out, and ${kept.length === ownProjects.length ? "yours are all private" : `${kept.length} of yours ${kept.length === 1 ? "is" : "are"} private`}.`
                : "Nothing fits your projects yet. New roles are matched to them every day."}
          </p>
          {ownProjects.length === 0 ? (
            <Link href={NEW_PROJECT} className={styles["primary"]}>
              Add something you’ve made
            </Link>
          ) : null}
        </div>
        {matching}
        {applied.length > 0 ? (
          <Group title="You applied" count={applied.length}>
            <ul className={list["rows"]}>{applied.map(callRow)}</ul>
          </Group>
        ) : null}
        {feedRows ??
          (feed ? (
            <Group title="New in Buffalo">
              <p className={list["quietLine"]}>
                No new roles came in from Buffalo’s job boards just now.
              </p>
              <a href="/jobs" className={list["all"]}>
                See every job in Buffalo
              </a>
            </Group>
          ) : null)}
      </>
    );

  const shownPerson =
    view === "people"
      ? model.people.find((person) => person.id === shown)
      : undefined;
  const shownCall =
    view === "jobs"
      ? roles.find((call) => call.id === shown)
      : hosts.length > 0
        ? model.calls.find((call) => call.id === shown)
        : undefined;
  const shownFeed =
    view === "jobs"
      ? feed?.jobs.find((job) => feedId(job) === shown)
      : undefined;
  const sheetShown = wide && Boolean(shownPerson || shownCall || shownFeed);

  return (
    <>
      <div
        className={cn(list["split"], enter["view"])}
        // With nothing to select there is no sheet, so the list takes the page.
        data-wide={sheetShown ? "true" : undefined}
      >
        {/* The arrow keys walk the list while the sheet follows. */}
        <div className={list["lists"]}>
          {view === "people" ? (
            <>
              {firstSend}
              {hosting}
              {people}
            </>
          ) : (
            jobs
          )}
        </div>
        {sheetShown ? (
          <aside
            className={list["sheet"]}
            aria-label={
              shownPerson?.name ?? shownCall?.name ?? shownFeed?.title
            }
          >
            <AnimatePresence mode="wait" initial={false}>
              <m.div
                key={shown ?? "none"}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.14, ease: [0.2, 0.8, 0.2, 1] }}
              >
                {shownPerson ? (
                  <PersonSheet
                    person={shownPerson}
                    model={model}
                    actions={actions}
                  />
                ) : shownCall ? (
                  <CallSheet call={shownCall} model={model} actions={actions} />
                ) : shownFeed ? (
                  <FeedJob job={shownFeed} sheet />
                ) : null}
              </m.div>
            </AnimatePresence>
          </aside>
        ) : null}
      </div>
      {sending ? (
        <SendPick
          rows={ownProjects}
          known={model.people}
          actions={actions}
          onClose={() => setSending(false)}
        />
      ) : null}
    </>
  );
}
