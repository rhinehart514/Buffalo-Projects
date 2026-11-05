"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import workbench from "../../../../Workbench.module.css";

import { Alert } from "@/components/ui/Alert";
import { Button, ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader, PageShell } from "@/components/ui/Surface";
import { getIdToken } from "@/lib/http/getIdToken";

interface InvitationAcceptanceProps {
  readonly cohortId: string;
  readonly invitationId: string;
  readonly token: string;
}

export function CohortInvitationAcceptance({
  cohortId,
  invitationId,
  token,
}: InvitationAcceptanceProps) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "accepting" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  async function acceptInvitation() {
    if (!token || state === "accepting") {
      return;
    }
    setState("accepting");
    setError(null);

    try {
      const idToken = await getIdToken();
      if (!idToken) {
        throw new Error("Sign in again to accept this invitation.");
      }
      const response = await fetch(
        `/api/cohorts/${encodeURIComponent(cohortId)}/invitations/${encodeURIComponent(invitationId)}/accept`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${idToken}`,
            "content-type": "application/json",
          },
          body: JSON.stringify({
            token,
            requestId: globalThis.crypto.randomUUID(),
          }),
        },
      );
      if (!response.ok) {
        throw new Error(
          response.status === 400
            ? "Use the verified email address that received this invitation."
            : "This invitation is unavailable or has expired.",
        );
      }
      router.replace(`/manage/cohorts/${encodeURIComponent(cohortId)}`);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "This invitation could not be accepted.",
      );
      setState("error");
    }
  }

  if (!token) {
    return (
      <PageShell
        contentClassName={`${workbench["content"]} ${workbench["invitation"]}`}
      >
        <EmptyState
          variant="error"
          title="Invitation link incomplete"
          description="Ask the Cohort convener for a new private invitation link. No access has been changed."
          action={
            <ButtonLink render={<Link href="/manage" />} variant="secondary">
              Back to management
            </ButtonLink>
          }
        />
      </PageShell>
    );
  }

  return (
    <PageShell
      contentClassName={`${workbench["content"]} ${workbench["invitation"]}`}
    >
      <PageHeader
        eyebrow="Private Cohort invitation"
        title="Join this Cohort"
        description="Accepting gives your signed-in account the role chosen by the convener. It does not create a public profile or publish the Cohort."
      />

      {error ? (
        <Alert variant="destructive" className="mb-5">
          {error}
        </Alert>
      ) : null}

      <div className="mb-8 border-y border-border py-6">
        <p className="text-sm font-medium">
          Use the email address that received this invitation.
        </p>
        <p className="mt-2 text-sm leading-6 text-foreground-secondary">
          You’ll enter the group’s private room after accepting. Its convener
          manages invitations and your role.
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Button
          onClick={() => void acceptInvitation()}
          status={state === "accepting" ? "pending" : undefined}
        >
          Accept invitation
        </Button>
        <ButtonLink render={<Link href="/manage" />} variant="secondary">
          Not now
        </ButtonLink>
      </div>
    </PageShell>
  );
}
