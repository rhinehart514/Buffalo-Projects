"use client";

import { useCallback, useEffect, useState } from "react";
import { z } from "zod";

import { AdminSection, AdminStatus } from "../components/AdminAtoms";

import { AdminEventForm } from "./AdminEventForm";
import { InboxQueue } from "./InboxQueue";

import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { Field } from "@/components/ui/Field";
import { Textarea } from "@/components/ui/Textarea";
import {
  EventSourceRecordSchema,
  type EventSourceRecord,
} from "@/events/schema";
import {
  EventSourceSubmissionSchema,
  type EventSourceSubmission,
} from "@/events/sourceContracts";
import { getIdToken } from "@/services/http/getIdToken";

const READER_LABEL: Record<EventSourceSubmission["feed"]["format"], string> = {
  ics: "Calendar feed",
  squarespace: "Squarespace events page",
  jsonld: "schema.org Event data",
  tribe: "The Events Calendar (WordPress) API",
  libcal: "LibCal calendar list",
  sheas: "Shea's performances API",
  page: "AI page reading (quote-checked)",
};

function percent(probability: number): string {
  return `${Math.round(probability * 100)}%`;
}

const sourcesSchema = z.object({
  sources: z.array(EventSourceSubmissionSchema),
});
const eventsSchema = z.object({ events: z.array(EventSourceRecordSchema) });
const saveErrorSchema = z.object({
  error: z.string(),
  fieldErrors: z.record(z.string(), z.string()).optional(),
});

async function adminFetch(path: string, init: RequestInit = {}) {
  const token = await getIdToken();
  if (!token) {
    throw new Error("Your admin session expired.");
  }
  return fetch(path, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "content-type": "application/json",
    },
    cache: "no-store",
  });
}

function SourceRow({
  source,
  onReviewed,
}: {
  source: EventSourceSubmission;
  onReviewed: () => void;
}) {
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState<"approve" | "reject" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function decide(decision: "approve" | "reject") {
    if (!reason.trim()) {
      setError("Record why this decision is justified.");
      return;
    }
    setPending(decision);
    setError(null);
    try {
      const response = await adminFetch(
        `/api/admin/event-sources/${encodeURIComponent(source.feed.id)}`,
        {
          method: "POST",
          body: JSON.stringify({ decision, reason: reason.trim() }),
        },
      );
      if (!response.ok) {
        throw new Error("The source could not be reviewed.");
      }
      onReviewed();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setPending(null);
    }
  }

  return (
    <li className="border-b border-line py-4">
      <h3 className="font-medium text-ink">{source.feed.organization}</h3>
      <p className="mt-1 text-meta text-ink-3">
        {READER_LABEL[source.feed.format]} ·{" "}
        {source.previewEventCount === null
          ? "events counted at refresh"
          : `${source.previewEventCount} upcoming events at submission`}{" "}
        · {source.createdAt.slice(0, 10)}
      </p>
      <p className="mt-3 text-body leading-body text-ink-2">
        {source.detectedVia}
      </p>
      <ul className="mt-2 grid gap-1 text-body">
        <li>
          Submitted:{" "}
          <a
            className="underline underline-offset-4"
            href={source.submittedUrl}
            target="_blank"
            rel="noreferrer"
          >
            {source.submittedUrl}
          </a>
        </li>
        {source.feed.url !== source.submittedUrl ? (
          <li>Reads: {source.feed.url}</li>
        ) : null}
        <li className="text-ink-3">
          Allowed hosts: {source.feed.allowedHosts.join(", ")}
        </li>
        <li className="text-ink-3">
          {source.screening === null
            ? "Jev screening unavailable at submission"
            : `Jev screening: public event listing ${percent(source.screening.publicCalendar)} · Western New York ${percent(source.screening.westernNewYork)} · spam ${percent(source.screening.spam)}`}
        </li>
      </ul>
      <Field.Root className="mt-3 max-w-(--page-measure)">
        <Field.Label>Review reason</Field.Label>
        <Textarea
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          rows={2}
          maxLength={1_000}
          placeholder="What you checked and why"
        />
      </Field.Root>
      {error ? (
        <p className="mt-3 text-body text-error-ink" role="alert">
          {error}
        </p>
      ) : null}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          type="button"
          status={pending === "approve" ? "pending" : undefined}
          disabled={pending !== null}
          onClick={() => void decide("approve")}
        >
          Approve source
        </Button>
        <Button
          type="button"
          variant="secondary"
          status={pending === "reject" ? "pending" : undefined}
          disabled={pending !== null}
          onClick={() => void decide("reject")}
        >
          Reject
        </Button>
      </div>
    </li>
  );
}

/**
 * Organizer-submitted sources awaiting review, and one-off events. Both are
 * stored in Firestore and published by the next daily events refresh.
 */
export function EventsTab() {
  const [sources, setSources] = useState<EventSourceSubmission[]>([]);
  const [events, setEvents] = useState<EventSourceRecord[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [editing, setEditing] = useState<EventSourceRecord | "new" | null>(
    null,
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [removing, setRemoving] = useState<EventSourceRecord | null>(null);

  const load = useCallback(async () => {
    try {
      const [sourcesResponse, eventsResponse] = await Promise.all([
        adminFetch("/api/admin/event-sources"),
        adminFetch("/api/admin/events"),
      ]);
      if (!sourcesResponse.ok || !eventsResponse.ok) {
        throw new Error("load failed");
      }
      setSources(sourcesSchema.parse(await sourcesResponse.json()).sources);
      setEvents(eventsSchema.parse(await eventsResponse.json()).events);
      setState("ready");
    } catch {
      setState("error");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function save(record: EventSourceRecord) {
    const response = await adminFetch("/api/admin/events", {
      method: "POST",
      body: JSON.stringify(record),
    });
    if (!response.ok) {
      const parsed = saveErrorSchema.safeParse(
        await response.json().catch(() => null),
      );
      return parsed.success
        ? { form: parsed.data.error, ...parsed.data.fieldErrors }
        : { form: "The event could not be saved." };
    }
    setEditing(null);
    setNotice(
      `Saved ${record.name}. It is published by the next daily refresh.`,
    );
    await load();
    return null;
  }

  async function remove(record: EventSourceRecord) {
    const response = await adminFetch(
      `/api/admin/events/${encodeURIComponent(record.id)}`,
      { method: "DELETE" },
    );
    setNotice(
      response.ok
        ? `Removed ${record.name}. It leaves the site at the next refresh.`
        : "The event could not be removed.",
    );
    await load();
  }

  if (state === "loading") {
    return <AdminStatus kind="loading">Loading events…</AdminStatus>;
  }
  if (state === "error") {
    return (
      <AdminStatus kind="error" onRetry={() => void load()}>
        Could not load events. No review decision was made.
      </AdminStatus>
    );
  }

  return (
    <>
      <InboxQueue onApproved={() => void load()} />
      <AdminSection
        id="event-sources-heading"
        title="Sources to review"
        count={sources.length}
        note="Organizers submit these from their organization page. Approved sources are read by every daily refresh."
      >
        {sources.length > 0 ? (
          <ul className="border-t border-line">
            {sources.map((source) => (
              <SourceRow
                key={source.feed.id}
                source={source}
                onReviewed={() => void load()}
              />
            ))}
          </ul>
        ) : (
          <AdminStatus kind="empty">No sources waiting for review.</AdminStatus>
        )}
      </AdminSection>

      <AdminSection
        id="admin-events-heading"
        title="One-off events"
        count={events.length}
        note="For events with no feed or page to read."
        aside={
          editing === null ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setEditing("new")}
            >
              Add an event
            </Button>
          ) : null
        }
      >
        {notice ? (
          <p className="mb-3 text-body text-ink-2" role="status">
            {notice}
          </p>
        ) : null}
        {editing !== null ? (
          <div className="mb-6 max-w-4xl border-y border-line py-6">
            <AdminEventForm
              key={editing === "new" ? "new" : editing.id}
              initial={editing === "new" ? null : editing}
              onSave={save}
              onCancel={() => setEditing(null)}
            />
          </div>
        ) : null}
        {events.length > 0 ? (
          <ul className="border-t border-line">
            {events.map((record) => (
              <li
                key={record.id}
                className="flex items-center justify-between gap-3 border-b border-line py-2"
              >
                <div className="min-w-0">
                  <p className="font-medium text-ink">{record.name}</p>
                  <p className="text-meta text-ink-3">
                    {record.dateOrCadence} · {record.host}
                  </p>
                </div>
                <div className="flex shrink-0 gap-3">
                  <Button
                    variant="link"
                    size="sm"
                    onClick={() => setEditing(record)}
                  >
                    Edit
                  </Button>
                  <Button
                    variant="link"
                    size="sm"
                    className="text-error-ink hover:text-error-ink"
                    onClick={() => setRemoving(record)}
                  >
                    Remove
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <AdminStatus kind="empty">No one-off events.</AdminStatus>
        )}
      </AdminSection>
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => {
          if (!open) {
            setRemoving(null);
          }
        }}
        title={`Remove ${removing?.name ?? "this event"}?`}
        description="It leaves the site at the next daily refresh."
        confirmLabel="Remove event"
        destructive
        onConfirm={() => {
          if (removing) {
            void remove(removing);
          }
          setRemoving(null);
        }}
      />
    </>
  );
}
