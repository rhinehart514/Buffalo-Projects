"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";

import workbench from "../Workbench.module.css";

import { COHORT_CREATION_ENABLED } from "@/cohorts/release";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { PageHeader, PageShell, Surface } from "@/components/ui/Surface";
import { Textarea } from "@/components/ui/Textarea";
import { getIdToken } from "@/lib/http/getIdToken";

interface CohortListItem {
  cohort: {
    id: string;
    name: string;
    lifecycle: string;
    purpose: string | null;
    cadence: string | null;
    nextMeeting: { startsAt: string; endsAt: string } | null;
  };
  role: string;
}

async function authorizedFetch(
  input: RequestInfo | URL,
  init: RequestInit = {},
) {
  const token = await getIdToken();
  if (!token) {
    throw new Error("Sign in to manage Cohorts.");
  }
  return fetch(input, {
    ...init,
    headers: {
      ...(init.headers ?? {}),
      Authorization: `Bearer ${token}`,
      "content-type": "application/json",
    },
  });
}

function formatMeeting(value: string): string {
  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

function titleCase(value: string): string {
  return value
    .replaceAll("-", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function CohortManagementList() {
  const [cohorts, setCohorts] = useState<CohortListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [requestedSpaceId, setRequestedSpaceId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [purpose, setPurpose] = useState("");
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await authorizedFetch("/api/manage/cohorts");
      if (!response.ok) {
        throw new Error("Unable to load your Cohorts.");
      }
      const payload = (await response.json()) as { data?: CohortListItem[] };
      setCohorts(payload.data ?? []);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to load Cohorts.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setShowCreate(
      new URLSearchParams(window.location.search).get("create") === "1",
    );
    setRequestedSpaceId(
      new URLSearchParams(window.location.search).get("space"),
    );
    void load();
  }, [load]);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) {
      return;
    }
    setCreating(true);
    setError(null);
    try {
      const response = await authorizedFetch("/api/manage/cohorts", {
        method: "POST",
        body: JSON.stringify({
          schemaVersion: 1,
          name: name.trim(),
          slug: null,
          visibility: "private",
          convenerOrganizationId: null,
          purpose: purpose.trim() || null,
          cadence: null,
        }),
      });
      if (!response.ok) {
        throw new Error("Unable to create this Cohort.");
      }
      const payload = (await response.json()) as { data?: { id?: string } };
      if (payload.data?.id) {
        window.location.assign(
          `/manage/cohorts/${payload.data.id}${requestedSpaceId ? `?space=${encodeURIComponent(requestedSpaceId)}` : ""}`,
        );
        return;
      }
      await load();
      setShowCreate(false);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to create Cohort.",
      );
    } finally {
      setCreating(false);
    }
  }

  if (loading) {
    return (
      <PageShell contentClassName={workbench["content"]} aria-busy="true">
        <PageHeader
          eyebrow="Management · Cohorts"
          title="Loading your Cohorts."
          description="Checking your current, revocable access."
        />
        <div role="status" className="space-y-3">
          <span className="sr-only">Loading Cohorts…</span>
          {[0, 1].map((item) => (
            <Skeleton
              key={item}
              className="h-32 rounded-card border border-border"
            />
          ))}
        </div>
      </PageShell>
    );
  }

  if (error && cohorts.length === 0) {
    return (
      <PageShell contentClassName={workbench["content"]}>
        <EmptyState
          variant="error"
          title="Could not load your Cohorts"
          description="Nothing changed. Your Cohort access remains private."
          action={<Button onClick={() => void load()}>Retry</Button>}
        />
      </PageShell>
    );
  }

  return (
    <PageShell
      contentClassName={workbench["content"]}
      header={
        <PageHeader
          eyebrow="Management · Cohorts"
          title={
            requestedSpaceId
              ? "Which group is coming?"
              : "Keep the group going."
          }
          description={
            requestedSpaceId
              ? "Choose a Cohort you convene to prepare its Space request."
              : "Return to your people and the next meeting. Each Cohort has its own private room, invitations, and meeting plans."
          }
          actions={
            COHORT_CREATION_ENABLED ? (
              <Button
                variant={showCreate ? "ghost" : "primary"}
                onClick={() => setShowCreate((open) => !open)}
              >
                {showCreate ? "Cancel" : "Start a Cohort"}
              </Button>
            ) : undefined
          }
        />
      }
    >
      {error ? <Alert variant="destructive">{error}</Alert> : null}

      {COHORT_CREATION_ENABLED && showCreate ? (
        <Surface
          as="form"
          onSubmit={(event) => void create(event)}
          className="mb-10 max-w-2xl"
          padding="xl"
        >
          <h2 className="text-lg font-semibold">Start privately</h2>
          <p className="mt-2 text-sm leading-6 text-foreground-secondary">
            Give the group enough context to continue. You can invite people and
            set the first meeting inside the room.
          </p>
          <div className="mt-6 grid gap-5">
            <Field.Root>
              <Field.Label>Cohort name</Field.Label>
              <Input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="A useful working name"
                required
              />
            </Field.Root>
            <Field.Root>
              <Field.Label>Why continue together?</Field.Label>
              <Textarea
                value={purpose}
                onChange={(event) => setPurpose(event.target.value)}
                rows={4}
              />
              <Field.Description>
                Optional. A shared question, practice, or responsibility.
              </Field.Description>
            </Field.Root>
          </div>
          <Button
            type="submit"
            className="mt-6"
            status={creating ? "pending" : undefined}
            disabled={!name.trim()}
          >
            Create private Cohort
          </Button>
        </Surface>
      ) : null}

      <section aria-labelledby="cohort-list-heading">
        <div className="flex items-baseline justify-between gap-4 border-b border-border pb-3">
          <div>
            <h2 id="cohort-list-heading" className="text-base font-semibold">
              Your Cohorts
            </h2>
            <p className="mt-1 text-sm text-foreground-secondary">
              Groups you convene and groups you participate in.
            </p>
          </div>
          <Button variant="link" size="sm" onClick={() => void load()}>
            Refresh
          </Button>
        </div>

        {cohorts.length === 0 ? (
          <EmptyState
            className="mt-8"
            title="No Cohorts yet"
            description="Your groups will appear here when you accept an invitation."
            action={
              COHORT_CREATION_ENABLED ? (
                <Button onClick={() => setShowCreate(true)}>
                  Start a Cohort
                </Button>
              ) : undefined
            }
          />
        ) : (
          <ul className="divide-y divide-border">
            {cohorts.map(({ cohort, role }) => (
              <li key={cohort.id}>
                <Link
                  href={`/manage/cohorts/${cohort.id}${requestedSpaceId ? `?space=${encodeURIComponent(requestedSpaceId)}` : ""}`}
                  className="group grid gap-5 rounded-xl px-4 py-6 outline-none transition-colors hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none sm:grid-cols-[1fr_auto] sm:items-center"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-3">
                      <h3 className="text-lg font-semibold group-hover:text-success">
                        {cohort.name}
                      </h3>
                      <span className="text-xs text-foreground-tertiary">
                        {titleCase(role)}
                      </span>
                    </div>
                    <p className="mt-2 max-w-2xl text-sm leading-6 text-foreground-secondary">
                      {cohort.purpose ?? "No shared purpose written yet."}
                    </p>
                    {cohort.cadence ? (
                      <p className="mt-2 text-xs text-foreground-tertiary">
                        Rhythm: {cohort.cadence}
                      </p>
                    ) : null}
                  </div>
                  <div className="sm:text-right">
                    <p className="eyebrow-strong">
                      {requestedSpaceId ? "Your role" : "Next"}
                    </p>
                    <p className="mt-1 text-sm font-medium text-foreground">
                      {requestedSpaceId
                        ? titleCase(role)
                        : cohort.nextMeeting
                          ? formatMeeting(cohort.nextMeeting.startsAt)
                          : role === "participant"
                            ? "No meeting scheduled"
                            : "Set the next meeting"}
                    </p>
                    <p className="mt-2 text-xs text-success">
                      {requestedSpaceId && role === "convener"
                        ? "Prepare Space request →"
                        : "Open room →"}
                    </p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </PageShell>
  );
}
