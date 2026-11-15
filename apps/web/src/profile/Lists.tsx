"use client";

import { AnimatePresence, m } from "motion/react";
import { useSearchParams } from "next/navigation";
import {
  useEffect,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type ReactNode,
} from "react";

import { CallDetail, stateWord } from "./CallDetail";
import list from "./Lists.module.css";
import {
  agenda,
  DAY,
  dayWord,
  KIND_WORD,
  peopleGroups,
  personStatus,
} from "./listsModel";
import { CoverImage, EmptyLine, Face, FLOAT, Thumb } from "./parts";
import { PersonDetail } from "./PersonDetail";
import type { CallRow, PersonModel, TableModel } from "./tableModel";
import type { ProfileActions } from "./useProfile";

export type ListView = "people" | "calls";

const MONTH = new Intl.DateTimeFormat("en-US", {
  month: "short",
  timeZone: "UTC",
});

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
function CallSheet({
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

/**
 * People as a contacts list and Calls as an agenda. On a wide screen the list
 * sits beside a sheet that shows the one selected, like Mail; narrower, a row
 * opens in place. A link can name the one to show:
 * /app?view=people&person=<id>, /app?view=calls&call=<id>.
 */
export function ListsView({
  view,
  model,
  actions,
  onNew,
}: {
  view: ListView;
  model: TableModel;
  actions: ProfileActions;
  /** Starts a new project, for a view with nothing to show. */
  onNew: () => void;
}) {
  const params = useSearchParams();
  const key = view === "people" ? "person" : "call";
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
  const plan = agenda(view === "calls" ? model.calls : [], model.nowMs);
  // Every row in the order it is drawn, so the arrow keys walk the list.
  const order: string[] =
    view === "people"
      ? groups.flatMap((group) => group.people.map((person) => person.id))
      : [
          ...plan.upcoming.flatMap((day) => day.calls.map((call) => call.id)),
          ...plan.roles.map((call) => call.id),
          ...plan.waysIn.map((call) => call.id),
          ...plan.past.map((call) => call.id),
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

  const walk = (event: KeyboardEvent<HTMLDivElement>) => {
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

  if (view === "people" && groups.length === 0) {
    return (
      <EmptyLine
        text="No people yet. Send a project and they show up here."
        action="Send a project"
        href="/app?view=projects"
      />
    );
  }
  if (view === "calls" && model.calls.length === 0) {
    return (
      <EmptyLine
        text="No jobs or events fit yet. Add something you’re making and they show up here."
        action="Add what you’re making"
        hint="n"
        onAct={onNew}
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

  const callRow = (call: CallRow, lead: ReactNode, quiet?: boolean) => (
    <Row
      key={call.id}
      id={call.id}
      open={shown === call.id}
      wide={wide}
      onToggle={() => select(call.id)}
      quiet={quiet}
      lead={lead}
      name={call.name}
      sub={callSub(call)}
      // An event nobody said they're going to has nothing to scan for.
      end={
        call.kind === "event" && !call.going ? null : stateWord(call.state.word)
      }
      tone={call.state.tone}
      detail={<CallDetail call={call} model={model} actions={actions} />}
    />
  );
  const mark = (call: CallRow) => (
    <Thumb name={call.from} picture={call.image} mark={call.mark} />
  );
  const upcomingCount = plan.upcoming.reduce(
    (sum, day) => sum + day.calls.length,
    0,
  );

  const calls = (
    <>
      {plan.upcoming.length > 0 ? (
        <Group title="Coming up" count={upcomingCount}>
          <ol className={list["days"]}>
            {plan.upcoming.map((day, index) => {
              const month = day.day
                ? MONTH.format(new Date(`${day.day}T12:00:00Z`))
                : "";
              const before = plan.upcoming[index - 1]?.day;
              const newMonth =
                Boolean(day.day) &&
                (!before || before.slice(0, 7) !== day.day.slice(0, 7));
              const word = day.day ? dayWord(day.day, model.nowMs) : "";
              const soon = word === "Today" || word === "Tomorrow";
              return (
                <li key={day.day || "undated"} className={list["day"]}>
                  {newMonth ? (
                    <span className={list["month"]}>{month}</span>
                  ) : null}
                  <span className={list["date"]}>
                    {day.day ? (
                      <>
                        <span className={list["dateNumber"]}>
                          {Number(day.day.slice(8, 10))}
                        </span>
                        <span
                          className={list["dateWord"]}
                          data-soon={soon ? "true" : undefined}
                        >
                          {soon ? word : word.slice(0, 3)}
                        </span>
                      </>
                    ) : (
                      <span className={list["dateWord"]}>No date</span>
                    )}
                  </span>
                  <div className={list["dayBody"]}>
                    <ul className={list["rows"]}>
                      {day.calls.map((call) => callRow(call, null))}
                    </ul>
                  </div>
                </li>
              );
            })}
          </ol>
        </Group>
      ) : null}
      {plan.roles.length > 0 ? (
        <Group title="Roles" count={plan.roles.length}>
          <ul className={list["rows"]}>
            {plan.roles.map((call) => callRow(call, mark(call)))}
          </ul>
        </Group>
      ) : null}
      {plan.waysIn.length > 0 ? (
        <Group title="Ways in" count={plan.waysIn.length}>
          <ul className={list["rows"]}>
            {plan.waysIn.map((call) => callRow(call, mark(call)))}
          </ul>
        </Group>
      ) : null}
      {plan.past.length > 0 ? (
        <Group title="Already happened" count={plan.past.length}>
          <ul className={list["rows"]}>
            {plan.past.map((call) =>
              callRow(
                call,
                <span className={list["pastDay"]}>
                  {call.closes
                    ? DAY.format(new Date(`${call.closes}T17:00:00Z`))
                    : KIND_WORD[call.kind]}
                </span>,
                true,
              ),
            )}
          </ul>
        </Group>
      ) : null}
    </>
  );

  const shownPerson =
    view === "people"
      ? model.people.find((person) => person.id === shown)
      : undefined;
  const shownCall =
    view === "calls"
      ? model.calls.find((call) => call.id === shown)
      : undefined;

  return (
    <div className={list["split"]} data-wide={wide ? "true" : undefined}>
      {/* The arrow keys walk the list while the sheet follows. */}
      <div className={list["lists"]} onKeyDown={walk} role="presentation">
        {view === "people" ? people : calls}
      </div>
      {wide && (shownPerson || shownCall) ? (
        <aside
          className={list["sheet"]}
          aria-label={shownPerson?.name ?? shownCall?.name}
        >
          <AnimatePresence mode="wait" initial={false}>
            <m.div
              key={shown ?? "none"}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.14, ease: [0.2, 0.8, 0.2, 1] }}
            >
              {shownPerson
                ? personSheet(shownPerson)
                : shownCall
                  ? callSheet(shownCall)
                  : null}
            </m.div>
          </AnimatePresence>
        </aside>
      ) : null}
    </div>
  );
}
