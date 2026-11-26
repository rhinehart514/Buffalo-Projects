"use client";

import { useMemo, useRef, useState, type FormEvent } from "react";
import type { z } from "zod";

import { Line, PayField, PlaceField, WhenPicker } from "./OfferingComposer";
import { tidyLink } from "./offeringInput";

import { say } from "@/components/patterns/Say/say";
import { Sheet, sheet as composer } from "@/components/patterns/Sheet";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Toggle } from "@/components/ui/toggle";
import { ClientRequestError } from "@/lib/http/clientRequest";
import { cn } from "@/lib/utils";
import { listedMatches } from "@/organizations/listedRole";
import type {
  OrganizationOffering,
  offeringCommandSchema,
} from "@/organizations/offeringContracts";

/** What a team posts from its page: a role, an event or a program. */
export type PostKind = "job" | "event" | "program";

type OfferingCommand = z.infer<typeof offeringCommandSchema>;

/** A role the page already lists from a source, offered instead of a copy. */
export interface ListedRole {
  readonly recordId: string;
  readonly title: string;
  readonly place: string;
}

const KIND_WORDS: Record<
  PostKind,
  { a: string; label: string; name: string; new: string }
> = {
  job: { a: "A role", label: "Role", name: "Name the role", new: "New role" },
  event: {
    a: "An event",
    label: "Event",
    name: "Name the event",
    new: "New event",
  },
  program: {
    a: "A program",
    label: "Program",
    name: "Name the program",
    new: "New program",
  },
};

/** An instant as a datetime-local value, in the browser's own time. */
function localInput(iso: string): string {
  const at = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}T${pad(at.getHours())}:${pad(at.getMinutes())}`;
}

export function problemWords(failure: Error | string): string {
  return failure instanceof ClientRequestError && failure.message
    ? failure.message
    : "That didn’t save. Check your connection and try again.";
}

const JOB_PLACES = ["Buffalo, NY", "Amherst, NY", "Cheektowaga, NY", "Remote"];
const EVENT_PLACES = ["Online"];

type Gaps = {
  name: string | null;
  about: string | null;
  when: string | null;
  pay: string | null;
  link: string | null;
};

/** Spot lengths offered for an event's lineup, in minutes. */
const SPOT_MINUTES = [3, 5, 10] as const;

const NO_GAPS: Gaps = {
  name: null,
  about: null,
  when: null,
  pay: null,
  link: null,
};

/**
 * Post a role, an event or a program of the Organization's own, or edit one.
 * The composer is the thing being made: its name typed as the headline, what
 * it is as a sentence, then one line per fact. What is missing is said on its
 * own line, in the product's words. A new role is checked against what the
 * page already lists, and the listed one can be confirmed instead.
 */
export function OfferingEditor({
  kind: startKind,
  offering,
  title: started,
  listed = [],
  send,
  onConfirmListed,
  onDone,
}: {
  kind: PostKind;
  offering?: OrganizationOffering;
  /** What was typed to open it, before the rest is asked. */
  title?: string;
  /** Roles the page lists from sources, to check a new role against. */
  listed?: readonly ListedRole[];
  send: (command: OfferingCommand) => Promise<OrganizationOffering>;
  /** Confirm a listed role is still hiring instead of posting another. */
  onConfirmListed?: (role: ListedRole) => Promise<void>;
  onDone: () => Promise<void>;
}) {
  const [kind, setKind] = useState<PostKind>(startKind);
  const job = kind === "job";
  const event = kind === "event";
  const words = KIND_WORDS[kind];
  const [title, setTitle] = useState(offering?.title ?? started ?? "");
  const [url, setUrl] = useState(offering?.url ?? "");
  // An event's sign-up can be its own page: people take a spot in the lineup.
  const [lineup, setLineup] = useState<number | null>(
    startKind !== "event"
      ? null
      : offering
        ? (offering.lineup?.slotMinutes ?? null)
        : 3,
  );
  const [description, setDescription] = useState(offering?.description ?? "");
  // null: figures that can't be read as pay yet.
  const [pay, setPay] = useState<string | null>(offering?.pay ?? "");
  const [place, setPlace] = useState(
    (job ? offering?.location : offering?.venue) ?? "",
  );
  const [starts, setStarts] = useState(
    offering?.startsAt ? localInput(offering.startsAt) : "",
  );
  const [working, setWorking] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [gaps, setGaps] = useState<Gaps>(NO_GAPS);
  const nameField = useRef<HTMLInputElement>(null);
  const sameNotice = useRef<HTMLDivElement>(null);
  // A draft saved by an attempt whose posting failed: trying again posts
  // that same draft instead of saving a second one.
  const [draft, setDraft] = useState<{ id: string; revision: number } | null>(
    null,
  );
  // Posting past a listed match is a choice made once, after seeing it.
  const [postAnyway, setPostAnyway] = useState(false);
  const same = useMemo(
    () =>
      job && !offering && title.trim().length >= 3
        ? listedMatches(title, listed).slice(0, 3)
        : [],
    [job, offering, title, listed],
  );

  async function post(form: FormEvent<HTMLFormElement>) {
    form.preventDefault();
    const link = tidyLink(url);
    const onPage = event && lineup !== null;
    const found: Gaps = {
      name: title.trim() ? null : `${words.name}.`,
      about: description.trim()
        ? null
        : job
          ? "Say what the person will do, in a sentence or two."
          : "Say what happens, in a sentence or two.",
      when: event && !starts ? "Pick a day and a time." : null,
      pay:
        job && pay === null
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
      form.currentTarget
        .querySelector<HTMLElement>(`[data-part="${first ?? "link"}"]`)
        ?.focus();
      return;
    }
    if (same.length > 0 && !postAnyway) {
      // The page already lists it: say so first, once.
      setPostAnyway(true);
      sameNotice.current?.focus();
      return;
    }
    setWorking("Posting");
    setError(null);
    try {
      const saved = await send({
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
            : event
              ? {
                  startsAt: starts ? new Date(starts).toISOString() : null,
                  venue: place.trim() || null,
                  lineup: onPage ? { slotMinutes: lineup } : null,
                }
              : {}),
        },
      });
      setDraft({ id: saved.id, revision: saved.revision });
      await send({
        action: "publish",
        id: saved.id,
        expectedRevision: saved.revision,
      });
      say({ irreversible: true, text: `${title} is posted.` });
      await onDone();
    } catch (failure) {
      setError(
        problemWords(failure instanceof Error ? failure : String(failure)),
      );
    } finally {
      setWorking(undefined);
    }
  }

  async function confirmListed(role: ListedRole) {
    if (!onConfirmListed) {
      return;
    }
    setWorking("Confirming");
    setError(null);
    try {
      await onConfirmListed(role);
      say({ irreversible: true, text: `${role.title} says still hiring.` });
      await onDone();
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
      title={offering ? `Edit ${kind === "job" ? "role" : kind}` : words.new}
      locked={Boolean(working)}
      initialFocus={offering ? undefined : nameField}
      onClose={() => void onDone()}
    >
      <form
        className={composer["composer"]}
        noValidate
        aria-label={
          offering ? `Edit ${title}` : `Post ${words.a.toLowerCase()}`
        }
        onSubmit={(submitted) => void post(submitted)}
      >
        <div className={composer["body"]}>
          {offering ? null : (
            <div
              className={composer["offers"]}
              role="group"
              aria-label="What you’re posting"
            >
              {(["job", "event", "program"] as const).map((choice) => (
                <Toggle
                  key={choice}
                  className={composer["chip"]}
                  pressed={kind === choice}
                  onPressedChange={() => setKind(choice)}
                >
                  {KIND_WORDS[choice].a}
                </Toggle>
              ))}
            </div>
          )}
          <div className={composer["lead"]}>
            <Input
              variant="surface"
              ref={nameField}
              className={composer["name"]}
              data-part="name"
              aria-label={words.label}
              aria-invalid={Boolean(gaps.name)}
              maxLength={160}
              autoComplete="off"
              placeholder={words.name}
              value={title}
              onChange={(change) => {
                setTitle(change.target.value);
                setPostAnyway(false);
                setGaps((now) => ({ ...now, name: null }));
              }}
            />
            {gaps.name ? (
              <p className={composer["problem"]} role="alert">
                {gaps.name}
              </p>
            ) : null}
            {same.length > 0 ? (
              <div
                ref={sameNotice}
                tabIndex={-1}
                className={composer["readBack"]}
                role="status"
              >
                <p>
                  Your page already lists{" "}
                  {same.length === 1 ? "this role" : "roles like it"}, read from
                  a source. Confirm it instead of posting a copy.
                </p>
                {same.map((role) => (
                  <span key={role.recordId} className={composer["sameRole"]}>
                    <Button
                      variant="move-quiet"
                      size="sm"
                      disabled={Boolean(working) || !onConfirmListed}
                      aria-label={`Confirm ${role.title} is still hiring instead`}
                      onClick={() => void confirmListed(role)}
                    >
                      Still hiring: {role.title}
                    </Button>
                  </span>
                ))}
              </div>
            ) : null}
            <Textarea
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
              onChange={(change) => {
                setDescription(change.target.value);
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
          ) : event ? (
            <WhenPicker
              value={starts}
              problem={gaps.when}
              onChange={(next) => {
                setStarts(next);
                setGaps((now) => ({ ...now, when: null }));
              }}
            />
          ) : null}
          {kind === "program" ? null : (
            <Line label={job ? "Where the work is" : "Where it happens"}>
              <PlaceField
                label={job ? "Where the work is" : "Where it happens"}
                placeholder={
                  job ? "Town, or Remote" : "The room or the building"
                }
                places={job ? JOB_PLACES : EVENT_PLACES}
                value={place}
                onChange={setPlace}
              />
            </Line>
          )}
          {event ? (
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
                className={cn(composer["times"], composer["signups"])}
                role="group"
                aria-label="How people sign up"
              >
                {SPOT_MINUTES.map((minutes) => (
                  <Toggle
                    key={minutes}
                    className={composer["chip"]}
                    pressed={lineup === minutes}
                    onPressedChange={() => {
                      setLineup(minutes);
                      setGaps((now) => ({ ...now, link: null }));
                    }}
                  >
                    {minutes}-min spots here
                  </Toggle>
                ))}
                <Toggle
                  className={composer["chip"]}
                  pressed={lineup === null}
                  onPressedChange={() => setLineup(null)}
                >
                  On another site
                </Toggle>
              </div>
            </Line>
          ) : null}
          {event && lineup !== null ? null : (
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
                onChange={(change) => {
                  setUrl(change.target.value);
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
              : event
                ? lineup !== null
                  ? "Shows on Buffalo’s calendar and This week. People take a spot on its page, and you run the lineup from there."
                  : "Shows on Buffalo’s calendar and This week."
                : "Shows on your page."}
          </p>
          <Button
            variant="move-quiet"
            disabled={Boolean(working)}
            onClick={() => void onDone()}
          >
            Cancel
          </Button>
          <Button variant="move" type="submit" working={working}>
            {offering
              ? "Save and post"
              : same.length > 0 && postAnyway
                ? "Post ours anyway"
                : "Post it"}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
