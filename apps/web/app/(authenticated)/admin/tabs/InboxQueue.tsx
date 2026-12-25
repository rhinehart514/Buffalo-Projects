"use client";

import { useCallback, useEffect, useState } from "react";
import { z } from "zod";

import { AdminSection, AdminStatus } from "../components/AdminAtoms";

import { AdminEventForm } from "./AdminEventForm";

import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Textarea } from "@/components/ui/Textarea";
import type { EventSourceRecord } from "@/events/schema";
import {
  FIND_FACT_LABELS,
  InboxMessageSchema,
  type FindKind,
  type FindRoute,
  type InboxCandidate,
  type InboxCandidateReviewCommand,
  type InboxMessage,
  type InboxMessageCommand,
  type NeedsReviewReason,
} from "@/inbox/contracts";
import { findNextStep } from "@/inbox/findNextStep";
import { getIdToken } from "@/services/http/getIdToken";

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

const FIND_LABEL: Record<FindKind, string> = {
  event: "Shared event",
  funding: "Shared funding",
  "place-to-sell": "Shared place to sell",
  organization: "Shared organization",
};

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
  if (message.route.kind === "find") {
    return FIND_LABEL[message.route.find];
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
    <li className="border-t border-line py-4">
      <p className="font-medium text-ink">{record.name}</p>
      <p className="text-body text-ink-2">
        {record.dateOrCadence}
        {record.venue ? ` · ${record.venue}` : ""} · from {record.host}
      </p>
      {candidate.needsReview.length > 0 ? (
        <ul className="mt-2 flex flex-wrap gap-2 text-meta font-medium text-ink">
          {candidate.needsReview.map((item) => (
            <li
              key={item}
              className="rounded-full border border-line px-2 py-0.5"
            >
              {REVIEW_LABEL[item]}
            </li>
          ))}
        </ul>
      ) : null}
      {candidate.possibleDuplicates.length > 0 ? (
        <p className="mt-2 text-meta text-ink-3">
          Similar published:{" "}
          {candidate.possibleDuplicates
            .map((item) => `${item.name} (${item.dateOrCadence})`)
            .join("; ")}
        </p>
      ) : null}
      <dl className="mt-2 grid gap-1 text-meta text-ink-3">
        {EVIDENCE_KEYS.filter((key) => candidate.evidence[key]).map((key) => (
          <div key={key} className="flex gap-2">
            <dt className="w-12 shrink-0">{EVIDENCE_LABEL[key]}</dt>
            <dd className="min-w-0 break-words">
              {message.route.kind === "find" ? "Page" : "Email"} says “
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
        <p className="mt-3 text-body text-error-ink" role="alert">
          {error}
        </p>
      ) : null}
      {editing ? (
        <div className="mt-4 border-t border-line pt-4">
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

/** What to add once a shared page is accepted; nothing here publishes. */
function NextStep({
  message,
  route,
}: {
  message: InboxMessage;
  route: FindRoute;
}) {
  const step = findNextStep(route, {
    title: message.subject,
    facts: message.facts ?? [],
    readOn: message.receivedAt.slice(0, 10),
  });
  return (
    <div className="mt-3 text-body text-ink-2">
      <p>
        <span className="font-medium text-ink">Next:</span> {step.text}
      </p>
      {step.starter ? (
        <pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-card border border-line p-3 text-meta">
          {step.starter}
        </pre>
      ) : null}
    </div>
  );
}

/** A shared page: its link, the sharer's note, and what the page says. */
function FindDetails({
  message,
  route,
}: {
  message: InboxMessage;
  route: FindRoute;
}) {
  return (
    <>
      <p className="mt-1 text-body">
        <a
          href={route.url}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="break-all text-ink underline"
        >
          {route.url}
        </a>
      </p>
      {route.note ? (
        <p className="mt-2 text-body text-ink-2">
          Note from who shared it, not checked and never published: “
          {route.note}”
        </p>
      ) : null}
      {message.facts && message.facts.length > 0 ? (
        <dl className="mt-3 grid gap-2 text-body text-ink-2">
          {message.facts.map((fact) => (
            <div key={fact.field}>
              <dt className="text-meta text-ink-3">
                {FIND_FACT_LABELS[fact.field]}
              </dt>
              <dd className="min-w-0 break-words">
                Page says “<span className="italic">{fact.quote}</span>”
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
    </>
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
  const find = message.route.kind === "find" ? message.route : null;
  const [accepted, setAccepted] = useState(false);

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
      } else if (action === "accept") {
        // What to add stays on screen until the admin has it.
        setAccepted(true);
      } else {
        onChanged();
      }
    } finally {
      setPending(null);
    }
  }

  if (find && accepted) {
    return (
      <li className="border-b border-line py-4">
        <h3 className="font-medium text-ink" role="status">
          Accepted: {message.subject}
        </h3>
        <NextStep message={message} route={find} />
        <Button
          type="button"
          variant="secondary"
          className="mt-3"
          onClick={onChanged}
        >
          Done
        </Button>
      </li>
    );
  }

  return (
    <li className="border-b border-line py-4">
      <p className="text-meta text-ink-3">
        {routeLabel(message)} · {message.receivedAt.slice(0, 10)}
      </p>
      <h3 className="mt-1 font-medium text-ink">
        {message.subject || "(no subject)"}
      </h3>
      {find ? (
        <FindDetails message={message} route={find} />
      ) : (
        <p className="mt-1 text-meta text-ink-3">
          Sent from {message.senderDomain ?? "an unknown domain"}
          {auth
            ? ` · SPF ${auth.spf ?? "?"} · DKIM ${auth.dkim ?? "?"} · DMARC ${auth.dmarc ?? "?"}`
            : ""}
          {message.attachmentCount > 0
            ? ` · ${message.attachmentCount} attachments not read`
            : ""}
        </p>
      )}
      {message.extractionNote ? (
        <p className="mt-2 text-body text-ink-2">{message.extractionNote}</p>
      ) : null}
      {message.content ? (
        <details className="mt-3 text-body text-ink-2">
          <summary>
            {find ? "Page" : "Email"} text (kept until{" "}
            {message.contentExpiresAt.slice(0, 10)})
          </summary>
          <pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-card border border-line p-3 text-meta">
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
      {find && open.length === 0 ? (
        <NextStep message={message} route={find} />
      ) : null}
      <div className="mt-4 grid gap-3 border-t border-line pt-4">
        <Field.Root>
          <Field.Label>
            {find ? "Reason" : "Reason to dismiss or stop this inbox"}
          </Field.Label>
          <Textarea
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            rows={1}
            maxLength={1_000}
          />
        </Field.Root>
        {error ? (
          <p className="text-body text-error-ink" role="alert">
            {error}
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          {find && open.length === 0 ? (
            <Button
              type="button"
              status={pending === "accept" ? "pending" : undefined}
              disabled={pending !== null}
              onClick={() => void act("accept")}
            >
              Accept
            </Button>
          ) : null}
          {message.status === "pending_extraction" ? (
            <Button
              type="button"
              variant="secondary"
              status={pending === "extract" ? "pending" : undefined}
              disabled={pending !== null}
              onClick={() => void act("extract")}
            >
              {find ? "Read the page now" : "Read events now"}
            </Button>
          ) : null}
          <Button
            type="button"
            variant="ghost"
            status={pending === "dismiss" ? "pending" : undefined}
            disabled={pending !== null}
            onClick={() => void act("dismiss")}
          >
            {find ? "Reject" : "Dismiss message"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="text-error-ink hover:text-error-ink"
            status={pending === "opt-out" ? "pending" : undefined}
            disabled={pending !== null}
            onClick={() => void act("opt-out")}
          >
            {find
              ? `Stop pages from ${new URL(find.url).hostname.replace(/^www\./, "")}`
              : "Stop this inbox"}
          </Button>
        </div>
      </div>
    </li>
  );
}

/**
 * Buffalo Inbox review: forwarded newsletters, tips and shared pages, with the
 * events Jev read from them. Nothing publishes until an admin approves one
 * event; it then joins the one-off events and the next daily refresh. Other
 * shared pages are only marked accepted, with what to add by hand.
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
    <AdminSection
      id="inbox-heading"
      title="Inbox to review"
      count={state === "ready" ? messages.length : undefined}
      busy={state === "loading"}
      note="Newsletters organizations forward, tips people send and pages their agents share. Approve only what is public; each event is credited to its organizer."
    >
      {state === "error" ? (
        <AdminStatus kind="error" onRetry={() => void load()}>
          Could not load the inbox.
        </AdminStatus>
      ) : state === "loading" ? (
        <AdminStatus kind="loading">Loading…</AdminStatus>
      ) : messages.length > 0 ? (
        <ul className="border-t border-line">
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
        <AdminStatus kind="empty">Nothing in the inbox.</AdminStatus>
      )}
    </AdminSection>
  );
}
