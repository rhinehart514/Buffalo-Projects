"use client";

import { AnimatePresence, m, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Check, X } from "lucide-react";
import { type FormEvent, type ReactNode, useEffect, useState } from "react";
import { createPortal } from "react-dom";

import { cadenceBucket, todayIso } from "./shared";

import { Button, Filter, Input, Textarea } from "@/components/ui-next";
import { ROOMS } from "@/data/buffalo-events";
import { DURATION, EASE, settle } from "@/lib/animations";

/**
 * One button -> one small modal. A claim is an interest tag for manual
 * follow-up. Event additions and corrections enter a review queue; they are
 * never rendered as live or verified until a human confirms them.
 */
export type Relationship =
  | "attended"
  | "started_project"
  | "volunteered"
  | "hosted"
  | "adding_event"
  | "notify_me"
  | "looks_complete";

const MODE_LABELS: Record<
  "upcoming" | "recurring" | "past",
  Record<Relationship, string>
> = {
  upcoming: {
    attended: "I am going",
    started_project: "Work may come from it",
    volunteered: "I am helping run it",
    hosted: "I host this",
    adding_event: "Adding an event",
    notify_me: "Keep me posted",
    looks_complete: "Looks complete",
  },
  recurring: {
    attended: "I go here",
    started_project: "Work comes from it",
    volunteered: "I help run it",
    hosted: "I host this",
    adding_event: "Adding an event",
    notify_me: "Keep me posted",
    looks_complete: "Looks complete",
  },
  past: {
    attended: "I was there",
    started_project: "Work came from it",
    volunteered: "I helped run it",
    hosted: "I hosted this",
    adding_event: "Adding an event",
    notify_me: "Keep me posted",
    looks_complete: "Looks complete",
  },
};

export type ClaimKind = "room" | "suggest" | "notify" | "confirm";

export interface ClaimTarget {
  kind: ClaimKind;
  eventId?: string | null;
  eventName?: string | null;
}

function getTargetBucket(
  target: ClaimTarget,
): "upcoming" | "recurring" | "past" {
  if (target.kind !== "room" || !target.eventId) {
    return "upcoming";
  }
  const room = ROOMS.find((r) => r.id === target.eventId);
  return room ? cadenceBucket(room, todayIso()) : "upcoming";
}

const ROOM_RELATIONSHIPS: Relationship[] = [
  "attended",
  "started_project",
  "volunteered",
  "hosted",
];

interface Identity {
  firstName: string;
  lastName: string;
  email: string;
}

const IDENTITY_KEY = "bp_events_identity";

function loadIdentity(): Identity | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(IDENTITY_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<Identity>;
    if (parsed.firstName && parsed.lastName && parsed.email) {
      return {
        firstName: parsed.firstName,
        lastName: parsed.lastName,
        email: parsed.email,
      };
    }
  } catch {
    // ignore malformed storage
  }
  return null;
}

function saveIdentity(identity: Identity): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(IDENTITY_KEY, JSON.stringify(identity));
  } catch {
    // storage may be unavailable (private mode); the claim still sent.
  }
}

type Status = "idle" | "submitting" | "done" | "error";

function ClaimForm({
  target,
  onClose,
}: {
  target: ClaimTarget;
  onClose: () => void;
}) {
  const reduce = useReducedMotion() ?? false;
  const defaultRelationship: Relationship =
    target.kind === "suggest"
      ? "adding_event"
      : target.kind === "notify"
        ? "notify_me"
        : target.kind === "confirm"
          ? "looks_complete"
          : "attended";

  const [relationship, setRelationship] =
    useState<Relationship>(defaultRelationship);
  const [editing, setEditing] = useState(false);
  const [identity, setIdentity] = useState<Identity | null>(null);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [company, setCompany] = useState(""); // honeypot
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const stored = loadIdentity();
    if (stored) {
      setIdentity(stored);
      setFirstName(stored.firstName);
      setLastName(stored.lastName);
      setEmail(stored.email);
    } else {
      setEditing(true);
    }
  }, []);

  const noteShown = target.kind === "suggest" || target.kind === "room";
  const noteRequired = target.kind === "suggest";
  const fieldsShown = editing || !identity;
  const targetBucket = getTargetBucket(target);
  const modeLabels = MODE_LABELS[targetBucket];
  const source =
    target.kind === "room" && target.eventId
      ? ROOMS.find((r) => r.id === target.eventId)?.sourceUrl
      : undefined;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setStatus("submitting");
    setError(null);
    try {
      const res = await fetch("/api/events/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          relationship,
          firstName,
          lastName,
          email,
          note,
          company,
          eventId: target.eventId ?? "",
          eventName: target.eventName ?? "",
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(data?.error ?? "Something went wrong");
      }
      saveIdentity({ firstName, lastName, email });
      setStatus("done");
    } catch (err) {
      setStatus("error");
      setError(err instanceof Error ? err.message : "Something went wrong");
    }
  }

  const doneMessage =
    target.kind === "confirm"
      ? "Good to know — thank you."
      : target.kind === "suggest"
        ? "Got it. We'll take a look."
        : target.kind === "notify"
          ? "You're on the list."
          : "See you Monday.";

  if (status === "done") {
    return (
      <div className="py-2">
        <m.div
          variants={settle.resolve(reduce)}
          initial="initial"
          animate="animate"
          className="flex items-center gap-2 text-[14px] text-foreground"
        >
          <Check className="h-4 w-4 text-foreground-tertiary" />
          <span className="font-medium">{doneMessage}</span>
        </m.div>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          className="mt-3"
          onClick={onClose}
        >
          Done
        </Button>
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="flex flex-col gap-3"
    >
      {target.kind === "confirm" ? (
        <p className="text-[12.5px] leading-relaxed text-foreground-secondary">
          That&rsquo;s the whole map as we have it. If it looks complete to you,
          tell us — that&rsquo;s the signal we&rsquo;re looking for. We&rsquo;ll
          only email if we have a question.
        </p>
      ) : null}

      {target.kind === "room" ? (
        <div className="flex flex-wrap items-center gap-1.5">
          {ROOM_RELATIONSHIPS.map((mode) => (
            <Filter
              key={mode}
              type="button"
              size="sm"
              tone="quiet"
              active={relationship === mode}
              onClick={() => setRelationship(mode)}
            >
              {modeLabels[mode]}
            </Filter>
          ))}
        </div>
      ) : null}

      {noteShown ? (
        <Textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={
            target.kind === "suggest"
              ? "Event name, link, date or cadence, and host. Past or upcoming is fine."
              : targetBucket === "upcoming"
                ? "What should people know before it happens?"
                : targetBucket === "recurring"
                  ? "What should we add or correct about this recurring event?"
                  : "What should we add or correct about what happened?"
          }
          aria-label={
            target.kind === "suggest" ? "Event details" : "Event correction"
          }
          required={noteRequired}
          maxLength={1000}
          rows={4}
        />
      ) : null}

      {fieldsShown ? (
        <div className="grid grid-cols-2 gap-2">
          <Input
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            placeholder="First name"
            aria-label="First name"
            autoComplete="given-name"
            required
            maxLength={80}
          />
          <Input
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            placeholder="Last name"
            aria-label="Last name"
            autoComplete="family-name"
            required
            maxLength={80}
          />
          <Input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@email.com"
            aria-label="Email"
            autoComplete="email"
            required
            maxLength={160}
            containerClassName="col-span-2"
          />
        </div>
      ) : (
        <p className="text-[12.5px] text-foreground-secondary">
          Sending as{" "}
          <span className="font-medium text-foreground">
            {firstName} {lastName}
          </span>{" "}
          ·{" "}
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="underline underline-offset-2 hover:text-foreground"
          >
            change
          </button>
        </p>
      )}

      {/* Honeypot — off-screen, off the tab order. Bots fill it. */}
      <div aria-hidden className="pointer-events-none absolute -left-[9999px]">
        <input
          type="text"
          name="company"
          tabIndex={-1}
          autoComplete="off"
          value={company}
          onChange={(e) => setCompany(e.target.value)}
        />
      </div>

      {error ? <p className="text-[12.5px] text-destructive">{error}</p> : null}

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Button type="submit" size="sm" isLoading={status === "submitting"}>
            {target.kind === "notify"
              ? "Notify me"
              : target.kind === "confirm"
                ? "Yep, looks complete"
                : "Send"}
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
        </div>
        {source ? (
          <a
            href={source}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-0.5 text-[12px] text-foreground-tertiary hover:text-foreground"
          >
            Source <ArrowUpRight className="h-3 w-3" />
          </a>
        ) : null}
      </div>

      {target.kind === "suggest" || target.kind === "room" ? (
        <p className="text-[11px] leading-[1.45] text-foreground-tertiary">
          We read every one by hand. Nothing hits the map until we&rsquo;ve
          checked it.
        </p>
      ) : null}
    </form>
  );
}

function ClaimModal({
  open,
  target,
  onClose,
}: {
  open: boolean;
  target: ClaimTarget;
  onClose: () => void;
}) {
  const reduce = useReducedMotion() ?? false;
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) {
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!mounted) {
    return null;
  }

  const title =
    target.kind === "suggest"
      ? "What did we miss?"
      : target.kind === "notify"
        ? "Keep me posted"
        : target.kind === "confirm"
          ? "Did we get them all?"
          : (target.eventName ?? "Add event detail");

  return createPortal(
    <AnimatePresence>
      {open ? (
        <m.div
          className="fixed inset-0 z-[70] flex items-start justify-center px-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: DURATION.micro }}
        >
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="absolute inset-0 bg-background/70 backdrop-blur-sm"
          />
          <m.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
            transition={
              reduce
                ? { duration: DURATION.micro }
                : { duration: DURATION.exit, ease: EASE.out }
            }
            className="relative mt-[14vh] w-[min(92vw,380px)] rounded-card border border-border bg-card p-4 shadow-lg"
          >
            <div className="mb-3 flex items-start justify-between gap-3">
              <h3 className="min-w-0 text-[14px] font-semibold leading-tight text-foreground">
                {title}
              </h3>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="-mr-1 -mt-1 shrink-0 rounded-control p-1 text-foreground-tertiary hover:bg-muted hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ClaimForm target={target} onClose={onClose} />
          </m.div>
        </m.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}

export function ClaimButton({
  target,
  label,
  size = "xs",
  variant = "secondary",
  leftIcon,
  className,
}: {
  target: ClaimTarget;
  label: string;
  size?: "xs" | "sm";
  variant?: "primary" | "secondary" | "ghost";
  leftIcon?: ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        type="button"
        size={size}
        variant={variant}
        leftIcon={leftIcon}
        className={className}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        {label}
      </Button>
      <ClaimModal open={open} target={target} onClose={() => setOpen(false)} />
    </>
  );
}
