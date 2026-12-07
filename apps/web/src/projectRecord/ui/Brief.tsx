"use client";

// The brief: what a project is and what agents may touch, read by people here
// and by agents through MCP. People write lines and set boundaries in place;
// agents only propose, and their lines wait faded until someone answers.
// Also here: what agents ask to cross a boundary, what stands between the
// project and its next stage, and what agents shipped that can be undone.

import {
  BOUNDARY_SURFACE_WORD,
  BRIEF_SECTION_WORD,
  boundaryRows,
  briefSectionsFor,
  requestDataSchema,
  shipDataSchema,
  STAGE_WORD,
  type BoundarySetting,
  type BoundarySurface,
  type BriefOp,
  type BriefSection,
  type RecordBrief,
  type RecordEvent,
  type RecordLoop,
} from "@buffalo/schema";
import { useState, type KeyboardEvent } from "react";

import type { BriefView, People } from "../contracts";

import styles from "./Brief.module.css";
import { ago, whoDid } from "./words";

import { DetailSection } from "@/components/patterns/Detail";
import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/DropdownMenu";
import { Input } from "@/components/ui/Input";
import { Tag } from "@/components/ui/Tag";
import {
  AlertCircle,
  Ban,
  CheckCircle,
  Check,
  Cube,
  CurrencyDollar,
  Eye,
  Github,
  Globe,
  Info,
  Layers3,
  Lock,
  Mail,
  Rocket,
  RotateCcw,
  ShieldCheck,
  UserCheck,
  UserRound,
  Users,
  X,
  XCircle,
  type LucideIcon,
} from "@/icons";

const SETTING_OPTIONS: readonly { value: BoundarySetting; label: string }[] = [
  { value: "free", label: "Free" },
  { value: "undo", label: "With undo" },
  { value: "ask", label: "Ask first" },
  { value: "never", label: "Never" },
];
const SETTING_LABEL: Readonly<Record<BoundarySetting, string>> = {
  free: "Free",
  undo: "With undo",
  ask: "Ask first",
  never: "Never",
};

const SETTING_MEANS: Readonly<Record<BoundarySetting, string>> = {
  free: "Agents change it",
  undo: "Agents ship it if they can roll it back",
  ask: "Agents ask you first",
  never: "Agents leave it alone",
};

const SURFACE_ICON: Readonly<Record<BoundarySurface, LucideIcon>> = {
  repo: Github,
  site: Globe,
  users: Users,
  money: CurrencyDollar,
  outreach: Mail,
  public: Eye,
};

const SETTING_ICON: Readonly<Record<BoundarySetting, LucideIcon>> = {
  free: Check,
  undo: RotateCcw,
  ask: UserCheck,
  never: X,
};

const SECTION_ICON: Readonly<Record<BriefSection, LucideIcon>> = {
  problem: AlertCircle,
  who: Users,
  proof: CheckCircle,
  drop: XCircle,
  making: Cube,
  scope: Layers3,
  out: Ban,
  milestone: Rocket,
  users: UserRound,
  promise: ShieldCheck,
  price: CurrencyDollar,
  mustNotBreak: Lock,
  why: Info,
  restart: RotateCcw,
};

/** Grant groups, as a permission card reads: what agents can, must ask, can't. */
const GRANT_GROUPS: readonly {
  readonly key: string;
  readonly title: string;
  readonly settings: readonly BoundarySetting[];
}[] = [
  { key: "can", title: "Agents can", settings: ["free", "undo"] },
  { key: "ask", title: "Ask you first", settings: ["ask"] },
  { key: "never", title: "Agents can’t", settings: ["never"] },
];

/** The id a line wears between being written and the record keeping it. */
const PENDING = "pending";

const SHIP_WINDOW_MS = 24 * 3_600_000;

/** The brief as it will be once this change lands, so the screen moves at once. */
function optimistic(brief: RecordBrief, op: BriefOp): RecordBrief {
  const at = new Date().toISOString();
  switch (op.op) {
    case "boundary": {
      const { [op.surface]: _, ...rest } = brief.boundaries;
      return {
        ...brief,
        boundaries:
          op.setting === null ? rest : { ...rest, [op.surface]: op.setting },
      };
    }
    case "dismiss":
      return {
        ...brief,
        lines: brief.lines.filter((line) => line.id !== op.lineId),
      };
    case "accept":
      return {
        ...brief,
        lines: brief.lines.map((line) =>
          line.id === op.lineId ? { ...line, state: "kept" } : line,
        ),
      };
    case "write":
      if (op.lineId) {
        return {
          ...brief,
          lines:
            op.text === ""
              ? brief.lines.filter((line) => line.id !== op.lineId)
              : brief.lines.map((line) =>
                  line.id === op.lineId
                    ? { ...line, text: op.text, state: "kept" }
                    : line,
                ),
        };
      }
      return {
        ...brief,
        lines: [
          ...brief.lines,
          {
            id: `${PENDING}${brief.lines.length}`,
            section: op.section,
            text: op.text,
            by: { kind: "person", id: "you" },
            at,
            state: "kept",
          },
        ],
      };
    default:
      return brief;
  }
}

/**
 * Brief changes, shown the moment they're made. A failure puts the brief back
 * as it was and says why; the next read replaces the guess either way.
 */
export function useBriefChanges(
  view: BriefView | null,
  send: (op: BriefOp) => Promise<Response>,
  reload: () => Promise<void>,
) {
  const [guess, setGuess] = useState<RecordBrief | null>(null);
  const brief = guess ?? view?.project.brief ?? null;
  const change = (op: BriefOp, done?: string) => {
    if (brief) {
      setGuess(optimistic(brief, op));
    }
    void send(op)
      .then(() => {
        if (done) {
          say({ text: done, irreversible: true });
        }
      })
      .catch((error) =>
        say({
          text:
            error instanceof Error ? error.message : "That didn’t go through.",
          look: "toast",
          tone: "failed",
          irreversible: true,
        }),
      )
      .finally(() => {
        void reload().finally(() => setGuess(null));
      });
  };
  return { brief, change };
}

/* Your call: an agent asking to cross an Ask-first line, answered in place. */

function requestOf(loop: RecordLoop, recent: readonly RecordEvent[]) {
  const opened = recent.find((event) => event.id === loop.openEventId);
  return {
    data: requestDataSchema.safeParse(opened?.data).data ?? null,
    body: opened?.body ?? null,
  };
}

export function Requests({
  loops,
  view,
  onAnswer,
}: {
  loops: readonly RecordLoop[];
  view: BriefView;
  onAnswer: (loop: RecordLoop, approve: boolean) => void;
}) {
  return (
    <ul className={styles["requests"]}>
      {loops.map((loop) => {
        const { data, body } = requestOf(loop, view.recent);
        const SurfaceIcon = data ? SURFACE_ICON[data.surface] : null;
        return (
          <li key={loop.id} className={styles["request"]}>
            <div className={styles["requestHead"]}>
              <span className={styles["requestTile"]} aria-hidden>
                <ShieldCheck size={18} />
              </span>
              <span className={styles["requestTitle"]}>{loop.title}</span>
              <Tag size="sm" tone="warning">
                Approval needed
              </Tag>
            </div>
            <dl className={styles["requestFacts"]}>
              {data && SurfaceIcon ? (
                <>
                  <dt>Touches</dt>
                  <dd>
                    <SurfaceIcon size={14} aria-hidden />
                    {BOUNDARY_SURFACE_WORD[data.surface]}
                  </dd>
                </>
              ) : null}
              <dt>Asked by</dt>
              <dd>
                {whoDid(loop.openedBy, view.people).split(",")[0]} ·{" "}
                {ago(loop.openedAt)}
              </dd>
            </dl>
            {body ? <p className={styles["requestBody"]}>{body}</p> : null}
            <div className={styles["requestActions"]}>
              <Button size="sm" onClick={() => onAnswer(loop, true)}>
                Approve
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => onAnswer(loop, false)}
              >
                Decline
              </Button>
              {data?.preview ? (
                <a
                  className={styles["preview"]}
                  href={data.preview}
                  rel="noreferrer"
                  target="_blank"
                >
                  See it
                </a>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/* Next stage: where the project is among the stages, and what's left. */

const STAGES = ["idea", "building", "live", "used", "paid"] as const;

export function NextStage({
  view,
  brief,
  onYours,
  onWork,
}: {
  view: BriefView;
  brief: RecordBrief;
  onYours: (section: BriefSection) => void;
  onWork: (loopId: string) => void;
}) {
  const next = view.state.nextStage;
  if (!next) {
    return null;
  }
  // A line just written counts before the next read says so.
  const items = next.items.map((item) => {
    const section = item.section ?? undefined;
    const written =
      section !== undefined &&
      brief.lines.some(
        (line) => line.state === "kept" && line.section === section,
      );
    return { ...item, section, done: item.done || written };
  });
  const done = items.filter((item) => item.done).length;
  const at = STAGES.indexOf(view.state.stage);
  return (
    <DetailSection
      id="next-stage"
      title="Stage"
      aside={
        <span className={styles["tally"]}>
          {done} of {items.length} to {STAGE_WORD[next.to]}
        </span>
      }
    >
      <ol className={styles["stepper"]} aria-label="Stages">
        {STAGES.map((stage, index) => (
          <li
            key={stage}
            className={styles["stage"]}
            data-state={
              index < at
                ? "done"
                : index === at
                  ? "current"
                  : stage === next.to
                    ? "next"
                    : "later"
            }
            aria-current={index === at ? "step" : undefined}
          >
            <span className={styles["stageNode"]} aria-hidden>
              {index <= at ? <Check size={12} weight="bold" /> : null}
            </span>
            <span className={styles["stageName"]}>{STAGE_WORD[stage]}</span>
          </li>
        ))}
      </ol>
      <ul className={styles["steps"]}>
        {items.map((item) => (
          <li
            key={item.label}
            className={styles["step"]}
            data-done={item.done ? "" : undefined}
          >
            <span className={styles["stepMark"]} aria-hidden>
              {item.done ? <Check size={12} weight="bold" /> : null}
            </span>
            <span className={styles["stepLabel"]}>{item.label}</span>
            {item.done ? null : item.who === "you" && item.section ? (
              <Button
                size="xs"
                variant="ghost"
                onClick={() => item.section && onYours(item.section)}
              >
                Yours
              </Button>
            ) : item.loopId ? (
              <Button
                size="xs"
                variant="ghost"
                onClick={() => item.loopId && onWork(item.loopId)}
              >
                See it
              </Button>
            ) : (
              <span className={styles["stepWho"]}>Agents</span>
            )}
          </li>
        ))}
      </ul>
    </DetailSection>
  );
}

/* The brief itself. */

function LineEditor({
  text,
  label,
  onSave,
  onCancel,
}: {
  text: string;
  label: string;
  onSave: (text: string) => void;
  onCancel: () => void;
}) {
  const [value, setValue] = useState(text);
  const finish = () => {
    const next = value.trim();
    if (next === text || next === "") {
      onCancel();
    } else {
      onSave(next);
    }
  };
  return (
    <Input
      aria-label={label}
      value={value}
      autoFocus
      onChange={(event) => setValue(event.target.value)}
      onBlur={finish}
      onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === "Enter") {
          event.preventDefault();
          const next = value.trim();
          // Enter on an emptied line removes it; a blur never does.
          if (next === "") {
            onSave("");
          } else {
            finish();
          }
        } else if (event.key === "Escape") {
          event.preventDefault();
          onCancel();
        }
      }}
    />
  );
}

function AddLine({
  section,
  onAdd,
  onDone,
}: {
  section: BriefSection;
  onAdd: (text: string) => void;
  onDone: () => void;
}) {
  const [value, setValue] = useState("");
  return (
    <Input
      id={`brief-add-${section}`}
      aria-label={`Add to ${BRIEF_SECTION_WORD[section]}`}
      className={styles["add"]}
      placeholder={`Add to ${BRIEF_SECTION_WORD[section]}`}
      value={value}
      autoFocus
      onChange={(event) => setValue(event.target.value)}
      onBlur={() => {
        if (!value.trim()) {
          onDone();
        }
      }}
      onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === "Enter" && value.trim()) {
          event.preventDefault();
          onAdd(value.trim());
          setValue("");
        } else if (event.key === "Escape") {
          setValue("");
          onDone();
        }
      }}
    />
  );
}

function Section({
  section,
  brief,
  people,
  adding,
  onAdding,
  change,
}: {
  section: BriefSection;
  brief: RecordBrief;
  people: People;
  /** This section's add field is open. */
  adding: boolean;
  onAdding: (section: BriefSection | null) => void;
  change: (op: BriefOp, done?: string) => void;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const lines = brief.lines.filter((line) => line.section === section);
  const word = BRIEF_SECTION_WORD[section];
  return (
    <div className={styles["section"]}>
      <h3 className={styles["sectionName"]}>
        <Button
          size="xs"
          variant="ghost"
          className={styles["sectionAdd"]}
          aria-label={`Add to ${word}`}
          aria-expanded={adding}
          onClick={() => onAdding(adding ? null : section)}
        >
          {word}
        </Button>
      </h3>
      <div className={styles["sectionBody"]}>
        <ul className={styles["lines"]}>
          {lines.map((line) =>
            line.state === "proposed" ? (
              <li key={line.id} className={styles["proposed"]}>
                <span className={styles["lineText"]}>{line.text}</span>
                <span className={styles["lineMeta"]}>
                  {whoDid(line.by, people).split(",")[0]} proposed
                  {line.reason ? `: ${line.reason}` : ""}
                </span>
                <span className={styles["lineActions"]}>
                  <Button
                    size="xs"
                    variant="secondary"
                    onClick={() =>
                      change({ op: "accept", lineId: line.id }, "Kept")
                    }
                  >
                    Accept
                  </Button>
                  <Button
                    size="xs"
                    variant="ghost"
                    onClick={() => change({ op: "dismiss", lineId: line.id })}
                  >
                    Dismiss
                  </Button>
                </span>
              </li>
            ) : (
              <li key={line.id} className={styles["kept"]}>
                {line.id.startsWith(PENDING) ? (
                  // Not saved yet: an edit now would aim at a line the record
                  // hasn't got, so it waits until the read brings the real one.
                  <span className={styles["lineButton"]} aria-busy="true">
                    {line.text}
                  </span>
                ) : editing === line.id ? (
                  <LineEditor
                    text={line.text}
                    label={`Edit: ${word}`}
                    onCancel={() => setEditing(null)}
                    onSave={(text) => {
                      setEditing(null);
                      change(
                        { op: "write", section, text, lineId: line.id },
                        text === "" ? "Removed" : undefined,
                      );
                    }}
                  />
                ) : (
                  <Button
                    variant="surface"
                    className={styles["lineButton"]}
                    aria-label={`Edit: ${line.text}`}
                    onClick={() => setEditing(line.id)}
                  >
                    {line.text}
                    {line.proposedBy ? (
                      <span className={styles["lineMeta"]}>
                        {" "}
                        from {whoDid(line.proposedBy, people).split(",")[0]}
                      </span>
                    ) : null}
                  </Button>
                )}
              </li>
            ),
          )}
        </ul>
        {adding ? (
          <AddLine
            section={section}
            onAdd={(text) => change({ op: "write", section, text })}
            onDone={() => onAdding(null)}
          />
        ) : null}
      </div>
    </div>
  );
}

function readsLine(view: BriefView, version: number): string | null {
  if (!view.briefReads.length) {
    return null;
  }
  return view.briefReads
    .slice(0, 4)
    .map((read) =>
      read.version < version
        ? `${read.label} on v${read.version}`
        : `${read.label} read it ${ago(read.at)}`,
    )
    .join(" · ");
}

export function Brief({
  view,
  brief,
  change,
  adding,
  onAdding,
}: {
  view: BriefView;
  brief: RecordBrief;
  change: (op: BriefOp, done?: string) => void;
  /** The section whose add field is open, from here or from Next stage. */
  adding: BriefSection | null;
  onAdding: (section: BriefSection | null) => void;
}) {
  const { stage } = view.state;
  const { status } = view.project;
  const asked = briefSectionsFor(stage, status);
  const written = (section: BriefSection) =>
    brief.lines.some((line) => line.section === section);
  const shown = asked.filter(
    (section) => written(section) || adding === section,
  );
  const unwritten = asked.filter(
    (section) => !written(section) && adding !== section,
  );
  const earlier = [
    ...new Set(
      brief.lines
        .filter((line) => !asked.includes(line.section))
        .map((line) => line.section),
    ),
  ];
  const waiting = brief.lines.some(
    (line) => line.state === "proposed" && !asked.includes(line.section),
  );
  const reads = readsLine(view, brief.version);
  const stale = view.briefReads.some((read) => read.version < brief.version);
  return (
    <DetailSection
      id="brief"
      title="Brief"
      aside={
        <span className={styles["tally"]}>
          v{brief.version}
          {reads ? (
            <span data-stale={stale ? "" : undefined}> · {reads}</span>
          ) : (
            " · no agent has read it yet"
          )}
        </span>
      }
    >
      {shown.length ? (
        <div className={styles["sections"]}>
          {shown.map((section) => (
            <Section
              key={section}
              section={section}
              brief={brief}
              people={view.people}
              adding={adding === section}
              onAdding={onAdding}
              change={change}
            />
          ))}
        </div>
      ) : null}
      {unwritten.length ? (
        <ul className={styles["slots"]} aria-label="Not written yet">
          {unwritten.map((section) => {
            const SectionIcon = SECTION_ICON[section];
            return (
              <li key={section}>
                <Button
                  variant="surface"
                  className={styles["slot"]}
                  aria-label={BRIEF_SECTION_WORD[section]}
                  onClick={() => onAdding(section)}
                >
                  <SectionIcon size={18} aria-hidden />
                  <span className={styles["slotName"]}>
                    {BRIEF_SECTION_WORD[section]}
                  </span>
                  <span className={styles["slotAdd"]}>Add</span>
                </Button>
              </li>
            );
          })}
        </ul>
      ) : null}
      {earlier.length ? (
        <details className={styles["earlier"]} open={waiting}>
          <summary>Earlier</summary>
          <div className={styles["sections"]}>
            {earlier.map((section) => (
              <Section
                key={section}
                section={section}
                brief={brief}
                people={view.people}
                adding={false}
                onAdding={() => undefined}
                change={change}
              />
            ))}
          </div>
        </details>
      ) : null}
    </DetailSection>
  );
}

/* Boundaries: what agents may touch in the world, one surface at a time. */

export function Boundaries({
  view,
  brief,
  change,
}: {
  view: BriefView;
  brief: RecordBrief;
  change: (op: BriefOp, done?: string) => void;
}) {
  const { status } = view.project;
  const rows = boundaryRows(view.state.stage, status, brief);
  const still = status !== "active";
  return (
    <DetailSection
      id="boundaries"
      title="What agents may touch"
      aside={
        still ? (
          <span className={styles["tally"]}>
            {status === "paused" ? "Paused" : "Archived"}: agents touch nothing
          </span>
        ) : null
      }
    >
      <div className={styles["grant"]}>
        {GRANT_GROUPS.map((group) => {
          const members = rows.filter((row) =>
            group.settings.includes(row.setting),
          );
          return members.length ? (
            <div
              key={group.key}
              className={styles["grantGroup"]}
              data-group={group.key}
            >
              <h3 className={styles["grantTitle"]}>{group.title}</h3>
              <ul className={styles["grantList"]}>
                {members.map((row) => {
                  const name = BOUNDARY_SURFACE_WORD[row.surface];
                  const SettingIcon = SETTING_ICON[row.setting];
                  const SurfaceIcon = SURFACE_ICON[row.surface];
                  const line = (
                    <>
                      <SettingIcon
                        size={14}
                        weight="bold"
                        className={styles["grantMark"]}
                        data-setting={row.setting}
                        aria-hidden
                      />
                      <SurfaceIcon
                        size={16}
                        className={styles["grantSurface"]}
                        aria-hidden
                      />
                      <span className={styles["grantName"]}>{name}</span>
                      {row.setting === "undo" ? (
                        <Tag size="sm" tone="muted">
                          With undo
                        </Tag>
                      ) : null}
                      {row.chosen ? (
                        <span className={styles["grantChosen"]}>Set here</span>
                      ) : null}
                    </>
                  );
                  return (
                    <li key={row.surface}>
                      {still ? (
                        <span className={styles["grantRow"]}>{line}</span>
                      ) : (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="surface"
                              className={styles["grantRow"]}
                              aria-label={`Agents and ${name}: ${SETTING_LABEL[row.setting]}`}
                            >
                              {line}
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="start">
                            <DropdownMenuRadioGroup
                              value={row.setting}
                              onValueChange={(setting: BoundarySetting) =>
                                change(
                                  {
                                    op: "boundary",
                                    surface: row.surface,
                                    setting,
                                  },
                                  "Saved",
                                )
                              }
                            >
                              {SETTING_OPTIONS.map((option) => (
                                <DropdownMenuRadioItem
                                  key={option.value}
                                  value={option.value}
                                >
                                  <span className={styles["choice"]}>
                                    {option.label}
                                  </span>
                                  <span className={styles["choiceMeans"]}>
                                    {SETTING_MEANS[option.value]}
                                  </span>
                                </DropdownMenuRadioItem>
                              ))}
                            </DropdownMenuRadioGroup>
                            {row.chosen ? (
                              <>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  onSelect={() =>
                                    change(
                                      {
                                        op: "boundary",
                                        surface: row.surface,
                                        setting: null,
                                      },
                                      "Back to the stage’s default",
                                    )
                                  }
                                >
                                  Back to the stage’s default (
                                  {SETTING_LABEL[row.stageDefault]})
                                </DropdownMenuItem>
                              </>
                            ) : null}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null;
        })}
      </div>
    </DetailSection>
  );
}

/* Shipped: what agents put out in the last day that can be taken back. */

export interface Ship {
  readonly event: RecordEvent;
  readonly undo: string;
  readonly outside: boolean;
}

export function shipsOf(view: BriefView, now: number): Ship[] {
  return view.recent.flatMap((event) => {
    if (
      (event.kind !== "deploy" && event.kind !== "release") ||
      event.actor.kind !== "agent" ||
      now - Date.parse(event.recordedAt) > SHIP_WINDOW_MS
    ) {
      return [];
    }
    const data = shipDataSchema.safeParse(event.data ?? undefined).data;
    if (!data?.undo) {
      return [];
    }
    const setting = data.surface ? view.state.boundaries[data.surface] : null;
    return [
      {
        event,
        undo: data.undo,
        outside: setting === "ask" || setting === "never",
      },
    ];
  });
}

export function Shipped({
  ships,
  people,
  onUndo,
}: {
  ships: readonly Ship[];
  people: People;
  onUndo: (ship: Ship) => void;
}) {
  if (!ships.length) {
    return null;
  }
  return (
    <DetailSection id="shipped" title="Shipped today" count={ships.length}>
      <ul className={styles["ships"]}>
        {ships.map((ship) => (
          <li key={ship.event.id} className={styles["ship"]}>
            <span className={styles["requestTitle"]}>{ship.event.title}</span>
            <span className={styles["requestMeta"]}>
              {whoDid(ship.event.actor, people).split(",")[0]}
              {` · ${ago(ship.event.recordedAt)}`}
              {ship.outside ? (
                <span className={styles["outside"]}>
                  {" · "}outside its boundary
                </span>
              ) : null}
            </span>
            <Button size="sm" variant="secondary" onClick={() => onUndo(ship)}>
              Undo
            </Button>
          </li>
        ))}
      </ul>
    </DetailSection>
  );
}
