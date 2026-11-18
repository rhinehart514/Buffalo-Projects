"use client";

import { Link } from "next-view-transitions";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";

import styles from "./Instrument.module.css";
import { Line, PayField, PlaceField, WhenPicker } from "./OfferingComposer";
import composer from "./OfferingComposer.module.css";
import { tidyLink } from "./offeringInput";
import { Icon, Move, useSay } from "./parts";
import { Sheet } from "./Sheet";
import o from "./TeamOrganization.module.css";
import { useProfile } from "./useProfile";

import { Input } from "@/components/ui/Input";
import { postedEventId } from "@/events/organizationRecord";
import { targetIdFromHref } from "@/interest/contracts";
import { ClientRequestError } from "@/lib/http/clientRequest";
import type {
  AdjustedRecordType,
  AdjustmentFields,
  OrganizationAdjustment,
} from "@/organizations/adjustmentContracts";
import type { OrganizationOffering } from "@/organizations/offeringContracts";
import type { TeamOrganization } from "@/teams/contracts";
import {
  organizationWorkClient,
  type OrganizationWork,
} from "@/teams/organizationClient";

const MONTH_DAY = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

const day = (iso: string) =>
  MONTH_DAY.format(new Date(`${iso.slice(0, 10)}T12:00:00Z`));

/** Who stands behind the public page, in a word. */
const STANDING: Record<TeamOrganization["stewardship"], string> = {
  unclaimed: "not confirmed yet",
  pending: "being confirmed",
  stewarded: "confirmed",
  disputed: "its page is under review",
};

/** The line under the team's name: which Organization it speaks for. */
export function SpeaksFor({
  organization,
}: {
  organization: TeamOrganization;
}) {
  return (
    <p className={o["speaks"]}>
      This team runs the page for{" "}
      <Link href={organization.pageHref} className={o["orgLink"]}>
        {organization.name}
      </Link>{" "}
      · {STANDING[organization.stewardship]}
      {organization.interest.followers > 0
        ? ` · ${organization.interest.followers} following`
        : ""}
    </p>
  );
}

/** "3 interested · 2 want to hear", or nothing; plus whoever chose to be named. */
function InterestLine({
  organization,
  kind,
  href,
}: {
  organization: TeamOrganization;
  kind: "job" | "event";
  href: string;
}) {
  const said =
    organization.interest.perTarget[`${kind}:${targetIdFromHref(href)}`];
  if (!said || said.notify + said.interested === 0) {
    return null;
  }
  const counts = [
    said.interested > 0 ? `${said.interested} interested` : null,
    said.notify > 0 ? `${said.notify} want to hear` : null,
  ].filter(Boolean);
  return (
    <p className={o["interest"]}>
      {counts.join(" · ")}
      {said.named.map((person, index) => (
        <span key={`${person.name}-${index}`} className={o["person"]}>
          {person.name}
          {person.note ? `: ${person.note}` : ""}
        </span>
      ))}
    </p>
  );
}

/** An instant as a datetime-local value, in the browser's own time. */
function localInput(iso: string): string {
  const at = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}T${pad(at.getHours())}:${pad(at.getMinutes())}`;
}

const NOTHING: AdjustmentFields = {
  closed: false,
  pay: null,
  location: null,
  note: null,
};

function problem(failure: Error | string): string {
  return failure instanceof ClientRequestError && failure.message
    ? failure.message
    : "That didn’t save. Check your connection and try again.";
}

/** The team's own roles and events, its corrections, and whether it may edit. */
function useWork(teamId: string) {
  const [work, setWork] = useState<OrganizationWork | null>(null);
  const [failed, setFailed] = useState(false);
  const read = useCallback(async () => {
    try {
      setWork(await organizationWorkClient.read(teamId));
      setFailed(false);
    } catch {
      // Never show a failed read as "nothing posted": say so, and offer again.
      setFailed(true);
    }
  }, [teamId]);
  useEffect(() => {
    void read();
  }, [read]);
  return { work, read, failed };
}

/**
 * What the Organization has out in the world, and the team's hand on it: its
 * open roles and events as sources list them, each correctable where it
 * stands, and the roles it posts itself. Grants decide who may change them;
 * everyone on the team sees the same rows.
 */
export function TeamOrganizationWork({
  teamId,
  organization,
}: {
  teamId: string;
  organization: TeamOrganization;
}) {
  const { work, read, failed } = useWork(teamId);
  const canEdit = work?.canEdit ?? false;
  const corrected = (type: AdjustedRecordType, id: string) =>
    work?.adjustments.find(
      (adjustment) =>
        adjustment.recordType === type && adjustment.recordId === id,
    ) ?? null;
  // What is out leads; what the team closed sinks to the foot of its list.
  const own = (kind: "job" | "event") =>
    (work?.offerings ?? [])
      .filter((offering) => offering.kind === kind)
      .sort(
        (one, other) =>
          Number(one.state === "closed") - Number(other.state === "closed"),
      );
  const moreRoles = organization.roleCount - organization.roles.length;
  // null: closed; a string: open, with what was typed to start it.
  const [adding, setAdding] = useState<string | null>(null);
  const ownRoles = own("job");
  const ownEvents = own("event");
  // A role or event the team posted is also read back from the public index.
  // It is one thing: the team's own row stands for it, never a second row.
  const postedHere = (listed: { href: string; name: string }) =>
    [...ownRoles, ...ownEvents].some(
      (offering) =>
        offering.state === "published" &&
        (offering.url === listed.href ||
          offering.title.trim().toLowerCase() ===
            listed.name.trim().toLowerCase()),
    );
  const listedRoles = organization.roles.filter(
    (role) => !postedHere({ href: role.href, name: role.title }),
  );
  const listedEvents = organization.events.filter(
    (event) => !postedHere({ href: event.href, name: event.name }),
  );
  const repeatedRoles = organization.roles.length - listedRoles.length;
  const repeatedEvents = organization.events.length - listedEvents.length;
  const [addingEvent, setAddingEvent] = useState<string | null>(null);
  // Until the team's own work is read, "nothing here" isn't known yet.
  const reading = work === null && !failed;
  const noRoles = !reading && ownRoles.length + organization.roles.length === 0;
  const noEvents =
    !reading && organization.events.length + ownEvents.length === 0;

  return (
    <>
      {failed ? (
        <div role="alert" className={o["failed"]}>
          <p className={o["error"]}>
            We couldn’t load what {organization.name} has posted.
          </p>
          <Move tone="quiet" size="small" onClick={() => void read()}>
            Try again
          </Move>
        </div>
      ) : null}
      <section className={styles["teamGroup"]} aria-labelledby="team-roles">
        <h2 id="team-roles" className={styles["groupLabel"]}>
          Open roles{" "}
          <span className={styles["mono"]}>
            {organization.roleCount -
              repeatedRoles +
              ownRoles.filter((role) => role.state === "published").length}
          </span>
        </h2>
        {canEdit && !noRoles ? (
          <span className={o["add"]}>
            <Move tone="quiet" size="small" onClick={() => setAdding("")}>
              Add a role
            </Move>
          </span>
        ) : null}
        {adding !== null ? (
          <OfferingEditor
            teamId={teamId}
            kind="job"
            title={adding}
            onDone={async () => {
              setAdding(null);
              await read();
            }}
          />
        ) : null}
        {reading ? (
          <p className={o["none"]} role="status">
            Reading its open roles…
          </p>
        ) : noRoles && adding === null ? (
          canEdit ? (
            <QuickAdd
              kind="job"
              note={`Nothing open on ${organization.name}’s page. A role you post shows wherever Buffalo jobs do.`}
              onStart={setAdding}
            />
          ) : (
            <p className={o["none"]}>
              No open roles on {organization.name}’s page right now.
            </p>
          )
        ) : (
          <ul className={o["rows"]}>
            {ownRoles.map((offering) => (
              <OwnRow
                key={offering.id}
                teamId={teamId}
                offering={offering}
                canEdit={canEdit}
                onChanged={read}
              />
            ))}
            {listedRoles.map((role) => (
              <ListedRow
                key={role.id}
                teamId={teamId}
                recordType="jobs.opening"
                recordId={role.id}
                href={role.href}
                when={`seen ${day(role.seenAt)}`}
                what={role.title}
                where={role.where}
                adjustment={corrected("jobs.opening", role.id)}
                canEdit={canEdit}
                onChanged={read}
                under={
                  <InterestLine
                    organization={organization}
                    kind="job"
                    href={role.href}
                  />
                }
              />
            ))}
          </ul>
        )}
        {moreRoles > 0 ? (
          <Link href={organization.pageHref} className={o["more"]}>
            {moreRoles} more on its page
          </Link>
        ) : null}
      </section>

      <section className={styles["teamGroup"]} aria-labelledby="team-events">
        <h2 id="team-events" className={styles["groupLabel"]}>
          Coming up{" "}
          <span className={styles["mono"]}>
            {organization.eventCount -
              repeatedEvents +
              ownEvents.filter((item) => item.state === "published").length}
          </span>
        </h2>
        {canEdit && !noEvents ? (
          <span className={o["add"]}>
            <Move tone="quiet" size="small" onClick={() => setAddingEvent("")}>
              Add an event
            </Move>
          </span>
        ) : null}
        {addingEvent !== null ? (
          <OfferingEditor
            teamId={teamId}
            kind="event"
            title={addingEvent}
            onDone={async () => {
              setAddingEvent(null);
              await read();
            }}
          />
        ) : null}
        {reading ? (
          <p className={o["none"]} role="status">
            Reading its calendar…
          </p>
        ) : noEvents && addingEvent === null ? (
          canEdit ? (
            <QuickAdd
              kind="event"
              note="Nothing on its calendar. An event you post shows on Buffalo’s calendar and on This week."
              onStart={setAddingEvent}
            />
          ) : (
            <p className={o["none"]}>Nothing on its calendar yet.</p>
          )
        ) : (
          <ul className={o["rows"]}>
            {ownEvents.map((offering) => (
              <OwnRow
                key={offering.id}
                teamId={teamId}
                offering={offering}
                canEdit={canEdit}
                onChanged={read}
              />
            ))}
            {listedEvents.map((event) => (
              <ListedRow
                key={`${event.id}-${event.date}`}
                teamId={teamId}
                recordType="events.event"
                recordId={event.id}
                href={event.href}
                when={day(event.date)}
                what={event.name}
                where={event.where ?? ""}
                adjustment={corrected("events.event", event.id)}
                canEdit={canEdit}
                onChanged={read}
                under={
                  <InterestLine
                    organization={organization}
                    kind="event"
                    href={event.href}
                  />
                }
              />
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

/** What a corrected record says now, in a few words after its place. */
function said(adjustment: OrganizationAdjustment | null): string | null {
  if (!adjustment) {
    return null;
  }
  return [
    adjustment.closed ? "closed by you" : null,
    adjustment.pay,
    adjustment.note,
  ]
    .filter((part): part is string => Boolean(part))
    .join(" · ");
}

/** A role or event a source lists, with the team's correction over it. */
function ListedRow({
  teamId,
  recordType,
  recordId,
  href,
  when,
  what,
  where,
  adjustment,
  canEdit,
  onChanged,
  under,
}: {
  under?: ReactNode;
  teamId: string;
  recordType: AdjustedRecordType;
  recordId: string;
  href: string;
  when: string;
  what: string;
  where: string;
  adjustment: OrganizationAdjustment | null;
  canEdit: boolean;
  onChanged: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const extra = said(adjustment);
  return (
    <li className={o["item"]} data-closed={adjustment?.closed ? "" : undefined}>
      <div className={o["row"]}>
        <span className={o["when"]}>{when}</span>
        <Link href={href} className={o["what"]}>
          {what}
        </Link>
        <span className={o["where"]}>
          {adjustment?.location ?? where}
          {extra ? <span className={o["said"]}> · {extra}</span> : null}
        </span>
        {canEdit ? (
          <Move
            tone="quiet"
            size="small"
            aria-expanded={open}
            aria-label={`Change ${what}`}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? "Cancel" : "Change"}
          </Move>
        ) : (
          <span />
        )}
      </div>
      {under}
      {open ? (
        <AdjustmentEditor
          teamId={teamId}
          recordType={recordType}
          recordId={recordId}
          what={what}
          adjustment={adjustment}
          onDone={async () => {
            setOpen(false);
            await onChanged();
          }}
        />
      ) : null}
    </li>
  );
}

/** Correct what a source says: filled or off, pay as stated, the real place. */
function AdjustmentEditor({
  teamId,
  recordType,
  recordId,
  what,
  adjustment,
  onDone,
}: {
  teamId: string;
  recordType: AdjustedRecordType;
  recordId: string;
  what: string;
  adjustment: OrganizationAdjustment | null;
  onDone: () => Promise<void>;
}) {
  const say = useSay();
  const role = recordType === "jobs.opening";
  // Only what the Organization said, never the record's own bookkeeping.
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
  const text = (value: string) => (value.trim() ? value : null);

  async function save(event: FormEvent) {
    event.preventDefault();
    setWorking("Saving");
    setError(null);
    try {
      await organizationWorkClient.adjust(teamId, {
        recordType,
        recordId,
        expectedRevision: adjustment?.revision ?? 0,
        fields,
      });
      say({
        text: fields.closed
          ? `${what} is closed wherever it shows.`
          : `Saved. ${what} shows what you said.`,
      });
      await onDone();
    } catch (failure) {
      setError(problem(failure instanceof Error ? failure : String(failure)));
    } finally {
      setWorking(undefined);
    }
  }

  return (
    <form className={o["editor"]} onSubmit={(event) => void save(event)}>
      <div className={o["toggle"]}>
        <Move
          tone="quiet"
          size="small"
          aria-pressed={fields.closed}
          onClick={() =>
            setFields((current) => ({ ...current, closed: !current.closed }))
          }
        >
          {role ? "It’s filled" : "It’s off"}
        </Move>
        <span className={o["hint"]}>
          {fields.closed
            ? "It leaves current listings, dated as your call."
            : "It stays listed."}
        </span>
      </div>
      <div className={o["fields"]}>
        {role ? (
          <label className={styles["well"]}>
            <span className={styles["label"]}>Pay, as you state it</span>
            <Input
              variant="surface"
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
          </label>
        ) : null}
        <label className={styles["well"]}>
          <span className={styles["label"]}>Where it really is</span>
          <Input
            variant="surface"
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
        </label>
        <label className={styles["well"]}>
          <span className={styles["label"]}>A line with it</span>
          <Input
            variant="surface"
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
        </label>
      </div>
      {error ? (
        <p role="alert" className={o["error"]}>
          {error}
        </p>
      ) : null}
      <div className={styles["actions"]}>
        <Move type="submit" working={working}>
          Save
        </Move>
        {adjustment ? (
          <Move
            tone="quiet"
            disabled={Boolean(working)}
            onClick={() => {
              setFields(NOTHING);
            }}
          >
            Clear what you said
          </Move>
        ) : null}
      </div>
    </form>
  );
}

/** A role or event the Organization posted itself. */
function OwnRow({
  teamId,
  offering,
  canEdit,
  onChanged,
}: {
  teamId: string;
  offering: OrganizationOffering;
  canEdit: boolean;
  onChanged: () => Promise<void>;
}) {
  const say = useSay();
  const [open, setOpen] = useState(false);
  const [working, setWorking] = useState<string | undefined>();
  // What it did, once anyone has acted on it; until then, that it is out.
  const state =
    offering.state === "published"
      ? offering.clicks > 0
        ? `${offering.clicks.toLocaleString("en-US")} opened the link`
        : "no opens yet"
      : offering.state === "closed"
        ? "closed"
        : "not posted yet";
  return (
    <li
      className={o["item"]}
      data-closed={offering.state === "closed" ? "" : undefined}
    >
      <div className={o["row"]}>
        <span className={o["when"]}>
          {day(offering.startsAt ?? offering.updatedAt)}
        </span>
        <a
          href={offering.url ?? `/events/${postedEventId(offering.id)}`}
          className={o["what"]}
        >
          {offering.title}
        </a>
        <span
          className={o["where"]}
          data-live={
            offering.state === "published" && offering.clicks > 0
              ? ""
              : undefined
          }
        >
          {state}
        </span>
        {canEdit ? (
          <span className={o["rowMoves"]}>
            {offering.state === "published" ? (
              <Move
                tone="quiet"
                size="small"
                working={working}
                onClick={() =>
                  void (async () => {
                    setWorking("Closing");
                    try {
                      const closed = await organizationWorkClient.offering(
                        teamId,
                        {
                          action: "close",
                          id: offering.id,
                          expectedRevision: offering.revision,
                        },
                      );
                      say({
                        text: `${offering.title} is closed.`,
                        undo: () =>
                          void (async () => {
                            try {
                              await organizationWorkClient.offering(teamId, {
                                action: "publish",
                                id: closed.id,
                                expectedRevision: closed.revision,
                              });
                              await onChanged();
                            } catch (failure) {
                              say({
                                text: problem(
                                  failure instanceof Error
                                    ? failure
                                    : String(failure),
                                ),
                                keep: true,
                              });
                            }
                          })(),
                      });
                      await onChanged();
                    } catch (failure) {
                      say({
                        text: problem(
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
              aria-expanded={open}
              aria-label={`Edit ${offering.title}`}
              onClick={() => setOpen((value) => !value)}
            >
              {open ? "Cancel" : "Edit"}
            </Move>
          </span>
        ) : (
          <span />
        )}
      </div>
      {open ? (
        <OfferingEditor
          teamId={teamId}
          kind={offering.kind === "event" ? "event" : "job"}
          offering={offering}
          onDone={async () => {
            setOpen(false);
            await onChanged();
          }}
        />
      ) : null}
    </li>
  );
}

/**
 * An empty list that can be filled from right here: one field for the name,
 * and Enter (or Add) opens the rest with the name already in it.
 */
function QuickAdd({
  kind,
  note,
  onStart,
}: {
  kind: "job" | "event";
  note: string;
  onStart: (title: string) => void;
}) {
  const [name, setName] = useState("");
  const label = kind === "job" ? "Add a role" : "Add an event";
  return (
    <form
      className={o["quick"]}
      onSubmit={(event) => {
        event.preventDefault();
        onStart(name.trim());
      }}
    >
      <p className={o["quickNote"]}>{note}</p>
      <div className={o["quickRow"]}>
        <label className={`${styles["well"]} ${o["quickField"]}`}>
          <span className="sr-only">
            {kind === "job" ? "The role’s title" : "The event’s name"}
          </span>
          <Input
            variant="surface"
            value={name}
            maxLength={160}
            placeholder={
              kind === "job" ? "Controls Engineer" : "Open house, Thursday"
            }
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <Move type="submit" tone="quiet">
          <Icon name="plus" />
          {label}
        </Move>
      </div>
    </form>
  );
}

/** The places Buffalo's events already name, most used first, then Online. */
function usePlaces(kind: "job" | "event"): readonly string[] {
  const profile = useProfile();
  return useMemo(() => {
    if (kind === "job") {
      return ["Buffalo, NY", "Amherst, NY", "Cheektowaga, NY", "Remote"];
    }
    const counts = new Map<string, number>();
    const calls = profile.status === "ready" ? profile.model.calls : [];
    for (const call of calls) {
      const place = call.kind === "event" ? call.place?.split(",")[0] : null;
      const name = place?.trim();
      if (name && name.length <= 48 && name.toLowerCase() !== "online") {
        counts.set(name, (counts.get(name) ?? 0) + 1);
      }
    }
    return [
      ...[...counts.entries()]
        .sort((one, other) => other[1] - one[1])
        .map(([name]) => name)
        .slice(0, 12),
      "Online",
    ];
  }, [kind, profile]);
}

type Gaps = {
  name: string | null;
  about: string | null;
  when: string | null;
  pay: string | null;
  link: string | null;
};

const NO_GAPS: Gaps = {
  name: null,
  about: null,
  when: null,
  pay: null,
  link: null,
};

/** Spot lengths offered for an event's lineup, in minutes. */
const SPOT_MINUTES = [3, 5, 10] as const;

/**
 * Post a role (or event) of its own. The composer is the thing being made:
 * its name typed as the headline, what it is as a sentence, then one line
 * per fact. What is missing is said on its own line, in the product's words.
 */
function OfferingEditor({
  teamId,
  kind,
  offering,
  title: started,
  onDone,
}: {
  teamId: string;
  kind: "job" | "event";
  offering?: OrganizationOffering;
  /** What was typed to open it, before the rest is asked. */
  title?: string;
  onDone: () => Promise<void>;
}) {
  const say = useSay();
  const job = kind === "job";
  const places = usePlaces(kind);
  const [title, setTitle] = useState(offering?.title ?? started ?? "");
  const [url, setUrl] = useState(offering?.url ?? "");
  // An event's sign-up can be its own page: people take a spot in the lineup.
  const [lineup, setLineup] = useState<number | null>(
    job ? null : offering ? (offering.lineup?.slotMinutes ?? null) : 3,
  );
  const [description, setDescription] = useState(offering?.description ?? "");
  // null: figures that can't be read as pay yet.
  const [pay, setPay] = useState<string | null>(offering?.pay ?? "");
  const [place, setPlace] = useState(
    (job ? offering?.location : offering?.venue) ?? "",
  );
  // The browser's local time in, an instant out.
  const [starts, setStarts] = useState(
    offering?.startsAt ? localInput(offering.startsAt) : "",
  );
  const [working, setWorking] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [gaps, setGaps] = useState<Gaps>(NO_GAPS);
  // Opened by pressing Add: the name is what gets typed first.
  const nameField = useRef<HTMLInputElement>(null);
  // A draft saved by an attempt whose posting failed: trying again posts
  // that same draft instead of saving a second one.
  const [draft, setDraft] = useState<{ id: string; revision: number } | null>(
    null,
  );

  async function post(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const link = tidyLink(url);
    const onPage = !job && lineup !== null;
    const found: Gaps = {
      name: title.trim() ? null : job ? "Name the role." : "Name the event.",
      about: description.trim()
        ? null
        : job
          ? "Say what the person will do, in a sentence or two."
          : "Say what happens, in a sentence or two.",
      when: !job && !starts ? "Pick a day and a time." : null,
      pay:
        pay === null
          ? "Use figures, like 19 to 21. A higher figure goes second."
          : null,
      link:
        link || onPage
          ? null
          : url.trim()
            ? "That isn’t a web link. Paste the page’s address."
            : job
              ? "Paste the page people apply on."
              : "Paste the page people sign up on.",
    };
    setGaps(found);
    const first = (["name", "about", "when", "pay", "link"] as const).find(
      (key) => found[key],
    );
    if (first || (!link && !onPage)) {
      // The cursor goes to the first thing still needed.
      event.currentTarget
        .querySelector<HTMLElement>(`[data-part="${first ?? "link"}"]`)
        ?.focus();
      return;
    }
    setWorking("Posting");
    setError(null);
    try {
      const saved = await organizationWorkClient.offering(teamId, {
        action: "save",
        id: draft?.id ?? offering?.id,
        expectedRevision: draft?.revision ?? offering?.revision ?? 0,
        fields: {
          title,
          kind,
          description,
          audience: offering?.audience ?? "",
          action: job ? "Apply" : "Register",
          url: onPage ? null : link,
          deadline: offering?.deadline ?? null,
          maintainerId: offering?.maintainerId ?? null,
          ...(job
            ? { pay: pay?.trim() || null, location: place.trim() || null }
            : {
                startsAt: starts ? new Date(starts).toISOString() : null,
                venue: place.trim() || null,
                lineup: onPage ? { slotMinutes: lineup } : null,
              }),
        },
      });
      setDraft({ id: saved.id, revision: saved.revision });
      await organizationWorkClient.offering(teamId, {
        action: "publish",
        id: saved.id,
        expectedRevision: saved.revision,
      });
      say({ text: `${title} is posted.` });
      await onDone();
    } catch (failure) {
      setError(problem(failure instanceof Error ? failure : String(failure)));
    } finally {
      setWorking(undefined);
    }
  }

  const form = (
    <form
      className={composer["composer"]}
      noValidate
      aria-label={job ? "Post a role" : "Post an event"}
      onSubmit={(event) => void post(event)}
    >
      <div className={composer["body"]}>
        <div className={composer["lead"]}>
          <Input
            variant="surface"
            ref={nameField}
            className={composer["name"]}
            data-part="name"
            aria-label={job ? "Role" : "Event"}
            aria-invalid={Boolean(gaps.name)}
            maxLength={160}
            autoComplete="off"
            placeholder={job ? "Name the role" : "Name the event"}
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
              setGaps((now) => ({ ...now, name: null }));
            }}
          />
          {gaps.name ? (
            <p className={composer["problem"]} role="alert">
              {gaps.name}
            </p>
          ) : null}
          <textarea
            className={composer["about"]}
            data-part="about"
            aria-label="What it is"
            aria-invalid={Boolean(gaps.about)}
            rows={2}
            maxLength={2000}
            placeholder={
              job
                ? "What the person will do, and who you hope applies"
                : "What happens, and who it’s for"
            }
            value={description}
            onChange={(event) => {
              setDescription(event.target.value);
              setGaps((now) => ({ ...now, about: null }));
            }}
          />
          {gaps.about ? (
            <p className={composer["problem"]} role="alert">
              {gaps.about}
            </p>
          ) : null}
        </div>

        {job ? (
          <Line label="Pay" problem={gaps.pay}>
            <PayField
              value={pay ?? ""}
              onChange={(next) => {
                setPay(next);
                setGaps((now) => ({ ...now, pay: null }));
              }}
            />
          </Line>
        ) : (
          <WhenPicker
            value={starts}
            problem={gaps.when}
            onChange={(next) => {
              setStarts(next);
              setGaps((now) => ({ ...now, when: null }));
            }}
          />
        )}
        <Line label={job ? "Where the work is" : "Where it happens"}>
          <PlaceField
            label={job ? "Where the work is" : "Where it happens"}
            placeholder={job ? "Town, or Remote" : "The room or the building"}
            places={places}
            value={place}
            onChange={setPlace}
          />
        </Line>
        {job ? null : (
          <Line
            label="How people sign up"
            aside={
              lineup !== null ? (
                <span className={composer["readBack"]}>
                  Each spot about {lineup} minutes
                </span>
              ) : null
            }
          >
            <div
              className={`${composer["times"]} ${composer["signups"]}`}
              role="group"
              aria-label="How people sign up"
            >
              {SPOT_MINUTES.map((minutes) => (
                <button
                  key={minutes}
                  type="button"
                  className={composer["chip"]}
                  aria-pressed={lineup === minutes}
                  onClick={() => {
                    setLineup(minutes);
                    setGaps((now) => ({ ...now, link: null }));
                  }}
                >
                  {minutes}-min spots here
                </button>
              ))}
              <button
                type="button"
                className={composer["chip"]}
                aria-pressed={lineup === null}
                onClick={() => setLineup(null)}
              >
                On another site
              </button>
            </div>
          </Line>
        )}
        {!job && lineup !== null ? null : (
          <Line
            label={job ? "Where to apply" : "Where to sign up"}
            problem={gaps.link}
          >
            <Input
              variant="surface"
              className={composer["text"]}
              data-part="link"
              aria-label={job ? "Where to apply" : "Where to sign up"}
              aria-invalid={Boolean(gaps.link)}
              inputMode="url"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={2000}
              autoComplete="off"
              placeholder="Paste a link"
              value={url}
              onChange={(event) => {
                setUrl(event.target.value);
                setGaps((now) => ({ ...now, link: null }));
              }}
            />
          </Line>
        )}
        {error ? (
          <p role="alert" className={composer["failed"]}>
            {error}
          </p>
        ) : null}
      </div>

      <div className={composer["foot"]}>
        <p className={composer["promise"]}>
          {job
            ? "Shows wherever Buffalo jobs do."
            : lineup !== null
              ? "Shows on Buffalo’s calendar and This week. People take a spot on its page, and you run the lineup from there."
              : "Shows on Buffalo’s calendar and This week."}
        </p>
        <Move
          tone="quiet"
          disabled={Boolean(working)}
          onClick={() => void onDone()}
        >
          Cancel
        </Move>
        <Move type="submit" working={working}>
          {offering ? "Save and post" : "Post it"}
        </Move>
      </div>
    </form>
  );

  return (
    <Sheet
      title={
        offering
          ? job
            ? "Edit role"
            : "Edit event"
          : job
            ? "New role"
            : "New event"
      }
      locked={Boolean(working)}
      initialFocus={offering ? undefined : nameField}
      onClose={() => void onDone()}
    >
      {form}
    </Sheet>
  );
}
