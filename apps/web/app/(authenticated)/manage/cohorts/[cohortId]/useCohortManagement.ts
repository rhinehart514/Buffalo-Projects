"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";

import type { CohortPrivateMeetingProjectionV1 } from "@/cohorts/projections";
import {
  authorizedRequest,
  clientRequest,
  ClientRequestError,
} from "@/lib/http/clientRequest";
import { cohortInvitationHref } from "@/lib/managedResourceRoutes";

type CohortRole = "convener" | "facilitator" | "participant";

interface CohortProjection {
  cohort: {
    id: string;
    name: string;
    lifecycle: string;
    visibility: string;
    slug: string | null;
    convenerOrganizationId: string | null;
    purpose: string | null;
    cadence: string | null;
    revision: number;
    nextMeeting: { startsAt: string; endsAt: string } | null;
  };
  participants: Array<{
    id: string;
    role: CohortRole;
    status: string;
    isSelf?: boolean;
    invitationAddress?: string;
    publicDisplay: { enabled: boolean; name: string | null };
  }>;
  meetings: CohortPrivateMeetingProjectionV1[];
  spaceRequests: Array<{
    id: string;
    spaceId: string;
    state: string;
    purposeSummary: string;
    requestedWindow: { startsAt: string; endsAt: string };
    updatedAt: string;
  }>;
}

export interface Invitation {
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

async function readData<T>(response: Response, fallback: string): Promise<T> {
  // SAFETY: This private route contract always wraps its typed result in data.
  // Missing data is rejected below before callers can use the projection.
  const payload = (await response.json().catch(() => ({}))) as {
    data?: T;
    error?: string;
    code?: string;
  };
  if (payload.data === undefined) {
    throw new ClientRequestError(
      payload.error ?? fallback,
      response.status,
      payload.code ?? null,
    );
  }
  return payload.data;
}

export function formatDate(value: string): string {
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

export function titleCase(value: string): string {
  return value
    .replaceAll("-", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function useCohortManagement(cohortId: string) {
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
  const [lifecycle, setLifecycle] = useState("forming");
  const [visibility, setVisibility] = useState("private");
  const [slug, setSlug] = useState("");
  const [joinRequests, setJoinRequests] = useState<
    Array<{ id: string; name: string; email: string; question: string }>
  >([]);
  const [organizationId, setOrganizationId] = useState("");
  const [organizationOptions, setOrganizationOptions] = useState<
    Record<string, string>
  >({ "": "Independent group" });
  useEffect(() => {
    void clientRequest<{
      resources: Array<{
        type: string;
        id: string;
        name: string;
        canManage: boolean;
      }>;
    }>("/api/manage/resources")
      .then(
        (result: {
          resources: Array<{
            type: string;
            id: string;
            name: string;
            canManage: boolean;
          }>;
        }) => {
          setOrganizationOptions({
            "": "Independent group",
            ...Object.fromEntries(
              result.resources
                .filter(
                  (item) => item.type === "organization" && item.canManage,
                )
                .map((item) => [item.id, item.name]),
            ),
          });
        },
      )
      .catch(() => {
        /* Independent groups remain available; association is checked on save. */
      });
  }, []);
  const [meetingProvider, setMeetingProvider] = useState("in-person");
  const [meetingLocation, setMeetingLocation] = useState("");
  const [meetingAgenda, setMeetingAgenda] = useState("");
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
  const [closeOpen, setCloseOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const canEdit =
    role === "convener" && projection?.cohort.lifecycle !== "closed";
  const canInvite = canEdit;
  const canManageMeetings =
    (role === "convener" || role === "facilitator") &&
    projection?.cohort.lifecycle !== "closed";
  const canRequestSpace = canEdit;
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
            authorizedRequest(`/api/manage/cohorts/${cohortId}`),
            authorizedRequest("/api/manage/cohorts"),
            authorizedRequest(`/api/manage/cohorts/${cohortId}/space-requests`),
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
          throw new ClientRequestError(
            "This Cohort is unavailable.",
            404,
            null,
          );
        }
        let nextInvitations: Invitation[] = [];
        if (currentRole === "convener") {
          const invitationResponse = await authorizedRequest(
            `/api/manage/cohorts/${cohortId}/invitations`,
          );
          const requests = await authorizedRequest(
            `/api/manage/cohorts/${cohortId}/requests`,
          );
          setJoinRequests(
            await readData(requests, "Unable to load requests to join."),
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
        setLifecycle(detail.cohort.lifecycle);
        setVisibility(detail.cohort.visibility);
        setSlug(detail.cohort.slug ?? "");
        setOrganizationId(detail.cohort.convenerOrganizationId ?? "");
        setState("ready");
      } catch (cause) {
        if (cause instanceof ClientRequestError && cause.status === 404) {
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
      cause instanceof ClientRequestError &&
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
      const response = await authorizedRequest(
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
            lifecycle,
            visibility,
            slug: slug.trim() || null,
            convenerOrganizationId: organizationId || null,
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
      const response = await authorizedRequest(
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
            provider: meetingProvider,
            location: meetingLocation.trim() || null,
            agenda: meetingAgenda.trim() || null,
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
      const response = await authorizedRequest(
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
      const response = await authorizedRequest(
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
      const response = await authorizedRequest(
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
      const response = await authorizedRequest(
        `/api/manage/cohorts/${cohortId}/export`,
      );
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
      const response = await authorizedRequest(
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

  return {
    projection,
    role,
    invitations,
    state,
    notice,
    name,
    setName,
    purpose,
    setPurpose,
    cadence,
    setCadence,
    lifecycle,
    setLifecycle,
    visibility,
    setVisibility,
    slug,
    setSlug,
    joinRequests,
    organizationId,
    setOrganizationId,
    organizationOptions,
    meetingProvider,
    setMeetingProvider,
    meetingLocation,
    setMeetingLocation,
    meetingAgenda,
    setMeetingAgenda,
    saving,
    showSettings,
    setShowSettings,
    showMeetingForm,
    setShowMeetingForm,
    meetingTitle,
    setMeetingTitle,
    meetingUrl,
    setMeetingUrl,
    meetingTimes,
    setMeetingTimes,
    scheduling,
    inviteAddress,
    setInviteAddress,
    inviteRole,
    setInviteRole,
    inviteHref,
    inviting,
    showSpaceForm,
    setShowSpaceForm,
    spaceId,
    setSpaceId,
    linkedSpace,
    spacePurpose,
    setSpacePurpose,
    groupSize,
    setGroupSize,
    contactName,
    setContactName,
    contactAddress,
    setContactAddress,
    spaceTimes,
    setSpaceTimes,
    requestingSpace,
    withdrawingRequestId,
    exporting,
    closeOpen,
    setCloseOpen,
    closing,
    setClosing,
    leaveOpen,
    setLeaveOpen,
    leaving,
    canEdit,
    canInvite,
    canManageMeetings,
    canRequestSpace,
    load,
    nextMeeting,
    handleFailure,
    save,
    scheduleMeeting,
    invite,
    requestSpace,
    withdrawSpaceRequest,
    exportCohort,
    leaveCohort,
  };
}
