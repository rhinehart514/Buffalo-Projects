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
import type { z } from "zod";

import instrument from "./Instrument.module.css";
import { Line } from "./OfferingComposer";
import {
  OfferingEditor,
  problemWords,
  type ListedRole,
} from "./OfferingEditor";
import { OrganizationAgents } from "./OrganizationAgents";
import t from "./OrganizationTeam.module.css";

import { useClipboard } from "@/components/common/useClipboard";
import { say } from "@/components/patterns/Say/say";
import { SayCapsule } from "@/components/patterns/Say/SayCapsule";
import { Sheet, sheet as composer } from "@/components/patterns/Sheet";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Toggle } from "@/components/ui/toggle";
import { jobsWidgetSnippet } from "@/embeds/jobsSnippet";
import { postedEventId } from "@/events/organizationRecord";
import { postedJobKeyIn, postedJobPath } from "@/jobs/jobSlugs";
import { displayHost } from "@/lib/displayHost";
import { eventPath } from "@/lib/pagePaths";
import { cn } from "@/lib/utils";
import {
  adjustmentFieldsSchema,
  type AdjustedRecordType,
  type AdjustmentFields,
  type OrganizationAdjustment,
} from "@/organizationRecord/adjustmentContracts";
import {
  ANSWER_LABELS,
  EMPLOYER_ANSWERS,
  type EmployerAnswer,
} from "@/organizationRecord/employerAnswer";
import type { OrganizationOffering } from "@/organizationRecord/offeringContracts";
import { standingLine } from "@/organizationRecord/postedJobStanding";
import type { OpenRole } from "@/organizations/openRolesRead";
import { teamOnPageClient } from "@/organizations/teamOnPageClient";
import {
  describeCommandSchema,
  type TeamOnPageCommand,
  type TeamOnPageRecord,
} from "@/organizations/teamOnPageContracts";
import { watchSignedIn } from "@/services/http/clientAuth";

/** How long each line may run, from the contract the route checks it against. */
const LIMITS = {
  pay: longest(adjustmentFieldsSchema.shape.pay),
  location: longest(adjustmentFieldsSchema.shape.location),
  note: longest(adjustmentFieldsSchema.shape.note),
  description: longest(describeCommandSchema.shape.description),
  website: longest(describeCommandSchema.shape.website),
  linkName:
    describeCommandSchema.shape.links.element.shape.label.maxLength ??
    undefined,
};

function longest(field: z.ZodNullable<z.ZodString>): number | undefined {
  return field.unwrap().maxLength ?? undefined;
}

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
  readonly organizationSlug: string;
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
  organizationSlug,
  children,
}: {
  organizationId: string;
  organizationName: string;
  organizationSlug: string;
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

  const value = useMemo<TeamOnPage | null>(
    () =>
      record
        ? {
            record,
            organizationId,
            organizationName,
            organizationSlug,
            refresh: read,
            act: async (command) => {
              await teamOnPageClient.act(organizationId, command);
              await read();
            },
          }
        : null,
    [record, organizationId, organizationName, organizationSlug, read],
  );

  return (
    <>
      <TeamContext.Provider value={value}>
        {children}
        {value ? (
          <Layer className={t["sayDock"]}>
            <SayCapsule
              holderClassName={t["say"]}
              capsuleClassName={instrument["capsule"]}
              undoKeyAllowed={() => false}
              fallbackFocusId="main-content"
            />
          </Layer>
        ) : null}
      </TeamContext.Provider>
    </>
  );
}

/** "You're on this page's team": who can answer for it, on the page itself. */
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

/** Saves a role's one answer and says what it did. */
async function answerRole(
  { act }: TeamOnPage,
  recordId: string,
  label: string,
  answer: EmployerAnswer,
): Promise<void> {
  try {
    await act({ do: "answer", answer: { recordId, label, answer } });
    say({
      irreversible: true,
      text:
        answer === "filled"
          ? `${label} is filled. It leaves Buffalo’s listings.`
          : `${label}: ${ANSWER_LABELS[answer].toLowerCase()}. It shows on its job page.`,
    });
  } catch (failure) {
    say({
      irreversible: true,
      text: problemWords(failure instanceof Error ? failure : String(failure)),
      keep: true,
    });
  }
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
  // Shown elsewhere: as a listed role, or under "Posted by your team".
  const shown = new Set([
    ...roles.map((role) => role.id),
    ...Object.values(record.posted).map((job) => job.recordId),
  ]);
  // A role the team posted is under "Posted by your team", with its edit.
  const readRoles = roles.filter((role) => !postedJobKeyIn(role.jobId));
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
  return (
    <Layer as="section" aria-labelledby={headingId} className={t["plate"]}>
      <div className={t["plateHead"]}>
        <h2 id={headingId} className={t["plateTitle"]}>
          Roles we read
        </h2>
        <p className={t["plateNote"]}>Your answer shows on each job page</p>
      </div>
      {readRoles.length + filled.length === 0 ? (
        <p className={t["empty"]}>
          We read no roles from {team.organizationName}’s own site right now. A
          role you add shows wherever Buffalo jobs do.
        </p>
      ) : (
        <ul className={t["rows"]}>
          {readRoles.map((role) => {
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
                    onAnswer={(choice) =>
                      answerRole(team, role.id, role.title, choice)
                    }
                  />
                  <Button
                    variant="move-quiet"
                    size="sm"
                    aria-label={`Change what ${role.title} says`}
                    onClick={() => setChanging(role)}
                  >
                    Change
                  </Button>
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
                  onAnswer={(choice) =>
                    answerRole(team, id, answered.title, choice)
                  }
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
      {record.agentJobs ? (
        <OrganizationAgents agentJobs={record.agentJobs} act={act} />
      ) : null}
      <div className={t["addLine"]}>
        <Button variant="move-quiet" onClick={() => setAdding(true)}>
          <Icon name="plus" />
          Add a role, event or program
        </Button>
        <span className={t["plateNote"]}>
          We’ll check it isn’t already listed first.
        </span>
      </div>
      <OnYourSite slug={team.organizationSlug} />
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
/** The same open jobs, for the Organization's own website. */
function OnYourSite({ slug }: { slug: string }) {
  const { copied, copy } = useClipboard();
  return (
    <div className={t["addLine"]}>
      <Button
        variant="move-quiet"
        onClick={() => void copy(jobsWidgetSnippet(slug))}
      >
        <span aria-live="polite">
          {copied ? "Copied" : "Copy these jobs for your own site"}
        </span>
      </Button>
      <span className={t["plateNote"]}>
        One line of HTML. It changes when your jobs do.
      </span>
    </div>
  );
}

function OwnRow({
  offering,
  listed,
}: {
  offering: OrganizationOffering;
  listed: readonly ListedRole[];
}) {
  const team = useOrganizationTeam();
  const [editing, setEditing] = useState(false);
  const [working, setWorking] = useState<string | undefined>();
  if (!team) {
    return null;
  }
  const posted = team.record.posted[offering.id];
  const standing = posted?.standing;
  // Down, or asked and not answered: no choice is pressed, so any one answers.
  const answered =
    posted && (standing?.state === "live" || standing?.state === "filled")
      ? team.record.answers[posted.recordId]
      : undefined;
  const opens =
    offering.state === "published"
      ? offering.clicks > 0
        ? `${offering.clicks.toLocaleString("en-US")} opened the link`
        : "posted · no opens yet"
      : offering.state === "closed"
        ? "closed"
        : "not posted yet";
  // A job's apply link is counted elsewhere (`outboundClicks`), so no count here.
  const state = standing ? standingLine(standing) : opens;
  const off =
    offering.state === "closed" ||
    standing?.state === "down" ||
    standing?.state === "filled";
  const send = async (command: Parameters<typeof teamOnPageClient.act>[1]) =>
    teamOnPageClient.act(team.organizationId, command);
  const move = async (
    action: "publish" | "close",
    doing: string,
    done: string,
  ) => {
    setWorking(doing);
    try {
      await team.act({
        do: "offering",
        offering: {
          action,
          id: offering.id,
          expectedRevision: offering.revision,
        },
      });
      say({ irreversible: true, text: done });
    } catch (failure) {
      say({
        irreversible: true,
        text: problemWords(
          failure instanceof Error ? failure : String(failure),
        ),
        keep: true,
      });
    } finally {
      setWorking(undefined);
    }
  };
  return (
    <li className={t["row"]} data-closed={off ? "" : undefined}>
      <div className={t["rowText"]}>
        {offering.state === "draft" ? (
          // A draft has no page until it is posted.
          <span className={t["rowName"]}>{offering.title}</span>
        ) : (
          <a
            className={t["rowName"]}
            href={
              offering.kind === "job"
                ? postedJobPath(
                    {
                      id: team.organizationId,
                      displayName: team.organizationName,
                    },
                    offering,
                  )
                : (offering.url ?? eventPath(postedEventId(offering.id)))
            }
          >
            {offering.title}
          </a>
        )}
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
        {posted ? (
          <RoleAnswer
            title={offering.title}
            value={answered?.answer ?? null}
            onAnswer={(choice) =>
              answerRole(team, posted.recordId, offering.title, choice)
            }
          />
        ) : offering.state === "published" ? (
          <Button
            variant="move-quiet"
            size="sm"
            working={working}
            onClick={() =>
              void move("close", "Closing", `${offering.title} is closed.`)
            }
          >
            Close it
          </Button>
        ) : offering.state === "draft" ? (
          <Button
            variant="move-quiet"
            size="sm"
            aria-label={`Post ${offering.title}`}
            working={working}
            onClick={() =>
              void move("publish", "Posting", `${offering.title} is posted.`)
            }
          >
            Post it
          </Button>
        ) : null}
        <Button
          variant="move-quiet"
          size="sm"
          aria-label={`Edit ${offering.title}`}
          onClick={() => setEditing(true)}
        >
          Edit
        </Button>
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
        irreversible: true,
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
                maxLength={LIMITS.pay}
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
              maxLength={LIMITS.location}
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
              maxLength={LIMITS.note}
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
            <Button
              variant="move-quiet"
              disabled={Boolean(working)}
              onClick={() => setFields(NOTHING)}
            >
              Clear what you said
            </Button>
          ) : (
            <p className={composer["promise"]}>Shows wherever it’s listed.</p>
          )}
          <Button
            variant="move-quiet"
            disabled={Boolean(working)}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button variant="move-quiet" type="submit" working={working}>
            Save
          </Button>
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
                <Button
                  variant="move-quiet"
                  size="sm"
                  aria-label={`Change what ${event.name} says`}
                  onClick={() => setChanging(event)}
                >
                  Change
                </Button>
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
      say({ irreversible: true, text: "Saved. Visitors see it now." });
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
          {displayHost(authored.website) ?? "No website yet"}
          {authored.links.length > 0
            ? ` · ${authored.links.length} ${authored.links.length === 1 ? "link" : "links"}`
            : ""}
        </p>
        <Button variant="move-quiet" id={openerId} size="sm" onClick={begin}>
          Edit what it says
        </Button>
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
            maxLength={LIMITS.description}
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
            maxLength={LIMITS.website}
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
                maxLength={LIMITS.linkName}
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
              <Button
                variant="move-quiet"
                size="sm"
                aria-label={`Remove link ${index + 1}`}
                onClick={() =>
                  setLinks((current) =>
                    current.filter((item) => item.key !== link.key),
                  )
                }
              >
                Remove
              </Button>
            </div>
          ))}
          {links.length < 12 ? (
            <span>
              <Button
                variant="move-quiet"
                size="sm"
                onClick={() =>
                  setLinks((current) => [
                    ...current,
                    { key: `new-${Date.now()}`, label: "", url: "" },
                  ])
                }
              >
                <Icon name="plus" size={14} />
                Add a link
              </Button>
            </span>
          ) : null}
        </div>
        {error ? (
          <p role="alert" className={t["problem"]}>
            {error}
          </p>
        ) : null}
        <div className={t["aboutMoves"]}>
          <Button
            variant="move-quiet"
            disabled={Boolean(working)}
            onClick={close}
          >
            Cancel
          </Button>
          <Button variant="move-quiet" type="submit" working={working}>
            Save
          </Button>
        </div>
      </form>
    </Layer>
  );
}
