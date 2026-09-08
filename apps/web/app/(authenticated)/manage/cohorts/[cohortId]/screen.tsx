"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";

import workbench from "../../Workbench.module.css";

import { Alert } from "@/components/ui/Alert";
import { Button, ButtonLink } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { PageHeader, PageShell, Surface } from "@/components/ui/Surface";
import { Textarea } from "@/components/ui/Textarea";
import { getIdToken } from "@/lib/getIdToken";
import { cohortInvitationHref } from "@/lib/managedResourceRoutes";

type CohortRole = "convener" | "facilitator" | "participant";

interface CohortProjection {
  cohort: {
    id: string;
    name: string;
    lifecycle: string;
    purpose: string | null;
    cadence: string | null;
    revision: number;
    nextMeeting: { startsAt: string; endsAt: string } | null;
  };
  participants: Array<{
    id: string;
    role: CohortRole;
    status: string;
    publicDisplay: { enabled: boolean; name: string | null };
  }>;
  meetings: Array<{
    id: string;
    title: string;
    startsAt: string;
    endsAt: string;
    provider: string;
    meetingUrl: string | null;
    status: string;
  }>;
  spaceRequests: Array<{
    id: string;
    spaceId: string;
    state: string;
    purposeSummary: string;
    requestedWindow: { startsAt: string; endsAt: string };
    updatedAt: string;
  }>;
}

interface Invitation {
  id: string;
  invitedAddress: string;
  intendedRole: CohortRole;
  status: string;
  expiresAt: string;
}

interface CohortListItem {
  cohort: { id: string };
  role: CohortRole;
}

class CohortRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string | null,
  ) {
    super(message);
  }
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
      ...(init.body ? { "content-type": "application/json" } : {}),
    },
  });
}

async function readData<T>(response: Response, fallback: string): Promise<T> {
  const payload = (await response.json().catch(() => ({}))) as {
    data?: T;
    error?: string;
    code?: string;
  };
  if (!response.ok || payload.data === undefined) {
    throw new CohortRequestError(
      payload.error ?? fallback,
      response.status,
      payload.code ?? null,
    );
  }
  return payload.data;
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

function toLocalInput(date: Date): string {
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function initialMeetingTimes(): { startsAt: string; endsAt: string } {
  const startsAt = new Date();
  startsAt.setDate(startsAt.getDate() + 7);
  startsAt.setMinutes(0, 0, 0);
  const endsAt = new Date(startsAt.getTime() + 60 * 60_000);
  return { startsAt: toLocalInput(startsAt), endsAt: toLocalInput(endsAt) };
}

function titleCase(value: string): string {
  return value
    .replaceAll("-", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function CohortManagementDetail({ cohortId }: { cohortId: string }) {
  const [projection, setProjection] = useState<CohortProjection | null>(null);
  const [role, setRole] = useState<CohortRole>("participant");
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [state, setState] = useState<
    "loading" | "ready" | "unavailable" | "error"
  >("loading");
  const [notice, setNotice] = useState<{
    kind: "success" | "error" | "conflict";
    message: string;
  } | null>(null);
  const [name, setName] = useState("");
  const [purpose, setPurpose] = useState("");
  const [cadence, setCadence] = useState("");
  const [saving, setSaving] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showMeetingForm, setShowMeetingForm] = useState(false);
  const [meetingTitle, setMeetingTitle] = useState("Cohort meeting");
  const [meetingUrl, setMeetingUrl] = useState("");
  const [meetingTimes, setMeetingTimes] = useState(initialMeetingTimes);
  const [scheduling, setScheduling] = useState(false);
  const [inviteAddress, setInviteAddress] = useState("");
  const [inviteRole, setInviteRole] = useState<"participant" | "facilitator">(
    "participant",
  );
  const [inviteHref, setInviteHref] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);
  const [showSpaceForm, setShowSpaceForm] = useState(false);
  const [spaceId, setSpaceId] = useState("");
  const [linkedSpace, setLinkedSpace] = useState<{
    name: string;
    slug: string;
  } | null>(null);
  useEffect(() => {
    const requestedSpace = new URLSearchParams(window.location.search).get(
      "space",
    );
    if (!requestedSpace) {
      return;
    }
    setSpaceId(requestedSpace);
    setShowSpaceForm(true);
    const controller = new AbortController();
    void fetch(`/api/spaces/${encodeURIComponent(requestedSpace)}`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) {
          return;
        }
        // SAFETY: The successful same-origin Space handler returns its typed public
        // projection, whose displayName and slug fields are strings.
        const result = (await response.json()) as {
          space?: { displayName: string; slug: string };
        };
        if (result.space) {
          setLinkedSpace({
            name: result.space.displayName,
            slug: result.space.slug,
          });
        }
      })
      .catch(() => {
        /* The request endpoint checks the current Space state on submission. */
      });
    return () => controller.abort();
  }, []);
  const [spacePurpose, setSpacePurpose] = useState("");
  const [groupSize, setGroupSize] = useState("8");
  const [contactName, setContactName] = useState("");
  const [contactAddress, setContactAddress] = useState("");
  const [spaceTimes, setSpaceTimes] = useState(initialMeetingTimes);
  const [requestingSpace, setRequestingSpace] = useState(false);
  const [withdrawingRequestId, setWithdrawingRequestId] = useState<
    string | null
  >(null);
  const [exporting, setExporting] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const canEdit = role === "convener";
  const canInvite = role === "convener";
  const canManageMeetings = role === "convener" || role === "facilitator";
  const canRequestSpace = role === "convener";
  const requestFocused = useRef(false);
  useEffect(() => {
    if (
      state !== "ready" ||
      !linkedSpace ||
      !canRequestSpace ||
      requestFocused.current
    ) {
      return;
    }
    const heading = document.getElementById("space-heading");
    if (heading) {
      requestFocused.current = true;
      heading.focus({ preventScroll: true });
      heading.scrollIntoView({ block: "start" });
    }
  }, [state, linkedSpace, canRequestSpace]);

  const load = useCallback(
    async (quiet = false) => {
      if (!quiet) {
        setState("loading");
      }
      try {
        const [detailResponse, listResponse, spaceRequestsResponse] =
          await Promise.all([
            authorizedFetch(`/api/manage/cohorts/${cohortId}`),
            authorizedFetch("/api/manage/cohorts"),
            authorizedFetch(`/api/manage/cohorts/${cohortId}/space-requests`),
          ]);
        const [detail, list, authoritativeSpaceRequests] = await Promise.all([
          readData<CohortProjection>(
            detailResponse,
            "This Cohort is unavailable.",
          ),
          readData<CohortListItem[]>(
            listResponse,
            "Unable to confirm your Cohort access.",
          ),
          readData<CohortProjection["spaceRequests"]>(
            spaceRequestsResponse,
            "Unable to load Space requests.",
          ),
        ]);
        const currentRole = list.find(
          (item) => item.cohort.id === cohortId,
        )?.role;
        if (!currentRole) {
          throw new CohortRequestError(
            "This Cohort is unavailable.",
            404,
            null,
          );
        }
        let nextInvitations: Invitation[] = [];
        if (currentRole === "convener") {
          const invitationResponse = await authorizedFetch(
            `/api/manage/cohorts/${cohortId}/invitations`,
          );
          nextInvitations = await readData<Invitation[]>(
            invitationResponse,
            "Unable to load invitations.",
          );
        }
        setProjection({ ...detail, spaceRequests: authoritativeSpaceRequests });
        setRole(currentRole);
        setInvitations(nextInvitations);
        setName(detail.cohort.name);
        setPurpose(detail.cohort.purpose ?? "");
        setCadence(detail.cohort.cadence ?? "");
        setState("ready");
      } catch (cause) {
        if (cause instanceof CohortRequestError && cause.status === 404) {
          setState("unavailable");
        } else if (!quiet) {
          setState("error");
        } else {
          setNotice({
            kind: "error",
            message:
              cause instanceof Error
                ? cause.message
                : "Unable to refresh this Cohort.",
          });
        }
      }
    },
    [cohortId],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const nextMeeting = useMemo(() => {
    const upcoming = projection?.meetings
      .filter(
        (meeting) =>
          meeting.status === "scheduled" &&
          Date.parse(meeting.endsAt) > Date.now(),
      )
      .sort(
        (left, right) => Date.parse(left.startsAt) - Date.parse(right.startsAt),
      );
    return upcoming?.[0] ?? null;
  }, [projection]);

  function handleFailure(cause: unknown, fallback: string) {
    if (
      cause instanceof CohortRequestError &&
      (cause.status === 409 || cause.code === "revision-conflict")
    ) {
      setNotice({
        kind: "conflict",
        message:
          "Someone changed this Cohort first. Reload the latest version before trying again.",
      });
      return;
    }
    setNotice({
      kind: "error",
      message: cause instanceof Error ? cause.message : fallback,
    });
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!projection || !name.trim() || !canEdit) {
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      const response = await authorizedFetch(
        `/api/manage/cohorts/${cohortId}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            schemaVersion: 1,
            expectedRevision: projection.cohort.revision,
            requestId: globalThis.crypto.randomUUID(),
            name: name.trim(),
            purpose: purpose.trim() || null,
            cadence: cadence.trim() || null,
          }),
        },
      );
      await readData(response, "Unable to save Cohort changes.");
      await load(true);
      setNotice({ kind: "success", message: "Shared context saved." });
      setShowSettings(false);
    } catch (cause) {
      handleFailure(cause, "Unable to save changes.");
    } finally {
      setSaving(false);
    }
  }

  async function scheduleMeeting(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!projection || !canManageMeetings) {
      return;
    }
    setScheduling(true);
    setNotice(null);
    try {
      const response = await authorizedFetch(
        `/api/manage/cohorts/${cohortId}/meetings`,
        {
          method: "POST",
          body: JSON.stringify({
            schemaVersion: 1,
            expectedRevision: projection.cohort.revision,
            requestId: globalThis.crypto.randomUUID(),
            title: meetingTitle.trim(),
            startsAt: new Date(meetingTimes.startsAt).toISOString(),
            endsAt: new Date(meetingTimes.endsAt).toISOString(),
            provider: "external",
            meetingUrl: meetingUrl.trim() || null,
          }),
        },
      );
      await readData(response, "Unable to schedule this meeting.");
      await load(true);
      setNotice({
        kind: "success",
        message:
          "Meeting scheduled. Its link remains inside this private Cohort.",
      });
      setShowMeetingForm(false);
    } catch (cause) {
      handleFailure(cause, "Unable to schedule this meeting.");
    } finally {
      setScheduling(false);
    }
  }

  async function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!projection || !canInvite || !inviteAddress.trim()) {
      return;
    }
    setInviting(true);
    setInviteHref(null);
    setNotice(null);
    try {
      const response = await authorizedFetch(
        `/api/manage/cohorts/${cohortId}/invitations`,
        {
          method: "POST",
          body: JSON.stringify({
            schemaVersion: 1,
            expectedRevision: projection.cohort.revision,
            requestId: globalThis.crypto.randomUUID(),
            invitedAddress: inviteAddress.trim(),
            intendedRole: inviteRole,
            expiresAt: new Date(
              Date.now() + 7 * 24 * 60 * 60_000,
            ).toISOString(),
          }),
        },
      );
      const created = await readData<{
        invitation: { id: string };
        token: string;
      }>(response, "Unable to issue invitation.");
      setInviteHref(
        new URL(
          cohortInvitationHref(cohortId, created.invitation.id, created.token),
          window.location.origin,
        ).toString(),
      );
      setInviteAddress("");
      await load(true);
      setNotice({
        kind: "success",
        message:
          "Invitation issued. Copy the private link before leaving this page.",
      });
    } catch (cause) {
      handleFailure(cause, "Unable to issue invitation.");
    } finally {
      setInviting(false);
    }
  }

  async function requestSpace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!projection || !canRequestSpace) {
      return;
    }
    setRequestingSpace(true);
    setNotice(null);
    try {
      const response = await authorizedFetch(
        `/api/manage/cohorts/${cohortId}/space-requests`,
        {
          method: "POST",
          body: JSON.stringify({
            schemaVersion: 1,
            expectedRevision: projection.cohort.revision,
            requestId: globalThis.crypto.randomUUID(),
            spaceId: spaceId.trim(),
            requestedWindow: {
              startsAt: new Date(spaceTimes.startsAt).toISOString(),
              endsAt: new Date(spaceTimes.endsAt).toISOString(),
            },
            approximateGroupSize: Number(groupSize),
            requiredAccessOrEquipment: [],
            purposeSummary: spacePurpose.trim(),
            contact: {
              name: contactName.trim(),
              address: contactAddress.trim(),
            },
            expiresAt: null,
          }),
        },
      );
      await readData(response, "Unable to send this Space request.");
      await load(true);
      setNotice({
        kind: "success",
        message:
          "Space request sent. The Space operator receives the request, not the Cohort roster.",
      });
      setShowSpaceForm(false);
    } catch (cause) {
      handleFailure(cause, "Unable to send this Space request.");
    } finally {
      setRequestingSpace(false);
    }
  }

  async function withdrawSpaceRequest(
    request: CohortProjection["spaceRequests"][number],
  ) {
    if (!projection || !canRequestSpace) {
      return;
    }
    setWithdrawingRequestId(request.id);
    setNotice(null);
    try {
      const response = await authorizedFetch(
        `/api/manage/cohorts/${cohortId}/space-requests/${request.id}`,
        {
          method: "DELETE",
          body: JSON.stringify({
            expectedRevision: projection.cohort.revision,
            requestId: globalThis.crypto.randomUUID(),
            spaceId: request.spaceId,
            expectedUpdatedAt: request.updatedAt,
          }),
        },
      );
      await readData(response, "Unable to withdraw this Space request.");
      await load(true);
      setNotice({ kind: "success", message: "Space request withdrawn." });
    } catch (cause) {
      handleFailure(cause, "Unable to withdraw this Space request.");
    } finally {
      setWithdrawingRequestId(null);
    }
  }

  async function exportCohort() {
    setExporting(true);
    setNotice(null);
    try {
      const response = await authorizedFetch(
        `/api/manage/cohorts/${cohortId}/export`,
      );
      if (!response.ok) {
        throw new CohortRequestError(
          "Unable to export this Cohort.",
          response.status,
          null,
        );
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `cohort-${cohortId}-export.json`;
      anchor.click();
      URL.revokeObjectURL(url);
      setNotice({
        kind: "success",
        message:
          role === "convener"
            ? "Full Cohort export downloaded."
            : "Your Cohort participation export downloaded.",
      });
    } catch (cause) {
      handleFailure(cause, "Unable to export this Cohort.");
    } finally {
      setExporting(false);
    }
  }

  async function leaveCohort() {
    if (!projection) {
      return;
    }
    setLeaving(true);
    try {
      const response = await authorizedFetch(
        `/api/manage/cohorts/${cohortId}/leave`,
        {
          method: "POST",
          body: JSON.stringify({
            expectedRevision: projection.cohort.revision,
            requestId: globalThis.crypto.randomUUID(),
          }),
        },
      );
      await readData(response, "Unable to leave this Cohort.");
      window.location.assign("/manage");
    } catch (cause) {
      setLeaveOpen(false);
      handleFailure(cause, "Unable to leave this Cohort.");
    } finally {
      setLeaving(false);
    }
  }

  if (state === "loading") {
    return (
      <PageShell
        contentClassName="max-w-reading pb-20 font-sans"
        aria-busy="true"
      >
        <Skeleton className="h-4 w-28" />
        <Skeleton className="mt-8 h-10 w-3/5" />
        <Skeleton className="mt-8 h-64 rounded-card border border-border" />
        <span className="sr-only" role="status">
          Loading Cohort room…
        </span>
      </PageShell>
    );
  }

  if (state === "unavailable") {
    return (
      <PageShell contentClassName="max-w-reading pb-20 font-sans">
        <EmptyState
          variant="permission"
          title="Cohort unavailable"
          description="The Cohort may not exist, or your grant may no longer be active. We do not reveal which."
          action={{ label: "Back to management", href: "/manage" }}
        />
      </PageShell>
    );
  }

  if (state === "error" || !projection) {
    return (
      <PageShell contentClassName="max-w-reading pb-20 font-sans">
        <EmptyState
          variant="error"
          title="Could not open this Cohort"
          description="Nothing changed. Try the private read again."
          action={<Button onClick={() => void load()}>Retry</Button>}
        />
      </PageShell>
    );
  }

  return (
    <PageShell
      className={workbench["cohortPage"]}
      contentClassName={workbench["content"]}
      header={
        <>
          <ButtonLink
            render={<Link href="/manage/cohorts" />}
            variant="link"
            size="sm"
          >
            ← Your Cohorts
          </ButtonLink>
          <PageHeader
            className="mt-7"
            eyebrow={`${titleCase(projection.cohort.lifecycle)} · Private Cohort · ${titleCase(role)}`}
            title={projection.cohort.name}
            description={
              projection.cohort.purpose ??
              "Add what you’re working on together."
            }
            actions={
              canEdit ? (
                <Button
                  variant="secondary"
                  onClick={() => setShowSettings((open) => !open)}
                >
                  {showSettings ? "Close settings" : "Shared context"}
                </Button>
              ) : undefined
            }
          />
        </>
      }
    >
      <nav className={workbench["navigation"]} aria-label="Cohort sections">
        <a href="#next-meeting-heading">Next meeting</a>
        <a href="#people-heading">People</a>
        <a href="#space-heading">Meet in person</a>
        <a href="#records-heading">Records</a>
      </nav>
      {notice ? (
        <Alert
          variant={notice.kind === "success" ? "success" : "destructive"}
          className="mb-7"
          title={notice.kind === "conflict" ? "This room changed" : undefined}
        >
          {notice.message}
          {notice.kind === "conflict" ? (
            <Button variant="link" className="ml-2" onClick={() => void load()}>
              Reload latest
            </Button>
          ) : null}
        </Alert>
      ) : null}

      {showSettings && canEdit ? (
        <Surface
          as="form"
          onSubmit={(event) => void save(event)}
          className="mb-10 max-w-2xl"
          padding="xl"
        >
          <h2 className="text-lg font-semibold">Shared context</h2>
          <div className="mt-6 grid gap-5">
            <Field.Root>
              <Field.Label>Cohort name</Field.Label>
              <Input
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
              />
            </Field.Root>
            <Field.Root>
              <Field.Label>Why this group continues</Field.Label>
              <Textarea
                value={purpose}
                onChange={(event) => setPurpose(event.target.value)}
                rows={4}
              />
            </Field.Root>
            <Field.Root>
              <Field.Label>Rhythm</Field.Label>
              <Input
                value={cadence}
                onChange={(event) => setCadence(event.target.value)}
              />
              <Field.Description>
                For example, every other Thursday.
              </Field.Description>
            </Field.Root>
          </div>
          <Button
            type="submit"
            className="mt-6"
            status={saving ? "pending" : undefined}
            disabled={!name.trim()}
          >
            Save shared context
          </Button>
        </Surface>
      ) : null}

      <section
        aria-labelledby="next-meeting-heading"
        className="border-y border-border py-8"
      >
        <div className="grid gap-8 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <p className="eyebrow-strong">Continue virtually</p>
            <h2
              id="next-meeting-heading"
              className="mt-3 text-2xl font-semibold tracking-tight"
            >
              {nextMeeting
                ? nextMeeting.title
                : role === "participant"
                  ? "No meeting scheduled"
                  : "Set the next meeting"}
            </h2>
            {nextMeeting ? (
              <>
                <p className="mt-3 text-base text-foreground-secondary">
                  {formatDate(nextMeeting.startsAt)}
                </p>
                {nextMeeting.meetingUrl ? (
                  <ButtonLink
                    className="mt-5"
                    href={nextMeeting.meetingUrl}
                    rel="noreferrer"
                  >
                    Join private meeting
                  </ButtonLink>
                ) : (
                  <p className="mt-4 text-sm text-foreground-tertiary">
                    No meeting link has been added.
                  </p>
                )}
              </>
            ) : (
              <p className="mt-3 max-w-xl text-sm leading-6 text-foreground-secondary">
                Choose a time and add a meeting link so everyone knows when to
                return.
              </p>
            )}
          </div>
          {canManageMeetings ? (
            <Button
              variant={nextMeeting ? "secondary" : "primary"}
              onClick={() => setShowMeetingForm((open) => !open)}
            >
              {showMeetingForm
                ? "Cancel"
                : nextMeeting
                  ? "Schedule another"
                  : "Schedule meeting"}
            </Button>
          ) : (
            <p className="max-w-xs text-sm text-foreground-tertiary">
              Only a facilitator or convener can schedule meetings.
            </p>
          )}
        </div>

        {showMeetingForm && canManageMeetings ? (
          <form
            onSubmit={(event) => void scheduleMeeting(event)}
            className="mt-8 grid max-w-2xl gap-5 border-l-2 border-success/40 pl-5"
          >
            <Field.Root>
              <Field.Label>Meeting name</Field.Label>
              <Input
                value={meetingTitle}
                onChange={(event) => setMeetingTitle(event.target.value)}
                required
              />
            </Field.Root>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field.Root>
                <Field.Label>Starts</Field.Label>
                <Input
                  type="datetime-local"
                  value={meetingTimes.startsAt}
                  onChange={(event) =>
                    setMeetingTimes((current) => ({
                      ...current,
                      startsAt: event.target.value,
                    }))
                  }
                  required
                />
              </Field.Root>
              <Field.Root>
                <Field.Label>Ends</Field.Label>
                <Input
                  type="datetime-local"
                  value={meetingTimes.endsAt}
                  onChange={(event) =>
                    setMeetingTimes((current) => ({
                      ...current,
                      endsAt: event.target.value,
                    }))
                  }
                  required
                />
              </Field.Root>
            </div>
            <Field.Root>
              <Field.Label>Private meeting link</Field.Label>
              <Input
                type="url"
                value={meetingUrl}
                onChange={(event) => setMeetingUrl(event.target.value)}
                placeholder="https://"
              />
              <Field.Description>
                Optional. This link is never returned by public Cohort routes.
              </Field.Description>
            </Field.Root>
            <Button
              type="submit"
              status={scheduling ? "pending" : undefined}
              disabled={!meetingTitle.trim()}
            >
              Schedule meeting
            </Button>
          </form>
        ) : null}
      </section>

      <div className="mt-12 grid gap-12 lg:grid-cols-[1.05fr_0.95fr]">
        <section aria-labelledby="people-heading">
          <div className="flex items-baseline justify-between gap-3">
            <div>
              <h2 id="people-heading" className="text-lg font-semibold">
                People continuing
              </h2>
              <p className="mt-1 text-sm text-foreground-secondary">
                Identity stays private unless a member chose a display name.
              </p>
            </div>
            <span className="text-xs tabular-nums text-foreground-tertiary">
              {projection.participants.length}
            </span>
          </div>
          {projection.participants.length === 0 ? (
            <EmptyState
              className="mt-6"
              size="sm"
              title="No current members"
              description="Invite someone only when they have chosen to continue."
            />
          ) : (
            <ul className="mt-5 divide-y divide-border">
              {projection.participants.map((participant) => (
                <li
                  key={participant.id}
                  className="flex items-center justify-between gap-4 py-3 text-sm"
                >
                  <span className="font-medium">
                    {participant.publicDisplay.enabled &&
                    participant.publicDisplay.name
                      ? participant.publicDisplay.name
                      : "Private member"}
                  </span>
                  <span className="text-foreground-tertiary">
                    {titleCase(participant.role)} ·{" "}
                    {titleCase(participant.status)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="invitations-heading">
          <h2 id="invitations-heading" className="text-lg font-semibold">
            Invitations
          </h2>
          {canInvite ? (
            <>
              <form
                onSubmit={(event) => void invite(event)}
                className="mt-5 grid gap-4"
              >
                <Field.Root>
                  <Field.Label>Email</Field.Label>
                  <Input
                    type="email"
                    value={inviteAddress}
                    onChange={(event) => setInviteAddress(event.target.value)}
                    required
                  />
                </Field.Root>
                <Field.Root>
                  <Field.Label nativeLabel={false}>Role</Field.Label>
                  <Select.Root
                    value={inviteRole}
                    items={{
                      participant: "Participant",
                      facilitator: "Facilitator",
                    }}
                    onValueChange={(value) => {
                      if (value === "participant" || value === "facilitator") {
                        setInviteRole(value);
                      }
                    }}
                  >
                    <Select.Trigger>
                      <Select.Value />
                    </Select.Trigger>
                    <Select.Portal>
                      <Select.Positioner>
                        <Select.Popup>
                          <Select.Item value="participant">
                            Participant
                          </Select.Item>
                          <Select.Item value="facilitator">
                            Facilitator
                          </Select.Item>
                        </Select.Popup>
                      </Select.Positioner>
                    </Select.Portal>
                  </Select.Root>
                </Field.Root>
                <Button
                  type="submit"
                  variant="secondary"
                  status={inviting ? "pending" : undefined}
                  disabled={!inviteAddress.trim()}
                >
                  Issue seven-day invitation
                </Button>
              </form>
              {inviteHref ? (
                <div
                  className="mt-5 border-l-2 border-success/50 pl-4"
                  role="status"
                >
                  <p className="text-sm font-medium">
                    Copy this private invitation link now. It will not appear
                    again.
                  </p>
                  <code className="mt-2 block break-all text-xs text-foreground-secondary">
                    {inviteHref}
                  </code>
                  <Button
                    variant="link"
                    size="sm"
                    className="mt-2"
                    onClick={() =>
                      void navigator.clipboard.writeText(inviteHref)
                    }
                  >
                    Copy invitation link
                  </Button>
                </div>
              ) : null}
              {invitations.length === 0 ? (
                <EmptyState
                  className="mt-7"
                  size="sm"
                  title="No open invitations"
                  description="Invitations are deliberate, expiring grants. They do not create public profiles."
                />
              ) : (
                <ul className="mt-7 divide-y divide-border">
                  {invitations.map((invitation) => (
                    <li key={invitation.id} className="py-3 text-sm">
                      <span className="font-medium">
                        {invitation.invitedAddress}
                      </span>
                      <span className="mt-1 block text-xs text-foreground-tertiary">
                        {titleCase(invitation.intendedRole)} ·{" "}
                        {titleCase(invitation.status)} · expires{" "}
                        {new Date(invitation.expiresAt).toLocaleDateString()}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <EmptyState
              className="mt-5"
              variant="permission"
              size="sm"
              title="Invitation controls are unavailable"
              description="Only a convener can issue or review invitations. Your current role can still use this room."
            />
          )}
        </section>
      </div>

      <section
        aria-labelledby="space-heading"
        className="mt-14 border-t border-border pt-9"
      >
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div className="max-w-2xl">
            <p className="eyebrow-strong">Optional later step</p>
            <h2
              id="space-heading"
              tabIndex={-1}
              className="mt-3 text-xl font-semibold"
            >
              Ask a Space to host the group
            </h2>
            <p className="mt-2 text-sm leading-6 text-foreground-secondary">
              A Space request is useful when meeting in person changes what the
              group can do. It does not transfer the Cohort or its roster to the
              Space operator.
            </p>
          </div>
          {canRequestSpace ? (
            <Button
              variant="secondary"
              onClick={() => setShowSpaceForm((open) => !open)}
            >
              {showSpaceForm ? "Cancel request" : "Request a Space"}
            </Button>
          ) : (
            <p className="max-w-xs text-sm text-foreground-tertiary">
              Only a convener can contact a Space for the group.
            </p>
          )}
        </div>
        {showSpaceForm && canRequestSpace ? (
          <form
            onSubmit={(event) => void requestSpace(event)}
            className="mt-8 grid max-w-2xl gap-5 border-l-2 border-border-hover pl-5"
          >
            {linkedSpace ? (
              <div className="rounded-xl border border-border p-4">
                <p className="text-xs text-foreground-secondary">
                  Selected Space
                </p>
                <p className="mt-1 text-base font-medium">{linkedSpace.name}</p>
                <Link
                  className="mt-2 inline-flex min-h-10 items-center text-sm text-[var(--bp-signal-ink)]"
                  href={`/spaces/${linkedSpace.slug}`}
                >
                  Review Space details →
                </Link>
              </div>
            ) : (
              <Field.Root>
                <Field.Label>Space id</Field.Label>
                <Input
                  value={spaceId}
                  onChange={(event) => setSpaceId(event.target.value)}
                  required
                />
                <Field.Description>
                  <Link
                    href="/spaces"
                    className="text-[var(--bp-signal-ink)] underline"
                  >
                    Browse Spaces
                  </Link>{" "}
                  and choose a group from the Space’s page to fill this in
                  automatically.
                </Field.Description>
              </Field.Root>
            )}
            <Field.Root>
              <Field.Label>What would the room make possible?</Field.Label>
              <Textarea
                value={spacePurpose}
                onChange={(event) => setSpacePurpose(event.target.value)}
                rows={3}
                required
              />
            </Field.Root>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field.Root>
                <Field.Label>Starts</Field.Label>
                <Input
                  type="datetime-local"
                  value={spaceTimes.startsAt}
                  onChange={(event) =>
                    setSpaceTimes((current) => ({
                      ...current,
                      startsAt: event.target.value,
                    }))
                  }
                  required
                />
              </Field.Root>
              <Field.Root>
                <Field.Label>Ends</Field.Label>
                <Input
                  type="datetime-local"
                  value={spaceTimes.endsAt}
                  onChange={(event) =>
                    setSpaceTimes((current) => ({
                      ...current,
                      endsAt: event.target.value,
                    }))
                  }
                  required
                />
              </Field.Root>
            </div>
            <Field.Root>
              <Field.Label>Approximate group size</Field.Label>
              <Input
                type="number"
                min="1"
                value={groupSize}
                onChange={(event) => setGroupSize(event.target.value)}
                required
              />
            </Field.Root>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field.Root>
                <Field.Label>Contact name</Field.Label>
                <Input
                  value={contactName}
                  onChange={(event) => setContactName(event.target.value)}
                  required
                />
              </Field.Root>
              <Field.Root>
                <Field.Label>Contact email or phone</Field.Label>
                <Input
                  value={contactAddress}
                  onChange={(event) => setContactAddress(event.target.value)}
                  required
                />
              </Field.Root>
            </div>
            <Button
              type="submit"
              variant="secondary"
              status={requestingSpace ? "pending" : undefined}
              disabled={
                !spaceId.trim() ||
                !spacePurpose.trim() ||
                !contactName.trim() ||
                !contactAddress.trim()
              }
            >
              Send private request
            </Button>
          </form>
        ) : null}
        {projection.spaceRequests.length === 0 ? (
          <p className="mt-7 text-sm text-foreground-tertiary">
            No Space requests. The Cohort remains virtual-first.
          </p>
        ) : (
          <ul className="mt-7 divide-y divide-border">
            {projection.spaceRequests.map((request) => (
              <li
                key={request.id}
                className="grid gap-2 py-4 text-sm sm:grid-cols-[1fr_auto]"
              >
                <div>
                  <span className="font-medium">{request.spaceId}</span>
                  <p className="mt-1 text-foreground-secondary">
                    {request.purposeSummary}
                  </p>
                  {canRequestSpace && request.state === "requested" ? (
                    <Button
                      variant="link"
                      size="sm"
                      status={
                        withdrawingRequestId === request.id
                          ? "pending"
                          : undefined
                      }
                      className="mt-2"
                      onClick={() => void withdrawSpaceRequest(request)}
                    >
                      Withdraw request
                    </Button>
                  ) : null}
                </div>
                <span className="text-foreground-tertiary">
                  {titleCase(request.state)} ·{" "}
                  {formatDate(request.requestedWindow.startsAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section
        aria-labelledby="records-heading"
        className="mt-14 border-t border-border pt-9"
      >
        <h2 id="records-heading" className="text-lg font-semibold">
          Your access and records
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-foreground-secondary">
          Export what your role permits, or leave and revoke your own
          participation. Leaving does not delete the Cohort for everyone else.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Button
            variant="secondary"
            status={exporting ? "pending" : undefined}
            onClick={() => void exportCohort()}
          >
            Export {role === "convener" ? "Cohort" : "my participation"}
          </Button>
          <Button variant="destructive" onClick={() => setLeaveOpen(true)}>
            Leave Cohort
          </Button>
        </div>
      </section>

      <ConfirmDialog
        open={leaveOpen}
        onOpenChange={setLeaveOpen}
        title="Leave this Cohort?"
        description="Your grant and active participation will end. The Cohort and other members remain."
        confirmLabel="Leave Cohort"
        destructive
        loading={leaving}
        onConfirm={() => void leaveCohort()}
      />
    </PageShell>
  );
}
