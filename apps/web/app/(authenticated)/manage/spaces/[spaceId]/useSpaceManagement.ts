"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";

import { authorizedRequest, ClientRequestError } from "@/lib/http/clientRequest";
import { readSpaceManagementPreview } from "@/spaces/managementPreview";

export interface Capability {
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
  role: "owner" | "manager" | "service" | "operator-steward";
  publication: { ready: boolean; missing: string[]; reasons: string[] };
}

interface SpaceLifecycleCommand {
  expectedRevision: number;
  reason: string;
  requestId?: string;
}

type SpaceUpdate =
  | {
      displayName: string;
      authoredDescription: string | null;
      canonicalWebsite: string | null;
      publicAccessSummary: string | null;
      publicCapabilities: Capability[];
      publicAvailability: { summary: string; timezone?: string } | null;
    }
  | { cohortRequests: SpaceRecord["cohortRequests"] }
  | { allowedEmbedOrigins: string[] };

export const cohortRequestModes = {
  closed: "Closed",
  invited: "Invited Cohorts only",
  open: "Open",
};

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
  if (status === 403) {
    return fallback;
  }
  return fallback;
}

function failureMessage(cause: unknown, fallback: string): string {
  if (cause instanceof ClientRequestError) {
    return responseMessage(cause.status, fallback);
  }
  return cause instanceof Error ? cause.message : fallback;
}

export function useSpaceManagement(spaceId: string) {
  const [data, setData] = useState<ManagementPayload | null>(null);
  const [requests, setRequests] = useState<SpaceRequest[]>([]);
  const [requestError, setRequestError] = useState(false);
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
  const [requestInboxOpen, setRequestInboxOpen] = useState(false);
  const [preview, setPreview] = useState<Awaited<
    ReturnType<typeof readSpaceManagementPreview>
  > | null>(null);
  const previewHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (preview) {
      window.scrollTo(0, 0);
      previewHeading.current?.focus();
    }
  }, [preview]);

  const unsavedChanges =
    data !== null &&
    (name !== data.space.displayName ||
      description !== (data.space.authoredDescription ?? "") ||
      website !== (data.space.canonicalWebsite ?? "") ||
      access !== (data.space.publicAccessSummary ?? "") ||
      availability !== (data.space.publicAvailability?.summary ?? "") ||
      timezone !== (data.space.publicAvailability?.timezone ?? "") ||
      requestMode !== data.space.cohortRequests ||
      origins !== data.space.allowedEmbedOrigins.join("\n") ||
      JSON.stringify(capabilities) !==
        JSON.stringify(
          data.space.publicCapabilities.map(({ id, name, description }) => ({
            id,
            name,
            description,
          })),
        ));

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
      const spaceResponse = await authorizedRequest(
        `/api/manage/spaces/${encodeURIComponent(spaceId)}`,
        {},
        "Unable to load this Space.",
      );
      const payload = (await spaceResponse.json()) as ManagementPayload;
      apply(payload);
      setRequestError(false);
      if (payload.role === "service" || payload.role === "operator-steward") {
        setRequests([]);
      } else {
        try {
          const requestsResponse = await authorizedRequest(
            `/api/manage/spaces/${encodeURIComponent(spaceId)}/requests`,
          );
          // SAFETY: This successful authenticated endpoint serializes the typed
          // SpaceUseRequestV1 records through spaceRequestResponse.
          setRequests(
            ((await requestsResponse.json()) as { requests: SpaceRequest[] })
              .requests,
          );
        } catch {
          setRequestError(true);
          setRequests([]);
        }
      }
    } catch (cause) {
      if (cause instanceof ClientRequestError && cause.status === 409) {
        setConflict(true);
      }
      setData(null);
      setError(failureMessage(cause, "Unable to load this Space."));
    } finally {
      setLoading(false);
    }
  }, [apply, spaceId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function command(
    path: string,
    body: SpaceLifecycleCommand,
    failure: string,
  ) {
    await authorizedRequest(
      path,
      { method: "POST", body: JSON.stringify(body) },
      failure,
    );
    await load();
  }

  async function updateSpace(
    patch: SpaceUpdate,
    busyKey: "save" | "requests" | "advanced",
    reason: string,
    failure: string,
  ) {
    if (!data) {
      return;
    }
    setBusy(busyKey);
    setError(null);
    setConflict(false);
    try {
      await authorizedRequest(
        `/api/manage/spaces/${encodeURIComponent(spaceId)}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            expectedRevision: data.space.revision,
            reason,
            ...patch,
          }),
        },
        failure,
      );
      await load();
    } catch (cause) {
      if (cause instanceof ClientRequestError && cause.status === 409) {
        setConflict(true);
      }
      setError(failureMessage(cause, failure));
    } finally {
      setBusy(null);
    }
  }

  async function savePublicFacts(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const incompleteCapabilityIndex = capabilities.findIndex(
      (item) =>
        !item.id.trim() || !item.name.trim() || !item.description.trim(),
    );
    if (incompleteCapabilityIndex >= 0) {
      setError(
        `Complete or remove capability ${incompleteCapabilityIndex + 1} before saving. No changes were saved.`,
      );
      return;
    }
    await updateSpace(
      {
        displayName: name.trim(),
        authoredDescription: description.trim() || null,
        canonicalWebsite: website.trim() || null,
        publicAccessSummary: access.trim() || null,
        publicCapabilities: capabilities.map((item) => ({
          id: item.id.trim(),
          name: item.name.trim(),
          description: item.description.trim(),
        })),
        publicAvailability: availability.trim()
          ? {
              summary: availability.trim(),
              timezone: timezone.trim() || undefined,
            }
          : null,
      },
      "save",
      "Operator updated the public Space facts",
      "Unable to save the public facts.",
    );
  }

  async function saveRequestSetting() {
    await updateSpace(
      { cohortRequests: requestMode },
      "requests",
      "Operator updated the Space request setting",
      "Unable to save the request setting.",
    );
  }

  async function saveAdvanced(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsedOrigins = origins
      .split(/\r?\n/u)
      .map((value) => value.trim())
      .filter(Boolean);
    await updateSpace(
      { allowedEmbedOrigins: parsedOrigins },
      "advanced",
      "Operator updated the Space embed settings",
      "Unable to save the embed settings.",
    );
  }

  async function changeLifecycle(action: "publish" | "withdraw") {
    if (!data) {
      return;
    }
    if (unsavedChanges) {
      setError(
        "Save your changes before changing publication. Your edits are still here.",
      );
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
      if (cause instanceof ClientRequestError && cause.status === 409) {
        setConflict(true);
      }
      setError(failureMessage(cause, "Unable to change publication."));
    } finally {
      setBusy(null);
    }
  }

  async function showPreview() {
    setBusy("preview");
    setError(null);
    try {
      const response = await authorizedRequest(
        `/api/manage/spaces/${encodeURIComponent(spaceId)}/preview`,
        {},
        "Unable to preview this Space. Confirm its place and operator, then try again.",
      );
      setPreview(await readSpaceManagementPreview(response));
    } catch (cause) {
      if (cause instanceof ClientRequestError && cause.status === 409) {
        setConflict(true);
      }
      setError(failureMessage(cause, "Unable to preview this Space."));
    } finally {
      setBusy(null);
    }
  }

  async function confirmOperatorAcceptance() {
    if (!data) {
      return;
    }
    setBusy("operator-acceptance");
    setError(null);
    setConflict(false);
    try {
      await command(
        `/api/manage/spaces/${encodeURIComponent(spaceId)}/operator-acceptance`,
        {
          expectedRevision: data.space.revision,
          reason: "Operator steward confirmed the Space relationship",
        },
        "Only a current steward of the operator Organization can confirm this relationship.",
      );
    } catch (cause) {
      if (cause instanceof ClientRequestError && cause.status === 409) {
        setConflict(true);
      }
      setError(
        failureMessage(cause, "Unable to confirm the operator relationship."),
      );
    } finally {
      setBusy(null);
    }
  }

  async function reloadRequests() {
    setBusy("reload-requests");
    try {
      const response = await authorizedRequest(
        `/api/manage/spaces/${encodeURIComponent(spaceId)}/requests`,
      );
      // SAFETY: This successful authenticated endpoint serializes the typed
      // SpaceUseRequestV1 records through spaceRequestResponse.
      setRequests(
        ((await response.json()) as { requests: SpaceRequest[] }).requests,
      );
      setRequestError(false);
      setRequestInboxOpen(true);
    } catch {
      setRequestError(true);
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
      await authorizedRequest(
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
        "Unable to decide this request.",
      );
      await load();
    } catch (cause) {
      if (cause instanceof ClientRequestError && cause.status === 409) {
        setConflict(true);
      }
      setError(failureMessage(cause, "Unable to decide this request."));
    } finally {
      setBusy(null);
    }
  }

  return {
    data,
    requests,
    requestError,
    loading,
    busy,
    error,
    conflict,
    name,
    setName,
    description,
    setDescription,
    website,
    setWebsite,
    access,
    setAccess,
    requestMode,
    setRequestMode,
    availability,
    setAvailability,
    timezone,
    setTimezone,
    capabilities,
    setCapabilities,
    origins,
    setOrigins,
    requestInboxOpen,
    setRequestInboxOpen,
    preview,
    setPreview,
    previewHeading,
    unsavedChanges,
    load,
    savePublicFacts,
    saveRequestSetting,
    saveAdvanced,
    changeLifecycle,
    showPreview,
    confirmOperatorAcceptance,
    reloadRequests,
    decide,
  };
}
