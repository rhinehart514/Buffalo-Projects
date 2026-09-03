"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";

import { getIdToken } from "@/lib/getIdToken";

interface Capability {
  id: string;
  name: string;
  description: string;
}

interface SpaceRecord {
  id: string;
  slug: string;
  displayName: string;
  placeId: string;
  lifecycle: "draft" | "active" | "paused" | "closed";
  operatorOrganizationIds: string[];
  authoredDescription: string | null;
  canonicalWebsite: string | null;
  publicAccessSummary: string | null;
  publicCapabilities: Capability[];
  publicAvailability: { summary: string; timezone?: string } | null;
  cohortRequests: "closed" | "invited" | "open";
  allowedEmbedOrigins: string[];
  revision: number;
}

interface SpaceRequest {
  id: string;
  requestedStartsAt: string;
  requestedEndsAt: string;
  approximateGroupSize: number;
  purposeSummary: string;
  accessNeeds: string | null;
  equipmentNeeds: string | null;
  contact: string;
  status: string;
  updatedAt: string;
  operatorResponse: string | null;
  conditions: string | null;
}

interface ManagementPayload {
  space: SpaceRecord;
  role: string;
  publication: { ready: boolean; missing: string[]; reasons: string[] };
}

async function authorizedFetch(
  input: RequestInfo | URL,
  init: RequestInit = {},
) {
  const token = await getIdToken();
  if (!token) {
    throw new Error("Sign in to manage this Space.");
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

function responseMessage(status: number, fallback: string): string {
  if (status === 409) {
    return "Someone changed this Space. Reload before trying again.";
  }
  if (status === 401) {
    return "Sign in to manage this Space.";
  }
  if (status === 404) {
    return "This Space is unavailable or you do not manage it.";
  }
  return fallback;
}

export function SpaceManagementDetail({ spaceId }: { spaceId: string }) {
  const [data, setData] = useState<ManagementPayload | null>(null);
  const [requests, setRequests] = useState<SpaceRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [website, setWebsite] = useState("");
  const [access, setAccess] = useState("");
  const [requestMode, setRequestMode] =
    useState<SpaceRecord["cohortRequests"]>("closed");
  const [availability, setAvailability] = useState("");
  const [timezone, setTimezone] = useState("");
  const [capabilities, setCapabilities] = useState<Capability[]>([]);
  const [origins, setOrigins] = useState("");

  const apply = useCallback((payload: ManagementPayload) => {
    setData(payload);
    setName(payload.space.displayName);
    setDescription(payload.space.authoredDescription ?? "");
    setWebsite(payload.space.canonicalWebsite ?? "");
    setAccess(payload.space.publicAccessSummary ?? "");
    setRequestMode(payload.space.cohortRequests);
    setAvailability(payload.space.publicAvailability?.summary ?? "");
    setTimezone(payload.space.publicAvailability?.timezone ?? "");
    setCapabilities(
      payload.space.publicCapabilities.map(({ id, name, description }) => ({
        id,
        name,
        description,
      })),
    );
    setOrigins(payload.space.allowedEmbedOrigins.join("\n"));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setConflict(false);
    try {
      const [spaceResponse, requestsResponse] = await Promise.all([
        authorizedFetch(`/api/manage/spaces/${encodeURIComponent(spaceId)}`),
        authorizedFetch(
          `/api/manage/spaces/${encodeURIComponent(spaceId)}/requests`,
        ),
      ]);
      if (!spaceResponse.ok) {
        throw new Error(
          responseMessage(spaceResponse.status, "Unable to load this Space."),
        );
      }
      const payload = (await spaceResponse.json()) as ManagementPayload;
      apply(payload);
      setRequests(
        requestsResponse.ok
          ? ((await requestsResponse.json()) as { requests: SpaceRequest[] })
              .requests
          : [],
      );
    } catch (cause) {
      setData(null);
      setError(
        cause instanceof Error ? cause.message : "Unable to load this Space.",
      );
    } finally {
      setLoading(false);
    }
  }, [apply, spaceId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function command(path: string, body: object, failure: string) {
    const response = await authorizedFetch(path, {
      method: "POST",
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      if (response.status === 409) {
        setConflict(true);
      }
      throw new Error(responseMessage(response.status, failure));
    }
    await load();
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!data) {
      return;
    }
    setBusy("save");
    setError(null);
    setConflict(false);
    try {
      const parsedOrigins = origins
        .split(/\r?\n/u)
        .map((value) => value.trim())
        .filter(Boolean);
      const response = await authorizedFetch(
        `/api/manage/spaces/${encodeURIComponent(spaceId)}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            expectedRevision: data.space.revision,
            reason: "Operator updated the public Space record",
            displayName: name.trim(),
            authoredDescription: description.trim() || null,
            canonicalWebsite: website.trim() || null,
            publicAccessSummary: access.trim() || null,
            publicCapabilities: capabilities.filter(
              (item) =>
                item.id.trim() && item.name.trim() && item.description.trim(),
            ),
            publicAvailability: availability.trim()
              ? {
                  summary: availability.trim(),
                  ...(timezone.trim() ? { timezone: timezone.trim() } : {}),
                }
              : null,
            cohortRequests: requestMode,
            allowedEmbedOrigins: parsedOrigins,
          }),
        },
      );
      if (!response.ok) {
        if (response.status === 409) {
          setConflict(true);
        }
        throw new Error(
          responseMessage(response.status, "Unable to save these changes."),
        );
      }
      await load();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to save these changes.",
      );
    } finally {
      setBusy(null);
    }
  }

  async function changeLifecycle(action: "publish" | "withdraw") {
    if (!data) {
      return;
    }
    setBusy(action);
    setError(null);
    setConflict(false);
    try {
      await command(
        `/api/manage/spaces/${encodeURIComponent(spaceId)}/${action}`,
        {
          expectedRevision: data.space.revision,
          reason:
            action === "publish"
              ? "Operator published the Space"
              : "Operator withdrew the Space",
        },
        action === "publish"
          ? "This Space is not ready to publish."
          : "Unable to withdraw this Space.",
      );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to change publication.",
      );
    } finally {
      setBusy(null);
    }
  }

  async function decide(
    request: SpaceRequest,
    status: "accepted" | "declined",
  ) {
    if (!data) {
      return;
    }
    setBusy(request.id);
    setError(null);
    setConflict(false);
    try {
      const response = await authorizedFetch(
        `/api/manage/spaces/${encodeURIComponent(spaceId)}/requests/${encodeURIComponent(request.id)}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            expectedRevision: data.space.revision,
            expectedRequestUpdatedAt: request.updatedAt,
            reason: `Operator ${status} the request`,
            status,
          }),
        },
      );
      if (!response.ok) {
        if (response.status === 409) {
          setConflict(true);
        }
        throw new Error(
          responseMessage(response.status, "Unable to decide this request."),
        );
      }
      await load();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to decide this request.",
      );
    } finally {
      setBusy(null);
    }
  }

  if (loading) {
    return (
      <main className="mx-auto max-w-6xl px-6 py-12" aria-busy="true">
        <p className="text-sm text-foreground-secondary">
          Loading Space controls…
        </p>
      </main>
    );
  }
  if (!data) {
    return (
      <main className="mx-auto max-w-6xl px-6 py-12">
        <h1 className="text-3xl font-semibold">Space unavailable</h1>
        <p role="alert" className="mt-3 text-sm text-foreground-secondary">
          {error}
        </p>
        <Link href="/manage" className="mt-6 inline-block text-sm underline">
          Back to manage
        </Link>
      </main>
    );
  }

  const space = data.space;
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-12 lg:px-10">
      <header className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <Link
            href="/manage"
            className="text-sm text-foreground-secondary underline"
          >
            ← Manage
          </Link>
          <p className="mt-7 text-xs font-semibold uppercase tracking-[0.18em] text-foreground-secondary">
            {space.lifecycle} · {data.role} · revision {space.revision}
          </p>
          <h1 className="mt-2 text-4xl font-semibold tracking-tight">
            {space.displayName}
          </h1>
          <p className="mt-2 text-sm text-foreground-secondary">
            Place {space.placeId}. The operator controls access, rules,
            publication, and every public fact.
          </p>
        </div>
        {space.lifecycle === "active" ? (
          <Link
            href={`/spaces/${space.slug}`}
            className="rounded-lg border border-border px-4 py-2 text-sm font-medium"
          >
            View public Space
          </Link>
        ) : null}
      </header>

      {conflict ? (
        <section
          role="alert"
          className="rounded-xl border border-warning/40 bg-warning/10 p-4 text-sm"
        >
          <p>This copy is stale. Reload before making another decision.</p>
          <button
            type="button"
            onClick={() => void load()}
            className="mt-3 underline"
          >
            Reload current record
          </button>
        </section>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <section className="grid gap-5 rounded-2xl border border-border p-6 lg:grid-cols-[1fr_auto]">
        <div>
          <h2 className="text-lg font-semibold">Publication</h2>
          <p className="mt-2 text-sm text-foreground-secondary">
            {space.lifecycle === "active"
              ? "This operator-approved record is public."
              : data.publication.ready
                ? "The record passes the publication checks and can be published."
                : "The record stays private until the missing checks are resolved."}
          </p>
          {!data.publication.ready ? (
            <ul className="mt-3 list-disc pl-5 text-sm text-foreground-secondary">
              {data.publication.missing.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : null}
        </div>
        <div className="flex items-start gap-3">
          {space.lifecycle !== "active" ? (
            <button
              type="button"
              disabled={busy !== null || !data.publication.ready}
              onClick={() => void changeLifecycle("publish")}
              className="rounded-lg bg-foreground px-4 py-2 text-sm font-semibold text-background disabled:opacity-40"
            >
              {busy === "publish" ? "Publishing…" : "Publish"}
            </button>
          ) : (
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void changeLifecycle("withdraw")}
              className="rounded-lg border border-border px-4 py-2 text-sm font-semibold disabled:opacity-40"
            >
              {busy === "withdraw" ? "Withdrawing…" : "Withdraw"}
            </button>
          )}
        </div>
      </section>

      <form
        onSubmit={(event) => void save(event)}
        className="grid gap-6 lg:grid-cols-2"
      >
        <section className="rounded-2xl border border-border p-6">
          <h2 className="text-lg font-semibold">Public facts</h2>
          <label
            className="mt-5 block text-sm font-medium"
            htmlFor="space-name"
          >
            Name
          </label>
          <input
            id="space-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            className="mt-2 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
          <label
            className="mt-4 block text-sm font-medium"
            htmlFor="space-description"
          >
            Description
          </label>
          <textarea
            id="space-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            className="mt-2 min-h-24 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
          <label
            className="mt-4 block text-sm font-medium"
            htmlFor="space-website"
          >
            Operator website
          </label>
          <input
            id="space-website"
            type="url"
            value={website}
            onChange={(event) => setWebsite(event.target.value)}
            className="mt-2 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
          <label
            className="mt-4 block text-sm font-medium"
            htmlFor="space-access"
          >
            Access summary
          </label>
          <textarea
            id="space-access"
            value={access}
            onChange={(event) => setAccess(event.target.value)}
            className="mt-2 min-h-20 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
          <label
            className="mt-4 block text-sm font-medium"
            htmlFor="space-request-mode"
          >
            Cohort requests
          </label>
          <select
            id="space-request-mode"
            value={requestMode}
            onChange={(event) =>
              setRequestMode(
                event.target.value as SpaceRecord["cohortRequests"],
              )
            }
            className="mt-2 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          >
            <option value="closed">Closed</option>
            <option value="invited">Invited Cohorts only</option>
            <option value="open">Open</option>
          </select>
        </section>

        <section className="rounded-2xl border border-border p-6">
          <h2 className="text-lg font-semibold">
            Availability and capabilities
          </h2>
          <label
            className="mt-5 block text-sm font-medium"
            htmlFor="space-availability"
          >
            Availability summary
          </label>
          <textarea
            id="space-availability"
            value={availability}
            onChange={(event) => setAvailability(event.target.value)}
            className="mt-2 min-h-20 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
          <label
            className="mt-4 block text-sm font-medium"
            htmlFor="space-timezone"
          >
            Timezone
          </label>
          <input
            id="space-timezone"
            value={timezone}
            onChange={(event) => setTimezone(event.target.value)}
            placeholder="America/New_York"
            className="mt-2 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
          <div className="mt-6 flex items-center justify-between">
            <h3 className="text-sm font-semibold">Capabilities</h3>
            <button
              type="button"
              className="text-sm underline"
              onClick={() =>
                setCapabilities((items) => [
                  ...items,
                  {
                    id: `capability-${items.length + 1}`,
                    name: "",
                    description: "",
                  },
                ])
              }
            >
              Add capability
            </button>
          </div>
          {capabilities.length === 0 ? (
            <p className="mt-3 text-sm text-foreground-secondary">
              No public capabilities listed.
            </p>
          ) : (
            <div className="mt-3 space-y-4">
              {capabilities.map((item, index) => (
                <div
                  key={`${item.id}-${index}`}
                  className="rounded-lg border border-border p-3"
                >
                  <input
                    aria-label={`Capability ${index + 1} name`}
                    value={item.name}
                    placeholder="Name"
                    onChange={(event) =>
                      setCapabilities((items) =>
                        items.map((value, position) =>
                          position === index
                            ? { ...value, name: event.target.value }
                            : value,
                        ),
                      )
                    }
                    className="w-full bg-background text-sm font-medium"
                  />
                  <textarea
                    aria-label={`Capability ${index + 1} description`}
                    value={item.description}
                    placeholder="What the operator makes available"
                    onChange={(event) =>
                      setCapabilities((items) =>
                        items.map((value, position) =>
                          position === index
                            ? { ...value, description: event.target.value }
                            : value,
                        ),
                      )
                    }
                    className="mt-2 min-h-16 w-full bg-background text-sm"
                  />
                  <button
                    type="button"
                    className="mt-2 text-xs underline"
                    onClick={() =>
                      setCapabilities((items) =>
                        items.filter((_, position) => position !== index),
                      )
                    }
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-border p-6 lg:col-span-2">
          <h2 className="text-lg font-semibold">Embeddable Space controls</h2>
          <p className="mt-2 text-sm text-foreground-secondary">
            Only these exact HTTPS origins may embed the public Space
            projection. One origin per line. Empty means embedding is disabled.
          </p>
          <label
            className="mt-4 block text-sm font-medium"
            htmlFor="space-origins"
          >
            Allowed origins
          </label>
          <textarea
            id="space-origins"
            value={origins}
            onChange={(event) => setOrigins(event.target.value)}
            placeholder="https://operator.example"
            className="mt-2 min-h-24 w-full rounded-lg border border-border bg-background px-3 py-2 font-mono text-sm"
          />
          <button
            type="submit"
            disabled={busy !== null || !name.trim()}
            className="mt-5 rounded-lg bg-foreground px-4 py-2 text-sm font-semibold text-background disabled:opacity-40"
          >
            {busy === "save" ? "Saving…" : "Save operator controls"}
          </button>
        </section>
      </form>

      <section className="rounded-2xl border border-border p-6">
        <h2 className="text-lg font-semibold">Request inbox</h2>
        <p className="mt-2 text-sm text-foreground-secondary">
          Requests carry scheduling context only. The operator decides access.
        </p>
        {requests.length === 0 ? (
          <p className="mt-5 rounded-lg bg-foreground/5 p-4 text-sm text-foreground-secondary">
            No Space requests.
          </p>
        ) : (
          <ul className="mt-5 space-y-4">
            {requests.map((request) => (
              <li
                key={request.id}
                className="rounded-xl border border-border p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-medium">{request.purposeSummary}</p>
                    <p className="mt-1 text-sm text-foreground-secondary">
                      {new Date(request.requestedStartsAt).toLocaleString()} to{" "}
                      {new Date(request.requestedEndsAt).toLocaleString()} ·
                      about {request.approximateGroupSize} people
                    </p>
                    <p className="mt-2 text-sm">Contact: {request.contact}</p>
                  </div>
                  <span className="rounded-full bg-foreground/5 px-3 py-1 text-xs font-semibold uppercase">
                    {request.status}
                  </span>
                </div>
                {request.status === "requested" ? (
                  <div className="mt-4 flex gap-3">
                    <button
                      type="button"
                      disabled={busy !== null}
                      onClick={() => void decide(request, "accepted")}
                      className="rounded-lg bg-foreground px-3 py-2 text-sm font-semibold text-background disabled:opacity-40"
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      disabled={busy !== null}
                      onClick={() => void decide(request, "declined")}
                      className="rounded-lg border border-border px-3 py-2 text-sm font-semibold disabled:opacity-40"
                    >
                      Decline
                    </button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
