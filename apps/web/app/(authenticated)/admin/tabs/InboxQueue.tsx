"use client";

import { useCallback, useEffect, useState } from "react";
import { z } from "zod";

import { ADMIN_PANEL_CLASS } from "../components/AdminAtoms";

import { AdminEventForm } from "./AdminEventForm";

import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Textarea } from "@/components/ui/Textarea";
import type { EventSourceRecord } from "@/events/schema";
import {
  InboxMessageSchema,
  type InboxCandidate,
  type InboxCandidateReviewCommand,
  type InboxMessage,
  type InboxMessageCommand,
  type NeedsReviewReason,
} from "@/inbox/contracts";
import { getIdToken } from "@/lib/http/getIdToken";

const listSchema = z.object({ messages: z.array(InboxMessageSchema) });
const errorSchema = z.object({
  error: z.string(),
  fieldErrors: z.record(z.string(), z.string()).optional(),
});

const REVIEW_LABEL = {
  publicness: "Check it is open to the public",
  link: "Add the organizer's public link",
  duplicate: "May already be listed",
} as const satisfies { readonly [K in NeedsReviewReason]: string };

const EVIDENCE_LABEL = {
  name: "Name",
  date: "Date",
  startTime: "Start",
  endTime: "End",
  venue: "Venue",
  url: "Link",
} as const;

const EVIDENCE_KEYS = [
  "name",
  "date",
  "startTime",
  "endTime",
  "venue",
  "url",
] as const satisfies readonly (keyof typeof EVIDENCE_LABEL)[];

async function post(
  messageId: string,
  body: InboxCandidateReviewCommand | InboxMessageCommand,
) {
  const token = await getIdToken();
  if (!token) {
    throw new Error("Your admin session expired.");
  }
  const response = await fetch(
    `/api/admin/inbox/${encodeURIComponent(messageId)}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
      cache: "no-store",
    },
  );
  if (!response.ok) {
    const parsed = errorSchema.safeParse(
      await response.json().catch(() => null),
    );
    return parsed.success
      ? { form: parsed.data.error, ...parsed.data.fieldErrors }
      : { form: "The inbox could not be updated." };
  }
  return null;
}

function routeLabel(message: InboxMessage): string {
  if (message.route.kind === "person") {
    return `${message.route.name} asks to host`;
  }
  return message.route.kind === "organization"
    ? `${message.route.organizationName} inbox`
    : "Community tip";
}

function CandidateRow({
  message,
  candidate,
  onChanged,
}: {
  message: InboxMessage;
  candidate: InboxCandidate;
  onChanged: () => void;
}) {
  const [reason, setReason] = useState("");
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function approve(record: EventSourceRecord) {
    if (!reason.trim()) {
      return { form: "Record why this event is public and correct." };
    }
    const errors = await post(message.id, {
      decision: "approve",
      candidateId: candidate.id,
      reason: reason.trim(),
      record,
    });
    if (!errors) {
      onChanged();
    }
    return errors;
  }

  async function reject() {
    if (!reason.trim()) {
      setError("Record why this event is not listed.");
      return;
    }
    const errors = await post(message.id, {
      decision: "reject",
      candidateId: candidate.id,
      reason: reason.trim(),
    });
    if (errors) {
      setError(errors.form);
    } else {
      onChanged();
    }
  }

  const record = candidate.record;
  return (
    <li className="border-t border-border py-4">
      <p className="font-medium text-foreground">{record.name}</p>
      <p className="text-sm text-foreground-secondary">
        {record.dateOrCadence}
        {record.venue ? ` · ${record.venue}` : ""} · from {record.host}
      </p>
      {candidate.needsReview.length > 0 ? (
        <ul className="mt-2 flex flex-wrap gap-2 text-xs font-medium text-foreground">
          {candidate.needsReview.map((item) => (
            <li
              key={item}
              className="rounded-full border border-border px-2 py-0.5"
            >
              {REVIEW_LABEL[item]}
            </li>
          ))}
        </ul>
      ) : null}
      {candidate.possibleDuplicates.length > 0 ? (
        <p className="mt-2 text-xs text-foreground-tertiary">
          Similar published:{" "}
          {candidate.possibleDuplicates
            .map((item) => `${item.name} (${item.dateOrCadence})`)
            .join("; ")}
        </p>
      ) : null}
      <dl className="mt-2 grid gap-1 text-xs text-foreground-tertiary">
        {EVIDENCE_KEYS.filter((key) => candidate.evidence[key]).map((key) => (
          <div key={key} className="flex gap-2">
            <dt className="w-12 shrink-0">{EVIDENCE_LABEL[key]}</dt>
            <dd className="min-w-0 break-words">
              Email says “
              <span className="italic">{candidate.evidence[key]}</span>”
            </dd>
          </div>
        ))}
      </dl>
      <Field.Root className="mt-4">
        <Field.Label>Review reason</Field.Label>
        <Textarea
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          rows={2}
          maxLength={1_000}
          placeholder="What you checked: public, date, link"
        />
      </Field.Root>
      {error ? (
        <p className="mt-3 text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      {editing ? (
        <div className="mt-4 border-t border-border pt-4">
          <AdminEventForm
            initial={{ ...record, sourceUrl: record.sourceUrl ?? "" }}
            onSave={approve}
            onCancel={() => setEditing(false)}
            submitLabel="Approve event"
          />
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button type="button" onClick={() => setEditing(true)}>
            Review and approve
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => void reject()}
          >
            Reject
          </Button>
        </div>
      )}
    </li>
  );
}

function MessageCard({
  message,
  onChanged,
}: {
  message: InboxMessage;
  onChanged: () => void;
}) {
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState<InboxMessageCommand["action"] | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const open = message.candidates.filter((item) => item.status === "pending");
  const auth = message.authentication;

  async function act(action: InboxMessageCommand["action"]) {
    if (action !== "extract" && !reason.trim()) {
      setError("Record a reason.");
      return;
    }
    setPending(action);
    setError(null);
    try {
      const errors = await post(
        message.id,
        action === "extract" ? { action } : { action, reason: reason.trim() },
      );
      if (errors) {
        setError(errors.form);
      } else {
        onChanged();
      }
    } finally {
      setPending(null);
    }
  }

  return (
    <li className="border-b border-border py-6 last:border-b-0">
      <p className="text-xs font-medium uppercase tracking-wide text-foreground-tertiary">
        {routeLabel(message)} · {message.receivedAt.slice(0, 10)}
      </p>
      <h3 className="mt-1 font-semibold text-foreground">
        {message.subject || "(no subject)"}
      </h3>
      <p className="mt-1 text-xs text-foreground-tertiary">
        Sent from {message.senderDomain ?? "an unknown domain"}
        {auth
          ? ` · SPF ${auth.spf ?? "?"} · DKIM ${auth.dkim ?? "?"} · DMARC ${auth.dmarc ?? "?"}`
          : ""}
        {message.attachmentCount > 0
          ? ` · ${message.attachmentCount} attachments not read`
          : ""}
      </p>
      {message.extractionNote ? (
        <p className="mt-2 text-sm text-foreground-secondary">
          {message.extractionNote}
        </p>
      ) : null}
      {message.content ? (
        <details className="mt-3 text-sm text-foreground-secondary">
          <summary>
            Email text (kept until {message.contentExpiresAt.slice(0, 10)})
          </summary>
          <pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-card border border-border p-3 text-xs">
            {message.content}
          </pre>
        </details>
      ) : null}
      {open.length > 0 ? (
        <ul className="mt-4">
          {open.map((candidate) => (
            <CandidateRow
              key={candidate.id}
              message={message}
              candidate={candidate}
              onChanged={onChanged}
            />
          ))}
        </ul>
      ) : null}
      <div className="mt-4 grid gap-3 border-t border-border pt-4">
        <Field.Root>
          <Field.Label>Reason to dismiss or stop this inbox</Field.Label>
          <Textarea
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            rows={1}
            maxLength={1_000}
          />
        </Field.Root>
        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          {message.status === "pending_extraction" ? (
            <Button
              type="button"
              variant="secondary"
              status={pending === "extract" ? "pending" : undefined}
              disabled={pending !== null}
              onClick={() => void act("extract")}
            >
              Read events now
            </Button>
          ) : null}
          <Button
            type="button"
            variant="ghost"
            status={pending === "dismiss" ? "pending" : undefined}
            disabled={pending !== null}
            onClick={() => void act("dismiss")}
          >
            Dismiss message
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="text-destructive hover:text-destructive"
            status={pending === "opt-out" ? "pending" : undefined}
            disabled={pending !== null}
            onClick={() => void act("opt-out")}
          >
            Stop this inbox
          </Button>
        </div>
      </div>
    </li>
  );
}

/**
 * Buffalo Inbox review: forwarded newsletters and tips, with the events Jev
 * read from them. Nothing publishes until an admin approves one event; it
 * then joins the one-off events and the next daily refresh.
 */
export function InboxQueue({ onApproved }: { onApproved: () => void }) {
  const [messages, setMessages] = useState<InboxMessage[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");

  const load = useCallback(async () => {
    try {
      const token = await getIdToken();
      if (!token) {
        throw new Error("Your admin session expired.");
      }
      const response = await fetch("/api/admin/inbox", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (!response.ok) {
        throw new Error("load failed");
      }
      setMessages(listSchema.parse(await response.json()).messages);
      setState("ready");
    } catch {
      setState("error");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section className={ADMIN_PANEL_CLASS} aria-labelledby="inbox-heading">
      <h2 id="inbox-heading" className="text-lg font-semibold text-foreground">
        Inbox to review
      </h2>
      <p className="mt-2 text-sm leading-6 text-foreground-secondary">
        Newsletters organizations forward and tips people send. Approve only
        public events; each is credited to its organizer and published by the
        next daily refresh.
      </p>
      {state === "error" ? (
        <div className="mt-4 flex items-center gap-3">
          <p className="text-sm text-destructive">Could not load the inbox.</p>
          <Button variant="secondary" size="sm" onClick={() => void load()}>
            Retry
          </Button>
        </div>
      ) : state === "loading" ? (
        <p className="mt-6 text-sm text-foreground-secondary">Loading…</p>
      ) : messages.length > 0 ? (
        <ul className="mt-4 border-t border-border">
          {messages.map((message) => (
            <MessageCard
              key={message.id}
              message={message}
              onChanged={() => {
                void load();
                onApproved();
              }}
            />
          ))}
        </ul>
      ) : (
        <p className="mt-6 text-sm text-foreground-secondary">
          Nothing in the inbox.
        </p>
      )}
    </section>
  );
}
