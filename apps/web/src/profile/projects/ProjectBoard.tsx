"use client";

import {
  type FormEvent,
  type ReactElement,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import styles from "./board.module.css";

import { Link } from "@/components/common/Link";
import { say } from "@/components/patterns/Say/say";
import { BuffaloMark } from "@/components/ui/BuffaloMark";
import { Button } from "@/components/ui/Button";
import { Count } from "@/components/ui/Count";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuGroupLabel,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/DropdownMenu";
import { Face } from "@/components/ui/Face";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Key } from "@/components/ui/Key";
import { Skeleton } from "@/components/ui/Skeleton";
import { Thumb } from "@/components/ui/Thumb";
import { Tooltip } from "@/components/ui/Tooltip";
import { timeAgo } from "@/profile/public/components/checkedAgo";
import {
  attachToProject,
  finishOpenItem,
  handOn,
  handSomething,
  readBoard,
  saySignedInNext,
  takeFundingProgram,
} from "@/profile/public/record/ownerActions";
import { ownerToken } from "@/profile/public/record/ownerClient";
import type {
  BoardItem,
  BoardLane,
  BoardProgram,
  ProjectBoard as Board,
} from "@/projectRecord/board";
import { addDays, formatBuffaloDate } from "@/time/buffaloDate";

type Saved = (board: Board) => void;

function failed(text: string) {
  say({ look: "toast", tone: "failed", text, irreversible: true });
}

/** The people on it, without the lane its sources fill. */
function peopleOf(board: Board): readonly BoardLane[] {
  return board.lanes.filter((lane) => lane.key !== "sources");
}

function faceOf(person: {
  name: string;
  initials: string;
  photo?: string | null;
}) {
  return {
    name: person.name,
    initials: person.initials,
    photo: person.photo ?? null,
  };
}

const LEVELS = [0, 1, 2, 4, 7];

/** How much happened that day, as one of five steps: 0 is nothing. */
function level(count: number): number {
  let step = 0;
  LEVELS.forEach((floor, index) => {
    if (count >= floor && count > 0) {
      step = index;
    }
  });
  return step;
}

const NO_DATE = { month: undefined, day: undefined, year: undefined } as const;

function weekday(day: string, form: "narrow" | "short" | "long") {
  return formatBuffaloDate(day, { weekday: form, ...NO_DATE });
}

/** Seven squares, one a day, today last and ringed: each is that day's work. */
function Week({ lane, from }: { lane: BoardLane; from: string }) {
  return (
    <ol
      className={styles["week"]}
      aria-label={`${lane.total} recorded in the last seven days`}
    >
      {lane.week.map((count, index) => {
        const day = addDays(from, index);
        return (
          <li
            key={day}
            data-level={level(count)}
            data-today={index === 6 ? "" : undefined}
            aria-label={`${weekday(day, "long")}: ${count}`}
          >
            <span aria-hidden>{weekday(day, "narrow")}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** A person, with their agents as marks tucked under their face. */
function Who({ lane }: { lane: BoardLane }) {
  const today = (lane.week[6] ?? 0) > 0;
  return (
    <span
      className={styles["who"]}
      data-waiting={!lane.you && !lane.next ? "" : undefined}
    >
      <Face size={28} person={faceOf(lane)} ring={today} />
      {lane.agents.length > 0 ? (
        <span className={styles["agents"]} aria-hidden>
          {lane.agents.slice(0, 3).map((agent) => (
            <BuffaloMark
              key={agent}
              size="sm"
              state={today ? "working" : "idle"}
            />
          ))}
        </span>
      ) : null}
    </span>
  );
}

/**
 * Your own Next, said where you read it: the line itself is the control.
 * Enter keeps it, Escape puts the old one back.
 */
function YourNext({
  projectId,
  said,
  onSaved,
}: {
  projectId: string;
  said: string;
  onSaved: Saved;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(said);
  const [saving, setSaving] = useState(false);
  const [justSaid, setJustSaid] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => setText(said), [said]);
  useEffect(() => {
    if (editing) {
      field.current?.focus();
      field.current?.select();
    }
  }, [editing]);
  useEffect(() => {
    if (!justSaid) {
      return;
    }
    const done = window.setTimeout(() => setJustSaid(false), 2400);
    return () => window.clearTimeout(done);
  }, [justSaid]);

  async function save() {
    const line = text.trim();
    setEditing(false);
    if (!line || line === said) {
      setText(said);
      return;
    }
    setSaving(true);
    const result = await saySignedInNext(
      await ownerToken(),
      projectId,
      line,
    ).catch(() => ({ ok: false as const, error: "Couldn’t save it." }));
    setSaving(false);
    if (!result.ok) {
      setText(said);
      failed(result.error);
      return;
    }
    setJustSaid(true);
    onSaved(result.value);
  }

  if (editing) {
    return (
      <div className={styles["next"]} data-yours="" data-editing="">
        <span className={styles["nextLabel"]}>Next</span>
        <Input
          ref={field}
          value={text}
          maxLength={280}
          placeholder="What you’ll do next, in a line"
          aria-label="What you’ll do next"
          onChange={(event) => setText(event.target.value)}
          onBlur={() => void save()}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              event.currentTarget.blur();
            }
            if (event.key === "Escape") {
              event.preventDefault();
              setText(said);
              setEditing(false);
            }
          }}
        />
        <span className={styles["keys"]} aria-hidden>
          <Key>↵</Key>
        </span>
      </div>
    );
  }
  return (
    <Button
      variant="ghost"
      size="content"
      className={styles["next"]}
      data-yours=""
      data-empty={text ? undefined : ""}
      data-saving={saving ? "" : undefined}
      aria-label={
        text ? `Your next: ${text}. Change it` : "Say what you’ll do next"
      }
      onClick={() => setEditing(true)}
    >
      <span className={styles["nextLabel"]}>Next</span>
      <span className={styles["nextText"]}>
        {text || "Say what you’ll do next"}
      </span>
      <span className={styles["nextEnd"]} aria-hidden>
        {justSaid ? "said" : saving ? "saving" : <Icon name="plus" size={12} />}
      </span>
    </Button>
  );
}

function Lane({
  lane,
  board,
  onSaved,
  onPaste,
}: {
  lane: BoardLane;
  board: Board;
  onSaved: Saved;
  onPaste: () => void;
}) {
  const sources = lane.key === "sources";
  const noSources = board.lanes.every((each) => each.key !== "sources");
  return (
    <article className={styles["lane"]} data-sources={sources ? "" : undefined}>
      <header className={styles["laneHead"]}>
        {sources ? <Thumb name={lane.name} /> : <Who lane={lane} />}
        <div className={styles["name"]}>
          <b>{sources ? "Its sources" : lane.name}</b>
          <span>
            {sources
              ? `${lane.total} read this week`
              : lane.agents.length > 0
                ? `with ${lane.agents.join(", ")}`
                : `${lane.total} this week`}
          </span>
        </div>
        <Week lane={lane} from={board.from} />
      </header>
      {lane.done ? (
        <p className={styles["done"]}>
          <span className={styles["doneMark"]} aria-hidden>
            <Icon name="check" size={12} />
          </span>
          <span>
            {lane.done.url ? (
              <a
                href={lane.done.url}
                rel="nofollow noopener noreferrer"
                target="_blank"
              >
                {lane.done.title}
              </a>
            ) : (
              lane.done.title
            )}
            <small>
              {lane.done.by} · {timeAgo(lane.done.at)}
            </small>
          </span>
        </p>
      ) : (
        <p className={styles["quiet"]}>
          {sources
            ? "Nothing read from its sources this week."
            : lane.you
              ? "Nothing recorded by you or your agents this week."
              : `Nothing recorded by ${lane.name} this week.`}
        </p>
      )}
      {sources ? null : lane.you ? (
        <YourNext
          projectId={board.projectId}
          said={lane.next?.text ?? ""}
          onSaved={onSaved}
        />
      ) : lane.next ? (
        <p className={styles["next"]}>
          <span className={styles["nextLabel"]}>Next</span>
          <span className={styles["nextText"]}>{lane.next.text}</span>
          <small className={styles["nextEnd"]}>{timeAgo(lane.next.at)}</small>
        </p>
      ) : (
        <p className={styles["next"]} data-waiting="">
          <span className={styles["nextLabel"]}>Next</span>
          <span className={styles["nextText"]}>
            {lane.name} hasn’t said yet
          </span>
        </p>
      )}
      {lane.you && noSources ? (
        <Button variant="secondary" size="xs" onClick={onPaste}>
          Add its repo or site
        </Button>
      ) : null}
    </article>
  );
}

/** Who to hand something to: everyone on the project, you first. */
function HandMenu({
  people,
  onPick,
  align = "end",
  children,
}: {
  people: readonly BoardLane[];
  align?: "start" | "end";
  onPick: (lane: BoardLane) => void;
  children: ReactElement;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={children} />
      <DropdownMenuContent align={align}>
        <DropdownMenuGroup>
          <DropdownMenuGroupLabel>Hand to</DropdownMenuGroupLabel>
          {people.map((lane) => (
            <DropdownMenuItem key={lane.key} onSelect={() => onPick(lane)}>
              <Face size={18} person={faceOf(lane)} />
              {lane.you ? "You" : lane.name}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Item({
  item,
  board,
  onSaved,
}: {
  item: BoardItem;
  board: Board;
  onSaved: Saved;
}) {
  const [leaving, setLeaving] = useState(false);
  const [moving, setMoving] = useState(false);
  const people = peopleOf(board);

  async function finish() {
    setLeaving(true);
    const result = await finishOpenItem(
      await ownerToken(),
      board.projectId,
      item.loopId,
    ).catch(() => ({ ok: false as const, error: "Couldn’t mark it done." }));
    if (!result.ok) {
      setLeaving(false);
      failed(result.error);
      return;
    }
    say({ text: `Done: ${item.title}`, irreversible: true });
    onSaved(result.value);
  }

  async function hand(to: BoardLane) {
    setMoving(true);
    const result = await handOn(
      await ownerToken(),
      board.projectId,
      item.loopId,
      to.key,
    ).catch(() => ({ ok: false as const, error: "Couldn’t hand it on." }));
    setMoving(false);
    if (!result.ok) {
      failed(result.error);
      return;
    }
    say({
      text: `${to.you ? "You have" : `${to.name} has`} ${item.title}`,
      irreversible: true,
    });
    onSaved(result.value);
  }

  return (
    <li
      className={styles["item"]}
      data-leaving={leaving ? "" : undefined}
      data-moving={moving ? "" : undefined}
    >
      <div className={styles["itemText"]}>
        <b>{item.title}</b>
        <small data-quiet={item.quietDays ? "" : undefined}>
          {item.quietDays
            ? `quiet ${item.quietDays} days`
            : `${item.agent ? `${item.agent} · ` : ""}since ${timeAgo(item.openedAt)}`}
        </small>
      </div>
      <div className={styles["itemActs"]}>
        <Tooltip label="Mark done">
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Mark “${item.title}” done`}
            disabled={leaving}
            onClick={() => void finish()}
          >
            <Icon name="check" size={14} />
          </Button>
        </Tooltip>
        <HandMenu
          people={people.filter((lane) => lane.key !== item.holder?.uid)}
          onPick={(lane) => void hand(lane)}
        >
          <Button
            variant="ghost"
            size="content"
            className={styles["holder"]}
            aria-label={`${item.holder ? `${item.holder.you ? "You have" : `${item.holder.name} has`} it.` : "Nobody has it."} Hand it on`}
          >
            {item.holder ? (
              <Face size={24} person={faceOf(item.holder)} />
            ) : (
              <Icon name="team" size={14} />
            )}
            <Icon name="chevronDown" size={12} />
          </Button>
        </HandMenu>
      </div>
    </li>
  );
}

function Program({
  program,
  onTake,
  taking,
}: {
  program: BoardProgram;
  onTake: (id: string) => void;
  taking: string | null;
}) {
  const days = program.due?.days ?? 0;
  const soon = program.due?.what === "closes" && days <= 14;
  return (
    <article
      className={styles["tile"]}
      data-taken={program.taken || program.submitted ? "" : undefined}
    >
      <span className={styles["mono"]} data-soon={soon ? "" : undefined}>
        {program.due?.what === "opens" ? "Opens in" : "Closes in"}
      </span>
      <b className={styles["count"]}>
        {days === 0 ? (
          "Today"
        ) : (
          <>
            {days}
            <small> day{days === 1 ? "" : "s"}</small>
          </>
        )}
      </b>
      <Link href={program.path} className={styles["programName"]}>
        {program.name}
      </Link>
      <small className={styles["award"]}>
        {program.award ?? program.organizer}
      </small>
      <div className={styles["tileFoot"]}>
        {program.submitted ? (
          <span className={styles["held"]}>
            <Icon name="check" size={12} /> Applied
          </span>
        ) : program.taken ? (
          <span className={styles["held"]}>
            {program.taken.holder ? (
              <Face size={18} person={faceOf(program.taken.holder)} />
            ) : null}
            {program.taken.holder
              ? program.taken.holder.you
                ? "You have it"
                : `${program.taken.holder.name} has it`
              : "Taken"}
          </span>
        ) : (
          <Button
            variant="secondary"
            size="xs"
            working={taking === program.id ? "Taking" : undefined}
            disabled={taking !== null}
            onClick={() => onTake(program.id)}
          >
            Take it
          </Button>
        )}
      </div>
    </article>
  );
}

/** The week said as text, for wherever the people on it check in. */
export function checkInText(board: Board, name: string) {
  const lines = peopleOf(board).map((lane) => {
    const done = lane.done ? lane.done.title : "nothing recorded";
    const next = lane.next ? lane.next.text : "not said yet";
    return `${lane.name}: ${done}. Next: ${next}`;
  });
  const sources = board.lanes.find((lane) => lane.key === "sources");
  return [
    `${name}, this week`,
    ...(sources && sources.total > 0
      ? [
          `Its sources: ${sources.total} read, last: ${sources.done?.title ?? ""}`,
        ]
      : []),
    ...lines,
  ].join("\n");
}

function CopyCheckIn({ board, name }: { board: Board; name: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) {
      return;
    }
    const back = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(back);
  }, [copied]);
  const people = peopleOf(board);
  const said = people.filter((lane) => lane.next).length;
  return (
    <Tooltip label={`${said} of ${people.length} said what’s next`}>
      <Button
        variant="ghost"
        size="xs"
        widest="Copy the check-in"
        aria-label={`Copy the check-in: ${said} of ${people.length} said what’s next`}
        onClick={() =>
          void navigator.clipboard.writeText(checkInText(board, name)).then(
            () => setCopied(true),
            () => failed("Couldn’t copy it."),
          )
        }
      >
        <Icon name={copied ? "check" : "link"} size={12} />
        {copied ? "Copied" : "Copy the check-in"}
      </Button>
    </Tooltip>
  );
}

function BoardSkeleton() {
  return (
    <div
      className={styles["board"]}
      aria-busy="true"
      aria-label="Reading the board"
    >
      <section className={styles["region"]}>
        <Skeleton variant="text" className={styles["skelHead"]} />
        <Skeleton variant="card" />
        <Skeleton variant="card" />
      </section>
      <div className={styles["side"]}>
        <section className={styles["region"]}>
          <Skeleton variant="text" className={styles["skelHead"]} />
          <Skeleton variant="row" />
        </section>
        <section className={styles["region"]}>
          <Skeleton variant="text" className={styles["skelHead"]} />
          <Skeleton variant="block" />
          <Skeleton variant="card" />
        </section>
      </div>
    </div>
  );
}

/**
 * One project's board, the same for everyone on it: a lane per person with
 * what they and their agents recorded this week and their own Next, who has
 * what, and the money open to it by its confirmed company facts.
 */
export function ProjectBoard({
  name,
  board,
  onBoard,
  onPaste,
  onFacts,
}: {
  name: string;
  board: Board | null;
  onBoard: Saved;
  onPaste: () => void;
  /** Open the company facts, where the money's rules get their answers. */
  onFacts: () => void;
}) {
  const [taking, setTaking] = useState<string | null>(null);

  const take = useCallback(
    async (projectId: string, programId: string) => {
      setTaking(programId);
      const result = await takeFundingProgram(
        await ownerToken(),
        projectId,
        programId,
      ).catch(() => ({ ok: false as const, error: "Couldn’t take it." }));
      setTaking(null);
      if (!result.ok) {
        failed(result.error);
        return;
      }
      onBoard(result.value);
    },
    [onBoard],
  );

  if (!board) {
    return <BoardSkeleton />;
  }
  const { money } = board;
  return (
    <div className={styles["board"]}>
      <section className={styles["region"]} aria-labelledby="board-week">
        <header className={styles["regionHead"]}>
          <h2 id="board-week" className={styles["mono"]}>
            This week · since {weekday(board.from, "short")}
          </h2>
          <CopyCheckIn board={board} name={name} />
        </header>
        <div className={styles["lanes"]}>
          {board.lanes.map((lane) => (
            <Lane
              key={lane.key}
              lane={lane}
              board={board}
              onSaved={onBoard}
              onPaste={onPaste}
            />
          ))}
        </div>
      </section>
      <div className={styles["side"]}>
        <section className={styles["region"]} aria-labelledby="board-items">
          <header className={styles["regionHead"]}>
            <h2 id="board-items" className={styles["mono"]}>
              Who has what · {board.items.length}
            </h2>
          </header>
          {board.items.length === 0 ? (
            <p className={styles["empty"]}>
              Nothing is handed to anyone. Say something below and hand it to
              someone, or take a program.
            </p>
          ) : (
            <ul className={styles["items"]}>
              {board.items.map((item) => (
                <Item
                  key={item.loopId}
                  item={item}
                  board={board}
                  onSaved={onBoard}
                />
              ))}
            </ul>
          )}
        </section>
        <section className={styles["region"]} aria-labelledby="board-money">
          <header className={styles["regionHead"]}>
            <h2 id="board-money" className={styles["mono"]}>
              Buffalo, for {name}
            </h2>
            <Link href="/funding" className={styles["all"]}>
              All {money.total}
              <Icon name="chevronRight" size={12} />
            </Link>
          </header>
          <div className={styles["sum"]}>
            <b className={styles["big"]}>
              <Count to={money.open} />
            </b>
            <p>
              of {money.total} programs open today meet every rule they state
              {money.unknown > 0
                ? `. ${money.unknown} more wait on a company fact.`
                : "."}
            </p>
          </div>
          {money.noFacts ? (
            <Button variant="secondary" size="sm" onClick={onFacts}>
              Say where it’s based and what it makes
            </Button>
          ) : null}
          {money.tiles.length > 0 ? (
            <div className={styles["tiles"]}>
              {money.tiles.map((program) => (
                <Program
                  key={program.id}
                  program={program}
                  onTake={(id) => void take(board.projectId, id)}
                  taking={taking}
                />
              ))}
            </div>
          ) : null}
          {money.more.length > 0 ? (
            <ul className={styles["more"]}>
              {money.more.map((program) => (
                <li key={program.id}>
                  <Link href={program.path}>{program.name}</Link>
                  <span>{program.award}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      </div>
    </div>
  );
}

const ADDRESS = /^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/\S*)?$/iu;

/**
 * The bar under the board: say something and hand it to someone on the
 * project, or paste a repo or site and it becomes one of its sources.
 * "/" puts the cursor in it from anywhere on the page.
 */
export function HandBar({
  board,
  onBoard,
  onSource,
}: {
  board: Board | null;
  onBoard: Saved;
  onSource: () => void;
}) {
  const [text, setText] = useState("");
  const [to, setTo] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  const field = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const typing =
        event.target instanceof HTMLElement &&
        (event.target.isContentEditable ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(event.target.tagName));
      if (event.key === "/" && !typing) {
        event.preventDefault();
        field.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!board) {
    return null;
  }
  const people = peopleOf(board);
  const you = people.find((lane) => lane.you) ?? people[0];
  const holder = people.find((lane) => lane.key === to) ?? you;
  const said = text.trim();
  const address = ADDRESS.test(said) && !said.includes(" ");

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!said || working || !board || !holder) {
      return;
    }
    setWorking(true);
    const token = await ownerToken();
    if (address) {
      const added = await attachToProject(token, board.projectId, said).catch(
        () => ({ ok: false as const, error: "Couldn’t add that source." }),
      );
      setWorking(false);
      if (!added.ok) {
        failed(added.error);
        return;
      }
      setText("");
      say({
        text: `${added.value.label} added; reading it now`,
        irreversible: true,
      });
      onSource();
      return;
    }
    const result = await handSomething(
      token,
      board.projectId,
      said,
      holder.key,
    ).catch(() => ({ ok: false as const, error: "Couldn’t hand it over." }));
    setWorking(false);
    if (!result.ok) {
      failed(result.error);
      return;
    }
    setText("");
    onBoard(result.value);
  }

  return (
    <form className={styles["bar"]} onSubmit={(event) => void submit(event)}>
      {address || !holder ? (
        <span className={styles["barMark"]} aria-hidden>
          <Icon name="link" size={14} />
        </span>
      ) : (
        <HandMenu
          people={people}
          align="start"
          onPick={(lane) => setTo(lane.key)}
        >
          <Button
            type="button"
            variant="ghost"
            size="content"
            className={styles["holder"]}
            aria-label={`For ${holder.you ? "you" : holder.name}. Change who`}
          >
            <Face size={24} person={faceOf(holder)} />
            <Icon name="chevronDown" size={12} />
          </Button>
        </HandMenu>
      )}
      <Input
        ref={field}
        value={text}
        maxLength={200}
        autoComplete="off"
        placeholder="Hand something to someone, or paste a link"
        aria-label="Hand something to someone on the project, or paste a repo or site"
        onChange={(event) => setText(event.target.value)}
      />
      {said ? null : (
        <span className={styles["keys"]} aria-hidden>
          <Key>/</Key>
        </span>
      )}
      <Button
        type="submit"
        size="sm"
        disabled={!said}
        working={working ? (address ? "Adding" : "Handing") : undefined}
      >
        {address
          ? "Add source"
          : holder && !holder.you
            ? `Hand to ${holder.name.split(" ")[0] ?? holder.name}`
            : "Add"}
      </Button>
    </form>
  );
}

/** Read the board once, and again whenever the page asks. */
export function useBoard(projectId: string) {
  const [board, setBoard] = useState<Board | null>(null);
  const reload = useCallback(async () => {
    const result = await readBoard(await ownerToken(), projectId);
    if (result.ok) {
      setBoard(result.value);
    }
  }, [projectId]);
  useEffect(() => {
    void reload().catch(() => undefined);
  }, [reload]);
  return { board, setBoard, reload };
}
