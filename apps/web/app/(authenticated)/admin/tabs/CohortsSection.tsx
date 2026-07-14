"use client";

import { ChevronDown, ChevronRight, FolderOpen } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { formatTimestamp } from "../components/AdminAtoms";

import {
  builderName,
  SPEAKER_SOURCE_LABEL,
  type CohortSessionWire,
  type CohortWire,
  type IdentityMap,
  type MembershipWire,
} from "./cohortTypes";

import {
  Badge,
  Button,
  Card,
  CardContent,
  Chip,
  Input,
  Select,
} from "@/components/ui-next";
import { getIdToken } from "@/lib/getIdToken";
import { cn } from "@/lib/utils";
import { logger } from "@/utils/logger";

interface CohortDetail {
  cohort: CohortWire;
  members: MembershipWire[];
  sessions: CohortSessionWire[];
  identities: IdentityMap;
}

interface CohortsSectionProps {
  cohorts: CohortWire[];
  loading: boolean;
  error: string | null;
  onReload: () => void;
}

const STATUS_TONE: Record<
  CohortWire["status"],
  "secondary" | "success" | "outline"
> = {
  forming: "secondary",
  active: "success",
  completed: "outline",
};

export function CohortsSection({
  cohorts,
  loading,
  error,
  onReload,
}: CohortsSectionProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  if (loading) {
    return (
      <Card variant="default" padding="md" radius="lg">
        <CardContent>
          <p className="py-8 text-center text-sm text-foreground-secondary">
            Loading...
          </p>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card variant="default" padding="md" radius="lg">
        <CardContent>
          <p className="py-8 text-center text-sm text-destructive">{error}</p>
        </CardContent>
      </Card>
    );
  }

  if (cohorts.length === 0) {
    return (
      <Card variant="default" padding="md" radius="lg">
        <CardContent>
          <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
            <FolderOpen
              size={32}
              strokeWidth={1.5}
              className="text-foreground-secondary"
              aria-hidden
            />
            <p className="text-sm text-foreground-secondary">No cohorts yet.</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {cohorts.map((cohort) => (
        <CohortRow
          key={cohort.id}
          cohort={cohort}
          expanded={expandedId === cohort.id}
          onToggle={() =>
            setExpandedId((prev) => (prev === cohort.id ? null : cohort.id))
          }
          onSessionAdded={onReload}
          onStatusChanged={onReload}
        />
      ))}
    </div>
  );
}

function CohortRow({
  cohort,
  expanded,
  onToggle,
  onSessionAdded,
  onStatusChanged,
}: {
  cohort: CohortWire;
  expanded: boolean;
  onToggle: () => void;
  onSessionAdded: () => void;
  onStatusChanged: () => void;
}) {
  const [detail, setDetail] = useState<CohortDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        setError("Not authenticated");
        return;
      }
      const res = await fetch(`/api/admin/cohort/${cohort.id}`, {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const json = (await res.json()) as { ok: boolean; data?: CohortDetail };
      setDetail(json.data ?? null);
    } catch (err) {
      logger.error("Failed to load cohort detail:", err);
      setError("Failed to load this cohort.");
    } finally {
      setLoading(false);
    }
  }, [cohort.id]);

  useEffect(() => {
    if (expanded && !detail && !loading) {
      void loadDetail();
    }
  }, [expanded, detail, loading, loadDetail]);

  const nextIndex =
    (detail?.sessions ?? []).reduce((max, s) => Math.max(max, s.index), 0) + 1;

  const advanceStatus = async () => {
    const status = cohort.status === "forming" ? "active" : "completed";
    setUpdatingStatus(true);
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        throw new Error("Not authenticated");
      }
      const res = await fetch(`/api/admin/cohort/${cohort.id}`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(body.error ?? `HTTP ${res.status}`);
      }
      toast.success(
        status === "active" ? "Cohort started." : "Cohort completed.",
      );
      setDetail(null);
      onStatusChanged();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Couldn't update the cohort.",
      );
    } finally {
      setUpdatingStatus(false);
    }
  };

  return (
    <Card variant="default" padding="md" radius="lg">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-3 rounded-card text-left transition-colors hover:bg-muted/30 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring/35"
      >
        <div className="flex min-w-0 items-center gap-3">
          {expanded ? (
            <ChevronDown
              size={16}
              strokeWidth={1.5}
              className="shrink-0 text-foreground-secondary"
              aria-hidden
            />
          ) : (
            <ChevronRight
              size={16}
              strokeWidth={1.5}
              className="shrink-0 text-foreground-secondary"
              aria-hidden
            />
          )}
          <span className="truncate text-sm font-semibold text-foreground">
            {cohort.name}
          </span>
          <Badge variant={STATUS_TONE[cohort.status]} appearance="light">
            {cohort.status}
          </Badge>
        </div>
        <span className="shrink-0 text-xs text-foreground-secondary capitalize">
          {cohort.cadence}
          {cohort.targetSize ? ` · target ${cohort.targetSize}` : ""}
        </span>
      </button>

      {expanded && (
        <div className="mt-4 border-t border-border/60 pt-4">
          {loading ? (
            <p className="py-6 text-center text-sm text-foreground-secondary">
              Loading...
            </p>
          ) : error ? (
            <p className="py-6 text-center text-sm text-destructive">{error}</p>
          ) : detail ? (
            <div className="flex flex-col gap-6">
              <MembersList
                members={detail.members}
                identities={detail.identities}
              />
              {cohort.status !== "completed" ? (
                <div className="flex justify-end">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    isLoading={updatingStatus}
                    onClick={() => void advanceStatus()}
                  >
                    {cohort.status === "forming"
                      ? "Start cohort"
                      : "Complete cohort"}
                  </Button>
                </div>
              ) : null}
              <SessionsBlock
                cohortId={cohort.id}
                sessions={detail.sessions}
                nextIndex={nextIndex}
                onAdded={() => {
                  setDetail(null);
                  void loadDetail();
                  onSessionAdded();
                }}
              />
            </div>
          ) : null}
        </div>
      )}
    </Card>
  );
}

function MembersList({
  members,
  identities,
}: {
  members: MembershipWire[];
  identities: IdentityMap;
}) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-xs font-bold uppercase tracking-[1px] text-foreground-secondary">
          Members
        </h3>
        <span className="text-xs text-foreground-secondary">
          {members.length}
        </span>
      </div>
      {members.length === 0 ? (
        <p className="text-sm text-foreground-secondary">
          No members confirmed yet.
        </p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {members.map((m) => (
            <Chip key={m.id} variant="default" size="sm" animated={false}>
              {builderName(m.builderId, identities)}
            </Chip>
          ))}
        </div>
      )}
    </div>
  );
}

function SessionsBlock({
  cohortId,
  sessions,
  nextIndex,
  onAdded,
}: {
  cohortId: string;
  sessions: CohortSessionWire[];
  nextIndex: number;
  onAdded: () => void;
}) {
  const [scheduledAt, setScheduledAt] = useState("");
  const [focus, setFocus] = useState("");
  const [meetingUrl, setMeetingUrl] = useState("");
  const [speakerName, setSpeakerName] = useState("");
  const [speakerDidIt, setSpeakerDidIt] = useState("");
  const [speakerSource, setSpeakerSource] = useState("");
  const [speakerUrl, setSpeakerUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [whenTouched, setWhenTouched] = useState(false);

  const whenError =
    whenTouched && scheduledAt.length === 0
      ? "Pick a date and time."
      : undefined;

  const addSession = async () => {
    if (scheduledAt.length === 0) {
      setWhenTouched(true);
      return;
    }
    // Speaker name is required only if any speaker field is filled in.
    const wantsSpeaker =
      speakerName.trim() ||
      speakerDidIt.trim() ||
      speakerSource ||
      speakerUrl.trim();
    if (wantsSpeaker && speakerName.trim().length === 0) {
      toast.error("Give the speaker a name, or clear the speaker fields.");
      return;
    }

    setSubmitting(true);
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        toast.error("Not authenticated");
        return;
      }
      const speaker = speakerName.trim()
        ? {
            name: speakerName.trim(),
            didIt: speakerDidIt.trim(),
            source: speakerSource || undefined,
            url: speakerUrl.trim() || undefined,
          }
        : undefined;
      const res = await fetch(`/api/admin/cohort/${cohortId}/session`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          index: nextIndex,
          scheduledAt: new Date(scheduledAt).toISOString(),
          focus: focus.trim() || undefined,
          meetingUrl: meetingUrl.trim() || undefined,
          speaker,
        }),
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      toast.success(`Session ${nextIndex} added.`);
      setScheduledAt("");
      setFocus("");
      setMeetingUrl("");
      setSpeakerName("");
      setSpeakerDidIt("");
      setSpeakerSource("");
      setSpeakerUrl("");
      setWhenTouched(false);
      onAdded();
    } catch (err) {
      logger.error("Failed to add session:", err);
      toast.error("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-xs font-bold uppercase tracking-[1px] text-foreground-secondary">
          Sessions
        </h3>
        <span className="text-xs text-foreground-secondary">
          {sessions.length}
        </span>
      </div>

      {sessions.length === 0 ? (
        <p className="mb-4 text-sm text-foreground-secondary">
          No sessions scheduled yet.
        </p>
      ) : (
        <div className="mb-4 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="text-[11px] font-bold uppercase tracking-[1px] text-foreground-secondary">
                <th className="w-10 py-2 pr-3">#</th>
                <th className="py-2 pr-4">When</th>
                <th className="py-2 pr-4">Focus</th>
                <th className="py-2 pr-4">Speaker</th>
                <th className="py-2 pr-0 text-right">Status</th>
              </tr>
            </thead>
            <tbody>
              {[...sessions]
                .sort((a, b) => a.index - b.index)
                .map((s) => (
                  <tr key={s.id} className="border-t border-border/60">
                    <td className="py-3 pr-3 text-[13px] font-medium text-foreground">
                      {s.index}
                    </td>
                    <td className="py-3 pr-4 text-[13px] text-foreground-secondary">
                      {formatTimestamp(s.scheduledAt)}
                    </td>
                    <td className="py-3 pr-4 text-[13px] text-foreground-secondary">
                      {s.focus || "—"}
                    </td>
                    <td className="py-3 pr-4 text-[13px] text-foreground-secondary">
                      {s.speaker ? (
                        <span className="inline-flex items-center gap-1.5">
                          <span className="text-foreground">
                            {s.speaker.name}
                          </span>
                          {s.speaker.source && (
                            <span className="text-foreground-secondary">
                              ·{" "}
                              {SPEAKER_SOURCE_LABEL[s.speaker.source] ??
                                s.speaker.source}
                            </span>
                          )}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td
                      className={cn(
                        "py-3 pr-0 text-right text-[12px] capitalize",
                        s.status === "canceled"
                          ? "text-destructive"
                          : "text-foreground-secondary",
                      )}
                    >
                      {s.status === "scheduled" ? (
                        <span className="inline-flex gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              void closeSession(cohortId, s.id, "done", onAdded)
                            }
                          >
                            Done
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              void closeSession(
                                cohortId,
                                s.id,
                                "canceled",
                                onAdded,
                              )
                            }
                          >
                            Cancel
                          </Button>
                        </span>
                      ) : (
                        s.status
                      )}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Add-session form */}
      <div className="rounded-card border border-border/60 p-4">
        <p className="mb-3 text-xs font-bold uppercase tracking-[1px] text-foreground-secondary">
          Add session {nextIndex}
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="When"
            type="datetime-local"
            value={scheduledAt}
            onChange={(e) => setScheduledAt(e.target.value)}
            onBlur={() => setWhenTouched(true)}
            error={whenError}
            required
          />
          <Input
            label="Focus (optional)"
            placeholder="What the room works on"
            value={focus}
            onChange={(e) => setFocus(e.target.value)}
          />
          <Input
            label="Meeting link (optional)"
            type="url"
            placeholder="https://"
            value={meetingUrl}
            onChange={(e) => setMeetingUrl(e.target.value)}
          />
          <Input
            label="Speaker name (optional)"
            placeholder="Someone who's done it"
            value={speakerName}
            onChange={(e) => setSpeakerName(e.target.value)}
          />
          <Input
            label="What they built (optional)"
            placeholder="One line on why they're in the room"
            value={speakerDidIt}
            onChange={(e) => setSpeakerDidIt(e.target.value)}
          />
          <Select
            label="Speaker source (optional)"
            placeholder="Select source"
            value={speakerSource}
            onChange={(e) => setSpeakerSource(e.target.value)}
          >
            <option value="alum">Alum</option>
            <option value="operator">Operator</option>
            <option value="mentor">Mentor</option>
            <option value="external">External</option>
          </Select>
          <Input
            label="Speaker link (optional)"
            type="url"
            placeholder="https://"
            value={speakerUrl}
            onChange={(e) => setSpeakerUrl(e.target.value)}
          />
        </div>
        <div className="mt-4 flex justify-end">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            isLoading={submitting}
            onClick={() => void addSession()}
          >
            Add session
          </Button>
        </div>
      </div>
    </div>
  );
}

async function closeSession(
  cohortId: string,
  sessionId: string,
  status: "done" | "canceled",
  onClosed: () => void,
) {
  try {
    const idToken = await getIdToken();
    if (!idToken) {
      throw new Error("Not authenticated");
    }
    const res = await fetch(`/api/admin/cohort/${cohortId}/session`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${idToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ sessionId, status }),
    });
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      throw new Error(body.error ?? `HTTP ${res.status}`);
    }
    toast.success(
      status === "done" ? "Session marked done." : "Session canceled.",
    );
    onClosed();
  } catch (err) {
    toast.error(
      err instanceof Error ? err.message : "Couldn't update the session.",
    );
  }
}
