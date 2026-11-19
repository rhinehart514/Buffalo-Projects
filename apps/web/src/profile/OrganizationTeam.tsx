"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";

import instrument from "./Instrument.module.css";
import { Line } from "./OfferingComposer";
import composer from "./OfferingComposer.module.css";
import {
  OfferingEditor,
  problemWords,
  type ListedRole,
} from "./OfferingEditor";
import t from "./OrganizationTeam.module.css";
import { Icon, Move, SayContext, type Said } from "./parts";
import { Sheet } from "./Sheet";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Toggle } from "@/components/ui/toggle";
import { postedEventId } from "@/events/organizationRecord";
import { cn } from "@/lib/utils";
import type {
  AdjustedRecordType,
  AdjustmentFields,
  OrganizationAdjustment,
} from "@/organizations/adjustmentContracts";
import {
  ANSWER_LABELS,
  EMPLOYER_ANSWERS,
  type EmployerAnswer,
} from "@/organizations/employerAnswer";
import type { OrganizationOffering } from "@/organizations/offeringContracts";
import type { OpenRole } from "@/organizations/openRolesRead";
import { teamOnPageClient } from "@/organizations/teamOnPageClient";
import type {
  TeamOnPageCommand,
  TeamOnPageRecord,
} from "@/organizations/teamOnPageContracts";
import { watchSignedIn } from "@/presence/clientAuth";

/**
 * The Organization's page as its own people see it. The page is cached for
 * everyone, so who may change it is asked here, once, of a route that checks
 * grants on the server (ADR 0006). Until it answers, and for everyone it
 * refuses, each part below renders exactly what visitors see.
 */

interface TeamOnPage {
  readonly record: TeamOnPageRecord;
  readonly act: (command: TeamOnPageCommand) => Promise<void>;
  /** Read the team's view again, after a write made elsewhere. */
  readonly refresh: () => Promise<void>;
  readonly organizationId: string;
  readonly organizationName: string;
}

const TeamContext = createContext<TeamOnPage | null>(null);

/** The page's team view, or null for a visitor. */
export function useOrganizationTeam(): TeamOnPage | null {
  return useContext(TeamContext);
}

/** A part only grant holders get, in the profile's instrument tokens. */
function Layer({
  className,
  children,
  ...rest
}: {
  className?: string;
  children: ReactNode;
  "aria-labelledby"?: string;
  "aria-label"?: string;
  as?: "section" | "div" | "aside";
}) {
  const Tag = rest.as ?? "div";
  return (
    <Tag
      data-instrument=""
      aria-labelledby={rest["aria-labelledby"]}
      aria-label={rest["aria-label"]}
      className={cn(instrument["screen"], t["layer"], className)}
    >
      {children}
    </Tag>
  );
}

export function OrganizationTeamProvider({
  organizationId,
  organizationName,
  children,
}: {
  organizationId: string;
  organizationName: string;
  children: ReactNode;
}) {
  // Public pages don't fill the signed-in store; ask Firebase directly.
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => watchSignedIn((user) => setSignedIn(Boolean(user))), []);
  const [record, setRecord] = useState<TeamOnPageRecord | null>(null);
  const read = useCallback(async () => {
    try {
      setRecord(await teamOnPageClient.read(organizationId));
    } catch {
      // A failed read leaves the page as visitors see it.
      setRecord(null);
    }
  }, [organizationId]);
  useEffect(() => {
    if (signedIn) {
      void read();
    } else {
      setRecord(null);
    }
  }, [signedIn, read]);

  const [said, setSaid] = useState<Said | null>(null);
  useEffect(() => {
    if (!said || said.keep) {
      return undefined;
    }
    const timer = window.setTimeout(
      () => setSaid(null),
      said.undo ? 20_000 : 4200,
    );
    return () => window.clearTimeout(timer);
  }, [said]);

  const value = useMemo<TeamOnPage | null>(
    () =>
      record
        ? {
            record,
            organizationId,
            organizationName,
            refresh: read,
            act: async (command) => {
              await teamOnPageClient.act(organizationId, command);
              await read();
            },
          }
        : null,
    [record, organizationId, organizationName, read],
  );

  return (
    <SayContext.Provider value={setSaid}>
      <TeamContext.Provider value={value}>
        {children}
        {value ? (
          <Layer className={t["sayDock"]}>
            <p className={t["say"]} role="status" aria-live="polite">
              {said ? (
                <span className={t["sayPill"]}>
                  {said.text}
                  {said.undo ? (
                    <Button
                      variant="surface"
                      className={t["sayUndo"]}
                      onClick={() => {
                        said.undo?.();
                        setSaid(null);
                      }}
                    >
                      Undo
                    </Button>
                  ) : null}
                  {said.keep ? (
                    <Button
                      variant="surface"
                      className={t["sayUndo"]}
                      onClick={() => setSaid(null)}
                    >
                      Dismiss
                    </Button>
                  ) : null}
                </span>
              ) : null}
            </p>
          </Layer>
        ) : null}
      </TeamContext.Provider>
    </SayContext.Provider>
  );
}

/** "You're on this page's team": who can answer, and where membership is kept. */
export function TeamSide({ fallback }: { fallback: ReactNode }) {
  const team = useOrganizationTeam();
  if (!team) {
    return <>{fallback}</>;
  }
  const { people } = team.record;
  return (
    <Layer
      as="aside"
      aria-label="You’re on this page’s team"
      className={t["side"]}
    >
      <h2 className={t["sideTitle"]}>You’re on this page’s team</h2>
      <p className={t["sideBody"]}>
        {people === 1
          ? `You can answer for ${team.organizationName}.`
          : `${people} people can answer for ${team.organizationName}.`}{" "}
        Visitors see the same page without these controls.
      </p>
      {team.record.verified ? null : (
        <p className={t["sideBody"]}>
          Verify your email before you change anything here.
        </p>
      )}
      <a className={t["quietLink"]} href="/app/team">
        Manage team
      </a>
    </Layer>
  );
}

const DAY_OPTIONS = { month: "short", day: "numeric" } as const;

/** One tap answers whether a role is still open. The answer is a word. */
export function RoleAnswer({
  title,
  value,
  onAnswer,
}: {
  title: string;
  value: EmployerAnswer | null;
  onAnswer: (answer: EmployerAnswer) => Promise<void>;
}) {
  const [working, setWorking] = useState<EmployerAnswer | null>(null);
  const shown = working ?? value;
  const group = useRef<HTMLDivElement>(null);
  // Arrow keys move between the three, as in any set of choices.
  const move = (event: KeyboardEvent<HTMLElement>, index: number) => {
    const step =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? 1
        : event.key === "ArrowLeft" || event.key === "ArrowUp"
          ? -1
          : 0;
    if (step === 0) {
      return;
    }
    event.preventDefault();
    const buttons = group.current?.querySelectorAll("button");
    const next =
      buttons?.[
        (index + step + EMPLOYER_ANSWERS.length) % EMPLOYER_ANSWERS.length
      ];
    next?.focus();
  };
  return (
    <div
      ref={group}
      className={t["answer"]}
      role="group"
      aria-label={`Is ${title} still open?`}
    >
      {EMPLOYER_ANSWERS.map((answer, index) => (
        <Toggle
          key={answer}
          className={t["answerChoice"]}
          pressed={shown === answer}
          disabled={working !== null}
          onKeyDown={(event) => move(event, index)}
          onPressedChange={() => {
            if (value === answer) {
              return;
            }
            setWorking(answer);
            void onAnswer(answer).finally(() => setWorking(null));
          }}
        >
          {ANSWER_LABELS[answer]}
        </Toggle>
      ))}
    </div>
  );
}

/** What the team said over a source's words, signed. */
function teamSaid(adjustment: OrganizationAdjustment | null): string | null {
  if (!adjustment) {
    return null;
  }
  const parts = [adjustment.pay, adjustment.location, adjustment.note].filter(
    (part): part is string => Boolean(part),
  );
  return parts.length > 0 ? parts.join(" · ") : null;
}

function answeredLine(
  answer: TeamOnPageRecord["answers"][string] | undefined,
): string | null {
  if (!answer) {
    return null;
  }
  const day = new Date(answer.at).toLocaleDateString("en-US", DAY_OPTIONS);
  return answer.via === "team"
    ? `your team answered ${day}`
    : `answered from your reply link ${day}`;
}

function listedFor(days: number | null, floor: boolean): string {
  if (days === null) {
    return "Read from its listing";
  }
  if (floor) {
    return `Up at least ${days} days`;
  }
  return days === 0 ? "Listed today" : `Listed ${days} days ago`;
}

export interface TeamEvent {
  readonly id: string;
  readonly name: string;
  readonly href: string;
  readonly when: string;
  readonly where: string;
}

/**
 * "Roles we read": each role a source lists, with its one answer beside it
 * and a way to correct what the source got wrong; the team's own roles,
 * events and programs; and one way to add another. Visitors get `children`.
 */
export function TeamRoles({
  roles,
  children,
}: {
  roles: readonly OpenRole[];
  children: ReactNode;
}) {
  const team = useOrganizationTeam();
  const say = useContext(SayContext);
  const [adding, setAdding] = useState(false);
  const [changing, setChanging] = useState<OpenRole | null>(null);
  // The visitor view's roles heading carries this id; the team's view
  // replaces that section, so it keeps the id jump links point to.
  const headingId = "organization-jobs";
  const listed: ListedRole[] = useMemo(
    () =>
      roles.map((role) => ({
        recordId: role.id,
        title: role.title,
        place: role.place,
      })),
    [roles],
  );
  if (!team) {
    return <>{children}</>;
  }
  const { record, act } = team;
  const adjustmentOf = (id: string) =>
    record.adjustments.find(
      (adjustment) =>
        adjustment.recordType === "jobs.opening" && adjustment.recordId === id,
    ) ?? null;
  const shown = new Set(roles.map((role) => role.id));
  // Filled roles leave the listings; they stay here so the answer can change.
  const filled = Object.entries(record.answers).filter(
    ([id, answer]) => answer.answer === "filled" && !shown.has(id),
  );
  const own = record.offerings
    .filter((offering) => offering.kind !== "project")
    .sort(
      (one, other) =>
        Number(one.state === "closed") - Number(other.state === "closed"),
    );
  const answer =
    (recordId: string, label: string) => async (choice: EmployerAnswer) => {
      try {
        await act({
          do: "answer",
          answer: { recordId, label, answer: choice },
        });
        say({
          text:
            choice === "filled"
              ? `${label} is filled. It leaves Buffalo’s listings.`
              : `${label}: ${ANSWER_LABELS[choice].toLowerCase()}. It shows on its job page.`,
        });
      } catch (failure) {
        say({
          text: problemWords(
            failure instanceof Error ? failure : String(failure),
          ),
          keep: true,
        });
      }
    };

  return (
    <Layer as="section" aria-labelledby={headingId} className={t["plate"]}>
      <div className={t["plateHead"]}>
        <h2 id={headingId} className={t["plateTitle"]}>
          Roles we read
        </h2>
        <p className={t["plateNote"]}>Your answer shows on each job page</p>
      </div>
      {roles.length + filled.length === 0 ? (
        <p className={t["empty"]}>
          No roles are listed for {team.organizationName} right now. A role you
          add shows wherever Buffalo jobs do.
        </p>
      ) : (
        <ul className={t["rows"]}>
          {roles.map((role) => {
            const adjustment = adjustmentOf(role.id);
            const said = teamSaid(adjustment);
            const answered = record.answers[role.id];
            return (
              <li key={role.id} className={t["row"]}>
                <div className={t["rowText"]}>
                  <a className={t["rowName"]} href={role.href}>
                    {role.title}
                  </a>
                  <p className={t["rowFacts"]}>
                    {role.place || "Place not listed"} ·{" "}
                    {role.pay ?? "pay not posted"}
                  </p>
                  {said ? (
                    <p className={t["rowSaid"]}>Your team says: {said}</p>
                  ) : null}
                  <p className={t["rowSource"]}>
                    {[listedFor(role.days, role.floor), answeredLine(answered)]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <div className={t["rowMoves"]}>
                  <RoleAnswer
                    title={role.title}
                    value={answered?.answer ?? null}
                    onAnswer={answer(role.id, role.title)}
                  />
                  <Move
                    tone="quiet"
                    size="small"
                    aria-label={`Change what ${role.title} says`}
                    onClick={() => setChanging(role)}
                  >
                    Change
                  </Move>
                </div>
              </li>
            );
          })}
          {filled.map(([id, answered]) => (
            <li key={id} className={t["row"]} data-closed="">
              <div className={t["rowText"]}>
                <span className={t["rowName"]}>{answered.title}</span>
                <p className={t["rowSource"]}>
                  Off the listings · {answeredLine(answered)}
                </p>
              </div>
              <div className={t["rowMoves"]}>
                <RoleAnswer
                  title={answered.title}
                  value="filled"
                  onAnswer={answer(id, answered.title)}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
      {own.length > 0 ? (
        <>
          <h3 className={t["subTitle"]}>Posted by your team</h3>
          <ul className={t["rows"]}>
            {own.map((offering) => (
              <OwnRow key={offering.id} offering={offering} listed={listed} />
            ))}
          </ul>
        </>
      ) : null}
      <div className={t["addLine"]}>
        <Move tone="quiet" onClick={() => setAdding(true)}>
          <Icon name="plus" />
          Add a role, event or program
        </Move>
        <span className={t["plateNote"]}>
          We’ll check it isn’t already listed first.
        </span>
      </div>
      {adding ? (
        <OfferingEditor
          kind="job"
          listed={listed}
          send={async (offering) => {
            const result = await teamOnPageClient.act(team.organizationId, {
              do: "offering",
              offering,
            });
            if (!result.offering) {
              throw new Error("No offering came back");
            }
            return result.offering;
          }}
          onConfirmListed={async (role) => {
            await act({
              do: "answer",
              answer: {
                recordId: role.recordId,
                label: role.title,
                answer: "still_hiring",
              },
            });
          }}
          onDone={async () => {
            setAdding(false);
            await team.refresh();
          }}
        />
      ) : null}
      {changing ? (
        <AdjustmentSheet
          recordType="jobs.opening"
          recordId={changing.id}
          what={changing.title}
          source={`${changing.place || "Place not listed"} · ${changing.pay ?? "pay not posted"}`}
          adjustment={adjustmentOf(changing.id)}
          onClose={() => setChanging(null)}
        />
      ) : null}
    </Layer>
  );
}

/** A role, event or program the team posted itself. */
function OwnRow({
  offering,
  listed,
}: {
  offering: OrganizationOffering;
  listed: readonly ListedRole[];
}) {
  const team = useOrganizationTeam();
  const say = useContext(SayContext);
  const [editing, setEditing] = useState(false);
  const [working, setWorking] = useState<string | undefined>();
  if (!team) {
    return null;
  }
  const state =
    offering.state === "published"
      ? offering.clicks > 0
        ? `${offering.clicks.toLocaleString("en-US")} opened the link`
        : "posted · no opens yet"
      : offering.state === "closed"
        ? "closed"
        : "not posted yet";
  const send = async (command: Parameters<typeof teamOnPageClient.act>[1]) =>
    teamOnPageClient.act(team.organizationId, command);
  return (
    <li
      className={t["row"]}
      data-closed={offering.state === "closed" ? "" : undefined}
    >
      <div className={t["rowText"]}>
        <a
          className={t["rowName"]}
          href={offering.url ?? `/events/${postedEventId(offering.id)}`}
        >
          {offering.title}
        </a>
        <p className={t["rowSource"]}>
          {offering.kind === "job"
            ? "Role"
            : offering.kind === "event"
              ? "Event"
              : "Program"}{" "}
          · {state}
        </p>
      </div>
      <div className={t["rowMoves"]}>
        {offering.state === "published" ? (
          <Move
            tone="quiet"
            size="small"
            working={working}
            onClick={() =>
              void (async () => {
                setWorking("Closing");
                try {
                  await team.act({
                    do: "offering",
                    offering: {
                      action: "close",
                      id: offering.id,
                      expectedRevision: offering.revision,
                    },
                  });
                  say({ text: `${offering.title} is closed.` });
                } catch (failure) {
                  say({
                    text: problemWords(
                      failure instanceof Error ? failure : String(failure),
                    ),
                    keep: true,
                  });
                } finally {
                  setWorking(undefined);
                }
              })()
            }
          >
            Close it
          </Move>
        ) : null}
        <Move
          tone="quiet"
          size="small"
          aria-label={`Edit ${offering.title}`}
          onClick={() => setEditing(true)}
        >
          Edit
        </Move>
      </div>
      {editing ? (
        <OfferingEditor
          kind={
            offering.kind === "event"
              ? "event"
              : offering.kind === "job"
                ? "job"
                : "program"
          }
          offering={offering}
          listed={listed}
          send={async (command) => {
            const result = await send({ do: "offering", offering: command });
            if (!result.offering) {
              throw new Error("No offering came back");
            }
            return result.offering;
          }}
          onDone={async () => {
            setEditing(false);
            await team.refresh();
          }}
        />
      ) : null}
    </li>
  );
}

const NOTHING: AdjustmentFields = {
  closed: false,
  pay: null,
  location: null,
  note: null,
};

/**
 * Correct what a source says, beside its words: pay as the employer states
 * it, where the work really is, a line with it. For an event, also whether it
 * is off. The source's own record is never changed.
 */
function AdjustmentSheet({
  recordType,
  recordId,
  what,
  source,
  adjustment,
  onClose,
}: {
  recordType: AdjustedRecordType;
  recordId: string;
  what: string;
  /** What the source says now, shown above the fields. */
  source: string;
  adjustment: OrganizationAdjustment | null;
  onClose: () => void;
}) {
  const team = useOrganizationTeam();
  const say = useContext(SayContext);
  const role = recordType === "jobs.opening";
  const [fields, setFields] = useState<AdjustmentFields>(
    adjustment
      ? {
          closed: adjustment.closed,
          pay: adjustment.pay,
          location: adjustment.location,
          note: adjustment.note,
        }
      : NOTHING,
  );
  const [working, setWorking] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const first = useRef<HTMLInputElement>(null);
  const text = (value: string) => (value.trim() ? value : null);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!team) {
      return;
    }
    setWorking("Saving");
    setError(null);
    try {
      await team.act({
        do: "adjust",
        adjust: {
          recordType,
          recordId,
          expectedRevision: adjustment?.revision ?? 0,
          fields,
        },
      });
      say({
        text:
          !role && fields.closed
            ? `${what} is off wherever it shows.`
            : `Saved. ${what} shows what your team said.`,
      });
      onClose();
    } catch (failure) {
      setError(
        problemWords(failure instanceof Error ? failure : String(failure)),
      );
    } finally {
      setWorking(undefined);
    }
  }

  return (
    <Sheet
      title={`Change ${what}`}
      locked={Boolean(working)}
      initialFocus={first}
      onClose={onClose}
    >
      <form
        className={composer["composer"]}
        noValidate
        aria-label={`Change ${what}`}
        onSubmit={(event) => void save(event)}
      >
        <div className={composer["body"]}>
          <p className={t["sourceSays"]}>
            The listing says: {source}. Your words show beside it, signed as
            your team’s; the listing itself is never changed.
          </p>
          {role ? null : (
            <Line label="Is it happening?">
              <div className={composer["offers"]}>
                <Toggle
                  className={composer["chip"]}
                  pressed={!fields.closed}
                  onPressedChange={() =>
                    setFields((current) => ({ ...current, closed: false }))
                  }
                >
                  It’s on
                </Toggle>
                <Toggle
                  className={composer["chip"]}
                  pressed={fields.closed}
                  onPressedChange={() =>
                    setFields((current) => ({ ...current, closed: true }))
                  }
                >
                  It’s off
                </Toggle>
              </div>
            </Line>
          )}
          {role ? (
            <Line label="Pay, as you state it">
              <Input
                ref={first}
                variant="surface"
                className={composer["text"]}
                aria-label="Pay, as you state it"
                maxLength={120}
                placeholder="$62,000–$70,000 a year"
                value={fields.pay ?? ""}
                onChange={(event) =>
                  setFields((current) => ({
                    ...current,
                    pay: text(event.target.value),
                  }))
                }
              />
            </Line>
          ) : null}
          <Line label="Where it really is">
            <Input
              ref={role ? undefined : first}
              variant="surface"
              className={composer["text"]}
              aria-label="Where it really is"
              maxLength={160}
              placeholder="East Aurora, NY"
              value={fields.location ?? ""}
              onChange={(event) =>
                setFields((current) => ({
                  ...current,
                  location: text(event.target.value),
                }))
              }
            />
          </Line>
          <Line label="A line with it">
            <Input
              variant="surface"
              className={composer["text"]}
              aria-label="A line with it"
              maxLength={280}
              placeholder={role ? "Hiring two for spring" : "Doors at 6"}
              value={fields.note ?? ""}
              onChange={(event) =>
                setFields((current) => ({
                  ...current,
                  note: text(event.target.value),
                }))
              }
            />
          </Line>
          {error ? (
            <p role="alert" className={composer["failed"]}>
              {error}
            </p>
          ) : null}
        </div>
        <div className={composer["foot"]}>
          {adjustment ? (
            <Move
              tone="quiet"
              disabled={Boolean(working)}
              onClick={() => setFields(NOTHING)}
            >
              Clear what you said
            </Move>
          ) : (
            <p className={composer["promise"]}>Shows wherever it’s listed.</p>
          )}
          <Move tone="quiet" disabled={Boolean(working)} onClick={onClose}>
            Cancel
          </Move>
          <Move type="submit" tone="quiet" working={working}>
            Save
          </Move>
        </div>
      </form>
    </Sheet>
  );
}

/** "Events we read": each event a source lists, correctable where it stands. */
export function TeamEvents({
  events,
  children,
}: {
  events: readonly TeamEvent[];
  children: ReactNode;
}) {
  const team = useOrganizationTeam();
  const [changing, setChanging] = useState<TeamEvent | null>(null);
  const headingId = useId();
  if (!team || events.length === 0) {
    return <>{children}</>;
  }
  const adjustmentOf = (id: string) =>
    team.record.adjustments.find(
      (adjustment) =>
        adjustment.recordType === "events.event" && adjustment.recordId === id,
    ) ?? null;
  return (
    <Layer as="section" aria-labelledby={headingId} className={t["plate"]}>
      <div className={t["plateHead"]}>
        <h2 id={headingId} className={t["plateTitle"]}>
          Events we read
        </h2>
        <p className={t["plateNote"]}>A change shows on Buffalo’s calendar</p>
      </div>
      <ul className={t["rows"]}>
        {events.map((event) => {
          const adjustment = adjustmentOf(event.id);
          const said = teamSaid(adjustment);
          return (
            <li
              key={event.id}
              className={t["row"]}
              data-closed={adjustment?.closed ? "" : undefined}
            >
              <div className={t["rowText"]}>
                <a className={t["rowName"]} href={event.href}>
                  {event.name}
                </a>
                <p className={t["rowFacts"]}>
                  {event.when}
                  {event.where ? ` · ${event.where}` : ""}
                </p>
                {adjustment?.closed || said ? (
                  <p className={t["rowSaid"]}>
                    Your team says:{" "}
                    {[adjustment?.closed ? "it’s off" : null, said]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                ) : null}
              </div>
              <div className={t["rowMoves"]}>
                <Move
                  tone="quiet"
                  size="small"
                  aria-label={`Change what ${event.name} says`}
                  onClick={() => setChanging(event)}
                >
                  Change
                </Move>
              </div>
            </li>
          );
        })}
      </ul>
      {changing ? (
        <AdjustmentSheet
          recordType="events.event"
          recordId={changing.id}
          what={changing.name}
          source={`${changing.when}${changing.where ? ` · ${changing.where}` : ""}`}
          adjustment={adjustmentOf(changing.id)}
          onClose={() => setChanging(null)}
        />
      ) : null}
    </Layer>
  );
}

interface LinkDraft {
  readonly key: string;
  label: string;
  url: string;
}

/**
 * What the Organization says about itself, edited where it is read: the
 * sentence under its name, its website and its links. Visitors get
 * `children`, the page's own lede.
 */
export function TeamAbout({ children }: { children: ReactNode }) {
  const team = useOrganizationTeam();
  const say = useContext(SayContext);
  const [editing, setEditing] = useState(false);
  const [description, setDescription] = useState("");
  const [website, setWebsite] = useState("");
  const [links, setLinks] = useState<LinkDraft[]>([]);
  const [working, setWorking] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const openerId = useId();
  const labelId = useId();
  const formId = useId();
  useEffect(() => {
    if (!editing) {
      return undefined;
    }
    area.current?.focus();
    // Escape inside the form puts it back as it was.
    const onKey = (event: globalThis.KeyboardEvent) => {
      const form = document.getElementById(formId);
      if (
        event.key === "Escape" &&
        form?.contains(document.activeElement) &&
        !form.querySelector("[data-state='working']")
      ) {
        setEditing(false);
        window.setTimeout(() => document.getElementById(openerId)?.focus(), 0);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editing, formId, openerId]);
  if (!team) {
    return <>{children}</>;
  }
  const { authored } = team.record;
  const begin = () => {
    setDescription(authored.description ?? "");
    setWebsite(authored.website ?? "");
    setLinks(
      authored.links
        .filter((link) => link.url !== authored.website)
        .map((link, index) => ({
          key: `${index}-${link.url}`,
          label: link.label,
          url: link.url,
        })),
    );
    setError(null);
    setEditing(true);
  };
  const close = () => {
    setEditing(false);
    window.setTimeout(() => document.getElementById(openerId)?.focus(), 0);
  };

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!team) {
      return;
    }
    const kept = links.filter((link) => link.url.trim());
    const tidy = (value: string) =>
      /^https?:\/\//iu.test(value.trim())
        ? value.trim()
        : `https://${value.trim()}`;
    try {
      kept.forEach((link) => new URL(tidy(link.url)));
      if (website.trim()) {
        new URL(tidy(website));
      }
    } catch {
      setError("One of those isn’t a web address. Paste the page’s address.");
      return;
    }
    setWorking("Saving");
    setError(null);
    try {
      await team.act({
        do: "describe",
        describe: {
          expectedRevision: authored.revision,
          description: description.trim() || null,
          website: website.trim() || null,
          links: kept.map((link) => {
            const url = tidy(link.url);
            return {
              kind: "other",
              label: link.label.trim() || new URL(url).hostname,
              url,
            };
          }),
        },
      });
      say({ text: "Saved. Visitors see it now." });
      close();
    } catch (failure) {
      setError(
        problemWords(failure instanceof Error ? failure : String(failure)),
      );
    } finally {
      setWorking(undefined);
    }
  }

  if (!editing) {
    return (
      <Layer className={t["about"]}>
        {authored.description ? (
          <p className={t["lede"]}>{authored.description}</p>
        ) : (
          <p className={t["ledeEmpty"]}>
            Say what {team.organizationName} does, in a sentence. Visitors see
            it under the name.
          </p>
        )}
        <p className={t["signed"]}>
          {authored.description
            ? `Said by ${team.organizationName}’s team · `
            : ""}
          {authored.website
            ? new URL(authored.website).hostname.replace(/^www\./u, "")
            : "No website yet"}
          {authored.links.length > 0
            ? ` · ${authored.links.length} ${authored.links.length === 1 ? "link" : "links"}`
            : ""}
        </p>
        <Move id={openerId} tone="quiet" size="small" onClick={begin}>
          Edit what it says
        </Move>
      </Layer>
    );
  }

  return (
    <Layer className={t["about"]}>
      <form
        id={formId}
        className={t["aboutForm"]}
        aria-labelledby={labelId}
        noValidate
        onSubmit={(event) => void save(event)}
      >
        <p id={labelId} className="sr-only">
          What {team.organizationName} says about itself
        </p>
        <label className={t["fieldLabel"]}>
          <span>In a sentence</span>
          <Textarea
            ref={area}
            className={t["ledeField"]}
            rows={2}
            maxLength={4000}
            value={description}
            placeholder={`What ${team.organizationName} does, and for whom`}
            onChange={(event) => setDescription(event.target.value)}
          />
        </label>
        <label className={t["fieldLabel"]}>
          <span>Website</span>
          <Input
            variant="surface"
            className={t["field"]}
            inputMode="url"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={2000}
            placeholder="acme.com"
            value={website}
            onChange={(event) => setWebsite(event.target.value)}
          />
        </label>
        <div className={t["fieldLabel"]}>
          <span>Links</span>
          {links.map((link, index) => (
            <div key={link.key} className={t["linkRow"]}>
              <Input
                variant="surface"
                className={t["field"]}
                aria-label={`Link ${index + 1} name`}
                maxLength={100}
                placeholder="Careers"
                value={link.label}
                onChange={(event) =>
                  setLinks((current) =>
                    current.map((item) =>
                      item.key === link.key
                        ? { ...item, label: event.target.value }
                        : item,
                    ),
                  )
                }
              />
              <Input
                variant="surface"
                className={t["field"]}
                aria-label={`Link ${index + 1} address`}
                inputMode="url"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={2000}
                placeholder="acme.com/careers"
                value={link.url}
                onChange={(event) =>
                  setLinks((current) =>
                    current.map((item) =>
                      item.key === link.key
                        ? { ...item, url: event.target.value }
                        : item,
                    ),
                  )
                }
              />
              <Move
                tone="quiet"
                size="small"
                aria-label={`Remove link ${index + 1}`}
                onClick={() =>
                  setLinks((current) =>
                    current.filter((item) => item.key !== link.key),
                  )
                }
              >
                Remove
              </Move>
            </div>
          ))}
          {links.length < 12 ? (
            <span>
              <Move
                tone="quiet"
                size="small"
                onClick={() =>
                  setLinks((current) => [
                    ...current,
                    { key: `new-${Date.now()}`, label: "", url: "" },
                  ])
                }
              >
                <Icon name="plus" size={14} />
                Add a link
              </Move>
            </span>
          ) : null}
        </div>
        {error ? (
          <p role="alert" className={t["problem"]}>
            {error}
          </p>
        ) : null}
        <div className={t["aboutMoves"]}>
          <Move tone="quiet" disabled={Boolean(working)} onClick={close}>
            Cancel
          </Move>
          <Move type="submit" tone="quiet" working={working}>
            Save
          </Move>
        </div>
      </form>
    </Layer>
  );
}
