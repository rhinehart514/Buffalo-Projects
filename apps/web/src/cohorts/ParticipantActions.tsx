"use client";

import { useState } from "react";

import { CohortChoice } from "./CohortWorkPanel";

import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { clientRequest } from "@/lib/http/clientRequest";

export function ParticipantActions({
  cohortId,
  participantId,
  label,
  role,
  revision,
  onChanged,
}: {
  cohortId: string;
  participantId: string;
  label: string;
  role: string;
  revision: number;
  onChanged: () => Promise<void>;
}) {
  const [selected, setSelected] = useState(role);
  const [action, setAction] = useState<"role" | "remove" | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function commit() {
    setPending(true);
    setError(null);
    try {
      await clientRequest(
        `/api/manage/cohorts/${cohortId}/participants/${participantId}`,
        {
          method: action === "remove" ? "DELETE" : "PATCH",
          body: JSON.stringify({
            schemaVersion: 1,
            expectedRevision: revision,
            role: action === "role" ? selected : undefined,
          }),
        },
      );
      setAction(null);
      await onChanged();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to change participation.",
      );
      setAction(null);
    } finally {
      setPending(false);
    }
  }
  return (
    <details className="mt-3 w-full">
      <summary className="cursor-pointer py-2 underline underline-offset-4">
        Manage participation
      </summary>
      <div className="mt-3 grid gap-3">
        <CohortChoice
          label={`Role for ${label}`}
          value={selected}
          onChange={setSelected}
          items={{
            participant: "Participant",
            facilitator: "Facilitator — manage sessions",
            convener: "Convener — manage and publish the group",
          }}
        />
        <div className="flex flex-wrap gap-3">
          <Button
            variant="secondary"
            disabled={selected === role || pending}
            onClick={() => setAction("role")}
          >
            Change role
          </Button>
          <Button
            variant="destructive"
            disabled={pending}
            onClick={() => setAction("remove")}
          >
            Remove participant
          </Button>
        </div>
        {error ? <Alert variant="destructive">{error}</Alert> : null}
      </div>
      <ConfirmDialog
        open={action !== null}
        onOpenChange={(open) => {
          if (!open) {
            setAction(null);
          }
        }}
        title={
          action === "remove"
            ? `Remove ${label}?`
            : `Change ${label} to ${selected}?`
        }
        description={
          action === "remove"
            ? "This person will lose access to the group's sessions and shared work. Their existing contributions remain unless they withdraw them."
            : selected === "convener"
              ? "Conveners can invite and remove people, publish the group, and export its records."
              : "The participant's permissions will change with this role."
        }
        confirmLabel={
          action === "remove" ? "Remove participant" : "Change role"
        }
        destructive={action === "remove"}
        loading={pending}
        onConfirm={() => void commit()}
      />
    </details>
  );
}
