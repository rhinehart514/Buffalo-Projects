"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { organizationRequest } from "../organizationRequest";
import { roleName } from "../OrganizationTeam";

import { Button, ButtonLink } from "@/components/ui/Button";
import { PageShell, PageHeader } from "@/components/ui/Surface";
import { emitManagedResourcesChanged } from "@/components/workspace/ManagedResources";
import { useAuthStore } from "@/stores/authStore";
export function OrganizationInvitation({
  organizationId,
}: {
  organizationId: string;
}) {
  const params = useSearchParams();
  const user = useAuthStore((s) => s.user);
  const invitationId = params.get("invitation");
  const [result, setResult] = useState<{
    organizationName: string;
    role: string;
    accepted: boolean;
  } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const read = useCallback(
    async (accept: boolean) => {
      setBusy(true);
      setError("");
      try {
        const next = await organizationRequest<{
          organizationName: string;
          role: string;
          accepted: boolean;
        }>(organizationId, "invitation", {
          invitationId,
          token:
            window.location.hash.slice(1) ||
            sessionStorage.getItem(
              `organization-invitation:${window.location.pathname}${window.location.search}`,
            ) ||
            "",
          accept,
        });
        setResult(next);
        if (next.accepted) {
          emitManagedResourcesChanged();
        }
      } catch (e) {
        setError(
          e instanceof Error ? e.message : "Couldn’t open this invitation.",
        );
      } finally {
        setBusy(false);
      }
    },
    [organizationId, invitationId],
  );
  useEffect(() => {
    if (user?.emailVerified) {
      void read(false);
    }
  }, [user?.uid, user?.emailVerified, read]);
  return (
    <PageShell contentClassName="max-w-reading py-12">
      <PageHeader
        eyebrow="Organization invitation"
        title={
          result
            ? `${result.accepted ? "You’ve joined" : "Join"} ${result.organizationName}`
            : "Your team invitation"
        }
        description={
          result
            ? `${roleName(result.role)} access using your own account. ${result.role === "owner" ? "You can publish and manage team access." : result.role === "steward" ? "You can maintain and publish information and offerings." : "You can read organization information and results."}`
            : "Review your organization and access before accepting."
        }
      />
      {error && (
        <p role="alert" className="my-6 text-destructive">
          {error}
        </p>
      )}
      {busy && (
        <p role="status">
          {result ? "Updating your invitation…" : "Checking your invitation…"}
        </p>
      )}
      {!busy && !result && (
        <Button onClick={() => void read(false)}>Retry invitation</Button>
      )}
      {result && !result.accepted && (
        <Button disabled={busy} onClick={() => void read(true)}>
          Accept invitation
        </Button>
      )}
      {result?.accepted && (
        <ButtonLink
          render={
            <Link
              href={`/manage/organizations/${encodeURIComponent(organizationId)}`}
            />
          }
        >
          Open organization
        </ButtonLink>
      )}
    </PageShell>
  );
}
