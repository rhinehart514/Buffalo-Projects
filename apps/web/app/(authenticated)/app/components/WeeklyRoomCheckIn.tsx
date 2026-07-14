"use client";

import { useState } from "react";
import { toast } from "sonner";

import { Button, Input, Textarea } from "@/components/ui-next";
import { getIdToken } from "@/lib/getIdToken";
import type {
  CohortCheckIn,
  CohortSession,
  MatchSignals,
} from "@/types/domain";
import { logger } from "@/utils/logger";

export function WeeklyRoomCheckIn({
  cohortId,
  session,
  signals,
  existing,
  onSaved,
}: {
  cohortId: string;
  session: CohortSession;
  signals: MatchSignals;
  existing?: CohortCheckIn;
  onSaved: () => void;
}) {
  const [currentBuild, setCurrentBuild] = useState(
    existing?.currentBuild ?? signals.currentBuild,
  );
  const [blocker, setBlocker] = useState(existing?.blocker ?? signals.stuckOn);
  const [helpRequested, setHelpRequested] = useState(
    existing?.helpRequested ?? "",
  );
  const [commitment, setCommitment] = useState(existing?.commitment ?? "");
  const [latestWorkTitle, setLatestWorkTitle] = useState(
    existing?.latestWorkTitle ?? "",
  );
  const [latestWorkUrl, setLatestWorkUrl] = useState(
    existing?.latestWorkUrl ?? "",
  );
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (
      !currentBuild.trim() ||
      !blocker.trim() ||
      !helpRequested.trim() ||
      !commitment.trim()
    ) {
      toast.error("Complete the four weekly prompts.");
      return;
    }
    setSaving(true);
    try {
      const token = await getIdToken();
      if (!token) {
        throw new Error("Sign in again to save your check-in.");
      }
      const response = await fetch("/api/cohort/me/check-in", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          cohortId,
          sessionId: session.id,
          currentBuild,
          blocker,
          helpRequested,
          commitment,
          ...(latestWorkTitle.trim() ? { latestWorkTitle } : {}),
          ...(latestWorkUrl.trim() ? { latestWorkUrl } : {}),
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!response.ok) {
        throw new Error(payload.error ?? "Couldn't save your check-in.");
      }
      toast.success(
        existing ? "Weekly check-in updated." : "You're ready for the room.",
      );
      onSaved();
    } catch (err) {
      logger.error("Weekly cohort check-in failed:", err);
      toast.error(
        err instanceof Error ? err.message : "Couldn't save your check-in.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-overlay border border-border bg-muted/20 p-4">
      <div>
        <p className="text-[14px] font-medium text-foreground">
          {existing ? "Your weekly check-in" : "Prepare for the room"}
        </p>
        <p className="mt-1 text-[12.5px] leading-5 text-foreground-secondary">
          Give the room enough context to help before you meet.
        </p>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Textarea
          label="What are you building this week?"
          value={currentBuild}
          onChange={(event) => setCurrentBuild(event.target.value)}
          maxLength={500}
          rows={3}
        />
        <Textarea
          label="What is blocking you?"
          value={blocker}
          onChange={(event) => setBlocker(event.target.value)}
          maxLength={500}
          rows={3}
        />
        <Textarea
          label="What help would be useful?"
          value={helpRequested}
          onChange={(event) => setHelpRequested(event.target.value)}
          maxLength={500}
          rows={3}
        />
        <Textarea
          label="What will you ship next?"
          value={commitment}
          onChange={(event) => setCommitment(event.target.value)}
          maxLength={500}
          rows={3}
        />
        <Input
          label="Latest work (optional)"
          value={latestWorkTitle}
          onChange={(event) => setLatestWorkTitle(event.target.value)}
          placeholder="What changed since last week?"
          maxLength={200}
        />
        <Input
          label="Work link (optional)"
          type="url"
          value={latestWorkUrl}
          onChange={(event) => setLatestWorkUrl(event.target.value)}
          placeholder="https://"
        />
      </div>
      <div className="mt-4 flex justify-end">
        <Button
          type="button"
          variant="primary"
          size="sm"
          isLoading={saving}
          onClick={() => void save()}
        >
          {existing ? "Update check-in" : "Share with the room"}
        </Button>
      </div>
    </div>
  );
}
