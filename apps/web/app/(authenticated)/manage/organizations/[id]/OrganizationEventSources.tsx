"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { z } from "zod";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import {
  EventSourcePreviewSchema,
  EventSourceSubmissionSchema,
  type EventSourcePreview,
  type EventSourcePreviewCommand,
  type EventSourceSubmission,
  type EventSourceSubmitCommand,
} from "@/events/sourceContracts";
import { getIdToken } from "@/lib/http/getIdToken";

interface Props {
  readonly organizationId: string;
  readonly canSubmit: boolean;
}

const errorSchema = z.object({ error: z.string() });
const listSchema = z.object({ sources: z.array(EventSourceSubmissionSchema) });
const previewResponseSchema = z.object({ preview: EventSourcePreviewSchema });
const submitResponseSchema = z.object({ source: EventSourceSubmissionSchema });

const READER_LABEL: Record<EventSourcePreview["format"], string> = {
  ics: "Calendar feed",
  squarespace: "Squarespace events page",
  jsonld: "Event data on the page",
  tribe: "The Events Calendar on WordPress",
  libcal: "LibCal calendar",
  sheas: "Shea's performances list",
  page: "AI reading of the page",
};

const STATUS_LABEL: Record<EventSourceSubmission["status"], string> = {
  pending: "Waiting for review",
  approved: "Approved",
  rejected: "Not approved",
};

const EVIDENCE_LABEL = {
  name: "Name",
  date: "Date",
  startTime: "Start",
  endTime: "End",
  venue: "Venue",
  url: "Link",
} as const;

async function request<T>(
  organizationId: string,
  path: string,
  schema: z.ZodType<T>,
  body?: EventSourcePreviewCommand | EventSourceSubmitCommand,
): Promise<T> {
  const token = await getIdToken();
  if (!token) {
    throw new Error("Sign in again to continue.");
  }
  const response = await fetch(
    `/api/manage/organizations/${encodeURIComponent(organizationId)}/event-sources${path}`,
    {
      method: body ? "POST" : "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
    },
  );
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const parsed = errorSchema.safeParse(payload);
    throw new Error(
      parsed.success ? parsed.data.error : "Couldn’t complete this. Try again.",
    );
  }
  return schema.parse(payload);
}

function PreviewEvents({ preview }: { preview: EventSourcePreview }) {
  const count = preview.events.length;
  const skipped = [
    preview.pastCount ? `${preview.pastCount} past` : null,
    preview.cancelledCount ? `${preview.cancelledCount} cancelled` : null,
    preview.outOfScopeCount
      ? `${preview.outOfScopeCount} outside Western New York`
      : null,
  ].filter(Boolean);
  return (
    <div className="grid gap-4">
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-foreground-tertiary">
          {READER_LABEL[preview.format]}
        </p>
        <h3 className="mt-1 text-base font-semibold text-foreground">
          {preview.aiUnavailable
            ? "This page needs AI reading"
            : `We found ${count} upcoming ${count === 1 ? "event" : "events"}`}
        </h3>
        <p className="mt-1 text-sm leading-6 text-foreground-secondary">
          {preview.detectedVia}
          {skipped.length > 0 ? ` Skipped ${skipped.join(", ")}.` : ""}
        </p>
        {preview.aiUnavailable ? (
          <p className="mt-2 text-sm leading-6 text-foreground-secondary">
            AI page reading isn’t configured here, so we can’t show events yet.
            You can still submit the link; it is read once AI is available.
          </p>
        ) : null}
      </div>
      {count > 0 ? (
        <ul className="divide-y divide-border border-y border-border">
          {preview.events.slice(0, 25).map(({ record, evidence }) => (
            <li key={record.id} className="py-3">
              <p className="font-medium text-foreground">{record.name}</p>
              <p className="text-sm text-foreground-secondary">
                {record.dateOrCadence}
                {record.venue ? ` · ${record.venue}` : ""}
              </p>
              {evidence ? (
                <dl className="mt-2 grid gap-1 text-xs text-foreground-tertiary">
                  {(
                    Object.keys(
                      EVIDENCE_LABEL,
                    ) as (keyof typeof EVIDENCE_LABEL)[]
                  )
                    .filter((key) => evidence[key])
                    .map((key) => (
                      <div key={key} className="flex gap-2">
                        <dt className="w-12 shrink-0">{EVIDENCE_LABEL[key]}</dt>
                        <dd>
                          Page says “
                          <span className="italic">{evidence[key]}</span>”
                        </dd>
                      </div>
                    ))}
                </dl>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {preview.rejected.length > 0 ? (
        <details className="text-sm text-foreground-secondary">
          <summary>{preview.rejected.length} not used, with the reason</summary>
          <ul className="mt-2 list-disc pl-5">
            {preview.rejected.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}

/**
 * An organizer points us at their events page or calendar. We pick the most
 * structured reader it supports, show exactly what it would publish, and an
 * admin approves the source before the daily refresh reads it.
 */
export function OrganizationEventSources({ organizationId, canSubmit }: Props) {
  const [sources, setSources] = useState<EventSourceSubmission[]>([]);
  const [url, setUrl] = useState("");
  const [type, setType] = useState("");
  const [audience, setAudience] = useState("");
  const [preview, setPreview] = useState<EventSourcePreview | null>(null);
  const [pending, setPending] = useState<"preview" | "submit" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const body = await request(organizationId, "", listSchema);
      setSources(body.sources);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    }
  }, [organizationId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function check(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending("preview");
    setError(null);
    setNotice(null);
    setPreview(null);
    try {
      const body = await request(
        organizationId,
        "/preview",
        previewResponseSchema,
        { url: url.trim() },
      );
      setPreview(body.preview);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setPending(null);
    }
  }

  async function submit() {
    setPending("submit");
    setError(null);
    try {
      const body = await request(organizationId, "", submitResponseSchema, {
        url: url.trim(),
        type: type.trim(),
        audience: audience.trim(),
      });
      setSources((current) => [
        ...current.filter((item) => item.feed.id !== body.source.feed.id),
        body.source,
      ]);
      setPreview(null);
      setUrl("");
      setType("");
      setAudience("");
      setNotice(
        "Submitted. An admin reviews new sources; once approved, events update every morning.",
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setPending(null);
    }
  }

  return (
    <Card variant="panel" padding="lg">
      <p className="eyebrow-strong">Events</p>
      <h2 className="mt-2 text-xl font-semibold text-foreground">
        Event sources
      </h2>
      <p className="mt-1 max-w-2xl text-sm leading-6 text-foreground-secondary">
        Share the page or calendar where you list events. We use your calendar
        feed or the page’s event data when it has them, and otherwise read the
        page with AI, quoting the text behind every detail.
      </p>

      {sources.length > 0 ? (
        <ul className="mt-5 divide-y divide-border border-y border-border">
          {sources.map((source) => (
            <li
              key={source.feed.id}
              className="flex flex-wrap items-start justify-between gap-3 py-3"
            >
              <div className="min-w-0">
                <p className="truncate text-sm text-foreground">
                  {source.submittedUrl}
                </p>
                <p className="text-xs text-foreground-tertiary">
                  {READER_LABEL[source.feed.format]}
                  {source.reviewReason ? ` · ${source.reviewReason}` : ""}
                </p>
              </div>
              <span className="text-xs font-medium uppercase tracking-wide text-foreground-secondary">
                {STATUS_LABEL[source.status]}
              </span>
            </li>
          ))}
        </ul>
      ) : null}

      {canSubmit ? (
        <form
          className="mt-6 grid gap-4"
          onSubmit={(event) => void check(event)}
        >
          <Field.Root>
            <Field.Label>Events page or calendar link</Field.Label>
            <Input
              type="url"
              value={url}
              onChange={(event) => {
                setUrl(event.target.value);
                setPreview(null);
              }}
              required
              placeholder="https://lu.ma/your-calendar"
            />
            <Field.Description>
              Luma, Meetup, any .ics feed, or your own events page.
            </Field.Description>
          </Field.Root>
          <div>
            <Button
              type="submit"
              variant="secondary"
              status={pending === "preview" ? "pending" : undefined}
              disabled={pending !== null || !url.trim()}
            >
              Check this link
            </Button>
          </div>
        </form>
      ) : null}

      {error ? (
        <p className="mt-4 text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="mt-4 text-sm text-foreground-secondary" role="status">
          {notice}
        </p>
      ) : null}

      {preview && canSubmit ? (
        <div className="mt-6 grid gap-5 border-t border-border pt-6">
          <PreviewEvents preview={preview} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field.Root>
              <Field.Label>What kind of events?</Field.Label>
              <Input
                value={type}
                onChange={(event) => setType(event.target.value)}
                maxLength={120}
                placeholder="founder meetup"
              />
            </Field.Root>
            <Field.Root>
              <Field.Label>Who are they for?</Field.Label>
              <Input
                value={audience}
                onChange={(event) => setAudience(event.target.value)}
                maxLength={240}
                placeholder="early-stage founders"
              />
            </Field.Root>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button
              type="button"
              status={pending === "submit" ? "pending" : undefined}
              disabled={pending !== null}
              onClick={() => void submit()}
            >
              Submit for review
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={pending !== null}
              onClick={() => setPreview(null)}
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : null}
    </Card>
  );
}
