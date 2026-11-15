"use client";

import { AnimatePresence, m } from "motion/react";
import { useSearchParams } from "next/navigation";
import { Link } from "next-view-transitions";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import { CallDetail, stateWord } from "./CallDetail";
import { EmptyPreview } from "./EmptyPreview";
import styles from "./Instrument.module.css";
import { useNewJobs, type NewJob } from "./jobsFeed";
import { shortcutAllowed } from "./keys";
import list from "./Lists.module.css";
import { DAY, KIND_WORD, peopleGroups, personStatus } from "./listsModel";
import { CoverImage, Face, FLOAT, Thumb } from "./parts";
import { projectPath } from "./paths";
import { PeopleMap } from "./PeopleMap";
import { PersonDetail } from "./PersonDetail";
import type { CallRow, PersonModel, TableModel } from "./tableModel";
import type { ProfileActions } from "./useProfile";

export type ListView = "people" | "jobs";

const LONG_DAY = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "long",
  day: "numeric",
  timeZone: "UTC",
});

const WIDE = "(min-width: 1100px)";

/** Room for the list and the sheet side by side, the way Mail and Contacts sit. */
function useWide(): boolean {
  return useSyncExternalStore(
    (changed) => {
      const query = window.matchMedia(WIDE);
      query.addEventListener("change", changed);
      return () => query.removeEventListener("change", changed);
    },
    () => window.matchMedia(WIDE).matches,
    () => false,
  );
}

/**
 * One line above a list that is Buffalo's, not yet yours: what would make it
 * yours, and the move that does it.
 */
function Note({
  text,
  action,
  href,
}: {
  text: string;
  action?: string | undefined;
  href?: string | undefined;
}) {
  return (
    <p className={list["note"]}>
      {text}
      {action && href ? (
        <>
          {" "}
          <Link href={href} className={list["noteAction"]}>
            {action}
          </Link>
        </>
      ) : null}
    </p>
  );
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
  count: number;
  children: ReactNode;
}) {
  return (
    <section className={list["group"]} aria-label={title}>
      <h2 className={list["groupHead"]}>
        {title} <span className={list["groupCount"]}>{count}</span>
      </h2>
      {children}
    </section>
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
  middle,
  end,
  tone,
  quiet,
  detail,
}: {
  id: string;
  open: boolean;
  wide: boolean;
  onToggle: () => void;
  lead: ReactNode;
  name: string;
  sub?: string | undefined;
  middle?: ReactNode;
  end: ReactNode;
  tone?: string | undefined;
  quiet?: boolean | undefined;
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
        data-quiet={quiet ? "true" : undefined}
        onClick={onToggle}
      >
        {lead ? <span className={list["lead"]}>{lead}</span> : null}
        <span className={list["text"]}>
          <span className={list["name"]}>{name}</span>{" "}
          {sub ? <span className={list["sub"]}>{sub}</span> : null}
        </span>
        {middle && !wide ? (
          <span className={list["middle"]}>{middle}</span>
        ) : null}{" "}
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
  const status = personStatus(person);
  return (
    <>
      <header className={list["sheetHead"]}>
        <Face person={person} size={56} />
        <div className={list["sheetTitle"]}>
          <h2>{person.name}</h2>
          <span className={list["sheetMeta"]}>
            {person.sub}
            {status.word ? (
              <span className={list["end"]} data-tone={status.tone}>
                {status.word}
              </span>
            ) : null}
          </span>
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
      <dl className={list["facts"]}>
        {callFacts(call, model).map(([term, value]) => (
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
function callFacts(call: CallRow, model: TableModel): [string, string][] {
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
            ["Employer", call.from],
            ["Your project", call.withProject],
            [
              "Asks you meet",
              call.score ? `${call.score.met} of ${call.score.of}` : null,
            ],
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
  useEffect(() => {
    if (!named) {
      return;
    }
    setOpen(named);
    const row = [
      ...document.querySelectorAll<HTMLElement>("[data-lane-id]"),
    ].find((item) => item.dataset["laneId"] === named);
    row?.scrollIntoView({ block: "nearest" });
  }, [named]);

  const groups = view === "people" ? peopleGroups(model.people) : [];
  // An empty view previews itself with your own projects.
  const ownProjects = model.rows.filter((row) => row.projectId && !row.owner);
  const roles =
    view === "jobs" ? model.calls.filter((call) => call.kind === "job") : [];
  // A role still to apply to carries what to record when you do.
  const fits = roles.filter((call) => call.apply);
  const applied = roles.filter((call) => !call.apply);
  const feed = useNewJobs(view === "jobs" ? 12 : 0);
  const hosts = view === "people" ? upcomingHosts(model.calls) : [];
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

  // No one has opened your work yet: the people you can meet this month are
  // the hosts of what's coming up. Choosing one shows their next event.
  const hosting =
    view === "people" && groups.length === 0 && hosts.length > 0 ? (
      <>
        <Note
          text={
            ownProjects[0]
              ? `No one has opened your work yet. Send ${ownProjects[0].name}, and who opens it shows here.`
              : "No one has opened your work yet. Add something you’ve made, then send it."
          }
          action={
            ownProjects[0]
              ? `Send ${ownProjects[0].name}`
              : "Add something you’ve made"
          }
          href={ownProjects[0] ? projectPath(ownProjects[0]) : NEW_PROJECT}
        />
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
      </>
    ) : null;
  if (view === "people" && groups.length === 0 && !hosting) {
    return (
      <EmptyPreview
        title="No one yet"
        text="Send a project, and the people who open it show up here with what they opened and when."
        action={
          ownProjects[0]
            ? {
                label: `Send ${ownProjects[0].name}`,
                href: projectPath(ownProjects[0]),
              }
            : { label: "Add your first project", href: NEW_PROJECT }
        }
        rows={ownProjects.map((row) => ({
          key: row.id,
          lead: <Thumb name={row.name} picture={row.picture} mark={row.icon} />,
          name: row.name,
          sub: "Not sent to anyone yet",
          word: "Send",
          href: projectPath(row),
        }))}
      />
    );
  }
  const personSheet = (person: PersonModel) => (
    <PersonSheet person={person} model={model} actions={actions} />
  );
  const callSheet = (call: CallRow) => (
    <CallSheet call={call} model={model} actions={actions} />
  );

  const people = groups.map((group) => (
    <Group key={group.key} title={group.title} count={group.people.length}>
      <ul className={list["rows"]}>
        {group.people.map((person) => {
          const status = personStatus(person);
          return (
            <Row
              key={person.id}
              id={person.id}
              open={shown === person.id}
              wide={wide}
              onToggle={() => select(person.id)}
              quiet={group.key === "rest"}
              lead={<Face person={person} size={28} />}
              name={person.name}
              sub={
                person.projects.length > 0
                  ? person.sub
                  : (person.lines[0]?.lead ?? person.sub)
              }
              middle={
                person.projects.length > 0 ? (
                  <span className={list["thumbs"]}>
                    {person.projects.slice(0, 3).map((project) => (
                      <Thumb
                        key={project.name}
                        name={project.name}
                        picture={project.picture}
                        size="cover"
                      />
                    ))}
                  </span>
                ) : null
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

  const callRow = (call: CallRow) => (
    <Row
      key={call.id}
      id={call.id}
      open={shown === call.id}
      wide={wide}
      onToggle={() => select(call.id)}
      lead={<Thumb name={call.from} picture={call.image} mark={call.mark} />}
      name={call.name}
      sub={callSub(call)}
      end={stateWord(call.state.word)}
      tone={call.state.tone}
      detail={<CallDetail call={call} model={model} actions={actions} />}
    />
  );

  const jobs = (
    <>
      {fits.length > 0 ? (
        <Group title="Fits your projects" count={fits.length}>
          <ul className={list["rows"]}>{fits.map(callRow)}</ul>
        </Group>
      ) : feed === null ? null : feed.jobs.length > 0 ? (
        // Buffalo's roles are the page; what would make them fit you is a line.
        <Note
          text={
            ownProjects.length === 0
              ? "Add something you’ve made, and roles that fit it are marked first."
              : "Nothing matches your projects yet. A private project isn’t matched."
          }
          action={
            ownProjects.length === 0 ? "Add something you’ve made" : undefined
          }
          href={ownProjects.length === 0 ? NEW_PROJECT : undefined}
        />
      ) : (
        <EmptyPreview
          title="Nothing fits yet"
          text={
            ownProjects.length === 0
              ? "Roles in Buffalo are matched against what your projects show. Add one and the roles that fit it land here."
              : "Roles in Buffalo are matched against what your projects show. A private project isn't matched, so let one out to be found."
          }
          action={
            ownProjects.length === 0
              ? { label: "Add your first project", href: NEW_PROJECT }
              : { label: "See every job in Buffalo", href: "/jobs" }
          }
          rows={ownProjects.map((row) => ({
            key: row.id,
            lead: (
              <Thumb name={row.name} picture={row.picture} mark={row.icon} />
            ),
            name: row.name,
            sub: row.sharing.word,
            word:
              row.sharing.level === "private"
                ? "Not matched while private"
                : "Matched, nothing yet",
            href: projectPath(row),
          }))}
        />
      )}
      {applied.length > 0 ? (
        <Group title="You applied" count={applied.length}>
          <ul className={list["rows"]}>{applied.map(callRow)}</ul>
        </Group>
      ) : null}
      {feed && feed.jobs.length > 0 ? (
        <Group title="New in Buffalo" count={feed.total}>
          <ul className={list["rows"]}>
            {feed.jobs.map((job) => (
              <Row
                key={job.id}
                id={feedId(job)}
                open={shown === feedId(job)}
                wide={wide}
                onToggle={() => select(feedId(job))}
                lead={
                  <Thumb name={job.employer || job.title} mark={job.mark} />
                }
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
      ) : null}
    </>
  );

  const shownPerson =
    view === "people"
      ? model.people.find((person) => person.id === shown)
      : undefined;
  const shownCall =
    view === "jobs"
      ? roles.find((call) => call.id === shown)
      : hosting
        ? model.calls.find((call) => call.id === shown)
        : undefined;
  const shownFeed =
    view === "jobs"
      ? feed?.jobs.find((job) => feedId(job) === shown)
      : undefined;

  return (
    <>
      {view === "people" && wide ? (
        <PeopleMap
          people={model.people}
          projects={model.rows
            .filter((row) => row.projectId)
            .map((row) => ({
              name: row.name,
              picture: row.picture,
              icon: row.icon,
            }))}
          selected={shown}
          onSelect={select}
        />
      ) : null}
      <div
        className={list["split"]}
        // With nothing to select there is no sheet, so the list takes the page.
        data-wide={wide && order.length > 0 ? "true" : undefined}
      >
        {/* The arrow keys walk the list while the sheet follows. */}
        <div className={list["lists"]}>
          {view === "people" ? (hosting ?? people) : jobs}
        </div>
        {wide && (shownPerson || shownCall || shownFeed) ? (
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
                  personSheet(shownPerson)
                ) : shownCall ? (
                  callSheet(shownCall)
                ) : shownFeed ? (
                  <FeedJob job={shownFeed} sheet />
                ) : null}
              </m.div>
            </AnimatePresence>
          </aside>
        ) : null}
      </div>
    </>
  );
}
