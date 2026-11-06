"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

import { CohortChoice } from "./CohortWorkPanel";
import type { CohortPrivateMeetingProjectionV1 } from "./projections";
import type { SessionPublication } from "./sessionPublication";

import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { clientRequest } from "@/lib/http/clientRequest";

export function CohortSessions({
  cohortId,
  revision,
  meetings,
  canManage,
  canPublish,
  requests,
  onChanged,
}: {
  cohortId: string;
  revision: number;
  meetings: readonly CohortPrivateMeetingProjectionV1[];
  canManage: boolean;
  canPublish: boolean;
  requests: Array<{ id: string; spaceId: string; state: string }>;
  onChanged: () => Promise<void>;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [publications, setPublications] = useState<SessionPublication[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [description, setDescription] = useState("");
  const [url, setUrl] = useState("");
  const [requestId, setRequestId] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const loadPublications = useCallback(async () => {
    try {
      const result = await clientRequest<{ data: SessionPublication[] }>(
        `/api/manage/cohorts/${cohortId}/sessions`,
      );
      setPublications(result.data);
    } catch {
      setNotice(
        "Could not check publication status. Refresh before publishing changes.",
      );
    }
  }, [cohortId]);
  useEffect(() => {
    void loadPublications();
  }, [loadPublications, revision]);
  async function action(
    path: string,
    method: string,
    body: Record<string, string | number | boolean | null>,
  ) {
    setPending(true);
    setNotice(null);
    try {
      await clientRequest(path, { method, body: JSON.stringify(body) });
      await onChanged();
      await loadPublications();
      setNotice("Session updated.");
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Unable to update this session.",
      );
    } finally {
      setPending(false);
    }
  }
  async function publish(event: FormEvent) {
    event.preventDefault();
    const request = requests.find((item) => item.id === requestId);
    await action(`/api/manage/cohorts/${cohortId}/sessions`, "POST", {
      meetingId: selected,
      description,
      registrationUrl: url,
      spaceId: request?.spaceId ?? null,
      spaceRequestId: request?.id ?? null,
    });
  }
  return (
    <section className="my-8" aria-labelledby="cohort-sessions-heading">
      <h2 id="cohort-sessions-heading" className="text-2xl font-semibold">
        Sessions
      </h2>
      {notice ? <Alert className="mt-4">{notice}</Alert> : null}
      <ul className="mt-4 divide-y divide-border">
        {[...meetings]
          .sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt))
          .map((meeting) => (
            <li key={meeting.id} className="py-5">
              <h3 className="text-lg font-semibold">{meeting.title}</h3>
              <p className="mt-2 text-sm text-foreground-secondary">
                {new Date(meeting.startsAt).toLocaleString()} · {meeting.status}{" "}
                ·{" "}
                {publications.some((item) => item.meetingId === meeting.id)
                  ? "Public announcement"
                  : "Private session"}
              </p>
              {meeting.agenda ? (
                <p className="mt-3 whitespace-pre-wrap">{meeting.agenda}</p>
              ) : null}
              {meeting.location ? (
                <p className="mt-2">{meeting.location}</p>
              ) : null}
              {canManage ? (
                <>
                  <Button
                    variant="link"
                    className="mt-3"
                    onClick={() =>
                      setEditing(editing === meeting.id ? null : meeting.id)
                    }
                  >
                    {editing === meeting.id ? "Cancel editing" : "Edit session"}
                  </Button>
                  {editing === meeting.id ? (
                    <SessionEditor
                      key={meeting.id}
                      cohortId={cohortId}
                      revision={revision}
                      meeting={meeting}
                      onSaved={async () => {
                        await onChanged();
                        setEditing(null);
                      }}
                    />
                  ) : null}
                </>
              ) : null}
              {canManage && meeting.status === "scheduled" ? (
                <div className="mt-3 flex flex-wrap gap-3">
                  <Button
                    variant="secondary"
                    disabled={pending}
                    onClick={() =>
                      void action(
                        `/api/manage/cohorts/${cohortId}/meetings/${meeting.id}`,
                        "PATCH",
                        {
                          schemaVersion: 1,
                          expectedRevision: revision,
                          status: "completed",
                        },
                      )
                    }
                  >
                    Mark completed
                  </Button>
                  <Button
                    variant="link"
                    disabled={pending}
                    onClick={() =>
                      void action(
                        `/api/manage/cohorts/${cohortId}/meetings/${meeting.id}`,
                        "PATCH",
                        {
                          schemaVersion: 1,
                          expectedRevision: revision,
                          status: "cancelled",
                        },
                      )
                    }
                  >
                    Cancel session
                  </Button>
                </div>
              ) : null}
              {canPublish && meeting.status === "scheduled" ? (
                <div className="mt-3 flex flex-wrap gap-3">
                  <Button
                    variant="secondary"
                    onClick={() => {
                      const publication = publications.find(
                        (item) => item.meetingId === meeting.id,
                      );
                      setDescription(publication?.description ?? "");
                      setUrl(publication?.registrationUrl ?? "");
                      setRequestId(publication?.spaceRequestId ?? "");
                      setSelected(selected === meeting.id ? null : meeting.id);
                    }}
                  >
                    Publish session details
                  </Button>
                  <Button
                    variant="link"
                    disabled={pending}
                    onClick={() =>
                      void action(
                        `/api/manage/cohorts/${cohortId}/sessions`,
                        "DELETE",
                        { meetingId: meeting.id },
                      )
                    }
                  >
                    Withdraw public session
                  </Button>
                </div>
              ) : null}
              {selected === meeting.id ? (
                <form
                  onSubmit={(event) => void publish(event)}
                  className="mt-6 grid max-w-2xl gap-4"
                >
                  <p>
                    The session title and time become public alongside the
                    description below. Private agenda, location text, and
                    meeting links stay inside this group. Publish the cohort
                    summary first.
                  </p>
                  <Field.Root>
                    <Field.Label>
                      Public description and who can attend
                    </Field.Label>
                    <Textarea
                      value={description}
                      onChange={(event) => setDescription(event.target.value)}
                      maxLength={2000}
                      rows={3}
                      required
                    />
                  </Field.Root>
                  <Field.Root>
                    <Field.Label>Public registration page</Field.Label>
                    <Input
                      type="url"
                      value={url}
                      onChange={(event) => setUrl(event.target.value)}
                      required
                    />
                    <Field.Description>
                      Use a registration page, not your private meeting link.
                    </Field.Description>
                  </Field.Root>
                  <CohortChoice
                    label="Approved Space request"
                    value={requestId}
                    onChange={setRequestId}
                    items={{
                      "": "Do not publish a Space",
                      ...Object.fromEntries(
                        requests
                          .filter((request) => request.state === "accepted")
                          .map((request) => [request.id, request.spaceId]),
                      ),
                    }}
                  />
                  <Button
                    type="submit"
                    status={pending ? "pending" : undefined}
                  >
                    Publish this session
                  </Button>
                </form>
              ) : null}
            </li>
          ))}
      </ul>
      {!meetings.length ? (
        <p className="mt-3 text-foreground-secondary">
          Scheduled and past sessions will stay here.
        </p>
      ) : null}
    </section>
  );
}

function SessionEditor({
  cohortId,
  revision,
  meeting,
  onSaved,
}: {
  cohortId: string;
  revision: number;
  meeting: CohortPrivateMeetingProjectionV1;
  onSaved: () => Promise<void>;
}) {
  const localTime = (value: string) => {
    const date = new Date(value);
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  };
  const [title, setTitle] = useState(meeting.title);
  const [startsAt, setStartsAt] = useState(localTime(meeting.startsAt));
  const [endsAt, setEndsAt] = useState(localTime(meeting.endsAt));
  const [location, setLocation] = useState(meeting.location ?? "");
  const [agenda, setAgenda] = useState(meeting.agenda ?? "");
  const [url, setUrl] = useState(meeting.meetingUrl ?? "");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function save(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      await clientRequest(
        `/api/manage/cohorts/${cohortId}/meetings/${meeting.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            schemaVersion: 1,
            expectedRevision: revision,
            title,
            startsAt: new Date(startsAt).toISOString(),
            endsAt: new Date(endsAt).toISOString(),
            location: location.trim() || null,
            agenda: agenda.trim() || null,
            meetingUrl: url.trim() || null,
          }),
        },
      );
      await onSaved();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to save changes.",
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <form
      className="mt-4 grid max-w-2xl gap-4"
      onSubmit={(event) => void save(event)}
    >
      <p className="text-sm">
        Changing the title, time, or location withdraws the public announcement.
        A convener can review and publish the updated session afterward.
      </p>
      <Field.Root>
        <Field.Label>Session name</Field.Label>
        <Input
          required
          maxLength={200}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      </Field.Root>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field.Root>
          <Field.Label>Starts</Field.Label>
          <Input
            required
            type="datetime-local"
            value={startsAt}
            onChange={(event) => setStartsAt(event.target.value)}
          />
        </Field.Root>
        <Field.Root>
          <Field.Label>Ends</Field.Label>
          <Input
            required
            type="datetime-local"
            value={endsAt}
            onChange={(event) => setEndsAt(event.target.value)}
          />
        </Field.Root>
      </div>
      <Field.Root>
        <Field.Label>Private location</Field.Label>
        <Input
          required={meeting.provider === "in-person"}
          value={location}
          onChange={(event) => setLocation(event.target.value)}
        />
      </Field.Root>
      <Field.Root>
        <Field.Label>Private agenda</Field.Label>
        <Textarea
          value={agenda}
          maxLength={2000}
          rows={3}
          onChange={(event) => setAgenda(event.target.value)}
        />
      </Field.Root>
      <Field.Root>
        <Field.Label>Private meeting link</Field.Label>
        <Input
          type="url"
          required={meeting.provider === "external"}
          value={url}
          onChange={(event) => setUrl(event.target.value)}
        />
      </Field.Root>
      {error ? <Alert variant="destructive">{error}</Alert> : null}
      <Button type="submit" status={pending ? "pending" : undefined}>
        Save session changes
      </Button>
    </form>
  );
}
